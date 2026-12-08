import { ApiException } from "@/lib/error-handling"
import { isUniqueConstraintError, prisma } from "@/lib/prisma"
import { Collection, CollectionItem, Prisma } from "@prisma/client"
import { cache } from "react"
import "server-only"

export type CollectionWithItems = Prisma.CollectionGetPayload<{
  include: {
    items: {
      include: {
        mcpServer: {
          include: {
            keywords: true
            programmingLanguages: true
            reviews: {
              where: {
                isApproved: true
              }
              select: {
                isHelpful: true
              }
            }
            githubStars: {
              select: {
                starCount: true
              }
            }
          }
        }
      }
    }
    owner: {
      select: {
        id: true
        name: true
        image: true
      }
    }
  }
}>

export type CollectionWithOwner = Prisma.CollectionGetPayload<{
  include: {
    owner: {
      select: {
        id: true
        name: true
        image: true
      }
    }
    _count: {
      select: {
        items: true
      }
    }
  }
}>

export function generateSlug(name: string): string {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
  return slug || "collection"
}

function randomSlugSuffix(): string {
  return Math.random().toString(36).slice(2, 8)
}

export async function getUserCollections(userId: string): Promise<CollectionWithOwner[]> {
  const collections = await prisma.collection.findMany({
    where: {
      ownerId: userId,
    },
    include: {
      owner: {
        select: {
          id: true,
          name: true,
          image: true,
        },
      },
      _count: {
        select: {
          items: true,
        },
      },
    },
    orderBy: [{ isDefault: "desc" }, { name: "asc" }],
  })

  return collections
}

export async function getPublicCollections(): Promise<CollectionWithOwner[]> {
  const collections = await prisma.collection.findMany({
    where: {
      isPublic: true,
    },
    include: {
      owner: {
        select: {
          id: true,
          name: true,
          image: true,
        },
      },
      _count: {
        select: {
          items: true,
        },
      },
    },
    orderBy: [{ updatedAt: "desc" }],
  })

  return collections
}

export const getCollectionBySlug = cache(async function getCollectionBySlug(
  slug: string,
  userId?: string,
): Promise<CollectionWithItems | null> {
  const collection = await prisma.collection.findUnique({
    where: {
      slug,
      OR: [{ isPublic: true }, ...(userId ? [{ ownerId: userId }] : [])],
    },
    include: {
      items: {
        include: {
          mcpServer: {
            include: {
              keywords: true,
              programmingLanguages: true,
              reviews: {
                where: {
                  isApproved: true,
                },
                select: {
                  isHelpful: true,
                },
              },
              githubStars: {
                select: {
                  starCount: true,
                },
              },
            },
          },
        },
        orderBy: {
          addedAt: "desc",
        },
      },
      owner: {
        select: {
          id: true,
          name: true,
          image: true,
        },
      },
    },
  })

  return collection
})

export async function createCollection({
  name,
  description,
  keywords = [],
  isPublic = false,
  ownerId,
}: {
  name: string
  description?: string
  keywords?: string[]
  isPublic?: boolean
  ownerId: string
}): Promise<Collection> {
  const slug = generateSlug(name)
  const data = { name, description, keywords, isPublic, ownerId }

  try {
    return await prisma.collection.create({ data: { ...data, slug } })
  } catch (error) {
    if (!isUniqueConstraintError(error)) throw error
    return await prisma.collection.create({ data: { ...data, slug: `${slug}-${randomSlugSuffix()}` } })
  }
}

export async function getOrCreateDefaultCollection(userId: string): Promise<Collection> {
  let defaultCollection = await prisma.collection.findFirst({
    where: {
      ownerId: userId,
      isDefault: true,
    },
  })

  if (!defaultCollection) {
    try {
      defaultCollection = await prisma.collection.create({
        data: {
          name: "My Bookmarks",
          slug: `my-bookmarks-${userId}`,
          description: "My saved MCP servers",
          isDefault: true,
          isPublic: false,
          ownerId: userId,
        },
      })
    } catch (error) {
      if (!isUniqueConstraintError(error)) throw error
      defaultCollection = await prisma.collection.findFirst({
        where: { ownerId: userId, isDefault: true },
      })
      if (!defaultCollection) throw error
    }
  }

  return defaultCollection
}

export async function addToCollections({
  mcpServerId,
  collectionIds,
  notes,
}: {
  mcpServerId: string
  collectionIds: string[]
  notes?: string
}): Promise<CollectionItem[]> {
  const mcpServer = await prisma.mcpServer.findFirst({
    where: {
      OR: [{ id: mcpServerId }, { identifier: mcpServerId }],
    },
  })

  if (!mcpServer) {
    throw new ApiException(404, { message: "MCP server not found" })
  }

  const items = await Promise.all(
    collectionIds.map(async (collectionId) => {
      return prisma.collectionItem.upsert({
        where: {
          collectionId_mcpServerId: {
            collectionId,
            mcpServerId: mcpServer.id,
          },
        },
        update: {
          notes,
          addedAt: new Date(),
        },
        create: {
          collectionId,
          mcpServerId: mcpServer.id,
          notes,
        },
      })
    }),
  )

  return items
}

