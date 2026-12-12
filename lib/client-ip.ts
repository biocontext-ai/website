import { BlockList, isIP } from "node:net"

export type TrustProxyMode = "cloudflare" | "proxy" | "none"

export const UNKNOWN_CLIENT_IP = "unknown"

// Source: https://www.cloudflare.com/ips-v4 and https://www.cloudflare.com/ips-v6 (fetched 2026-12-08)
const CLOUDFLARE_IPV4_RANGES = [
  "173.245.48.0/20",
  "103.21.244.0/22",
  "103.22.200.0/22",
  "103.31.4.0/22",
  "141.101.64.0/18",
  "108.162.192.0/18",
  "190.93.240.0/20",
  "188.114.96.0/20",
  "197.234.240.0/22",
  "198.41.128.0/17",
  "162.158.0.0/15",
  "104.16.0.0/13",
  "104.24.0.0/14",
  "172.64.0.0/13",
  "131.0.72.0/22",
]

const CLOUDFLARE_IPV6_RANGES = [
  "2400:cb00::/32",
  "2606:4700::/32",
  "2803:f800::/32",
  "2405:b500::/32",
  "2405:8100::/32",
  "2a06:98c0::/29",
  "2c0f:f248::/32",
]

function buildBlockList(): BlockList {
  const list = new BlockList()
  for (const range of CLOUDFLARE_IPV4_RANGES) {
    const [network, prefix] = range.split("/")
    list.addSubnet(network, Number(prefix), "ipv4")
  }
  for (const range of CLOUDFLARE_IPV6_RANGES) {
    const [network, prefix] = range.split("/")
    list.addSubnet(network, Number(prefix), "ipv6")
  }
  return list
}

const cloudflareRanges = buildBlockList()

export function parseTrustProxyMode(value: string | undefined): TrustProxyMode {
  const normalized = value?.trim().toLowerCase()
  if (normalized === "proxy" || normalized === "none") return normalized
  return "cloudflare"
}

export function normalizeIp(value: string | null | undefined): string | null {
  if (!value) return null
  let candidate = value.trim()
  if (!candidate) return null

  const bracketed = candidate.match(/^\[([^\]]+)\](?::\d+)?$/)
  if (bracketed) {
    candidate = bracketed[1]
  } else if (/^\d{1,3}(?:\.\d{1,3}){3}:\d+$/.test(candidate)) {
    candidate = candidate.slice(0, candidate.lastIndexOf(":"))
  }

  const mappedIpv4 = candidate.match(/^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/i)
  if (mappedIpv4) candidate = mappedIpv4[1]

  return isIP(candidate) === 0 ? null : candidate.toLowerCase()
}

export function isCloudflareIp(ip: string): boolean {
  const version = isIP(ip)
  if (version === 4) return cloudflareRanges.check(ip, "ipv4")
  if (version === 6) return cloudflareRanges.check(ip, "ipv6")
  return false
}

function expandIpv6(ip: string): string[] | null {
  let address = ip
  const embeddedIpv4 = address.match(/(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/)
  if (embeddedIpv4) {
    const [a, b, c, d] = embeddedIpv4.slice(1).map(Number)
    const tail = `${((a << 8) | b).toString(16)}:${((c << 8) | d).toString(16)}`
    address = address.slice(0, embeddedIpv4.index) + tail
  }

  const [head, rest] = address.split("::")
  const headGroups = head ? head.split(":") : []
  const tailGroups = rest ? rest.split(":") : []
  const missing = 8 - headGroups.length - tailGroups.length
  if (address.includes("::") ? missing < 1 : missing !== 0) return null
  return [...headGroups, ...Array<string>(missing).fill("0"), ...tailGroups]
}

export function toRateLimitKey(ip: string): string {
  if (isIP(ip) !== 6) return ip
  const groups = expandIpv6(ip)
  if (!groups) return ip
  const prefix = groups.slice(0, 4).map((group) => parseInt(group, 16).toString(16))
  return `${prefix.join(":")}::/64`
}

function rightmostForwardedFor(headers: Headers): string | null {
  const entries = headers
    .get("x-forwarded-for")
    ?.split(",")
    .map((entry) => entry.trim())
    .filter(Boolean)
  if (!entries || entries.length === 0) return null
  return normalizeIp(entries[entries.length - 1])
}

export function getClientIp(
  headers: Headers,
  mode: TrustProxyMode = parseTrustProxyMode(process.env.TRUST_PROXY_MODE),
): string {
  if (mode === "none") return UNKNOWN_CLIENT_IP

  const hasForwardedFor = headers.has("x-forwarded-for")
  const connectingIp = hasForwardedFor ? rightmostForwardedFor(headers) : normalizeIp(headers.get("x-real-ip"))
  if (!connectingIp) return UNKNOWN_CLIENT_IP

  if (mode === "cloudflare" && isCloudflareIp(connectingIp)) {
    return normalizeIp(headers.get("cf-connecting-ip")) ?? connectingIp
  }

  return connectingIp
}
