import { markets, checkout, startCheckout } from "./checkout.ts"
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
  const key = process.env.TRANSAK_STAGING_API_KEY
  const allowed = process.env.TRANSAK_STAGING_ROUTES
  const origin = process.env.CHECKOUT_ORIGIN
  const edge = process.env.CHECKOUT_EDGE_SECRET
  if (key && allowed && origin && edge) {
    if (
      edge.length < 32 ||
      !origin.startsWith("https://") ||
      new URL(origin).origin !== origin
    )
      throw new Error("Unsafe checkout configuration")
    api.get("/api/markets", async (request, reply) => {
      reply.header("Cache-Control", "no-store")
      if (request.headers["x-deget-edge"] !== edge) return []
      try {
        return await markets(key, allowed)
      } catch {
        return reply.code(503).send()
      }
    })
    api.post("/api/checkout", { bodyLimit: 1024 }, async (request, reply) => {
      reply.header("Cache-Control", "no-store")
      const ip = request.headers["x-real-ip"]
      if (
        request.headers.origin !== origin ||
        request.headers["x-deget-edge"] !== edge ||
        typeof ip !== "string"
      )
        return reply.code(403).send()
      const fields = checkout.safeParse(request.body)
      if (!fields.success) return reply.code(400).send()
      try {
        const url = await startCheckout(
          db,
          fields.data,
          { key, token, origin, allowed },
          ip,
        )
        return { url }
      } catch {
        return reply.code(409).send()
      }
    })
  } else api.get("/api/markets", async () => [])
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
} else api.get("/api/markets", async () => [])
await api.listen({ host: "127.0.0.1", port: 3100 })
