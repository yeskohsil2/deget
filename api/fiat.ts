import { compactVerify } from "jose"
import { parse } from "lossless-json"
import { z } from "zod"
import { sql } from "drizzle-orm"
import type { NodePgDatabase } from "drizzle-orm/node-postgres"

const claims = z.object({
  createdAt: z.string(),
  eventID: z.string(),
  webhookData: z.object({
    id: z.uuid(),
    partnerOrderId: z.uuid().optional(),
    network: z.string().optional(),
    cryptoCurrency: z.string().optional(),
    walletAddress: z.string().max(128).optional(),
    fromWalletAddress: z.string().max(128).optional(),
    status: z.enum(["COMPLETED", "REFUNDED", "FAILED"]),
    isBuyOrSell: z.enum(["BUY", "SELL"]),
    fiatCurrency: z.enum(["KZT", "RUB"]),
    fiatAmount: z.string().regex(/^[0-9]{1,17}(\.[0-9]{1,2})?$/),
  }),
})

export async function verifiedOrder(body: unknown, token: string) {
  const { data } = z.object({ data: z.string().max(65536) }).parse(body)
  const { payload, protectedHeader } = await compactVerify(
    data,
    new TextEncoder().encode(token),
    { algorithms: ["HS256"] },
  )
  if (protectedHeader.b64 === false) throw new Error("Invalid encoding")
  const event = claims.parse(
    parse(new TextDecoder().decode(payload), undefined, {
      parseNumber: (value) => value,
    }),
  )
  const time = Date.parse(event.createdAt)
  const order = event.webhookData
  if (
    !Number.isFinite(time) ||
    Math.abs(Date.now() - time) > 300000 ||
    event.eventID !== "ORDER_" + order.status
  )
    throw new Error("Invalid event")
  const wallet =
    order.isBuyOrSell === "SELL" ? order.fromWalletAddress : order.walletAddress
  if (
    !wallet ||
    (order.partnerOrderId &&
      (order.network !== "ethereum" || order.cryptoCurrency !== "ETH"))
  )
    throw new Error("Mismatched asset")
  const [whole, fraction = ""] = order.fiatAmount.split(".")
  const amount = BigInt(whole) * 100n + BigInt(fraction.padEnd(2, "0"))
  if (amount <= 0n || amount > 9223372036854775807n)
    throw new Error("Invalid amount")
  return {
    id: order.id,
    amount,
    currency: order.fiatCurrency,
    wallet,
    checkoutId: order.partnerOrderId,
    direction: order.isBuyOrSell,
    event: order.status,
  }
}

export async function settle(
  db: NodePgDatabase,
  order: Awaited<ReturnType<typeof verifiedOrder>>,
) {
  const { id, amount, currency, wallet, direction, event } = order
  return db.transaction(async (tx) => {
    if (order.checkoutId) {
      const checkout =
        await tx.execute(sql`SELECT order_id FROM fiat_checkouts WHERE id=${order.checkoutId} AND currency=${currency}
        AND direction=${direction} AND lower(wallet)=lower(${wallet}) FOR UPDATE`)
      if (
        !checkout.rows.length ||
        (checkout.rows[0].order_id && checkout.rows[0].order_id !== id)
      )
        throw new Error("Unknown checkout")
      if (checkout.rows[0].order_id === null) {
        await tx.execute(
          sql`INSERT INTO fiat_orders(id,currency,direction,wallet,amount) VALUES(${id},${currency},${direction},${wallet},${amount.toString()})`,
        )
        await tx.execute(
          sql`UPDATE fiat_checkouts SET order_id=${id} WHERE id=${order.checkoutId}`,
        )
      }
    }
    const { rows } =
      await tx.execute(sql`SELECT state FROM fiat_orders WHERE id=${id} AND amount=${amount.toString()}
      AND currency=${currency} AND direction=${direction} AND wallet=${wallet} FOR UPDATE`)
    if (!rows.length) throw new Error("Unmatched order")
    const state = rows[0].state
    const receipt =
      await tx.execute(sql`INSERT INTO fiat_events(order_id,event) VALUES(${id},${event})
      ON CONFLICT DO NOTHING RETURNING order_id`)
    if (!receipt.rows.length) return "duplicate"
    if (
      state !== "OPEN" &&
      !(event === "REFUNDED" && (state === "COMPLETED" || state === "FAILED"))
    )
      throw new Error("Invalid transition")
    if (
      event === "COMPLETED" ||
      (state === "COMPLETED" && event === "REFUNDED")
    ) {
      const inbound = (direction === "BUY") === (event === "COMPLETED")
      await tx.execute(sql`INSERT INTO fiat_journal(order_id,event,currency,amount,debit,credit)
        VALUES(${id},${event},${currency},${amount.toString()},${inbound ? "PROVIDER" : "CUSTOMER"},${inbound ? "CUSTOMER" : "PROVIDER"})`)
    }
    await tx.execute(sql`UPDATE fiat_orders SET state=${event} WHERE id=${id}`)
    return "accepted"
  })
}
