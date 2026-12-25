import {
  createKeyPairSignerFromPrivateKeyBytes,
  getBase64Decoder,
  getBase64EncodedWireTransaction,
  getSignatureFromTransaction,
  signTransactionMessageWithSigners,
  compileTransaction,
} from "@solana/kit"
import { mnemonicToSeedWebcrypto } from "@scure/bip39"
import { Buffer } from "buffer"
import { deriveEd25519Path } from "@ton/crypto"
import { solMessage } from "../shared/sol"
import { words } from "./vault"

export async function signSol(
  entropy: Uint8Array,
  from: string,
  tx: {
    to: string
    value: string
    recent: string
    height: string
    data: string
  },
) {
  const seed = await mnemonicToSeedWebcrypto(words(entropy))
  try {
    const key = await deriveEd25519Path(
      Buffer.from(seed.buffer),
      [44, 501, 0, 0],
    )
    const signer = await createKeyPairSignerFromPrivateKeyBytes(
      new Uint8Array(key),
    )
    key.fill(0)
    if (signer.address !== from) throw new Error("Wrong signer")
    const message = solMessage(
      signer,
      tx.to,
      BigInt(tx.value),
      tx.recent,
      tx.height,
    )
    if (
      getBase64Decoder().decode(compileTransaction(message).messageBytes) !==
      tx.data
    )
      throw new Error("Message mismatch")
    const signed = await signTransactionMessageWithSigners(message)
    return {
      hash: getSignatureFromTransaction(signed),
      raw: getBase64EncodedWireTransaction(signed),
    }
  } finally {
    seed.fill(0)
  }
}
