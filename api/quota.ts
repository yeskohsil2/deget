import { createHmac, timingSafeEqual } from "node:crypto"
import { sql } from "drizzle-orm"
import type { NodePgDatabase } from "drizzle-orm/node-postgres"
import { z } from "zod"

export class InvalidLaunch extends Error {}
export function telegramId(data: string, token: string) {
  const params = new URLSearchParams(data)
  const hash = params.get("hash") ?? ""
  if (
    !/^[a-f0-9]{64}$/.test(hash) ||
    new Set(params.keys()).size !== params.size
  )
    throw new InvalidLaunch("Invalid launch")
  params.delete("hash")
  params.sort()
  const check = Array.from(params, ([k, v]) => k + "=" + v).join("\n")
  const key = createHmac("sha256", "WebAppData").update(token).digest()
  const expected = createHmac("sha256", key).update(check).digest()
  const age = Date.now() / 1000 - Number(params.get("auth_date"))
  if (
    !timingSafeEqual(Buffer.from(hash, "hex"), expected) ||
    !Number.isFinite(age) ||
    age < -30 ||
    age > 3600
  )
    throw new InvalidLaunch("Invalid launch")
  try {
    const { id } = z
      .object({ id: z.number().int().positive() })
      .parse(JSON.parse(params.get("user") ?? "null"))
    return String(id)
  } catch {
    throw new InvalidLaunch("Invalid user")
  }
}

export async function reserve(
  db: NodePgDatabase,
  token: string,
  body: unknown,
) {
  const { data, wallet } = z
    .object({
      data: z.string().max(8192),
      wallet: z.string().regex(/^0x[a-f0-9]{64}$/),
    })
    .strict()
    .parse(body)
  const subject = telegramId(data, token)
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(${subject}::bigint)`)
    const { rows } = await tx.execute<{ wallet: string }>(
      sql`select wallet from telegram_wallet where subject=${subject}`,
    )
    if (rows.some((row) => row.wallet === wallet)) return true
    if (rows.length >= 5) return false
    await tx.execute(
      sql`insert into telegram_wallet(subject,wallet) values(${subject},${wallet})`,
    )
    return true
  })
}
