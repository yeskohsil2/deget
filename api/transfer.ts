import { router, usdc, tokenTransfer, tokenAbi } from "../shared/swap.ts"
import {
  createWalletClient,
  TransactionReceiptNotFoundError,
  http,
  isAddress,
  isHex,
  parseTransaction,
} from "viem"
import { chain, rpc } from "./balance.ts"
import { z } from "zod"
import { ethereum } from "./balance.ts"

export const sender = createWalletClient({
  chain,
  transport: http(rpc, {
    retryCount: 0,
    timeout: 10000,
  }),
})
const request = z
  .object({
    from: z.string(),
    asset: z.enum(["USDC", "ETH"]).default("ETH"),
    gas: z
      .string()
      .regex(/^[1-9]\d{0,5}$/)
      .optional(),
    to: z.string(),
    value: z.string().regex(/^[1-9][0-9]{0,77}$/),
    gasPrice: z
      .string()
      .regex(/^[1-9][0-9]{0,20}$/)
      .optional(),
  })
  .strict()

export async function transfer(input: unknown) {
  if ((await ethereum.getChainId()) !== chain.id)
    throw new Error("Wrong network")
  if (input && typeof input === "object" && "hash" in input) {
    if (!isHex(input.hash) || input.hash.length !== 66)
      throw new Error("Invalid hash")
    try {
      const receipt = await ethereum.getTransactionReceipt({ hash: input.hash })
      return { status: receipt.status }
    } catch (error) {
      if (error instanceof TransactionReceiptNotFoundError)
        return { status: "pending" }
      throw error
    }
  }
  if (input && typeof input === "object" && "raw" in input) {
    const raw = input.raw
    if (!isHex(raw)) throw new Error("Invalid bytes")
    const tx = parseTransaction(raw)
    if (
      tx.chainId !== chain.id ||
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
  const { from, to, value, gasPrice, asset, gas } = request.parse(input)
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
  if (rate < price || rate > price * 2n) throw new Error("Expired rate")
  const amount = BigInt(value)
  if (asset === "USDC") {
    const held = await ethereum.readContract({
      address: usdc,
      abi: tokenAbi,
      functionName: "balanceOf",
      args: [from],
    })
    if (held < amount) return { error: "funds" }
  }
  const call =
    asset === "USDC" ? tokenTransfer(to, amount) : { to, value: amount }
  const limit =
    asset === "ETH"
      ? 21000n
      : gas
        ? BigInt(gas)
        : ((await ethereum.estimateGas({
            account: from,
            ...call,
            gasPrice: rate,
          })) *
            12n) /
          10n
  if (limit > 250000n) throw new Error("Gas limit")
  if (balance < call.value + limit * rate) return { error: "funds" }
  const result = await ethereum.call({
    account: from,
    ...call,
    gasPrice: rate,
    gas: limit,
    nonce,
    blockTag: "pending",
  })
  if (asset === "USDC" && (!result.data || BigInt(result.data) !== 1n))
    throw new Error("Token transfer rejected")
  return { nonce, gasPrice: rate.toString(), gas: limit.toString() }
}
