import { expect, test } from "vitest"
import { permittedRoutes, widgetUrl } from "./checkout.ts"

test("requires both local approval and staging support for each direction", () => {
  const countries = {
    response: [
      { alpha2: "KZ", isAllowed: true },
      { alpha2: "RU", isAllowed: false },
    ],
  }
  const fiat = {
    response: [
      {
        symbol: "KZT",
        supportingCountries: ["KZ"],
        isAllowed: true,
        isPayOutAllowed: false,
      },
    ],
  }
  const network = { name: "ethereum", chainId: "11155111" }
  const coin = { symbol: "ETH", network, isAllowed: true, isPayInAllowed: true }
  const assets = { response: [coin] }
  expect(permittedRoutes("", countries, fiat, assets)).toEqual([])
  expect(
    permittedRoutes("RU:BUY,KZ:BUY,KZ:SELL", countries, fiat, assets),
  ).toEqual([{ country: "KZ", direction: "BUY", currency: "KZT" }])
  expect(
    permittedRoutes("KZ:BUY", countries, fiat, {
      response: [{ ...coin, network: { ...network, chainId: "1" } }],
    }),
  ).toEqual([])
  expect(
    permittedRoutes("KZ:BUY", countries, fiat, {
      response: [{ ...coin, kycCountriesNotSupported: ["KZ"] }],
    }),
  ).toEqual([])
})

test("rejects a session outside the staging origin", () => {
  expect(() => widgetUrl("https://example.org?sessionId=1")).toThrow()
  expect(() => widgetUrl("https://global-stg.transak.com/")).toThrow()
  expect(widgetUrl("https://global-stg.transak.com/?sessionId=1")).toBe(
    "https://global-stg.transak.com/?sessionId=1",
  )
})
