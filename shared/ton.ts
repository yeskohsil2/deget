import { live } from "./network.ts"
import {
  Address,
  beginCell,
  external,
  internal,
  SendMode,
  storeMessage,
} from "@ton/core"
import { WalletContractV4 } from "@ton/ton/dist/wallets/v4/WalletContractV4.js"
import { Buffer } from "buffer"

export type TonPlan = {
  to: string
  value: string
  deploy: boolean
  seqno: number
  timeout: number
}

export async function tonMessage(
  publicKey: Buffer,
  plan: TonPlan,
  secretKey?: Buffer,
) {
  const wallet = WalletContractV4.create({ workchain: 0, publicKey })
  const destination = Address.parseFriendly(plan.to)
  if (destination.isTestOnly === live) throw new Error("Wrong network")
  const args = {
    seqno: plan.seqno,
    timeout: plan.timeout,
    sendMode: SendMode.PAY_GAS_SEPARATELY,
    messages: [
      internal({
        to: destination.address,
        value: BigInt(plan.value),
        bounce: destination.isBounceable,
      }),
    ],
  }
  const body = secretKey
    ? wallet.createTransfer({ ...args, secretKey })
    : await wallet.createTransfer({
        ...args,
        signer: async () => Buffer.alloc(64),
      })
  const message = external({
    to: wallet.address,
    init: plan.deploy ? wallet.init : undefined,
    body,
  })
  const cell = beginCell().store(storeMessage(message)).endCell()
  return {
    raw: cell.toBoc().toString("base64"),
    hash: cell.hash().toString("base64"),
  }
}
