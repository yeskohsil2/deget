import { chainId, environment, live, tonApi } from "../shared/network.ts"
import { usdc } from "../shared/swap.ts"
import { address, signature } from "@solana/kit"
import { Address } from "@ton/core"
import { isAddress } from "viem"
import { z } from "zod"
import { solana } from "./balance.ts"

export async function history(asset: string, account: string, cursor?: string) {
  const signal = AbortSignal.timeout(10000)
  if (asset === "SOL") {
    const items = await solana
      .getSignaturesForAddress(address(account), {
        limit: 5,
        ...(cursor ? { before: signature(cursor) } : {}),
        commitment: "finalized",
      })
      .send({ abortSignal: signal })
    const transfers = await Promise.all(
      items.map(async (tx) => {
        const base = {
          id: tx.signature,
          time:
            tx.blockTime === null
              ? null
              : new Date(Number(tx.blockTime) * 1000).toISOString(),
          status: tx.err === null,
        }
        const result = await solana
          .getTransaction(tx.signature, {
            encoding: "jsonParsed",
            commitment: "finalized",
            maxSupportedTransactionVersion: 1,
          })
          .send({ abortSignal: signal })
        if (!result) throw new Error("Missing transaction")
        const legs = result.transaction.message.instructions.flatMap(
          (instruction) => {
            const transfer = z
              .object({
                program: z.literal("system"),
                parsed: z.object({
                  type: z.literal("transfer"),
                  info: z.object({
                    source: z.string(),
                    destination: z.string(),
                    lamports: z.union([
                      z.bigint(),
                      z.number().int().nonnegative(),
                    ]),
                  }),
                }),
              })
              .safeParse(instruction)
            if (!transfer.success) return []
            const { source, destination, lamports } = transfer.data.parsed.info
            if (source !== account && destination !== account) return []
            return [
              {
                ...base,
                amount: String(lamports),
                peer: source === account ? destination : source,
                direction:
                  source === destination
                    ? "self"
                    : source === account
                      ? "out"
                      : "in",
              },
            ]
          },
        )
        return legs.length ? legs : [base]
      }),
    )
    return {
      items: transfers.flat(),
      next: items.length === 5 ? items.at(-1)?.signature : undefined,
    }
  }
  if ((asset === "ETH" || asset === "USDC") && isAddress(account)) {
    const path =
      asset === "ETH" ? "transactions?limit=10" : "erc20-transfers?limit=100"
    const response = await fetch(
      "https://api.routescan.io/v2/network/" +
        environment +
        "/evm/" +
        chainId +
        "/address/" +
        account +
        "/" +
        path +
        (cursor ? "&next=" + encodeURIComponent(cursor) : ""),
      { signal },
    )
    if (!response.ok) throw new Error("Index unavailable")
    const sender = account.toLowerCase()
    const row = z.object({
      chainId: z.literal(String(chainId)),
      timestamp: z.string(),
      from: z.string(),
      to: z.string().nullable(),
    })
    const hash = z.string().regex(/^0x[a-fA-F0-9]{64}$/)
    const amount = z.string().regex(/^\d+$/)
    const payload: unknown = await response.json()
    const next = z
      .object({
        link: z
          .object({
            nextToken: z
              .string()
              .regex(/^[a-zA-Z0-9_=-]{1,2048}$/)
              .nullish(),
          })
          .nullish(),
      })
      .parse(payload).link?.nextToken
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

    return {
      next,
      items: rows.map((item) => {
        const outgoing = item.from.toLowerCase() === sender
        const incoming = item.to?.toLowerCase() === sender
        if (!outgoing && !incoming) throw new Error("Wrong address")
        return {
          id: "id" in item ? item.id : item.txHash,
          time: new Date(item.timestamp).toISOString(),
          peer: outgoing ? (item.to ?? undefined) : item.from,
          status: "status" in item ? item.status : true,
          amount: "amount" in item ? item.amount : item.value,
          direction: outgoing ? (incoming ? "self" : "out") : "in",
        }
      }),
    }
  }
  if (asset === "TON" && Address.parseFriendly(account).isTestOnly !== live) {
    const query = new URLSearchParams({ limit: "11", address: account })
    if (cursor) {
      const [lt, hash] = cursor.split(":")
      query.set("lt", z.string().regex(/^\d+$/).parse(lt))
      query.set(
        "hash",
        z
          .string()
          .regex(/^[a-f0-9]{64}$/)
          .parse(hash),
      )
    }
    const response = await fetch(tonApi + "v2/getTransactions?" + query, {
      signal,
    })
    if (!response.ok) throw new Error("Index unavailable")
    const message = z.object({
      source: z.string().nullish(),
      destination: z.string().nullish(),
      value: z.string().regex(/^\d+$/),
    })
    const rows = z
      .object({
        ok: z.literal(true),
        result: z.array(
          z.object({
            transaction_id: z.object({
              hash: z.string(),
              lt: z.string().regex(/^\d+$/),
            }),
            utime: z.number().int(),
            in_msg: message.nullish(),
            out_msgs: z.array(message),
          }),
        ),
      })
      .parse(await response.json()).result
    const tail = rows.at(10)?.transaction_id
    return {
      next: tail
        ? tail.lt + ":" + Buffer.from(tail.hash, "base64").toString("hex")
        : undefined,
      items: rows.slice(0, 10).flatMap((tx) => {
        const base = {
          id: Buffer.from(tx.transaction_id.hash, "base64").toString("hex"),
          time: new Date(tx.utime * 1000).toISOString(),
        }
        const legs = [
          ...(tx.in_msg?.source
            ? [
                {
                  ...base,
                  peer: tx.in_msg.source,
                  direction: "in",
                  amount: tx.in_msg.value,
                },
              ]
            : []),
          ...tx.out_msgs
            .filter((m) => m.destination)
            .map((m) => ({
              ...base,
              peer: m.destination,
              direction: "out",
              amount: m.value,
            })),
        ]
        return legs.length ? legs : [base]
      }),
    }
  }
  throw new Error("Invalid network")
}
