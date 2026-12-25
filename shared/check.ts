import {
  encodeDeployData,
  encodeFunctionData,
  isAddress,
  parseAbi,
  type Hex,
} from "viem"
import { z } from "zod"
import { creation } from "./check-code.ts"
import { tokenTransfer } from "./swap.ts"
export const address = z
  .string()
  .refine((a) => isAddress(a))
  .transform((a) => a as Hex)
const units = z
  .string()
  .regex(/^[1-9][0-9]{0,12}$/)
  .refine((v) => BigInt(v) <= 1000000000000n)
const count = z
  .string()
  .regex(/^[1-9][0-9]{0,3}$/)
  .refine((v) => BigInt(v) <= 1000n)
export const checkOrder = z.object({
  action: z.enum(["create", "fund", "claim", "close"]),
  from: address,
  target: address,
  amount: units,
  count,
})
export type CheckOrder = z.infer<typeof checkOrder>
export const details = z.object({
  creator: address,
  amount: units,
  total: count,
  remaining: z.string().regex(/^\d{1,4}$/),
  balance: z.string().regex(/^\d{1,78}$/),
  used: z.boolean(),
})
export type Details = z.infer<typeof details>
export const checkAbi = parseAbi([
  "constructor(uint256 units,uint256 count)",
  "function details(address user) view returns (address,uint256,uint256,uint256,uint256,bool)",
  "function claim()",
  "function close()",
])
export function checkCall({ action, target, amount, count }: CheckOrder): {
  to?: Hex
  data: Hex
  value: bigint
} {
  if (action === "create")
    return {
      value: 0n,
      data: encodeDeployData({
        abi: checkAbi,
        bytecode: creation,
        args: [BigInt(amount), BigInt(count)],
      }),
    }
  if (action === "fund")
    return tokenTransfer(target, BigInt(amount) * BigInt(count))
  return {
    to: target,
    value: 0n,
    data: encodeFunctionData({ abi: checkAbi, functionName: action }),
  }
}
