import { readFile } from "node:fs/promises"
import { randomBytes, createHmac } from "node:crypto"
import { Pool } from "pg"
import { drizzle } from "drizzle-orm/node-postgres"
import { expect, test } from "vitest"
import { otp, factor } from "./factor.ts"
test("RFC 6238 SHA-1, six digits", () => {
  expect(otp(Buffer.from("12345678901234567890"), 1)).toBe("287082")
})
test.runIf(process.env.TEST_DATABASE_URL)(
  "one release for concurrent attempts, then cooldown",
  async () => {
    const schema = "test_" + crypto.randomUUID().replaceAll("-", "")
    const pool = new Pool({
      connectionString: process.env.TEST_DATABASE_URL,
      options: "-c search_path=" + schema,
    })
    try {
      await pool.query("create schema " + schema)
      await pool.query(await readFile("migrations/003_factor.sql", "utf8"))
      const db = drizzle({ client: pool })
      const master = randomBytes(32)
      const setup = await factor(db, master, { setup: true })
      if (!setup || !("id" in setup)) throw new Error("Setup failed")
      expect(setup.secret).toMatch(/^[A-Z2-7]{32}$/)
      const id = setup.id
      const bytes = createHmac("sha256", master)
        .update("degen:testnet:totp:" + id)
        .digest()
        .subarray(0, 20)
      const step = Math.floor(Date.now() / 30000)
      const attempt = () => factor(db, master, { id, code: otp(bytes, step) })
      expect(
        (await Promise.all([attempt(), attempt()])).filter(Boolean),
      ).toHaveLength(1)
      expect(
        await factor(db, master, { id, code: otp(bytes, step + 1) }),
      ).toBeNull()
    } finally {
      await pool.query("drop schema " + schema + " cascade")
      await pool.end()
    }
  },
)
