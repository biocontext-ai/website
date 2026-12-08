import { lookup, type LookupAddress, type LookupAllOptions, type LookupOptions } from "node:dns"
import { BlockList, isIP } from "node:net"

const NON_PUBLIC_IPV4_RANGES = [
  "0.0.0.0/8",
  "10.0.0.0/8",
  "100.64.0.0/10",
  "127.0.0.0/8",
  "169.254.0.0/16",
  "172.16.0.0/12",
  "192.0.0.0/24",
  "192.0.2.0/24",
  "192.88.99.0/24",
  "192.168.0.0/16",
  "198.18.0.0/15",
  "198.51.100.0/24",
  "203.0.113.0/24",
  "224.0.0.0/4",
  "240.0.0.0/4",
]

const NON_PUBLIC_IPV6_RANGES = [
  "::/127",
  "::ffff:0:0/96",
  "64:ff9b::/96",
  "64:ff9b:1::/48",
  "100::/64",
  "2001::/32",
  "2001:db8::/32",
  "2002::/16",
  "fc00::/7",
  "fe80::/10",
  "fec0::/10",
  "ff00::/8",
]

function buildBlockList(ranges: string[], type: "ipv4" | "ipv6"): BlockList {
  const list = new BlockList()
  for (const range of ranges) {
    const [network, prefix] = range.split("/")
    list.addSubnet(network, Number(prefix), type)
  }
  return list
}

const nonPublicIpv4 = buildBlockList(NON_PUBLIC_IPV4_RANGES, "ipv4")
const nonPublicIpv6 = buildBlockList(NON_PUBLIC_IPV6_RANGES, "ipv6")

export function isPublicIpAddress(address: string): boolean {
  const version = isIP(address)
  if (version === 4) return !nonPublicIpv4.check(address, "ipv4")
  if (version === 6) return !nonPublicIpv6.check(address, "ipv6")
  return false
}

export class BlockedAddressError extends Error {
  readonly code = "EBLOCKEDADDRESS"

  constructor(hostname: string) {
    super(`Refusing to connect to ${hostname}: it resolves to a non-public address`)
    this.name = "BlockedAddressError"
  }
}

type LookupCallback = (error: NodeJS.ErrnoException | null, address: string | LookupAddress[], family?: number) => void

/**
 * A dns.lookup replacement for socket connections that only resolves to public addresses. The socket connects to
 * the address this function returns, so a DNS answer cannot change between the check and the connection.
 */
export function publicOnlyLookup(
  hostname: string,
  options: LookupOptions | LookupAllOptions,
  callback: LookupCallback,
): void {
  lookup(hostname, { ...options, all: true }, (error, addresses) => {
    if (error) {
      callback(error, [])
      return
    }
    if (addresses.length === 0 || addresses.some((entry) => !isPublicIpAddress(entry.address))) {
      callback(new BlockedAddressError(hostname), [])
      return
    }
    if (options.all) {
      callback(null, addresses)
      return
    }
    callback(null, addresses[0].address, addresses[0].family)
  })
}
