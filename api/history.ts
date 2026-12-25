import { usdc } from "../shared/swap.ts"
import { address } from "@solana/kit"
import { Address } from "@ton/core"
import { isAddress } from "viem"
import { z } from "zod"
import { solana } from "./balance.ts"

export async function history(asset: string, account: string) {
  const signal = AbortSignal.timeout(10000)
  if (asset === "SOL") {
    const items = await solana
      .getSignaturesForAddress(address(account), {
        limit: 10,
        commitment: "finalized",
      })
      .send({ abortSignal: signal })
    return items.map((tx) => ({
      id: tx.signature,
      time:
        tx.blockTime === null
          ? null
          : new Date(Number(tx.blockTime) * 1000).toISOString(),
    }))
  }
  if ((asset === "ETH" || asset === "USDC") && isAddress(account)) {
    const path =
      asset === "ETH" ? "transactions?limit=10" : "erc20-transfers?limit=100"
    const response = await fetch(
      "https://api.routescan.io/v2/network/testnet/evm/11155111/address/" +
        account +
        "/" +
        path,
      { signal },
    )
    if (!response.ok) throw new Error("Index unavailable")
    const sender = account.toLowerCase()
    const row = z.object({
      chainId: z.literal("11155111"),
      timestamp: z.string(),
      from: z.string(),
      to: z.string().nullable(),
    })
    const hash = z.string().regex(/^0x[a-fA-F0-9]{64}$/)
    const amount = z.string().regex(/^\d+$/)
    const payload: unknown = await response.json()
    const rows =
      asset === "ETH"
        ? z
            .object({
              items: z.array(
                row.extend({ id: hash, value: amount, status: z.boolean() }),
              ),
            })
            .parse(payload).items
        : z
            .object({
              items: z.array(
                row.extend({ txHash: hash, tokenAddress: z.string(), amount }),
              ),
            })
            .parse(payload)
            .items.filter(
              (item) => item.tokenAddress.toLowerCase() === usdc.toLowerCase(),
            )
            .slice(0, 10)
    return rows.map((item) => {
      const outgoing = item.from.toLowerCase() === sender
      const incoming = item.to?.toLowerCase() === sender
      if (!outgoing && !incoming) throw new Error("Wrong address")
      return {
        id: "id" in item ? item.id : item.txHash,
        time: new Date(item.timestamp).toISOString(),
        status: "status" in item ? item.status : true,
        amount: "amount" in item ? item.amount : item.value,
        direction: outgoing ? (incoming ? "self" : "out") : "in",
      }
    })
  }
  if (asset === "TON" && Address.parseFriendly(account).isTestOnly) {
    const response = await fetch(
      "https://testnet.toncenter.com/api/v2/getTransactions?limit=10&address=" +
        encodeURIComponent(account),
      { signal },
    )
    if (!response.ok) throw new Error("Index unavailable")
    const data = z
      .object({
        ok: z.literal(true),
        result: z.array(
          z.object({
            transaction_id: z.object({ hash: z.string() }),
            utime: z.number().int(),
          }),
        ),
      })
      .parse(await response.json())
    return data.result.map((tx) => ({
      id: tx.transaction_id.hash,
      time: new Date(tx.utime * 1000).toISOString(),
    }))
  }
  throw new Error("Invalid network")
}
