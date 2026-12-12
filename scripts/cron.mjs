const JOBS = {
  "registry-update": { method: "POST", path: "/api/registry/update" },
  "sync-official": { method: "POST", path: "/api/registry/sync-official" },
  stars: { method: "GET", path: "/api/registry/stars" },
  readme: { method: "GET", path: "/api/registry/readme" },
  "ratelimit-cleanup": { method: "GET", path: "/api/cron/ratelimit-cleanup" },
}

const TIMEOUT_MS = 15 * 60 * 1000
const MAX_LOGGED_BODY = 2000

const names = process.argv.slice(2)
if (names.length === 0 || names.some((name) => !Object.hasOwn(JOBS, name))) {
  console.error(`Usage: node scripts/cron.mjs <job> [<job> ...]\nJobs: ${Object.keys(JOBS).join(", ")}`)
  process.exit(2)
}

const secret = process.env.CRON_SECRET
if (!secret) {
  console.error("CRON_SECRET is not set")
  process.exit(1)
}

const baseUrl = process.env.CRON_TARGET_URL || "http://localhost:3000"

for (const name of names) {
  const { method, path } = JOBS[name]
  const url = new URL(path, baseUrl)
  const started = performance.now()
  const response = await fetch(url, {
    method,
    headers: { Authorization: `Bearer ${secret}` },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  })
  const body = (await response.text()).slice(0, MAX_LOGGED_BODY)
  const seconds = ((performance.now() - started) / 1000).toFixed(1)
  console.log(`${name}: ${method} ${url.pathname} returned ${response.status} after ${seconds} s`)
  if (!response.ok) {
    console.error(body)
    process.exit(1)
  }
  console.log(body)
}
