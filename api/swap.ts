import { live, chainId } from "../shared/network.ts"
import { isAddress, parseAbi } from "viem"
import { z } from "zod"
import { ethereum } from "./balance.ts"
import {
  gasPlan,
  intent,
  pools,
  quote,
  router,
  swapCall,
  tokenAbi,
  usdc,
  weth,
} from "../shared/swap.ts"

const abi = parseAbi([
  "function quoteExactInputSingle((address tokenIn,address tokenOut,uint256 amountIn,uint24 fee,uint160 sqrtPriceLimitX96) params) returns (uint256,uint160,uint32,uint256)",
])

export async function swap(input: unknown) {
  if ((await ethereum.getChainId()) !== chainId)
    throw new Error("Wrong network")
  if (input && typeof input === "object" && "order" in input) {
    const { order, plan } = z
      .object({ order: quote, plan: gasPlan.optional() })
      .parse(input)
    const account = order.from
    const ttl = order.deadline - Math.floor(Date.now() / 1000)
    if (!isAddress(account) || ttl < 10 || ttl > 120) throw new Error("Expired")
    const call = { account, ...swapCall(order) }
    const [nonce, price] = await Promise.all([
      ethereum.getTransactionCount({ address: account, blockTag: "pending" }),
      ethereum.getGasPrice(),
    ])
    const gasPrice = plan ? BigInt(plan.gasPrice) : price
    const gas = plan
      ? BigInt(plan.gas)
      : ((await ethereum.estimateGas({ ...call, gasPrice })) * 12n) / 10n
    if (
      gas > 600000n ||
      gasPrice < price ||
      gasPrice > price * 2n ||
      (plan && plan.nonce !== nonce)
    )
      throw new Error("Stale")
    if (
      (await ethereum.getBalance({ address: account, blockTag: "pending" })) <
      call.value + gas * gasPrice
    )
      throw new Error("Insufficient ETH")
    await ethereum.call({ ...call, gasPrice, gas, nonce, blockTag: "pending" })
    return { nonce, gasPrice: gasPrice.toString(), gas: gas.toString() }
  }
  const fields = intent.parse(input)
  const { from, reverse, amount } = fields
  if (!isAddress(from)) throw new Error("Invalid account")
  const amountIn = BigInt(amount)
  const prices = await Promise.allSettled(
    pools.map(async (fee) => {
      const { result } = await ethereum.simulateContract({
        address: live
          ? "0x61fFE014bA17989E743c5F6cB21bF9697530B21e"
          : "0xEd1f6473345F45b75F8179591dd5bA1888cf2FB3",
        abi,
        functionName: "quoteExactInputSingle",
        args: [
          {
            tokenIn: reverse ? usdc : weth,
            tokenOut: reverse ? weth : usdc,
            amountIn,
            fee,
            sqrtPriceLimitX96: 0n,
          },
        ],
      })
      return { pool: fee, out: result[0] }
    }),
  )
  const [best] = prices
    .flatMap((p) =>
      p.status === "fulfilled" && p.value.out > 1n ? [p.value] : [],
    )
    .sort((a, b) => (a.out > b.out ? -1 : a.out === b.out ? 0 : 1))
  if (!best) throw new Error("No liquidity")
  const approval =
    reverse &&
    (await ethereum.readContract({
      address: usdc,
      abi: tokenAbi,
      functionName: "allowance",
      args: [from, router],
    })) < amountIn
  return {
    ...fields,
    pool: best.pool,
    out: best.out.toString(),
    deadline: Math.floor(Date.now() / 1000) + 120,
    action: approval ? "approve" : "swap",
  }
}
