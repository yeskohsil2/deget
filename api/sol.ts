import {
  address,
  assertIsSendableTransaction,
  compileTransaction,
  createNoopSigner,
  getBase64Decoder,
  getBase64EncodedWireTransaction,
  getBase64Encoder,
  getTransactionDecoder,
  signature,
  type TransactionMessageBytesBase64,
} from "@solana/kit"
import { z } from "zod"
import { solMessage } from "../shared/sol.ts"
import { solana } from "./balance.ts"

const input = z
  .object({
    from: z.string(),
    to: z.string(),
    value: z.string().regex(/^[1-9]\d{0,19}$/),
    recent: z.string().optional(),
    height: z.string().regex(/^\d+$/).optional(),
  })
  .strict()

export async function solTransfer(body: unknown) {
  const options = { abortSignal: AbortSignal.timeout(14000) }
  if (
    body &&
    typeof body === "object" &&
    "raw" in body &&
    typeof body.raw === "string"
  ) {
    const tx = getTransactionDecoder().decode(
      getBase64Encoder().encode(body.raw),
    )
    assertIsSendableTransaction(tx)
    const raw = getBase64EncodedWireTransaction(tx)
    if (raw !== body.raw) throw new Error("Invalid encoding")
    const hash = await solana
      .sendTransaction(raw, {
        encoding: "base64",
        skipPreflight: false,
        preflightCommitment: "confirmed",
        maxRetries: 2n,
      })
      .send(options)
    return { hash }
  }
  if (
    body &&
    typeof body === "object" &&
    "hash" in body &&
    typeof body.hash === "string"
  ) {
    const result = await solana
      .getSignatureStatuses([signature(body.hash)], {
        searchTransactionHistory: true,
      })
      .send(options)
    const status = result.value[0]
    if (status?.confirmationStatus !== "finalized") return { status: "pending" }
    return { status: status.err ? "reverted" : "success" }
  }
  const fields = input.parse(body)
  if (fields.from === fields.to || BigInt(fields.value) > 18446744073709551615n)
    throw new Error("Invalid transfer")
  const latest = (
    await solana.getLatestBlockhash({ commitment: "confirmed" }).send(options)
  ).value
  const recent = fields.recent ?? latest.blockhash
  const height = fields.height ?? latest.lastValidBlockHeight.toString()
  const source = createNoopSigner(address(fields.from))
  const tx = compileTransaction(
    solMessage(source, fields.to, BigInt(fields.value), recent, height),
  )
  const data = getBase64Decoder().decode(
    tx.messageBytes,
  ) as TransactionMessageBytesBase64
  const fee = (
    await solana
      .getFeeForMessage(data, { commitment: "confirmed" })
      .send(options)
  ).value
  if (fee === null) throw new Error("Expired")
  if (
    (await solana.getBalance(source.address).send(options)).value <
    fee + BigInt(fields.value)
  )
    return { error: "funds" }
  const result = await solana
    .simulateTransaction(getBase64EncodedWireTransaction(tx), {
      encoding: "base64",
      sigVerify: false,
      replaceRecentBlockhash: false,
      commitment: "confirmed",
    })
    .send(options)
  if (result.value.err) throw new Error("Simulation failed")
  return { recent, height, fee: fee.toString(), data }
}
