import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  getClientIp,
  isCloudflareIp,
  normalizeIp,
  parseTrustProxyMode,
  toRateLimitKey,
  UNKNOWN_CLIENT_IP,
} from "./client-ip"

const CLOUDFLARE_EDGE_V4 = "172.68.10.20"
const CLOUDFLARE_EDGE_V6 = "2606:4700:10::6816:1234"
const VISITOR = "203.0.113.7"
const SPOOFED = "198.51.100.66"

function headersOf(values: Record<string, string>): Headers {
  return new Headers(values)
}

void describe("parseTrustProxyMode", () => {
  void it("defaults to cloudflare", () => {
    assert.equal(parseTrustProxyMode(undefined), "cloudflare")
    assert.equal(parseTrustProxyMode(""), "cloudflare")
    assert.equal(parseTrustProxyMode("something-else"), "cloudflare")
  })

  void it("accepts proxy and none case-insensitively", () => {
    assert.equal(parseTrustProxyMode("Proxy"), "proxy")
    assert.equal(parseTrustProxyMode(" none "), "none")
  })
})

void describe("normalizeIp", () => {
  void it("rejects garbage", () => {
    assert.equal(normalizeIp("not-an-ip"), null)
    assert.equal(normalizeIp(""), null)
    assert.equal(normalizeIp(null), null)
  })

  void it("strips ports, brackets and IPv4-mapped prefixes", () => {
    assert.equal(normalizeIp("203.0.113.7:4711"), VISITOR)
    assert.equal(normalizeIp("[2001:db8::1]:443"), "2001:db8::1")
    assert.equal(normalizeIp("::ffff:203.0.113.7"), VISITOR)
    assert.equal(normalizeIp("2001:DB8::1"), "2001:db8::1")
  })
})

void describe("isCloudflareIp", () => {
  void it("matches published IPv4 and IPv6 ranges", () => {
    assert.equal(isCloudflareIp(CLOUDFLARE_EDGE_V4), true)
    assert.equal(isCloudflareIp("104.16.0.1"), true)
    assert.equal(isCloudflareIp(CLOUDFLARE_EDGE_V6), true)
    assert.equal(isCloudflareIp("2a06:98c7:ffff::1"), true)
  })

  void it("does not match other addresses", () => {
    assert.equal(isCloudflareIp(VISITOR), false)
    assert.equal(isCloudflareIp("2001:db8::1"), false)
    assert.equal(isCloudflareIp("2a06:98c8::1"), false)
  })
})

