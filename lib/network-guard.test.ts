import assert from "node:assert/strict"
import type { LookupAddress } from "node:dns"
import { describe, it } from "node:test"
import { BlockedAddressError, isPublicIpAddress, publicOnlyLookup } from "./network-guard"

function resolve(hostname: string): Promise<LookupAddress[]> {
  return new Promise((done, fail) => {
    publicOnlyLookup(hostname, { all: true }, (error, addresses) => {
      if (error) fail(error)
      else done(addresses as LookupAddress[])
    })
  })
}

void describe("isPublicIpAddress", () => {
  void it("rejects loopback, private, link-local, CGNAT, metadata and ULA addresses", () => {
    for (const address of [
      "127.0.0.1",
      "10.1.2.3",
      "172.20.0.5",
      "192.168.1.1",
      "100.64.0.1",
      "169.254.169.254",
      "0.0.0.0",
      "::1",
      "::",
      "fd00::1",
      "fe80::1",
      "::ffff:127.0.0.1",
      "64:ff9b::a00:1",
    ]) {
      assert.equal(isPublicIpAddress(address), false, address)
    }
  })

  void it("accepts public addresses", () => {
    for (const address of ["1.1.1.1", "8.8.8.8", "140.82.112.3", "2606:4700::1111", "2a00:1450:4001::200e"]) {
      assert.equal(isPublicIpAddress(address), true, address)
    }
  })

  void it("rejects strings that are not IP addresses", () => {
    assert.equal(isPublicIpAddress("localhost"), false)
  })
})

void describe("publicOnlyLookup", () => {
  void it("refuses hostnames that resolve to loopback", async () => {
    await assert.rejects(resolve("localhost"), BlockedAddressError)
  })

  void it("refuses IP literals in private ranges", async () => {
    await assert.rejects(resolve("10.0.0.1"), BlockedAddressError)
  })

  void it("passes public IP literals through", async () => {
    assert.deepEqual(await resolve("1.1.1.1"), [{ address: "1.1.1.1", family: 4 }])
  })
})
