import { live, chainId, ethName } from "../shared/network.ts"
import { checkCall, type CheckOrder } from "../shared/check"
import { router, usdc } from "../shared/swap"
import { tonMessage, type TonPlan } from "../shared/ton"
import { HDKey } from "@scure/bip32"
import { mnemonicToSeedWebcrypto } from "@scure/bip39"
import { secp256k1 } from "@noble/curves/secp256k1.js"
import { privateKeyToAccount, publicKeyToAddress } from "viem/accounts"
import {
  toHex,
  parseTransaction,
  type Hex,
  type TransactionSerializedLegacy,
} from "viem"
import { createKeyPairSignerFromPrivateKeyBytes } from "@solana/kit"
import { Buffer } from "buffer"
import { deriveEd25519Path, keyPairFromSeed } from "@ton/crypto"
import { WalletContractV4 } from "@ton/ton/dist/wallets/v4/WalletContractV4"
import { words } from "./vault"

export const assets = ["ETH", "USDC", "SOL", "TON"] as const
export type Asset = (typeof assets)[number]
export type Accounts = Record<Asset, string> & { tonPublic: string }
export const networks = {
  ETH: ethName,
  USDC: ethName,
  SOL: live ? "Solana" : "Solana Devnet",
  TON: live ? "TON" : "TON Testnet",
}

export async function accounts(entropy: Uint8Array): Promise<Accounts> {
  const seed = await mnemonicToSeedWebcrypto(words(entropy))
  const root = HDKey.fromMasterSeed(seed)
  try {
    const eth = withEvmKey(root, (key) =>
      publicKeyToAddress(toHex(secp256k1.getPublicKey(key, false))),
    )
    const solKey = await deriveEd25519Path(
      Buffer.from(seed.buffer),
      [44, 501, 0, 0],
    )
    const sol = await createKeyPairSignerFromPrivateKeyBytes(
      new Uint8Array(solKey),
    )
    solKey.fill(0)
    const tonKey = await deriveEd25519Path(
      Buffer.from(seed.buffer),
      [44, 607, 0],
    )
    const pair = keyPairFromSeed(tonKey)
    tonKey.fill(0)
    pair.secretKey.fill(0)
    const ton = WalletContractV4.create({
      workchain: 0,
      publicKey: pair.publicKey,
    })
    return {
      tonPublic: pair.publicKey.toString("hex"),
      USDC: eth,
      ETH: eth,
      SOL: sol.address,
      TON: ton.address.toString({ testOnly: !live, bounceable: false }),
    }
  } finally {
    root.wipePrivateData()
    seed.fill(0)
  }
}

function withEvmKey<T>(root: HDKey, action: (key: Uint8Array) => T) {
  const child = root.derive("m/44'/60'/0'/0/0")
  const key = child.privateKey
  child.wipePrivateData()
  if (!key) throw new Error("Missing account")
  try {
    return action(key)
  } finally {
    key.fill(0)
  }
}

export async function signTransfer(
  entropy: Uint8Array,
  from: string,
  to: `0x${string}` | undefined,
  value: bigint,
  gasPrice: bigint,
  nonce: number,
  gas = 21000n,
  data?: Hex,
  order?: CheckOrder,
) {
  if (order && live) throw new Error("Unsupported network")
  if (order) {
    const call = checkCall(order)
    if (
      from !== order.from ||
      gas > 600000n ||
      value !== 0n ||
      call.data !== data ||
      to !== call.to
    )
      throw new Error("Invalid check")
  }
  const seed = await mnemonicToSeedWebcrypto(words(entropy))
  const root = HDKey.fromMasterSeed(seed)
  try {
    const raw = await withEvmKey(root, (key) => {
      const signer = privateKeyToAccount(toHex(key))
      if (signer.address !== from) throw new Error("Wrong account")
      return signer.signTransaction({
        type: "legacy",
        chainId,
        to,
        value,
        gas,
        gasPrice,
        nonce,
        data,
      })
    })
    if (
      parseTransaction(raw).type !== "legacy" ||
      (!order && !legacyTransfer(raw))
    )
      throw new Error("Invalid signature")
    return raw as TransactionSerializedLegacy
  } finally {
    root.wipePrivateData()
    seed.fill(0)
  }
}

export function legacyTransfer(raw: Hex): raw is TransactionSerializedLegacy {
  const tx = parseTransaction(raw)
  return (
    tx.chainId === chainId &&
    tx.type === "legacy" &&
    Boolean(
      tx.to &&
      tx.r &&
      tx.s &&
      ((tx.gas === 21000n && tx.value && !tx.data) ||
        (tx.gas &&
          tx.gas <= 600000n &&
          (tx.to.toLowerCase() === router.toLowerCase() ||
            tx.to.toLowerCase() === usdc.toLowerCase()) &&
          tx.data)),
    )
  )
}

export async function signTon(
  entropy: Uint8Array,
  tonPublic: string,
  plan: TonPlan,
) {
  const seed = await mnemonicToSeedWebcrypto(words(entropy))
  try {
    const key = await deriveEd25519Path(Buffer.from(seed.buffer), [44, 607, 0])
    const pair = keyPairFromSeed(key)
    key.fill(0)
    try {
      if (pair.publicKey.toString("hex") !== tonPublic)
        throw new Error("Account changed")
      return await tonMessage(pair.publicKey, plan, pair.secretKey)
    } finally {
      pair.secretKey.fill(0)
    }
  } finally {
    seed.fill(0)
  }
}
