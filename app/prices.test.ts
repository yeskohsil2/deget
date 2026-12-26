import { test, expect } from "vitest"
import { readPrices } from "../api/prices"
import { money, valueInFiat, quoteLabel } from "./prices"
test("prices whole and fractional units without floats and discards stale quotes", () => {
  const payload =
    '{"ethereum":{"usd":2435.21,"last_updated_at":1000,"usd_24h_change":-0.12},"usd-coin":{"usd":1,"last_updated_at":1000}}'
  const rows = readPrices(payload, 1000000) as Parameters<
    typeof moneyForTest
  >[0]
  function moneyForTest(entries: Parameters<typeof valueInFiat>[0]) {
    return money(valueInFiat(entries, "USDC", "$", 100000n), "$")
  }
  expect(moneyForTest(rows)).toBe("$ 0,10")
  expect(quoteLabel(rows, "ETH", "$")).toContain("-0,12%")
  expect(money(valueInFiat(rows, "ETH", "$", 1n), "$")).toBe("< $ 0,01")
  expect(valueInFiat(rows, "SOL", "$", 10n)).toBeUndefined()
  expect(readPrices(payload, 1300001)).toHaveLength(0)
})
