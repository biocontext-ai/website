import { getHealthStatus } from "@/lib/monitoring"
import { connection, NextResponse } from "next/server"

export async function GET() {
  await connection()
  const health = await getHealthStatus()
  return NextResponse.json(
    { status: health.status, timestamp: health.timestamp },
    { status: health.checks.database ? 200 : 503, headers: { "Cache-Control": "no-store" } },
  )
}
