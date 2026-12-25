import { drizzle } from "drizzle-orm/node-postgres"
import { Pool } from "pg"
import { server } from "./server.ts"
import { verifiedOrder, settle } from "./fiat.ts"

const api = server()
const token = process.env.TRANSAK_STAGING_ACCESS_TOKEN
if (token) {
  const connectionString = process.env.DATABASE_URL
  if (!connectionString || token.length < 32)
    throw new Error("Invalid staging configuration")
  const pool = new Pool({
    connectionString,
    max: 8,
    connectionTimeoutMillis: 5000,
  })
  const db = drizzle({ client: pool })
  api.addHook("onClose", async () => {
    await pool.end()
  })
  api.post(
    "/webhooks/transak/staging",
    { bodyLimit: 70000 },
    async (request, reply) => {
      const order = await verifiedOrder(request.body, token).catch(() => null)
      if (!order) return reply.code(401).send()
      try {
        return { status: await settle(db, order) }
      } catch {
        return reply.code(409).send()
      }
    },
  )
}
await api.listen({ host: "127.0.0.1", port: 3100 })
