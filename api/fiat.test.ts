import { readFile } from "node:fs/promises"
import { CompactSign } from "jose"
import { Pool } from "pg"
import { drizzle } from "drizzle-orm/node-postgres"
import { expect, test } from "vitest"
import { verifiedOrder, settle } from "./fiat.ts"

async function signedEvent(token: string, createdAt: string) {
  const json = JSON.stringify({
    createdAt,
    eventID: "ORDER_COMPLETED",
    webhookData: {
      id: crypto.randomUUID(),
      walletAddress: "test-account",
      status: "COMPLETED",
      isBuyOrSell: "BUY",
      fiatCurrency: "KZT",
      fiatAmount: "AMOUNT",
    },
  }).replace('"AMOUNT"', "90071992547409.93")
  const data = await new CompactSign(new TextEncoder().encode(json))
    .setProtectedHeader({ alg: "HS256" })
    .sign(new TextEncoder().encode(token))
  return { data }
}

test("authenticates signed events before lossless amount conversion", async () => {
  const token = crypto.randomUUID()
  const body = await signedEvent(token, new Date().toISOString())
  expect((await verifiedOrder(body, token)).amount).toBe(9007199254740993n)
  await expect(verifiedOrder(body, crypto.randomUUID())).rejects.toThrow()
  await expect(
    verifiedOrder(await signedEvent(token, new Date(0).toISOString()), token),
  ).rejects.toThrow()
})

test.runIf(process.env.TEST_DATABASE_URL)(
  "serializes concurrent deliveries and reverses a payment",
  async () => {
    const schema = "test_" + crypto.randomUUID().replaceAll("-", "")
    const pool = new Pool({
      connectionString: process.env.TEST_DATABASE_URL,
      options: "-c search_path=" + schema,
    })
    const db = drizzle({ client: pool })
    try {
      await pool.query("CREATE SCHEMA " + schema)
      await pool.query(await readFile("migrations/001_fiat.sql", "utf8"))
      await pool.query(await readFile("migrations/002_checkout.sql", "utf8"))
      const token = crypto.randomUUID()
      const order = await verifiedOrder(
        await signedEvent(token, new Date().toISOString()),
        token,
      )
      await pool.query(
        "INSERT INTO fiat_orders(id,direction,currency,amount,wallet) VALUES($1,$2,$3,$4,$5)",
        [
          order.id,
          order.direction,
          order.currency,
          order.amount.toString(),
          order.wallet,
        ],
      )
      await expect(settle(db, { ...order, amount: 1n })).rejects.toThrow()
      const results = await Promise.all([settle(db, order), settle(db, order)])
      expect(results.sort()).toEqual(["accepted", "duplicate"])
      expect(
        (await pool.query("SELECT count(*),sum(delta) FROM fiat_entries")).rows,
      ).toEqual([{ count: "2", sum: "0" }])
      await settle(db, { ...order, event: "REFUNDED" })
      expect(
        (
          await pool.query(
            "SELECT sum(delta) AS balance FROM fiat_entries GROUP BY account",
          )
        ).rows,
      ).toEqual([{ balance: "0" }, { balance: "0" }])
      const checkoutId = crypto.randomUUID()
      await pool.query(
        "INSERT INTO fiat_checkouts(id,direction,currency,wallet) VALUES($1,$2,$3,$4)",
        [checkoutId, order.direction, order.currency, order.wallet],
      )
      const next = { ...order, id: crypto.randomUUID(), checkoutId }
      await expect(
        settle(db, { ...next, wallet: "different" }),
      ).rejects.toThrow()
      expect(await settle(db, next)).toBe("accepted")
      expect(await settle(db, next)).toBe("duplicate")
      await expect(
        settle(db, { ...next, id: crypto.randomUUID() }),
      ).rejects.toThrow()
      await expect(
        pool.query("UPDATE fiat_journal SET amount=2"),
      ).rejects.toThrow()
    } finally {
      await pool.query("DROP SCHEMA IF EXISTS " + schema + " CASCADE")
      await pool.end()
    }
  },
)
