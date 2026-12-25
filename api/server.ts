import Fastify from "fastify"

export function server() {
  const api = Fastify({logger:false})
  api.get("/health", async () => ({status:"ok",environment:"testnet"}))
  return api
}
