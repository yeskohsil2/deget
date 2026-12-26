import { expect, test } from "vitest"
import { mainnetRpc } from "./rpc-url.ts"

test("uses public nodes for empty mainnet settings", () => {
  expect(mainnetRpc("ETHEREUM_MAINNET_RPC", "")).toBe(
    "https://ethereum-rpc.publicnode.com",
  )
  expect(mainnetRpc("SOLANA_MAINNET_RPC", undefined)).toBe(
    "https://api.mainnet.solana.com",
  )
})

test("keeps HTTPS path and query credentials intact", () => {
  const endpoint = "https://rpc.example.org/v2/id?api-key=value"
  expect(mainnetRpc("SOLANA_MAINNET_RPC", endpoint)).toBe(endpoint)
})

test("rejects bare keys and malformed RPC endpoints without printing credentials", () => {
  for (const value of [
    "bare-key",
    "http://example.org/key",
    "https://",
    "https://user:pass@example.org",
  ]) {
    expect(() => mainnetRpc("ETHEREUM_MAINNET_RPC", value)).toThrow(
      /^ETHEREUM_MAINNET_RPC requires a full HTTPS URL or an empty value$/,
    )
  }
})
