import { live, chainId, widgetOrigin } from "../shared/network.ts"
import { isIP } from "node:net"
import type { NodePgDatabase } from "drizzle-orm/node-postgres"
import { sql } from "drizzle-orm"
import { parse } from "lossless-json"
import { isAddress } from "viem"
import { z } from "zod"

const country = z.enum(["KZ", "RU"])
const directions = z.enum(["BUY", "SELL"])
const currencies = { KZ: "KZT", RU: "RUB" } as const
const route = z.object({ country, direction: directions })
export const checkout = route
  .extend({
    id: z.uuid(),
    wallet: z
      .string()
      .refine((value) => isAddress(value) && !/^0x0{40}$/.test(value)),
  })
  .strict()
const countries = z.object({
  response: z.array(z.object({ alpha2: z.string(), isAllowed: z.boolean() })),
})
const fiat = z.object({
  response: z.array(
    z.object({
      symbol: z.string(),
      supportingCountries: z.array(z.string()).nullish(),
      isAllowed: z.boolean().optional(),
      isPayOutAllowed: z.boolean().optional(),
    }),
  ),
})
const cryptoAssets = z.object({
  response: z.array(
    z.object({
      symbol: z.string(),
      network: z
        .object({
          name: z.string(),
          chainId: z.string().nullish(),
          fiatCurrenciesNotSupported: z
            .array(z.object({ fiatCurrency: z.string() }))
            .nullish(),
        })
        .nullish(),
      isAllowed: z.boolean().optional(),
      isPayInAllowed: z.boolean().optional(),
      kycCountriesNotSupported: z.array(z.string()).nullish(),
      regionsNotSupported: z.array(z.object({ country: z.string() })).nullish(),
    }),
  ),
})

export function permittedRoutes(
  allowed: string,
  countryData: unknown,
  fiatData: unknown,
  cryptoData: unknown,
) {
  const locations = countries.parse(countryData).response
  const money = fiat.parse(fiatData).response
  const coin = cryptoAssets
    .parse(cryptoData)
    .response.find(
      (item) =>
        item.symbol === "ETH" &&
        item.network?.name === "ethereum" &&
        item.network.chainId === String(chainId),
    )
  if (!coin) return []
  return country.options.flatMap((code) => {
    const currency = currencies[code]
    const cash = money.find(
      (item) =>
        item.symbol === currency && item.supportingCountries?.includes(code),
    )
    if (
      !cash ||
      !locations.some((item) => item.alpha2 === code && item.isAllowed) ||
      coin.kycCountriesNotSupported?.includes(code) ||
      coin.regionsNotSupported?.some((region) => region.country === code) ||
      coin.network?.fiatCurrenciesNotSupported?.some(
        (item) => item.fiatCurrency === currency,
      )
    )
      return []
    return directions.options
      .filter(
        (direction) =>
          allowed.split(",").includes(code + ":" + direction) &&
          (direction === "BUY"
            ? cash.isAllowed && coin.isAllowed
            : cash.isPayOutAllowed && coin.isPayInAllowed),
      )
      .map((direction) => ({ country: code, currency, direction }))
  })
}

export async function markets(key: string, allowed: string) {
  async function read(path: string) {
    const result = await fetch(
      (live ? "https://api.transak.com/" : "https://api-stg.transak.com/") +
        path,
      {
        headers: { "x-api-key": key },
        redirect: "error",
        signal: AbortSignal.timeout(6500),
      },
    )
    if (!result.ok) throw new Error("Catalogue unavailable")
    return parse(await result.text(), undefined, {
      parseNumber: (text) => text,
    })
  }
  const [regions, fiat, assets] = await Promise.all([
    read("api/v2/countries"),
    read("fiat/public/v1/currencies/fiat-currencies"),
    read("cryptocoverage/api/v1/public/crypto-currencies"),
  ])
  return permittedRoutes(allowed, regions, fiat, assets)
}

export function widgetUrl(value: string) {
  const url = new URL(value)
  if (
    url.origin !== widgetOrigin ||
    url.username ||
    url.password ||
    !url.searchParams.get("sessionId")
  )
    throw new Error("Unexpected checkout origin")
  return url.href
}

export async function startCheckout(
  db: NodePgDatabase,
  request: z.infer<typeof checkout>,
  config: { key: string; token: string; origin: string; allowed: string },
  ip: string,
) {
  if (!isIP(ip)) throw new Error("Missing originating IP")
  const { country, direction, wallet, id } = request
  const available = await markets(config.key, config.allowed)
  const selected = available.find(
    (item) => item.country === country && item.direction === direction,
  )
  if (!selected) throw new Error("Unsupported market")
  const stored = await db.execute(
    sql`INSERT INTO fiat_checkouts(id,currency,direction,wallet) VALUES(${id},${selected.currency},${direction},${wallet}) ON CONFLICT DO NOTHING RETURNING id`,
  )
  if (!stored.rows.length) throw new Error("Duplicate checkout")
  const result = await fetch(
    live
      ? "https://api-gateway.transak.com/api/v2/auth/session"
      : "https://api-gateway-stg.transak.com/api/v2/auth/session",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": config.key,
        "access-token": config.token,
        "x-user-ip": ip,
      },
      redirect: "error",
      signal: AbortSignal.timeout(10000),
      body: JSON.stringify({
        widgetParams: {
          apiKey: config.key,
          referrerDomain: new URL(config.origin).hostname,
          productsAvailed: direction,
          partnerOrderId: id,
          fiatCurrency: selected.currency,
          network: "ethereum",
          cryptoCurrencyCode: "ETH",
          colorMode: "DARK",
          ...(direction === "BUY"
            ? { walletAddress: wallet, disableWalletAddressForm: true }
            : {}),
        },
      }),
    },
  )
  if (!result.ok) throw new Error("Checkout unavailable")
  const { data } = z
    .object({ data: z.object({ widgetUrl: z.string() }) })
    .parse(await result.json())
  return widgetUrl(data.widgetUrl)
}
