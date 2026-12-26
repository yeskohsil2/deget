import { live, tonApi } from "../shared/network.ts"
import { Address } from "@ton/core"
import { z } from "zod"

const base = tonApi
async function query(
  endpoint: string,
  body?: Record<string, string | boolean>,
) {
  const response = await fetch(base + endpoint, {
    method: body ? "POST" : "GET",
    headers: { "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(12000),
  })
  if (!response.ok) throw new Error("TON unavailable")
  return response.json() as Promise<unknown>
}

const units = z.string().regex(/^\d+$/)
const outcome = z.object({ description: z.object({ aborted: z.boolean() }) })
const execution = outcome.extend({
  total_fees: units,
  out_msgs: z.array(
    z.object({ destination: z.string(), value: units, fwd_fee: units }),
  ),
})
const trace = z.object({
  trace: z.object({ tx_hash: z.string() }),
  is_incomplete: z.literal(false),
  transactions: z.record(z.string(), execution),
})

export async function tonTransfer(input: unknown) {
  if (!input || typeof input !== "object") throw new Error("Invalid request")
  if ("raw" in input) {
    const boc = z.string().max(2400).parse(input.raw)
    const data = await query("v2/sendBocReturnHash", { boc })
    return z
      .object({ ok: z.literal(true), result: z.object({ hash: z.string() }) })
      .parse(data).result
  }
  if ("hash" in input) {
    const hash = z.string().length(44).parse(input.hash)
    const data = await query(
      "v3/transactionsByMessage?direction=in&msg_hash=" +
        encodeURIComponent(hash),
    )
    const [tx] = z
      .object({ transactions: z.array(outcome) })
      .parse(data).transactions
    return {
      status: !tx ? "pending" : tx.description.aborted ? "reverted" : "success",
    }
  }
  if ("boc" in input) {
    const request = z
      .object({ boc: z.string().max(2400), to: z.string(), value: units })
      .parse(input)
    const simulation = trace.parse(
      await query("emulate/v1/emulateTrace", {
        boc: request.boc,
        ignore_chksig: true,
      }),
    )
    const tx = simulation.transactions[simulation.trace.tx_hash]
    const [out] = tx.out_msgs
    if (
      tx.description.aborted ||
      tx.out_msgs.length !== 1 ||
      !Address.parse(out.destination).equals(Address.parse(request.to)) ||
      out.value !== request.value
    )
      throw new Error("Simulation failed")
    return { fee: (BigInt(tx.total_fees) + BigInt(out.fwd_fee)).toString() }
  }
  const { from } = z.object({ from: z.string() }).parse(input)
  if (Address.parseFriendly(from).isTestOnly === live)
    throw new Error("Wrong network")
  const info = await query(
    "v2/getWalletInformation?address=" + encodeURIComponent(from),
  )
  const wallet = z
    .object({
      ok: z.literal(true),
      result: z.object({
        seqno: z.number().int().optional(),
        account_state: z.enum(["active", "uninitialized", "uninit"]),
        wallet_type: z.string().optional(),
        balance: units,
      }),
    })
    .parse(info).result
  if (
    wallet.account_state === "active" &&
    (wallet.wallet_type !== "wallet v4 r2" || wallet.seqno === undefined)
  )
    throw new Error("Unsupported wallet")
  return {
    deploy: wallet.account_state !== "active",
    seqno: wallet.seqno ?? 0,
    balance: wallet.balance,
  }
}
