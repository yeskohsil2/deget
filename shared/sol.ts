import { getTransferSolInstruction } from "@solana-program/system"
import {
  address,
  appendTransactionMessageInstruction,
  blockhash,
  createTransactionMessage,
  setTransactionMessageFeePayerSigner,
  setTransactionMessageLifetimeUsingBlockhash,
  type TransactionSigner,
} from "@solana/kit"

export function solMessage(
  source: TransactionSigner,
  to: string,
  value: bigint,
  recent: string,
  height: string,
) {
  const tx = createTransactionMessage({ version: 0 })
  const funded = setTransactionMessageFeePayerSigner(source, tx)
  const timed = setTransactionMessageLifetimeUsingBlockhash(
    { blockhash: blockhash(recent), lastValidBlockHeight: BigInt(height) },
    funded,
  )
  return appendTransactionMessageInstruction(
    getTransferSolInstruction({
      source,
      destination: address(to),
      amount: value,
    }),
    timed,
  )
}
