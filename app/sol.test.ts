import { expect, test } from "vitest"
import {
  address,
  createNoopSigner,
  compileTransaction,
  getBase64Decoder,
} from "@solana/kit"
import { solMessage } from "../shared/sol"
import { signSol } from "./sol"

test("binds the Solana signature to the reviewed bytes", async () => {
  const from = "HAgk14JpMQLgt6rVgv7cBQFJWFto5Dqxi472uT3DKpqk"
  const to = "9AbfC6R8CgjhFi9FVhDM6QHTFUJpuLKb8xe4hMsXKGfQ"
  const recent = "1".repeat(32)
  const tx = compileTransaction(
    solMessage(createNoopSigner(address(from)), to, 1n, recent, "1"),
  )
  const data = getBase64Decoder().decode(tx.messageBytes)
  const plan = { to, value: "1", recent, height: "1", data }
  const entropy = new Uint8Array(16)
  const result = await signSol(entropy, from, plan)
  expect(result.hash.length).toBeGreaterThan(80)
  await expect(signSol(entropy, from, { ...plan, value: "2" })).rejects.toThrow(
    "Message mismatch",
  )
})
