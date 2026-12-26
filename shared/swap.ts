import { live } from "./network.ts"
import { encodeFunctionData, isAddress, parseAbi, type Hex } from "viem"
import { z } from "zod"

export const router = live
  ? "0x68b3465833fb72A70ecDF485E0e4C7bD8665Fc45"
  : "0x3bFA4769FB09eefC5a80d6E87c3B9C650f7Ae48E"
export const usdc = live
  ? "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48"
  : "0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238"
export const weth = live
  ? "0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2"
  : "0xfff9976782d46cc05630d1f6ebab18b2324d6b14"
export const pools = [100, 500, 3000, 10000] as const
export const tokenAbi = parseAbi([
  "function transfer(address recipient,uint256 amount) returns (bool)",
  "function approve(address spender,uint256 amount) returns (bool)",
  "function allowance(address owner,address spender) view returns (uint256)",
  "function balanceOf(address account) view returns (uint256)",
])
const abi = parseAbi([
  "function multicall(uint256 deadline,bytes[] data) payable returns (bytes[])",
  "function exactInputSingle((address tokenIn,address tokenOut,uint24 fee,address recipient,uint256 amountIn,uint256 amountOutMinimum,uint160 sqrtPriceLimitX96) params) payable returns (uint256)",
  "function unwrapWETH9(uint256 amountMinimum,address recipient) payable",
])
const units = z.string().regex(/^[1-9]\d{0,38}$/)
export const intent = z.object({
  from: z.string().refine((value) => isAddress(value)),
  reverse: z.boolean(),
  amount: units,
})
export const quote = intent.extend({
  pool: z.union(pools.map((value) => z.literal(value))),
  out: units,
  deadline: z.number().int().positive(),
  action: z.enum(["approve", "swap"]),
})
export const gasPlan = z.object({
  gas: units,
  gasPrice: units,
  nonce: z.number().int().nonnegative(),
})
export type Quote = z.infer<typeof quote>
export type GasPlan = z.infer<typeof gasPlan>

export function minimum(out: string) {
  return (BigInt(out) * 995n) / 1000n
}

export function swapCall(order: Quote): { to: Hex; value: bigint; data: Hex } {
  const { from, reverse, action, pool, amount, deadline } = order
  if (!isAddress(from)) throw new Error("Invalid recipient")
  const amountIn = BigInt(amount)
  if (action === "approve") {
    if (!reverse) throw new Error("Unexpected approval")
    return {
      to: usdc,
      value: 0n,
      data: encodeFunctionData({
        abi: tokenAbi,
        functionName: "approve",
        args: [router, amountIn],
      }),
    }
  }
  const amountOutMinimum = minimum(order.out)
  if (!amountOutMinimum) throw new Error("Insufficient output")
  const calls = [
    encodeFunctionData({
      abi,
      functionName: "exactInputSingle",
      args: [
        {
          tokenIn: reverse ? usdc : weth,
          tokenOut: reverse ? weth : usdc,
          fee: pool,
          recipient: reverse ? router : from,
          amountIn,
          amountOutMinimum,
          sqrtPriceLimitX96: 0n,
        },
      ],
    }),
  ]
  if (reverse)
    calls.push(
      encodeFunctionData({
        abi,
        functionName: "unwrapWETH9",
        args: [amountOutMinimum, from],
      }),
    )
  return {
    to: router,
    value: reverse ? 0n : amountIn,
    data: encodeFunctionData({
      abi,
      functionName: "multicall",
      args: [BigInt(deadline), calls],
    }),
  }
}

export function tokenTransfer(to: Hex, value: bigint) {
  return {
    to: usdc,
    value: 0n,
    data: encodeFunctionData({
      abi: tokenAbi,
      functionName: "transfer",
      args: [to, value],
    }),
  } as const
}
