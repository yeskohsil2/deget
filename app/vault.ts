import { live, environment } from "../shared/network.ts"
import { argon2idAsync } from "@noble/hashes/argon2.js"
import {
  entropyToMnemonic,
  mnemonicToEntropy,
  validateMnemonic,
} from "@scure/bip39"
import { wordlist } from "@scure/bip39/wordlists/english.js"

const context = new TextEncoder().encode(
  live ? "deget:mainnet:bip39:1" : "degen:testnet:bip39:1",
)
const primary = live ? "deget.mainnet.v1" : "degen.testnet.v1"
export const slots = [
  primary,
  ...[2, 3, 4, 5].map((n) => "deget." + environment + ".slot." + n),
]
function active() {
  if (typeof window === "undefined") return primary
  try {
    const slot = sessionStorage.getItem("deget.slot")
    if (slot && slots.includes(slot)) return slot
    return slots.find((key) => localStorage.getItem(key)) ?? primary
  } catch {
    return primary
  }
}
export const vaultName = active()

export function words(entropy: Uint8Array) {
  return entropyToMnemonic(entropy, wordlist)
}

export function restore(input: string) {
  const phrase = input.trim().toLowerCase().split(/\s+/).join(" ")
  if (!validateMnemonic(phrase, wordlist))
    throw new Error("Invalid recovery phrase")
  return mnemonicToEntropy(phrase, wordlist)
}

async function derive(password: string, salt: Uint8Array) {
  const bytes = new TextEncoder().encode(password)
  try {
    const raw = await argon2idAsync(bytes, salt, {
      m: 65536,
      t: 3,
      p: 4,
      dkLen: 32,
    })
    try {
      return await crypto.subtle.importKey("raw", raw, "AES-GCM", false, [
        "encrypt",
        "decrypt",
      ])
    } finally {
      raw.fill(0)
    }
  } finally {
    bytes.fill(0)
  }
}

export async function seal(entropy: Uint8Array<ArrayBuffer>, password: string) {
  if (password.length < 12) throw new Error("Password too short")
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const key = await derive(password, salt)
  const ciphertext = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv, additionalData: context },
    key,
    entropy,
  )
  return btoa(
    String.fromCharCode(...salt, ...iv, ...new Uint8Array(ciphertext)),
  )
}

export async function unseal(record: string, password: string) {
  if (record.length > 104) throw new Error("Invalid vault")
  const data = Uint8Array.from(atob(record), (c) => c.charCodeAt(0))
  if (![60, 64, 68, 72, 76].includes(data.length))
    throw new Error("Invalid vault")
  const key = await derive(password, data.slice(0, 16))
  const plaintext = await crypto.subtle.decrypt(
    {
      name: "AES-GCM",
      iv: data.slice(16, 28),
      additionalData: context,
    },
    key,
    data.slice(28),
  )
  return new Uint8Array(plaintext)
}
