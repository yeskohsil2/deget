import {
  getContractAddress,
  parseTransaction,
  recoverTransactionAddress,
  isHex,
  type Hex,
  type TransactionSerializedLegacy,
} from "viem"
import { z } from "zod"
import { ethereum } from "./balance.ts"
import { sender } from "./transfer.ts"
import {
  address,
  checkAbi,
  checkCall,
  checkOrder,
  details,
} from "../shared/check.ts"
import { runtime } from "../shared/check-code.ts"
import { gasPlan } from "../shared/swap.ts"

async function inspect(target: Hex, from: Hex) {
  if ((await ethereum.getCode({ address: target })) !== runtime)
    throw new Error("Unknown check")
  const [creator, amount, total, remaining, balance, used] =
    await ethereum.readContract({
      address: target,
      abi: checkAbi,
      functionName: "details",
      args: [from],
    })
  if (remaining > total) throw new Error("Invalid check")
  return details.parse({
    creator,
    amount: String(amount),
    total: String(total),
    remaining: String(remaining),
    balance: String(balance),
    used,
  })
}
export async function check(input: unknown) {
  if ((await ethereum.getChainId()) !== 11155111)
    throw new Error("Wrong network")
  const view = z
    .object({ from: address, target: address })
    .strict()
    .safeParse(input)
  if (view.success) return inspect(view.data.target, view.data.from)
  const { order, plan, raw } = z
    .object({
      order: checkOrder,
      plan: gasPlan.optional(),
      raw: z.string().optional(),
    })
    .strict()
    .parse(input)
  const { from, target, action, count, amount } = order
  const call = checkCall(order)
  if (action !== "create") {
    const info = await inspect(target, from)
    const owner = info.creator.toLowerCase() === from.toLowerCase()
    if (
      info.amount !== amount ||
      info.total !== count ||
      owner === (action === "claim")
    )
      throw new Error("Changed check")
    if (
      action === "fund" &&
      (info.remaining !== count ||
        BigInt(info.balance) >= BigInt(count) * BigInt(amount))
    )
      throw new Error("Already funded")
  }
  if (raw) {
    if (!isHex(raw) || !plan) throw new Error("Missing plan")
    const tx = parseTransaction(raw)
    if (
      tx.type !== "legacy" ||
      tx.chainId !== 11155111 ||
      tx.data?.toLowerCase() !== call.data.toLowerCase() ||
      tx.to?.toLowerCase() !== call.to?.toLowerCase() ||
      tx.value ||
      !tx.gas ||
      tx.gas > 600000n ||
      tx.gas !== BigInt(plan.gas) ||
      tx.nonce !== plan.nonce ||
      tx.gasPrice !== BigInt(plan.gasPrice) ||
      (
        await recoverTransactionAddress({
          serializedTransaction: raw as TransactionSerializedLegacy,
        })
      ).toLowerCase() !== from.toLowerCase()
    )
      throw new Error("Invalid transaction")
    return {
      hash: await sender.sendRawTransaction({
        serializedTransaction: raw as TransactionSerializedLegacy,
      }),
    }
  }
  const [nonce, price, balance] = await Promise.all([
    ethereum.getTransactionCount({ address: from, blockTag: "pending" }),
    ethereum.getGasPrice(),
    ethereum.getBalance({ address: from, blockTag: "pending" }),
  ])
  const gasPrice = plan ? BigInt(plan.gasPrice) : price
  if (
    gasPrice < price ||
    gasPrice > price * 2n ||
    (plan && plan.nonce !== nonce)
  )
    throw new Error("Expired")
  const args = { ...call, account: from, gasPrice, nonce }
  const estimate = await ethereum.estimateGas(args)
  const gas = plan ? BigInt(plan.gas) : (estimate * 12n) / 10n
  if (gas < estimate || gas > 600000n || balance < gas * gasPrice)
    throw new Error("Gas")
  const result = await ethereum.call({ ...args, gas })
  if (action === "create" && result.data !== runtime)
    throw new Error("Unexpected contract")
  if (action === "fund" && BigInt(result.data ?? "0") !== 1n)
    throw new Error("Transfer failed")
  return {
    nonce,
    gas: String(gas),
    gasPrice: String(gasPrice),
    contract:
      action === "create"
        ? getContractAddress({ from, nonce: BigInt(nonce) })
        : target,
  }
}
