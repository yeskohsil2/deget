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
  if (asset === "ETH" && isAddress(account)) {
    const response = await fetch(
      "https://eth-sepolia.blockscout.com/api/v2/addresses/" +
        account +
        "/transactions",
      { signal },
    )
    if (!response.ok) throw new Error("Index unavailable")
    const result = z
      .object({
        items: z.array(z.object({ hash: z.string(), timestamp: z.string() })),
      })
      .parse(await response.json())
    return result.items
      .slice(0, 10)
      .map((tx) => ({
        id: tx.hash,
        time: new Date(tx.timestamp).toISOString(),
      }))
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
