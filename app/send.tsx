import { live, ethName, pendingEvm } from "../shared/network.ts"
import { Icon } from "./icons"
import { tokenTransfer } from "../shared/swap"
import { useEffect, useRef, useState } from "react"
import {
  formatUnits,
  isAddress,
  isHex,
  keccak256,
  parseUnits,
  recoverTransactionAddress,
  type Hex,
} from "viem"
import { z } from "zod"
import { Buffer } from "buffer"
import { Cell } from "@ton/core"
import { tonMessage, type TonPlan } from "../shared/ton"
import { signTon } from "./accounts"
import { signSol } from "./sol"
import {
  getBase64Encoder,
  getTransactionDecoder,
  getSignatureFromTransaction,
} from "@solana/kit"
import { signTransfer, legacyTransfer } from "./accounts"
import { unlock } from "./device"
import { AccessInput } from "./access-input"
import { vaultName } from "./vault"
import { validDestination } from "./records"

const simulation = z.object({
  gas: z
    .string()
    .regex(/^[1-9]\d{0,5}$/)
    .refine((g) => BigInt(g) <= 250000n),
  gasPrice: z.string().regex(/^[1-9]\d{0,20}$/),
  nonce: z.number().int().nonnegative(),
})
const solSimulation = z.object({
  recent: z.string(),
  height: z.string(),
  fee: z.string().regex(/^\d+$/),
  data: z.string(),
})
type Plan = { value: string; expires: number; fee: bigint } & (
  | { asset: "ETH" | "USDC"; to: Hex; evm: z.infer<typeof simulation> }
  | { asset: "SOL"; to: string; sol: z.infer<typeof solSimulation> }
  | { asset: "TON"; to: string; ton: TonPlan }
)
type Payment = { hash: string; raw: string }
type Currency = "ETH" | "USDC" | "SOL" | "TON"

function identify(raw: string, asset: Currency) {
  if (asset === "ETH" || asset === "USDC") {
    if (!isHex(raw) || !legacyTransfer(raw)) throw new Error("Invalid transfer")
    return keccak256(raw)
  }
  if (asset === "TON") return Cell.fromBase64(raw).hash().toString("base64")
  return getSignatureFromTransaction(
    getTransactionDecoder().decode(getBase64Encoder().encode(raw)),
  )
}

async function rpc(asset: Currency, data: Record<string, string>) {
  const response = await fetch(
    asset === "ETH" || asset === "USDC"
      ? "/api/transfer"
      : asset === "SOL"
        ? "/api/sol"
        : "/api/ton",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
      signal: AbortSignal.timeout(20000),
    },
  )
  if (!response.ok) throw new Error("Transfer unavailable")
  const result: unknown = await response.json()
  return result
}

