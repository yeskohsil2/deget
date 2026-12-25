import { test, expect } from "vitest"
import { strength, extraKey } from "./factor"
test("rejects short, predictable and repeated passwords", () => {
  for (const value of [
    "short",
    "Password2026!!",
    "repeatme".repeat(4),
    "123456789012",
  ])
    expect(strength(value)).toBe(1)
  expect(strength("холодный берег")).toBe(2)
  expect(strength("вечерний берег в апреле")).toBe(3)
})
test("does not send a password to the OTP service", async () => {
  expect(await extraKey("password", "холодный берег")).toBe(
    ":password:холодный берег",
  )
  await expect(
    extraKey(crypto.randomUUID(), "холодный берег"),
  ).rejects.toThrow()
})
