import { tokenTransfer } from "../shared/swap"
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

test("encodes the exact token amount and recipient without attaching ETH", () => {
  const destination = "0x1111111111111111111111111111111111111111"
  const amount = 9007199254740993n
  const call = tokenTransfer(destination, amount)
  expect(call.to).toBe(usdc)
  expect(call.value).toBe(0n)
  expect(call.data.slice(0, 10)).toBe("0xa9059cbb")
  expect(call.data.slice(34, 74)).toBe(destination.slice(2))
  expect(BigInt("0x" + call.data.slice(-64))).toBe(amount)
})
