import { swap } from "./swap.ts"
import { tonTransfer } from "./ton.ts"
import { solTransfer } from "./sol.ts"
import { transfer } from "./transfer.ts"
import { history } from "./history.ts"
import { balance } from "./balance.ts"
import Fastify from "fastify"

export function server() {
  const api = Fastify({ logger: false })
  api.get("/health", async () => ({ status: "ok", environment: "testnet" }))
  for (const route of ["balance", "history"]) {
    api.post<{ Body: { asset: string; account: string } }>(
      "/api/" + route,
      { bodyLimit: 512 },
      async (request, reply) => {
        reply.header("Cache-Control", "no-store")
        const { asset, account } = request.body ?? {}
        if (
          typeof account !== "string" ||
          !["ETH", "USDC", "SOL", "TON"].includes(asset)
        )
          return reply.code(400).send()
        try {
          if (route === "history") return await history(asset, account)
          return { amount: (await balance(asset, account)).toString() }
        } catch {
          return reply.code(503).send()
        }
      },
    )
  }
  for (const [path, handler] of [
    ["transfer", transfer],
    ["sol", solTransfer],
    ["ton", tonTransfer],
    ["swap", swap],
  ] as const) {
    api.post("/api/" + path, { bodyLimit: 3000 }, async (request, reply) => {
      reply.header("Cache-Control", "no-store")
      try {
        return await handler(request.body)
      } catch {
        return reply.code(422).send()
      }
    })
  }
  return api
}
