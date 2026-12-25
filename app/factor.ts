import { z } from "zod"
export function protection(record: string) {
  const fields = record.split(":")
  if (fields.length <= 3) return ""
  if (fields.length !== 4) throw new Error("Bad record")
  return fields[3] === "password" ? "password" : z.uuid().parse(fields[3])
}
async function request(body: object) {
  const response = await fetch("/api/factor", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(10000),
  })
  if (!response.ok) throw new Error("Factor unavailable")
  const value: unknown = await response.json()
  return value
}
export async function setup() {
  return z
    .object({ id: z.uuid(), secret: z.string().regex(/^[A-Z2-7]{32}$/) })
    .parse(await request({ setup: true }))
}
export async function extraKey(method: string, value: string) {
  if (!method) return ""
  if (method === "password") {
    if (value.length < 12 || value.length > 128)
      throw new Error("Invalid password")
    return ":password:" + value
  }
  if (!/^\d{6}$/.test(value)) throw new Error("Invalid code")
  const { release } = z
    .object({ release: z.string().regex(/^[0-9a-f]{64}$/) })
    .parse(await request({ id: z.uuid().parse(method), code: value }))
  return ":totp:" + release
}
export function strength(value: string) {
  const normalized = value.trim().toLowerCase()
  if (
    normalized.length < 12 ||
    new Set(normalized).size < 6 ||
    /(password|пароль|qwerty|123456|abcdef|йцукен|degetwallet|degenwallet|^(..+)\2+$)/u.test(
      normalized,
    )
  )
    return 1
  return normalized.length >= 16 && new Set(normalized).size >= 10 ? 3 : 2
}
