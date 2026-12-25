import { seal, unseal } from "./vault"

const prefix = "local3:"
export function usesLocalPin(record: string) {
  return record.startsWith(prefix)
}
type Protection = { key: CryptoKey; failures: number; until: number }

async function database() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("degen.testnet.protection", 1)
    request.onupgradeneeded = () => request.result.createObjectStore("keys")
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(new Error("Storage unavailable"))
  })
}

async function state(id: string, value?: Protection) {
  const db = await database()
  try {
    return await new Promise<Protection>((resolve, reject) => {
      const tx = db.transaction("keys", value ? "readwrite" : "readonly")
      const store = tx.objectStore("keys")
      if (value) store.put(value, id)
      const read: IDBRequest<Protection | undefined> = store.get(id)
      tx.oncomplete = () => {
        const result = read.result
        if (result?.key instanceof CryptoKey && !result.key.extractable)
          resolve(result)
        else reject(new Error("Missing device key"))
      }
      tx.onabort = () => reject(new Error("Storage unavailable"))
    })
  } finally {
    db.close()
  }
}

async function material(key: CryptoKey, pin: string) {
  if (!/^\d{4}$/.test(pin)) throw new Error("Invalid PIN")
  const input = new TextEncoder().encode("degen:testnet:local:3:" + pin)
  try {
    const bytes = new Uint8Array(await crypto.subtle.sign("HMAC", key, input))
    try {
      return btoa(String.fromCharCode(...bytes))
    } finally {
      bytes.fill(0)
    }
  } finally {
    input.fill(0)
  }
}

export async function sealLocal(
  entropy: Uint8Array<ArrayBuffer>,
  pin: string,
  extra = "",
) {
  const id = crypto.randomUUID()
  const key = await crypto.subtle.generateKey(
    { name: "HMAC", hash: "SHA-256", length: 256 },
    false,
    ["sign"],
  )
  const encrypted = await seal(entropy, (await material(key, pin)) + extra)
  await state(id, { key, failures: 0, until: 0 })
  const stored = await state(id)
  const check = await unseal(
    encrypted,
    (await material(stored.key, pin)) + extra,
  )
  check.fill(0)
  return prefix + id + ":" + encrypted
}

export class PinDelay extends Error {
  constructor(until: number) {
    super("Повторите через " + Math.ceil((until - Date.now()) / 1000) + " с.")
  }
}
export async function unlockLocal(record: string, pin: string, extra = "") {
  const [, id, encrypted] = record.split(":")
  return navigator.locks.request("degen.pin." + id, async () => {
    const current = await state(id)
    if (current.until > Date.now()) throw new PinDelay(current.until)
    const failures = current.failures + 1
    const delay =
      failures < 3 ? 0 : Math.min(900000, 30000 * 2 ** (failures - 3))
    const until = Date.now() + delay
    await state(id, { ...current, failures, until })
    let entropy: Uint8Array<ArrayBuffer>
    try {
      entropy = await unseal(
        encrypted,
        (await material(current.key, pin)) + extra,
      )
    } catch {
      if (until > Date.now()) throw new PinDelay(until)
      throw new Error("Invalid PIN")
    }
    try {
      await state(id, { ...current, failures: 0, until: 0 })
      return entropy
    } catch {
      entropy.fill(0)
      throw new Error("Storage unavailable")
    }
  })
}
