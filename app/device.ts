import { live } from "../shared/network.ts"
import { protection, extraKey } from "./factor"
import { usesLocalPin, unlockLocal } from "./local-pin"
import { seal, unseal } from "./vault"

const prefix = "device2:"
export function usesDevice(record: string) {
  return record.startsWith(prefix)
}

export async function registerDevice() {
  if (!window.PublicKeyCredential || !navigator.credentials)
    throw new Error("Unavailable")
  const credential = await navigator.credentials.create({
    publicKey: {
      challenge: crypto.getRandomValues(new Uint8Array(32)),
      rp: { name: "Deget Wallet" },
      user: {
        id: crypto.getRandomValues(new Uint8Array(32)),
        name: "Deget Wallet",
        displayName: live ? "Deget Wallet · Mainnet" : "Deget Wallet · Testnet",
      },
      pubKeyCredParams: [
        { type: "public-key", alg: -7 },
        { type: "public-key", alg: -257 },
      ],
      authenticatorSelection: {
        authenticatorAttachment: "platform",
        residentKey: "required",
        userVerification: "required",
      },
      timeout: 60000,
      extensions: { prf: {} },
    },
  })
  if (
    !(credential instanceof PublicKeyCredential) ||
    !credential.getClientExtensionResults().prf?.enabled
  )
    throw new Error("Unavailable")
  return btoa(String.fromCharCode(...new Uint8Array(credential.rawId)))
}

async function deviceSecret(id: string, pin: string) {
  if (!/^\d{4}$/.test(pin) || !id || id.length > 1400)
    throw new Error("Invalid input")
  const credential = await navigator.credentials.get({
    publicKey: {
      challenge: crypto.getRandomValues(new Uint8Array(32)),
      allowCredentials: [
        {
          type: "public-key",
          id: Uint8Array.from(atob(id), (c) => c.charCodeAt(0)),
          transports: ["internal"],
        },
      ],
      userVerification: "required",
      timeout: 60000,
      extensions: {
        prf: {
          eval: { first: new TextEncoder().encode("degen:testnet:device:2") },
        },
      },
    },
  })
  if (
    !(credential instanceof PublicKeyCredential) ||
    btoa(String.fromCharCode(...new Uint8Array(credential.rawId))) !== id
  )
    throw new Error("Unavailable")
  const output = credential.getClientExtensionResults().prf?.results?.first
  if (!(output instanceof ArrayBuffer) || output.byteLength !== 32)
    throw new Error("Unavailable")
  const bytes = new Uint8Array(output)
  try {
    return btoa(String.fromCharCode(...bytes)) + ":" + pin
  } finally {
    bytes.fill(0)
  }
}

export async function sealDevice(
  entropy: Uint8Array<ArrayBuffer>,
  id: string,
  pin: string,
  extra = "",
) {
  const key = await deviceSecret(id, pin)
  return prefix + id + ":" + (await seal(entropy, key + extra))
}

export async function unlock(record: string, input: string, second = "") {
  const extra = await extraKey(protection(record), second)
  if (usesLocalPin(record)) return unlockLocal(record, input, extra)
  if (!usesDevice(record)) return unseal(record, input)
  const fields = record.split(":")
  if (fields.length !== 3 && fields.length !== 4)
    throw new Error("Invalid record")
  return unseal(fields[2], (await deviceSecret(fields[1], input)) + extra)
}
