import { revalidateRegistry } from "@/lib/cache-tags"
import { verifyCronRequest } from "@/lib/cron"
import { createErrorResponse, createSuccessResponse } from "@/lib/error-handling"
import { logger } from "@/lib/monitoring"
import { prisma } from "@/lib/prisma"
import { parseGitHubComRepoUrl } from "@/lib/repo-code-host-url"
import { Octokit } from "@octokit/rest"
import { connection, NextRequest, NextResponse } from "next/server"

const octokit = new Octokit({
  auth: process.env.GITHUB_TOKEN,
})

function shouldUpdateData(lastChecked: Date | null): boolean {
  if (!lastChecked) return true

  const twentyFourHoursAgo = new Date()
  twentyFourHoursAgo.setHours(twentyFourHoursAgo.getHours() - 24)

  return lastChecked < twentyFourHoursAgo
}

export async function GET(request: NextRequest) {
  await connection()
  try {
    const cronRejection = await verifyCronRequest(request)
    if (cronRejection) return cronRejection

    const mcpServers = await prisma.mcpServer.findMany({
      where: {
        codeRepository: {
          contains: "github.com",
        },
      },
      include: {
        githubStars: true,
        githubReadme: true,
      },
    })

    let starsUpdatedCount = 0
    let readmeUpdatedCount = 0
    let skippedCount = 0
    let errorCount = 0

    for (const server of mcpServers) {
      try {
        const githubInfo = parseGitHubComRepoUrl(server.codeRepository ?? "")
        if (!githubInfo) {
          logger.warn(`Could not parse GitHub URL for ${server.identifier}: ${server.codeRepository}`)
          errorCount++
          continue
        }

        const existingStars = server.githubStars
        const shouldUpdateStarsData = !existingStars || shouldUpdateData(existingStars.lastChecked)

        const existingReadme = server.githubReadme
        const shouldUpdateReadmeData = !existingReadme || shouldUpdateData(existingReadme.lastChecked)

        if (!shouldUpdateStarsData && !shouldUpdateReadmeData) {
          skippedCount++
          continue
        }

        if (shouldUpdateStarsData) {
          const { data: repoData } = await octokit.rest.repos.get({
            owner: githubInfo.owner,
            repo: githubInfo.repo,
            headers: {
              "X-GitHub-Api-Version": "2022-11-28",
            },
          })

          const starCount = repoData.stargazers_count

          await prisma.gitHubStars.upsert({
            where: {
              mcpServerId: server.id,
            },
            update: {
              starCount,
              lastChecked: new Date(),
            },
            create: {
              mcpServerId: server.id,
              starCount,
              lastChecked: new Date(),
            },
          })

          starsUpdatedCount++
        }

        if (shouldUpdateReadmeData) {
          try {
            const { data: readmeData } = await octokit.rest.repos.getReadme({
              owner: githubInfo.owner,
              repo: githubInfo.repo,
              headers: {
                "X-GitHub-Api-Version": "2022-11-28",
              },
            })

            await prisma.gitHubReadme.upsert({
              where: {
                mcpServerId: server.id,
              },
              update: {
                content: readmeData.content,
                encoding: readmeData.encoding,
                sha: readmeData.sha,
                size: readmeData.size,
                lastChecked: new Date(),
              },
              create: {
                mcpServerId: server.id,
                content: readmeData.content,
                encoding: readmeData.encoding,
                sha: readmeData.sha,
                size: readmeData.size,
                lastChecked: new Date(),
              },
            })

            readmeUpdatedCount++
          } catch (readmeError: any) {
            if (readmeError.status !== 404) {
              logger.warn(`Error fetching README for ${server.identifier}`, { error: readmeError.message })
            }
          }
        }

        // Add delay to respect GitHub API rate limits
        await new Promise((resolve) => setTimeout(resolve, 200))
      } catch (error: any) {
        logger.error(`Error processing ${server.identifier}`, error instanceof Error ? error : undefined)

        if (error.status === 403 && error.response?.headers?.["x-ratelimit-remaining"] === "0") {
          const resetTime = error.response.headers["x-ratelimit-reset"]
          const resetDate = new Date(parseInt(resetTime) * 1000)
          logger.warn("GitHub rate limit exceeded", { resetAt: resetDate.toISOString() })
          break
        }

        if (error.status === 404) {
          logger.warn(`Repository not found or private: ${server.codeRepository}`)
        }

        errorCount++
      }
    }

    const summary = {
      totalServers: mcpServers.length,
      starsUpdated: starsUpdatedCount,
      readmeUpdated: readmeUpdatedCount,
      skipped: skippedCount,
      errors: errorCount,
      timestamp: new Date().toISOString(),
    }

    logger.info("GitHub data update job completed", summary)

    if (starsUpdatedCount > 0 || readmeUpdatedCount > 0) revalidateRegistry()

    return createSuccessResponse({
      success: true,
      message: "GitHub data update completed",
      ...summary,
    })
  } catch (error) {
    return createErrorResponse(error, "Failed to update GitHub stars and README data")
  }
}

export async function HEAD() {
  return new NextResponse(null, { status: 200 })
}
