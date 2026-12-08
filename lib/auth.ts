import { auth } from "@/auth"
import { ApiException } from "@/lib/error-handling"
import { prisma } from "@/lib/prisma"
import { logSecurityEventFromRequest, SecurityEventType } from "@/lib/security-events"
import { Prisma, UserRole, UserStatus } from "@prisma/client"
import { NextRequest, NextResponse } from "next/server"
import "server-only"

export interface AuthenticatedUser {
  id: string
  name?: string | null
  email?: string | null
  image?: string | null
  isAdmin?: boolean
}

export interface UserAccessState {
  active: boolean
  isAdmin: boolean
}

export async function getUserAccessState(userId: string): Promise<UserAccessState> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { role: true, status: true },
  })
  return {
    active: !!user && user.status !== UserStatus.BLOCKED,
    isAdmin: user?.role === UserRole.ADMIN,
  }
}

export async function isUserAdmin(userId: string): Promise<boolean> {
  const { active, isAdmin } = await getUserAccessState(userId)
  return active && isAdmin
}

export async function requireAuth(request: NextRequest): Promise<AuthenticatedUser> {
  const session = await auth()
  const userId = session?.user?.id
  const access = userId ? await getUserAccessState(userId) : null

  if (!session?.user || !userId || !access?.active) {
    await logSecurityEventFromRequest(request, SecurityEventType.AUTH_FAILURE, {
      userId,
      action: "access",
      success: false,
      metadata: userId ? { reason: "inactive_user" } : undefined,
    })
    throw new ApiException(401, { message: "Authentication required" })
  }

  return {
    id: userId,
    name: session.user.name,
    email: session.user.email,
    image: session.user.image,
    isAdmin: access.isAdmin,
  }
}

export async function requireAdmin(request: NextRequest): Promise<AuthenticatedUser> {
  const user = await requireAuth(request)

  if (!user.isAdmin) {
    await logSecurityEventFromRequest(request, SecurityEventType.AUTHZ_FAILURE, {
      userId: user.id,
      action: "admin_access",
      success: false,
      metadata: {
        requiredRole: "ADMIN",
        userRole: "USER",
      },
    })
    throw new ApiException(403, { message: "Admin access required" })
  }

  return user
}

export function createAuthHandler<T extends any[]>(
  handler: (request: NextRequest, user: AuthenticatedUser, ...args: T) => Promise<NextResponse>,
  requireAdminAccess = false,
) {
  return async (request: NextRequest, ...args: T): Promise<NextResponse> => {
    try {
      const user = requireAdminAccess ? await requireAdmin(request) : await requireAuth(request)

      return await handler(request, user, ...args)
    } catch (error) {
      if (error instanceof ApiException && (error.statusCode === 401 || error.statusCode === 403)) {
        return NextResponse.json({ error: error.apiError.message }, { status: error.statusCode })
      }
      throw error
    }
  }
}

export async function getOptionalAuth(request: NextRequest): Promise<AuthenticatedUser | null> {
  const session = await auth()
  if (!session?.user?.id) return null
  try {
    return await requireAuth(request)
  } catch {
    return null
  }
}

export function blockUserOperations(userId: string): Prisma.PrismaPromise<unknown>[] {
  return [
    prisma.user.update({
      where: { id: userId, role: { not: UserRole.ADMIN } },
      data: { status: UserStatus.BLOCKED },
    }),
    prisma.session.deleteMany({ where: { userId } }),
  ]
}

export async function blockUser(userId: string): Promise<void> {
  await prisma.$transaction(blockUserOperations(userId))
}

export async function unblockUser(userId: string): Promise<void> {
  await prisma.user.update({
    where: { id: userId },
    data: { status: UserStatus.ACTIVE },
  })
}

export async function deleteUser(userId: string): Promise<void> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { role: true },
  })

  if (user?.role === UserRole.ADMIN) {
    throw new ApiException(403, { message: "Cannot delete admin users" })
  }

  await prisma.user.delete({
    where: {
      id: userId,
      role: {
        not: UserRole.ADMIN,
      },
    },
  })
}

export async function getAllUsers(page: number = 1, pageSize: number = 10, search?: string) {
  const skip = (page - 1) * pageSize

  const whereClause = search
    ? {
        OR: [
          {
            name: {
              contains: search,
              mode: "insensitive" as const,
            },
          },
          {
            email: {
              contains: search,
              mode: "insensitive" as const,
            },
          },
        ],
      }
    : {}

  const [users, totalUsers] = await Promise.all([
    prisma.user.findMany({
      where: whereClause,
      select: {
        id: true,
        name: true,
        email: true,
        image: true,
        role: true,
        status: true,
        createdAt: true,
        updatedAt: true,
        _count: {
          select: {
            reviews: true,
            collections: true,
            blogPosts: true,
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
      skip,
      take: pageSize,
    }),
    prisma.user.count({
      where: whereClause,
    }),
  ])

  const totalPages = Math.ceil(totalUsers / pageSize)

  return {
    users,
    pagination: {
      page,
      pageSize,
      totalUsers,
      totalPages,
    },
  }
}
