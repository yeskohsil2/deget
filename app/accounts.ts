import { HDKey } from "@scure/bip32"
import { mnemonicToSeedWebcrypto } from "@scure/bip39"
import { secp256k1 } from "@noble/curves/secp256k1.js"
import { publicKeyToAddress } from "viem/accounts"
import { toHex } from "viem"
import { createKeyPairSignerFromPrivateKeyBytes } from "@solana/kit"
import { Buffer } from "buffer"
import { deriveEd25519Path,keyPairFromSeed } from "@ton/crypto"
import { WalletContractV4 } from "@ton/ton/dist/wallets/v4/WalletContractV4"
import { words } from "./vault"

export const assets = ["ETH","SOL","TON"] as const
export type Asset = typeof assets[number]
export type Accounts = Record<Asset,string>
export const networks = {ETH:"Sepolia",SOL:"Solana Devnet",TON:"TON Testnet"}

export async function accounts(entropy:Uint8Array):Promise<Accounts>{
  const seed = await mnemonicToSeedWebcrypto(words(entropy))
  const root = HDKey.fromMasterSeed(seed)
  try {
    const child = root.derive("m/44'/60'/0'/0/0")
    const key = child.privateKey
    child.wipePrivateData()
    if(!key) throw new Error("Missing account")
    const eth = publicKeyToAddress(toHex(secp256k1.getPublicKey(key,false)))
    key.fill(0)
    const solKey = await deriveEd25519Path(Buffer.from(seed.buffer),[44,501,0,0])
    const sol = await createKeyPairSignerFromPrivateKeyBytes(new Uint8Array(solKey))
    solKey.fill(0)
    const tonKey = await deriveEd25519Path(Buffer.from(seed.buffer),[44,607,0])
    const pair = keyPairFromSeed(tonKey)
    tonKey.fill(0)
    pair.secretKey.fill(0)
    const ton = WalletContractV4.create({workchain:0,publicKey:pair.publicKey})
    return {ETH:eth,SOL:sol.address,TON:ton.address.toString({testOnly:true,bounceable:false})}
  } finally {
    root.wipePrivateData()
    seed.fill(0)
  }
}
