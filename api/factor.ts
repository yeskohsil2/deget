import { createHmac, randomUUID, timingSafeEqual } from "node:crypto"
import { sql } from "drizzle-orm"
import type { NodePgDatabase } from "drizzle-orm/node-postgres"
import { z } from "zod"

export function otp(secret: Buffer, step: number) {
  const bytes = Buffer.alloc(8)
  bytes.writeBigUInt64BE(BigInt(step))
  const mac = createHmac("sha1", secret).update(bytes).digest()
  return String(
    (mac.readUInt32BE(mac[19] & 15) & 0x7fffffff) % 1000000,
  ).padStart(6, "0")
}
function base32(secret: Buffer) {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"
  let result = ""
  let pending = 0
  let bits = 0
  for (const b of secret) {
    pending = (pending << 8) | b
    bits += 8
    while (bits >= 5) {
      bits -= 5
      result += alphabet[(pending >>> bits) & 31]
    }
  }
  return result
}
const command = z.union([
  z.object({ setup: z.literal(true) }).strict(),
  z.object({ id: z.uuid(), code: z.string().regex(/^\d{6}$/) }).strict(),
])
export async function factor(
  db: NodePgDatabase,
  master: Buffer,
  body: unknown,
) {
  if (master.length !== 32) throw new Error("Configuration")
  const input = command.parse(body)
  const id = "id" in input ? input.id.toLowerCase() : randomUUID()
  const derive = (purpose: string) =>
    createHmac("sha256", master)
      .update("degen:testnet:" + purpose + ":" + id)
      .digest()
  const secret = derive("totp").subarray(0, 20)
  try {
    if ("setup" in input) {
      await db.execute(
        sql`delete from wallet_factor where last_step=-1 and created_at < now()-interval '10 minutes'`,
      )
      await db.execute(sql`insert into wallet_factor(id) values (${id})`)
      return { id, secret: base32(secret) }
    }
    return await db.transaction(async (tx) => {
      const { rows } = await tx.execute<{
        last_step: string
        failures: number
      }>(
        sql`select last_step,failures from wallet_factor where id=${id} and retry_at<=now() and (last_step>=0 or created_at>now()-interval '10 minutes') for update`,
      )
      const row = rows[0]
      if (!row) return null
      const step = Math.floor(Date.now() / 30000)
      const match = [step, step - 1, step + 1].find(
        (i) =>
          i > Number(row.last_step) &&
          timingSafeEqual(Buffer.from(otp(secret, i)), Buffer.from(input.code)),
      )
      if (!match) {
        const delay = Math.min(900, 2 ** Math.min(row.failures, 10))
        await tx.execute(
          sql`update wallet_factor set failures=failures+1,retry_at=now()+${delay}*interval '1 second' where id=${id}`,
        )
        return null
      }
      await tx.execute(
        sql`update wallet_factor set last_step=${match},failures=0,retry_at=now() where id=${id}`,
      )
      return { release: derive("release").toString("hex") }
    })
  } finally {
    secret.fill(0)
  }
}
