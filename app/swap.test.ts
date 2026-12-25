import { expect, test } from "vitest"
import { minimum, router, swapCall, usdc, type Quote } from "../shared/swap"
import { signTransfer } from "./accounts"

const order: Quote = {
  from: "0x9858EfFD232B4033E47d90003D41EC34EcaEda94",
  pool: 500,
  amount: "1000000",
  out: "20000",
  deadline: 1,
  reverse: true,
  action: "approve",
}

test("limits the USDC approval and signs calls to the selected contracts", async () => {
  const allowance = swapCall(order)
  expect(allowance.to).toBe(usdc)
  expect(BigInt("0x" + allowance.data.slice(-64))).toBe(1000000n)
  expect(minimum(order.out)).toBe(19900n)
  const exchange = swapCall({ ...order, action: "swap" })
  expect(exchange.to).toBe(router)
  for (const call of [allowance, exchange]) {
    await expect(
      signTransfer(
        new Uint8Array(16),
        order.from,
        call.to,
        call.value,
        2n,
        3,
        400000n,
        call.data,
      ),
    ).resolves.toMatch(/^0x/)
  }
})
