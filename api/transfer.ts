import { router, usdc } from "../shared/swap.ts"
import {
  createWalletClient,
  http,
  isAddress,
  isHex,
  parseTransaction,
} from "viem"
import { sepolia } from "viem/chains"
import { z } from "zod"
import { ethereum } from "./balance.ts"

const sender = createWalletClient({
  chain: sepolia,
  transport: http("https://ethereum-sepolia-rpc.publicnode.com", {
    retryCount: 0,
    timeout: 10000,
  }),
})
const request = z
  .object({
    from: z.string(),
    to: z.string(),
    value: z.string().regex(/^[1-9][0-9]{0,77}$/),
    gasPrice: z
      .string()
      .regex(/^[1-9][0-9]{0,20}$/)
      .optional(),
  })
  .strict()

export async function transfer(input: unknown) {
  if ((await ethereum.getChainId()) !== sepolia.id)
    throw new Error("Wrong network")
  if (input && typeof input === "object" && "hash" in input) {
    if (!isHex(input.hash) || input.hash.length !== 66)
      throw new Error("Invalid hash")
    const receipt = await ethereum.getTransactionReceipt({ hash: input.hash })
    return { status: receipt.status }
  }
  if (input && typeof input === "object" && "raw" in input) {
    const raw = input.raw
    if (!isHex(raw)) throw new Error("Invalid bytes")
    const tx = parseTransaction(raw)
    if (
      tx.chainId !== sepolia.id ||
      tx.type !== "legacy" ||
      !tx.to ||
      !(
        (tx.gas === 21000n && tx.value && !tx.data) ||
        (tx.gas &&
          tx.gas <= 600000n &&
          (tx.to.toLowerCase() === router.toLowerCase() ||
            tx.to.toLowerCase() === usdc.toLowerCase()) &&
          tx.data)
      )
    )
      throw new Error("Invalid transfer")
    return {
      hash: await sender.sendRawTransaction({ serializedTransaction: raw }),
    }
  }
  const { from, to, value, gasPrice } = request.parse(input)
  if (
    !isAddress(from) ||
    !isAddress(to) ||
    from.toLowerCase() === to.toLowerCase()
  )
    throw new Error("Invalid address")
  const [nonce, price, balance, code] = await Promise.all([
    ethereum.getTransactionCount({ address: from, blockTag: "pending" }),
    ethereum.getGasPrice(),
    ethereum.getBalance({ address: from, blockTag: "pending" }),
    ethereum.getCode({ address: to, blockTag: "pending" }),
  ])
  if (code) throw new Error("Contract recipient")
  const rate = gasPrice ? BigInt(gasPrice) : price
  if (balance < BigInt(value) + 21000n * rate) return { error: "funds" }
  if (rate < price || rate > price * 2n) throw new Error("Expired rate")
  await ethereum.call({
    account: from,
    to,
    value: BigInt(value),
    gasPrice: rate,
    gas: 21000n,
    nonce,
    blockTag: "pending",
  })
  return { nonce, gasPrice: rate.toString() }
}
