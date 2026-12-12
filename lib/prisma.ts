import { PrismaPg } from "@prisma/adapter-pg"
import { Prisma, PrismaClient } from "@prisma/client"
import "server-only"

const globalForPrisma = globalThis as unknown as { prisma: PrismaClient }

function readNonNegativeInt(value: string | undefined, fallback: number): number {
  const parsed = Number.parseInt(value ?? "", 10)
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback
}

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL,
  max: Math.max(1, readNonNegativeInt(process.env.DATABASE_POOL_MAX, 5)),
  connectionTimeoutMillis: readNonNegativeInt(process.env.DATABASE_POOL_CONNECTION_TIMEOUT_MS, 5_000),
  idleTimeoutMillis: readNonNegativeInt(process.env.DATABASE_POOL_IDLE_TIMEOUT_MS, 30_000),
})

export const prisma = globalForPrisma.prisma || new PrismaClient({ adapter })

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma

export function isUniqueConstraintError(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002"
}
