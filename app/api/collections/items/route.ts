import { createAuthHandler } from "@/lib/auth"
import { addToCollections, getOrCreateDefaultCollection, removeFromCollection } from "@/lib/collections"
import { createErrorResponse, createSuccessResponse } from "@/lib/error-handling"
import { logger } from "@/lib/monitoring"
import { prisma } from "@/lib/prisma"
import { readJson } from "@/lib/request-body"
import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"

const collectionItemSchema = z.object({
  mcpServerId: z.string().trim().min(1, "MCP server ID is required").max(255),
  collectionIds: z.array(z.string().min(1).max(64)).max(50, "Too many collections"),
  notes: z.string().trim().max(1000, "Notes must be 1000 characters or less").optional(),
})

export const POST = createAuthHandler(async (request: NextRequest, user) => {
  logger.apiRequest("POST", "/api/collections/items")

  try {
    const { mcpServerId, collectionIds, notes } = collectionItemSchema.parse(await readJson(request))

    const mcpServer = await prisma.mcpServer.findFirst({
      where: {
        OR: [{ id: mcpServerId }, { identifier: mcpServerId }],
      },
    })

    if (!mcpServer) {
      return NextResponse.json({ error: "MCP server not found" }, { status: 404 })
    }

    let finalCollectionIds = [...new Set(collectionIds)]

    if (finalCollectionIds.length === 0) {
      const defaultCollection = await getOrCreateDefaultCollection(user.id)
      finalCollectionIds = [defaultCollection.id]
    }

    const collections = await prisma.collection.findMany({
      where: {
        id: { in: finalCollectionIds },
        ownerId: user.id,
      },
    })

    if (collections.length !== finalCollectionIds.length) {
      return NextResponse.json({ error: "Some collections not found or not owned by user" }, { status: 404 })
    }

    const items = await addToCollections({
      mcpServerId: mcpServer.id,
      collectionIds: finalCollectionIds,
      notes,
    })

    logger.info("Added server to collections", {
      userId: user.id,
      mcpServerId: mcpServer.id,
      collectionCount: finalCollectionIds.length,
    })

    return createSuccessResponse({ items })
  } catch (error) {
    logger.error("Failed to add server to collections", error instanceof Error ? error : new Error(String(error)), {
      userId: user.id,
    })
    return createErrorResponse(error, "Failed to add server to collections")
  }
})

export const DELETE = createAuthHandler(async (request: NextRequest, user) => {
  logger.apiRequest("DELETE", "/api/collections/items")

  try {
    const url = new URL(request.url)
    const mcpServerId = url.searchParams.get("mcpServerId")
    const collectionId = url.searchParams.get("collectionId")

    if (!mcpServerId || !collectionId) {
      return NextResponse.json({ error: "MCP server ID and collection ID are required" }, { status: 400 })
    }

    const collection = await prisma.collection.findUnique({
      where: {
        id: collectionId,
        ownerId: user.id,
      },
    })

    if (!collection) {
      return NextResponse.json({ error: "Collection not found or not owned by user" }, { status: 404 })
    }

    await removeFromCollection({
      mcpServerId,
      collectionId,
    })

    logger.info("Removed server from collection", {
      userId: user.id,
      mcpServerId,
      collectionId,
    })

    return createSuccessResponse({ success: true })
  } catch (error) {
    logger.error("Failed to remove server from collection", error instanceof Error ? error : new Error(String(error)), {
      userId: user.id,
    })
    return createErrorResponse(error, "Failed to remove server from collection")
  }
})
