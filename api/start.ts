import { live } from "../shared/network.ts"
import { reserve, InvalidLaunch } from "./quota.ts"
import { factor } from "./factor.ts"
import { markets, checkout, startCheckout } from "./checkout.ts"
import { drizzle } from "drizzle-orm/node-postgres"
import { Pool } from "pg"
import { server } from "./server.ts"
import { verifiedOrder, settle } from "./fiat.ts"

const api = server()
const bot = process.env.TELEGRAM_BOT_TOKEN
if (bot && process.env.DATABASE_URL) {
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    max: 4,
    connectionTimeoutMillis: 5000,
  })
  const db = drizzle({ client: pool })
  api.addHook("onClose", async () => {
    await pool.end()
  })
  api.post("/api/quota", { bodyLimit: 12500 }, async (req, reply) => {
    reply.header("Cache-Control", "no-store")
    try {
      if (!(await reserve(db, bot, req.body))) return reply.code(409).send()
      return { reserved: true }
    } catch (error) {
      return reply.code(error instanceof InvalidLaunch ? 403 : 503).send()
    }
  })
} else {
  api.post("/api/quota", async (_, reply) => {
    reply.header("Cache-Control", "no-store")
    if (
      bot ||
      process.env.NEXT_PUBLIC_NETWORK === "mainnet" ||
      process.env.TELEGRAM_QUOTA_REQUIRED === "true"
    )
      return reply.code(503).send()
    return { mode: "device" }
  })
}
const master = process.env.TOTP_MASTER_KEY
if (master) {
  if (!process.env.DATABASE_URL || !/^[0-9a-f]{64}$/i.test(master))
    throw new Error("Invalid TOTP configuration")
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    max: 5,
    connectionTimeoutMillis: 5000,
  })
  const db = drizzle({ client: pool })
  const key = Buffer.from(master, "hex")
  api.addHook("onClose", async () => {
    key.fill(0)
    await pool.end()
  })
  api.post("/api/factor", { bodyLimit: 256 }, async (req, reply) => {
    reply.header("Cache-Control", "no-store")
    if (!req.headers["content-type"]?.startsWith("application/json"))
      return reply.code(415).send()
    try {
      const response = await factor(db, key, req.body)
      if (!response) return reply.code(403).send()
      return response
    } catch {
      return reply.code(503).send()
    }
  })
}
const token = live
  ? process.env.TRANSAK_PRODUCTION_ACCESS_TOKEN
  : process.env.TRANSAK_STAGING_ACCESS_TOKEN
if (token) {
  const connectionString = process.env.DATABASE_URL
  if (!connectionString || token.length < 32)
    throw new Error("Invalid checkout configuration")
  const pool = new Pool({
    connectionString,
    max: 8,
    connectionTimeoutMillis: 5000,
  })
  const db = drizzle({ client: pool })
  const key = live
    ? process.env.TRANSAK_PRODUCTION_API_KEY
    : process.env.TRANSAK_STAGING_API_KEY
  const allowed = live
    ? process.env.TRANSAK_PRODUCTION_ROUTES
    : process.env.TRANSAK_STAGING_ROUTES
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
    live ? "/webhooks/transak/production" : "/webhooks/transak/staging",
    { bodyLimit: 70000 },
    async (request, reply) => {
      const order = await verifiedOrder(request.body, token).catch(() => null)
      if (!order || (live && !order.checkoutId)) return reply.code(401).send()
      try {
        return { status: await settle(db, order) }
      } catch {
        return reply.code(409).send()
      }
    },
  )
} else api.get("/api/markets", async () => [])
await api.listen({ host: "127.0.0.1", port: 3100 })
