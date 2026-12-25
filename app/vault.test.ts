import { expect, test } from "vitest"
import { restore, seal, unseal, words } from "./vault"

test("round trips BIP39 and rejects bad checksum", () => {
  const entropy = crypto.getRandomValues(new Uint8Array(32))
  expect(restore(words(entropy))).toEqual(entropy)
  expect(() => restore("abandon ".repeat(12))).toThrow()
})

test("authenticates ciphertext and password", async () => {
  const secret = crypto.getRandomValues(new Uint8Array(16))
  const password = crypto.randomUUID()
  const record = await seal(secret, password)
  expect(await unseal(record, password)).toEqual(secret)
  await expect(unseal(record, crypto.randomUUID())).rejects.toThrow()
  const corrupted =
    record.slice(0, 50) + (record[50] === "A" ? "B" : "A") + record.slice(51)
  await expect(unseal(corrupted, password)).rejects.toThrow()
}, 30000)