void describe("getClientIp in cloudflare mode", () => {
  void it("trusts CF-Connecting-IP when the connection comes from Cloudflare", () => {
    const headers = headersOf({ "x-real-ip": CLOUDFLARE_EDGE_V4, "cf-connecting-ip": VISITOR })
    assert.equal(getClientIp(headers, "cloudflare"), VISITOR)
  })

  void it("trusts CF-Connecting-IP behind an IPv6 Cloudflare edge", () => {
    const headers = headersOf({ "x-real-ip": CLOUDFLARE_EDGE_V6, "cf-connecting-ip": "2001:db8::42" })
    assert.equal(getClientIp(headers, "cloudflare"), "2001:db8::42")
  })

  void it("ignores CF-Connecting-IP when the connection bypasses Cloudflare", () => {
    const headers = headersOf({ "x-real-ip": VISITOR, "cf-connecting-ip": SPOOFED })
    assert.equal(getClientIp(headers, "cloudflare"), VISITOR)
  })

  void it("falls back to the connecting IP when CF-Connecting-IP is invalid", () => {
    const headers = headersOf({ "x-real-ip": CLOUDFLARE_EDGE_V4, "cf-connecting-ip": "bogus" })
    assert.equal(getClientIp(headers, "cloudflare"), CLOUDFLARE_EDGE_V4)
  })

  void it("uses the rightmost X-Forwarded-For entry when x-real-ip is missing", () => {
    const headers = headersOf({ "x-forwarded-for": `${SPOOFED}, ${CLOUDFLARE_EDGE_V4}`, "cf-connecting-ip": VISITOR })
    assert.equal(getClientIp(headers, "cloudflare"), VISITOR)
  })

  void it("never trusts the spoofable leftmost X-Forwarded-For entry", () => {
    const headers = headersOf({ "x-forwarded-for": `${SPOOFED}, ${VISITOR}` })
    assert.equal(getClientIp(headers, "cloudflare"), VISITOR)
  })

  void it("ignores platform-specific forwarding headers", () => {
    const headers = headersOf({ "x-platform-forwarded-for": SPOOFED, "x-real-ip": VISITOR })
    assert.equal(getClientIp(headers, "cloudflare"), VISITOR)
  })

  void it("ignores a spoofed X-Real-IP when X-Forwarded-For names the connecting address", () => {
    const headers = headersOf({
      "x-real-ip": SPOOFED,
      "x-forwarded-for": `${VISITOR}, ${CLOUDFLARE_EDGE_V4}`,
      "cf-connecting-ip": VISITOR,
    })
    assert.equal(getClientIp(headers, "cloudflare"), VISITOR)
  })

  void it("ignores a spoofed X-Real-IP from a visitor who bypasses Cloudflare", () => {
    const headers = headersOf({ "x-real-ip": SPOOFED, "x-forwarded-for": VISITOR })
    assert.equal(getClientIp(headers, "cloudflare"), VISITOR)
    assert.equal(getClientIp(headers, "proxy"), VISITOR)
  })

  void it("returns unknown when X-Forwarded-For is present but unusable", () => {
    const headers = headersOf({ "x-real-ip": SPOOFED, "x-forwarded-for": "garbage" })
    assert.equal(getClientIp(headers, "cloudflare"), UNKNOWN_CLIENT_IP)
  })

  void it("returns unknown without usable headers", () => {
    assert.equal(getClientIp(headersOf({}), "cloudflare"), UNKNOWN_CLIENT_IP)
    assert.equal(getClientIp(headersOf({ "x-real-ip": "nonsense" }), "cloudflare"), UNKNOWN_CLIENT_IP)
  })
})

void describe("getClientIp in proxy and none modes", () => {
  void it("proxy mode ignores CF-Connecting-IP even from Cloudflare ranges", () => {
    const headers = headersOf({ "x-real-ip": CLOUDFLARE_EDGE_V4, "cf-connecting-ip": VISITOR })
    assert.equal(getClientIp(headers, "proxy"), CLOUDFLARE_EDGE_V4)
  })

  void it("none mode trusts no forwarding header", () => {
    const headers = headersOf({ "x-real-ip": VISITOR, "x-forwarded-for": VISITOR, "cf-connecting-ip": VISITOR })
    assert.equal(getClientIp(headers, "none"), UNKNOWN_CLIENT_IP)
  })
})

void describe("toRateLimitKey", () => {
  void it("keeps IPv4 addresses and the unknown marker unchanged", () => {
    assert.equal(toRateLimitKey(VISITOR), VISITOR)
    assert.equal(toRateLimitKey(UNKNOWN_CLIENT_IP), UNKNOWN_CLIENT_IP)
  })

  void it("collapses IPv6 addresses to their /64 prefix", () => {
    assert.equal(toRateLimitKey("2001:db8:1:2:aaaa:bbbb:cccc:dddd"), "2001:db8:1:2::/64")
    assert.equal(toRateLimitKey("2001:db8:1:2::1"), "2001:db8:1:2::/64")
    assert.equal(toRateLimitKey("2001:0db8:0001:0002:ffff::"), "2001:db8:1:2::/64")
    assert.equal(toRateLimitKey("2001:db8::1"), "2001:db8:0:0::/64")
    assert.equal(toRateLimitKey("::1"), "0:0:0:0::/64")
    assert.equal(toRateLimitKey("64:ff9b::203.0.113.7"), "64:ff9b:0:0::/64")
  })

  void it("gives two addresses from the same /64 the same key", () => {
    assert.equal(toRateLimitKey("2001:db8:1:2::a"), toRateLimitKey("2001:db8:1:2:ffff::b"))
    assert.notEqual(toRateLimitKey("2001:db8:1:2::a"), toRateLimitKey("2001:db8:1:3::a"))
  })
})