export async function removeFromCollection({
  mcpServerId,
  collectionId,
}: {
  mcpServerId: string
  collectionId: string
}): Promise<void> {
  const existingItem = await prisma.collectionItem.findFirst({
    where: {
      collectionId,
      OR: [{ mcpServerId: mcpServerId }, { mcpServer: { identifier: mcpServerId } }],
    },
  })

  if (!existingItem) {
    return
  }

  await prisma.collectionItem.delete({
    where: {
      id: existingItem.id,
    },
  })
}

export async function getCollectionsForServer(
  mcpServerId: string,
  includePrivate = false,
  userId?: string,
): Promise<CollectionWithOwner[]> {
  const containsServer: Prisma.CollectionWhereInput = {
    items: {
      some: {
        OR: [{ mcpServerId: mcpServerId }, { mcpServer: { identifier: mcpServerId } }],
      },
    },
  }
  const include = {
    owner: {
      select: {
        id: true,
        name: true,
        image: true,
      },
    },
    _count: {
      select: {
        items: true,
      },
    },
  } satisfies Prisma.CollectionInclude

  const [userCollections, publicCollections] = await Promise.all([
    userId
      ? prisma.collection.findMany({
          where: {
            ...containsServer,
            ownerId: userId,
            ...(includePrivate ? {} : { isPublic: true }),
          },
          include,
          orderBy: { name: "asc" },
        })
      : Promise.resolve([]),
    prisma.collection.findMany({
      where: {
        ...containsServer,
        isPublic: true,
        ...(userId ? { ownerId: { not: userId } } : {}),
      },
      include,
      orderBy: { name: "asc" },
      take: 5,
    }),
  ])

  return [...userCollections, ...publicCollections]
}

export async function updateCollection(
  collectionId: string,
  {
    name,
    description,
    keywords,
    isPublic,
  }: {
    name?: string
    description?: string | null
    keywords?: string[]
    isPublic?: boolean
  },
): Promise<Collection> {
  const updateData: Prisma.CollectionUpdateInput = {}

  if (name !== undefined) {
    updateData.name = name

    updateData.slug = generateSlug(name)
  }
  if (description !== undefined) updateData.description = description
  if (keywords !== undefined) updateData.keywords = keywords
  if (isPublic !== undefined) updateData.isPublic = isPublic

  try {
    return await prisma.collection.update({ where: { id: collectionId }, data: updateData })
  } catch (error) {
    if (!isUniqueConstraintError(error) || typeof updateData.slug !== "string") throw error
    return await prisma.collection.update({
      where: { id: collectionId },
      data: { ...updateData, slug: `${updateData.slug}-${randomSlugSuffix()}` },
    })
  }
}

export async function deleteCollection(collectionId: string, userId: string): Promise<void> {
  const collection = await prisma.collection.findUnique({
    where: {
      id: collectionId,
    },
  })

  if (!collection) {
    throw new ApiException(404, { message: "Collection not found" })
  }

  if (collection.ownerId !== userId) {
    throw new ApiException(403, { message: "You can only delete your own collections" })
  }

  if (collection.isDefault) {
    throw new ApiException(400, { message: "Cannot delete default collection" })
  }

  await prisma.collection.delete({
    where: {
      id: collectionId,
    },
  })
}

export async function getUserCollectionsWithServerStatus(
  userId: string,
  mcpServerId: string,
): Promise<(CollectionWithOwner & { containsServer: boolean })[]> {
  const mcpServer = await prisma.mcpServer.findFirst({
    where: {
      OR: [{ id: mcpServerId }, { identifier: mcpServerId }],
    },
  })

  const collections = await prisma.collection.findMany({
    where: {
      ownerId: userId,
    },
    include: {
      owner: {
        select: {
          id: true,
          name: true,
          image: true,
        },
      },
      _count: {
        select: {
          items: true,
        },
      },
      items: {
        where: mcpServer
          ? {
              mcpServerId: mcpServer.id,
            }
          : {
              mcpServerId: "nonexistent",
            },
        select: {
          id: true,
        },
      },
    },
    orderBy: [{ isDefault: "desc" }, { name: "asc" }],
  })

  return collections.map((collection) => ({
    ...collection,
    containsServer: collection.items.length > 0,
    items: undefined,
  })) as (CollectionWithOwner & { containsServer: boolean })[]
}
