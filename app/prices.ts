import { z } from "zod"
import { formatUnits } from "viem"
import type { Asset } from "./accounts"
const schema = z.array(
  z.object({
    asset: z.enum(["ETH", "SOL", "TON", "USDC"]),
    fiat: z.enum(["kzt", "rub", "usd"]),
    price: z.string().regex(/^\d{1,24}$/),
    change: z
      .string()
      .regex(/^-?\d{1,18}$/)
      .nullable(),
    time: z.number().int(),
  }),
)
export type Prices = z.infer<typeof schema>
export async function rates(signal: AbortSignal) {
  const result = await fetch("/api/prices", { signal, cache: "no-store" })
  if (!result.ok) throw new Error("No prices")
  return schema.parse(await result.json())
}
export function priceFor(rows: Prices, asset: Asset, symbol: string) {
  const fiat = symbol === "₸" ? "kzt" : symbol === "₽" ? "rub" : "usd"
  return rows.find((row) => row.asset === asset && row.fiat === fiat)
}
export function valueInFiat(
  rows: Prices,
  asset: Asset,
  symbol: string,
  units?: bigint,
) {
  if (units === undefined || units === 0n) return units
  const row = priceFor(rows, asset, symbol)
  if (!row) return undefined
  const scale = asset === "ETH" ? 18 : asset === "USDC" ? 6 : 9
  return units * BigInt(row.price) * 10n ** BigInt(18 - scale)
}
export function money(units: bigint | undefined, symbol: string) {
  if (units === undefined) return symbol + " —"
  if (units === 0n) return symbol + " 0"
  const cents = (units + 5n * 10n ** 23n) / 10n ** 24n
  if (cents === 0n) return "< " + symbol + " 0,01"
  return (
    symbol +
    " " +
    (cents / 100n).toLocaleString("ru-RU") +
    "," +
    (cents % 100n).toString().padStart(2, "0")
  )
}
export function quoteLabel(rows: Prices, asset: Asset, symbol: string) {
  const row = priceFor(rows, asset, symbol)
  if (!row) return "—"
  const change =
    row.change === null
      ? "—"
      : (BigInt(row.change) > 0n ? "+" : "") +
        formatUnits(BigInt(row.change), 2).replace(".", ",") +
        "%"
  return money(BigInt(row.price) * 10n ** 18n, symbol) + " · " + change
}
