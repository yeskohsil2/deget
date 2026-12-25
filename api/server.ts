import { balance } from "./balance.ts"
import Fastify from "fastify"

export function server() {
  const api = Fastify({logger:false})
  api.get("/health", async () => ({status:"ok",environment:"testnet"}))
  api.post<{Body:{asset:string,account:string}}>("/api/balance",{bodyLimit:512},async (request,reply)=>{
    reply.header("Cache-Control","no-store")
    const {asset,account}=request.body??{}
    if(typeof account!=="string" || !["ETH","SOL","TON"].includes(asset)) return reply.code(400).send()
    try {
      return {amount:(await balance(asset,account)).toString()}
    } catch {
      return reply.code(503).send()
    }
  })
  return api
}
