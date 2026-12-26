import { parse } from "lossless-json"
import { z } from "zod"
function parseUnits(text: string, digits: number) {
  const [whole, fraction = ""] = text.replace(/^-/, "").split(".")
  const rounded =
    BigInt(whole + fraction.slice(0, digits).padEnd(digits, "0")) +
    (fraction.charAt(digits) >= "5" ? 1n : 0n)
  return text.startsWith("-") ? -rounded : rounded
}
const names = {
  ETH: "ethereum",
  USDC: "usd-coin",
  SOL: "solana",
  TON: "the-open-network",
}
const currency = ["kzt", "rub", "usd"]
const decimal = z.string().regex(/^-?\d{1,15}(\.\d{1,32})?$/)
export function readPrices(payload: string, now: number) {
  const rows = z
    .record(z.string(), z.record(z.string(), z.string().nullable()))
    .parse(parse(payload, undefined, { parseNumber: (v) => v }))
  return Object.entries(names).flatMap(([asset, id]) => {
    const row = rows[id]
    if (!row) return []
    const time = Number(row.last_updated_at) * 1000
    if (
      !Number.isSafeInteger(time) ||
      time < now - 300000 ||
      time > now + 30000
    )
      return []
    return currency.flatMap((fiat) => {
      const rate = decimal.safeParse(row[fiat])
      const change = decimal.safeParse(row[fiat + "_24h_change"])
      if (!rate.success || rate.data.startsWith("-")) return []
      const price = parseUnits(rate.data, 8)
      if (price <= 0n) return []
      return [
        {
          asset,
          fiat,
          price: String(price),
          change: change.success ? String(parseUnits(change.data, 2)) : null,
          time,
        },
      ]
    })
  })
}
let cached: ReturnType<typeof readPrices> = []
let expires = 0
let inflight: Promise<typeof cached> | undefined
export async function prices() {
  if (Date.now() < expires)
    return cached.filter((row) => row.time > Date.now() - 300000)
  if (inflight) return inflight
  inflight = (async () => {
    const headers = new Headers()
    if (process.env.COINGECKO_DEMO_API_KEY)
      headers.set("x-cg-demo-api-key", process.env.COINGECKO_DEMO_API_KEY)
    const response = await fetch(
      "https://api.coingecko.com/api/v3/simple/price?ids=ethereum,usd-coin,solana,the-open-network&vs_currencies=kzt,rub,usd&include_24hr_change=true&include_last_updated_at=true",
      { headers, redirect: "error", signal: AbortSignal.timeout(8000) },
    )
    if (!response.ok) throw new Error("Unavailable")
    cached = readPrices(await response.text(), Date.now())
    expires = Date.now() + 60000
    return cached
  })()
  try {
    return await inflight
  } finally {
    inflight = undefined
  }
}
