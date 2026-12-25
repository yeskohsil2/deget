import { check } from "./check.ts"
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
    api.post<{ Body: { asset: string; account: string; cursor?: string } }>(
      "/api/" + route,
      { bodyLimit: route === "history" ? 3000 : 512 },
      async (request, reply) => {
        reply.header("Cache-Control", "no-store")
        const { asset, account } = request.body ?? {}
        if (
          typeof account !== "string" ||
          !["ETH", "USDC", "SOL", "TON"].includes(asset)
        )
          return reply.code(400).send()
        try {
          if (route === "history") {
            const cursor = request.body.cursor
            if (
              cursor !== undefined &&
              (typeof cursor !== "string" || cursor.length > 2048)
            )
              return reply.code(400).send()
            const page = await history(asset, account, cursor)
            if (page.next) reply.header("x-next", page.next)
            return page.items
          }
          return { amount: (await balance(asset, account)).toString() }
        } catch {
          return reply.code(503).send()
        }
      },
    )
  }
  for (const [path, handler] of [
    ["transfer", transfer],
    ["check", check],
    ["sol", solTransfer],
    ["ton", tonTransfer],
    ["swap", swap],
  ] as const) {
    api.post(
      "/api/" + path,
      { bodyLimit: path === "check" ? 6000 : 3000 },
      async (request, reply) => {
        reply.header("Cache-Control", "no-store")
        try {
          return await handler(request.body)
        } catch {
          return reply.code(422).send()
        }
      },
    )
  }
  return api
}