export function Send({
  asset,
  from,
  tonPublic,
  close,
}: {
  asset: Currency
  from: string
  tonPublic: string
  close: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const storage =
    (asset === "ETH" || asset === "USDC"
      ? pendingEvm
      : asset === "SOL"
        ? live
          ? "mainnet.sol.pending."
          : "devnet.pending."
        : live
          ? "mainnet.ton.pending."
          : "ton.testnet.pending.") + from
  const decimals = asset === "ETH" ? 18 : asset === "USDC" ? 6 : 9
  const request = (data: Record<string, string>) => rpc(asset, data)
  const [plan, review] = useState<Plan>()
  const [pending, remember] = useState(() => localStorage.getItem(storage))
  const [confirmed, markConfirmed] = useState(false)
  const [status, message] = useState("")
  const [busy, wait] = useState(false)
  useEffect(() => {
    ref.current?.showModal()
  }, [])

  async function execute(action: () => Promise<void>) {
    if (busy) return
    wait(true)
    markConfirmed(false)
    message("")
    try {
      await action()
    } catch {
      message(
        "Проверка не прошла. Проверьте сеть, адрес и способ входа. Если операция подписана, сначала проверьте её статус.",
      )
    } finally {
      wait(false)
    }
  }

  async function broadcast({ raw, hash }: Payment) {
    const data = z.object({ hash: z.string() }).parse(await request({ raw }))
    if (hash !== data.hash) throw new Error("Hash mismatch")
    message("Отправлено в сеть. Ожидается подтверждение.")
  }

  async function tonFee(plan: TonPlan) {
    const { raw } = await tonMessage(Buffer.from(tonPublic, "hex"), plan)
    const result = await request({ boc: raw, to: plan.to, value: plan.value })
    return BigInt(
      z.object({ fee: z.string().regex(/^\d+$/) }).parse(result).fee,
    )
  }

  async function confirm(password: string, second: string, tx: Plan) {
    await navigator.locks.request(storage, async () => {
      if (localStorage.getItem("check.pending." + from))
        throw new Error("Pending check")
      if (localStorage.getItem(storage)) {
        remember(localStorage.getItem(storage))
        return
      }
      const entropy = await unlock(
        localStorage.getItem(vaultName) ?? "",
        password,
        second,
      )
      try {
        const details = { from, to: tx.to, value: tx.value }
        let signed: Payment
        if ("evm" in tx) {
          const current = simulation.parse(
            await request({
              ...details,
              asset: tx.asset,
              gas: tx.evm.gas,
              gasPrice: tx.evm.gasPrice,
            }),
          )
          if (
            current.nonce !== tx.evm.nonce ||
            current.gas !== tx.evm.gas ||
            current.gasPrice !== tx.evm.gasPrice
          )
            throw new Error("Expired")
          if (!ref.current?.open || document.hidden || Date.now() > tx.expires)
            return expire()
          const call =
            tx.asset === "USDC"
              ? tokenTransfer(tx.to, BigInt(tx.value))
              : { to: tx.to, value: BigInt(tx.value), data: undefined }
          const raw = await signTransfer(
            entropy,
            from,
            call.to,
            call.value,
            BigInt(tx.evm.gasPrice),
            tx.evm.nonce,
            BigInt(tx.evm.gas),
            call.data,
          )
          signed = { raw, hash: keccak256(raw) }
        } else if (tx.asset === "SOL") {
          const current = solSimulation.parse(
            await request({
              ...details,
              recent: tx.sol.recent,
              height: tx.sol.height,
            }),
          )
          if (current.data !== tx.sol.data || current.fee !== tx.sol.fee)
            return expire()
          if (!ref.current?.open || document.hidden || Date.now() > tx.expires)
            return expire()
          signed = await signSol(entropy, from, { ...details, ...tx.sol })
        } else {
          if (
            (await tonFee(tx.ton)) > tx.fee ||
            !ref.current?.open ||
            document.hidden ||
            Date.now() > tx.expires
          )
            return expire()
          signed = await signTon(entropy, tonPublic, tx.ton)
        }
        if (!ref.current?.open || document.hidden) return
        localStorage.setItem(storage, signed.raw)
        remember(signed.raw)
        review(undefined)
        await broadcast(signed)
      } finally {
        entropy.fill(0)
      }
    })
  }

  function expire() {
    review(undefined)
    message("Условия изменились. Проверьте перевод заново.")
  }

  async function check(raw: string) {
    const receipt = z
      .object({ status: z.enum(["success", "reverted", "pending"]) })
      .parse(await request({ hash: identify(raw, asset) }))
    if (receipt.status === "pending")
      return message("Сеть ещё не подтвердила перевод.")
    if (localStorage.getItem(storage) === raw) localStorage.removeItem(storage)
    remember(null)
    markConfirmed(receipt.status === "success")
    message(
      receipt.status === "success"
        ? "Операция включена в блок."
        : "Операция отклонена сетью. Газ списан.",
    )
  }

  function pendingHash() {
    try {
      return pending && identify(pending, asset)
    } catch {
      return null
    }
  }

  return (
    <dialog ref={ref} onClose={close} aria-label={"Отправить " + asset}>
      <section>
        <button
          className="close"
          aria-label="Закрыть"
          onClick={() => ref.current?.close()}
        >
          <Icon name="close" />
        </button>
        <h2>
          {asset === "ETH" || asset === "USDC"
            ? asset + " · " + ethName
            : asset === "SOL"
              ? live
                ? "SOL · Mainnet"
                : "SOL · Devnet"
              : live
                ? "TON · Mainnet"
                : "TON · Testnet"}
        </h2>
        {pending ? (
          pendingHash() ? (
            <>
              <p>Подписанная операция · хеш</p>
              <code>{pendingHash()}</code>
              <button
                disabled={busy}
                onClick={() => execute(() => check(pending))}
              >
                Проверить статус
              </button>
              <button
                disabled={busy}
                onClick={() =>
                  execute(async () => {
                    if (
                      (asset === "ETH" || asset === "USDC") &&
                      (!isHex(pending) ||
                        !legacyTransfer(pending) ||
                        (await recoverTransactionAddress({
                          serializedTransaction: pending,
                        })) !== from)
                    )
                      throw new Error("Invalid record")
                    await broadcast({
                      raw: pending,
                      hash: identify(pending, asset),
                    })
                  })
                }
              >
                Повторить отправку
              </button>
            </>
          ) : (
            <p role="alert">Повреждена запись операции.</p>
          )
        ) : plan ? (
          <form
            key="confirm"
            onSubmit={(event) => {
              event.preventDefault()
              const second = String(
                new FormData(event.currentTarget).get("second") ?? "",
              )
              const password = String(
                new FormData(event.currentTarget).get("password"),
              )
              event.currentTarget.reset()
              void execute(() => confirm(password, second, plan))
            }}
          >
            <p>Получатель</p>
            <code>{plan.to}</code>
            <b>
              {formatUnits(BigInt(plan.value), decimals)} {asset}
            </b>
            <p>
              {asset === "TON" || asset === "USDC"
                ? "Оценка комиссии"
                : "Комиссия"}{" "}
              {formatUnits(plan.fee, asset === "USDC" ? 18 : decimals)}{" "}
              {asset === "USDC" ? "ETH" : asset}
            </p>
            <AccessInput />
            <button className="primary" disabled={busy}>
              Подписать и отправить
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => review(undefined)}
            >
              Изменить
            </button>
          </form>
        ) : (
          <form
            key="details"
            onSubmit={(event) => {
              event.preventDefault()
              const form = new FormData(event.currentTarget)
              const to = String(form.get("to")).trim()
              const amount = String(form.get("amount")).trim().replace(",", ".")
              if (
                !validDestination(asset, to) ||
                (asset === "ETH" || asset === "USDC"
                  ? to.toLowerCase() === from.toLowerCase()
                  : to === from)
              )
                return message("Проверьте адрес получателя.")
              if (
                !/^\d{1,18}(\.\d{1,18})?$/.test(amount) ||
                (amount.split(".")[1]?.length ?? 0) > decimals ||
                parseUnits(amount, decimals) === 0n
              )
                return message(
                  "Укажите положительную сумму. Знаков после запятой до " +
                    decimals +
                    ".",
                )
              const value = parseUnits(amount, decimals).toString()
              void execute(async () => {
                if (asset === "TON") {
                  const state = z
                    .object({
                      deploy: z.boolean(),
                      seqno: z.number().int(),
                      balance: z.string(),
                    })
                    .parse(await request({ from }))
                  if (BigInt(state.balance) <= BigInt(value))
                    return message("Недостаточно TON.")
                  const ton = {
                    to,
                    value,
                    deploy: state.deploy,
                    seqno: state.seqno,
                    timeout: Math.floor(Date.now() / 1000) + 100,
                  }
                  const fee = await tonFee(ton)
                  if (BigInt(state.balance) < BigInt(value) + fee)
                    return message("Недостаточно средств для комиссии.")
                  review({
                    asset,
                    ton,
                    to,
                    value,
                    fee,
                    expires: Date.now() + 45000,
                  })
                  return
                }
                const data = await request({
                  from,
                  to,
                  value,
                  ...(asset === "ETH" || asset === "USDC" ? { asset } : {}),
                })
                if (
                  z.object({ error: z.literal("funds") }).safeParse(data)
                    .success
                )
                  return message("Недостаточно средств для суммы и комиссии.")
                const expires = Date.now() + 45000
                if ((asset === "ETH" || asset === "USDC") && isAddress(to)) {
                  const evm = simulation.parse(data)
                  review({
                    asset,
                    evm,
                    to,
                    value,
                    expires,
                    fee: BigInt(evm.gasPrice) * BigInt(evm.gas),
                  })
                } else if (asset === "SOL") {
                  const sol = solSimulation.parse(data)
                  review({
                    asset,
                    sol,
                    to,
                    value,
                    expires,
                    fee: BigInt(sol.fee),
                  })
                }
              })
            }}
          >
            <input
              name="to"
              required
              aria-label="Получатель"
              placeholder="Адрес"
              spellCheck={false}
            />
            <input
              name="amount"
              required
              aria-label="Сумма"
              placeholder={"Сумма " + asset}
              inputMode="decimal"
            />
            <button className="primary" disabled={busy}>
              Симулировать
            </button>
          </form>
        )}
        {busy && <p>Проверяем операцию…</p>}
        {confirmed && (
          <div className="verified">
            <Icon name="check" />
          </div>
        )}
        {status && <p role="status">{status}</p>}
      </section>
    </dialog>
  )
}
