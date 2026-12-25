import { expect, test } from "vitest"
import { parseTransaction, recoverTransactionAddress } from "viem"
import { accounts, signTransfer, signTon } from "./accounts"

test("derives the first accounts from BIP39 zero entropy", async () => {
  const result = await accounts(new Uint8Array(16))
  const { tonPublic } = result
  expect(tonPublic).toHaveLength(64)
  expect(result.ETH).toBe("0x9858EfFD232B4033E47d90003D41EC34EcaEda94")
  expect(result.SOL).toBe("HAgk14JpMQLgt6rVgv7cBQFJWFto5Dqxi472uT3DKpqk")
  expect(result.TON).toBe("0QAzWZa6nM5mJev91wGc7VCSfBoIsYRqKJpV78N8Add9-akS")
})

test("binds the signature to the Sepolia transfer and sender", async () => {
  const entropy = new Uint8Array(16)
  const from = "0x9858EfFD232B4033E47d90003D41EC34EcaEda94"
  const to = "0x1111111111111111111111111111111111111111"
  const raw = await signTransfer(entropy, from, to, 1n, 2n, 3)
  expect(parseTransaction(raw)).toMatchObject({
    chainId: 11155111,
    nonce: 3,
    to,
    value: 1n,
    gas: 21000n,
    gasPrice: 2n,
  })
  expect(await recoverTransactionAddress({ serializedTransaction: raw })).toBe(
    from,
  )
  await expect(signTransfer(entropy, to, to, 1n, 2n, 3)).rejects.toThrow(
    "Wrong account",
  )
})

test("signs the same TON message deterministically", async () => {
  const entropy = new Uint8Array(16)
  const { tonPublic, TON } = await accounts(entropy)
  const plan = { to: TON, value: "1", timeout: 1, deploy: false, seqno: 1 }
  const first = await signTon(entropy, tonPublic, plan)
  expect(await signTon(entropy, tonPublic, plan)).toEqual(first)
  expect(
    (await signTon(entropy, tonPublic, { ...plan, value: "2" })).hash,
  ).not.toBe(first.hash)
})
