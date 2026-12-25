import { expect, test } from "vitest"
import { server } from "./server.ts"

test("serves testnet status", async () => {
  const api = server()
  const result = await api.inject({ method: "GET", url: "/health" })
  expect(result.statusCode).toBe(200)
  expect(result.json()).toEqual({ status: "ok", environment: "testnet" })
  await api.close()
})
