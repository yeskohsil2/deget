import { createHmac, randomBytes } from "node:crypto"
import { readFile } from "node:fs/promises"
import { Pool } from "pg"
import { drizzle } from "drizzle-orm/node-postgres"
import { expect, test } from "vitest"
import { reserve, telegramId } from "./quota.ts"

const token = randomBytes(32).toString("hex")
function launch(timestamp = Math.floor(Date.now() / 1000)) {
  const params = new URLSearchParams({
    auth_date: String(timestamp),
    user: JSON.stringify({ id: 725 }),
  })
  const key = createHmac("sha256", "WebAppData").update(token).digest()
  params.set(
    "hash",
    createHmac("sha256", key)
      .update("auth_date=" + timestamp + "\nuser=" + params.get("user"))
      .digest("hex"),
  )
  return params.toString()
}
test("authenticates Telegram launch identity and freshness", () => {
  expect(telegramId(launch(), token)).toBe("725")
  expect(() => telegramId(launch(0), token)).toThrow()
  expect(() => telegramId(launch().replace("725", "726"), token)).toThrow()
  expect(() => telegramId(launch() + "&user=other", token)).toThrow()
})
test.runIf(process.env.TEST_DATABASE_URL)(
  "limits simultaneous registrations to five per Telegram ID",
  async () => {
    const schema = "test_" + crypto.randomUUID().replaceAll("-", "")
    const pool = new Pool({
      connectionString: process.env.TEST_DATABASE_URL,
      options: "-c search_path=" + schema,
    })
    try {
      await pool.query("create schema " + schema)
      await pool.query(await readFile("migrations/004_wallet.sql", "utf8"))
      const db = drizzle({ client: pool })
      const items = Array.from({ length: 8 }, () => ({
        wallet: "0x" + randomBytes(32).toString("hex"),
        data: launch(),
      }))
      const results = await Promise.all(
        items.map((item) => reserve(db, token, item)),
      )
      expect(results.filter(Boolean)).toHaveLength(5)
      expect(await reserve(db, token, items[results.indexOf(true)])).toBe(true)
    } finally {
      await pool.query("drop schema " + schema + " cascade")
      await pool.end()
    }
  },
)
