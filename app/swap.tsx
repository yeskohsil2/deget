import { Icon } from "./icons"
import { pendingEvm, ethName } from "../shared/network.ts"
import { useEffect, useRef, useState } from "react"
import { formatUnits, parseUnits, keccak256 } from "viem"
import {
  gasPlan,
  minimum,
  quote,
  router,
  swapCall,
  type Quote,
  type GasPlan,
} from "../shared/swap"
import { signTransfer } from "./accounts"
import { unlock } from "./device"
import { AccessInput } from "./access-input"
import { vaultName } from "./vault"

async function post(path: string, body: unknown): Promise<unknown> {
  const response = await fetch("/api/" + path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(25000),
  })
  if (!response.ok) throw new Error("Request failed")
  return response.json()
}

export function Swap({ from, pending }: { from: string; pending: () => void }) {
  const [reverse, flip] = useState(false)
  const [order, setOrder] = useState<Quote>()
  const [plan, setPlan] = useState<GasPlan>()
  const [busy, wait] = useState(false)
  const [error, fail] = useState("")
  const dialog = useRef<HTMLDialogElement>(null)
  const key = pendingEvm + from
  const input = reverse ? "USDC" : "ETH"
  const output = reverse ? "ETH" : "USDC"
  const digits = reverse ? 6 : 18
  const places = reverse ? 18 : 6

  useEffect(() => {
    if (plan) dialog.current?.showModal()
  }, [plan])

  async function run(task: () => Promise<void>) {
    if (busy) return
    if (localStorage.getItem(key)) return pending()
    fail("")
    wait(true)
    try {
      await task()
    } catch {
      fail(
        "Операция не прошла проверку. Проверьте баланс, способ входа и обновите котировку.",
      )
    } finally {
      wait(false)
    }
  }

  async function confirm(
    password: string,
    second: string,
    order: Quote,
    plan: GasPlan,
  ) {
    await navigator.locks.request(key, async () => {
      if (localStorage.getItem("check.pending." + from))
        throw new Error("Pending check")
      if (localStorage.getItem(key)) return pending()
      const entropy = await unlock(
        localStorage.getItem(vaultName) ?? "",
        password,
        second,
      )
      try {
        const latest = gasPlan.parse(await post("swap", { order, plan }))
        if (
          latest.nonce !== plan.nonce ||
          latest.gas !== plan.gas ||
          latest.gasPrice !== plan.gasPrice ||
          Date.now() > order.deadline * 1000 - 10000
        )
          throw new Error("Expired")
        if (!dialog.current?.open || document.hidden) return
        const { to, value, data } = swapCall(order)
        const raw = await signTransfer(
          entropy,
          from,
          to,
          value,
          BigInt(plan.gasPrice),
          plan.nonce,
          BigInt(plan.gas),
          data,
        )
        if (!dialog.current?.open || document.hidden) return
        localStorage.setItem(key, raw)
        try {
          const ack = await post("transfer", { raw })
          if (
            !ack ||
            typeof ack !== "object" ||
            !("hash" in ack) ||
            ack.hash !== keccak256(raw)
          )
            throw new Error("Unknown status")
        } finally {
          if (dialog.current?.open) pending()
        }
      } finally {
        entropy.fill(0)
      }
    })
  }

  return (
    <section>
      <Icon name="scales" />
      <h1>Обмен</h1>
      <form
        key={input}
        onSubmit={(event) => {
          event.preventDefault()
          const text = String(
            new FormData(event.currentTarget).get("amount"),
          ).replace(",", ".")
          if (
            !/^\d{1,18}(\.\d+)?$/.test(text) ||
            (text.split(".")[1]?.length ?? 0) > digits ||
            parseUnits(text, digits) <= 0n
          )
            return fail("Проверьте сумму.")
          const amount = parseUnits(text, digits).toString()
          void run(async () => {
            const next = quote.parse(
              await post("swap", { from, amount, reverse }),
            )
            if (
              next.from !== from ||
              next.amount !== amount ||
              next.reverse !== reverse ||
              next.deadline * 1000 > Date.now() + 125000
            )
              throw new Error("Invalid quote")
            setOrder(next)
          })
        }}
      >
        <label>
          Отдаёте {input}
          <input
            disabled={busy}
            onChange={() => setOrder(undefined)}
            name="amount"
            inputMode="decimal"
            required
          />
        </label>
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            flip(!reverse)
            setOrder(undefined)
            fail("")
          }}
        >
          Сменить направление
        </button>
        <div className="record">
          Получите {order ? formatUnits(BigInt(order.out), places) : "—"}{" "}
          {output}
        </div>
        <button disabled={busy}>Запросить курс</button>
      </form>
      {order && (
        <>
          <p>
            Минимум {formatUnits(minimum(order.out), places)} {output} · до{" "}
            {new Date(order.deadline * 1000).toLocaleTimeString("ru-RU")}
          </p>
          <button
            className="primary"
            disabled={busy}
            onClick={() =>
              run(async () =>
                setPlan(gasPlan.parse(await post("swap", { order }))),
              )
            }
          >
            {order.action === "approve"
              ? "Проверить разрешение USDC"
              : "Проверить обмен"}
          </button>
        </>
      )}
      {busy && <p>Проверяем…</p>}
      {error && !plan && <p role="alert">{error}</p>}
      {order && plan && (
        <dialog ref={dialog} onClose={() => setPlan(undefined)}>
          <section>
            <h2>
              {order.action === "approve" ? "Лимит USDC" : "Обмен"} · {ethName}
            </h2>
            <b>
              {formatUnits(BigInt(order.amount), digits)} {input}
            </b>
            <p>
              {order.action === "approve"
                ? "После подтверждения запросите курс повторно. Разрешение действует до расходования или отзыва."
                : "Минимум " +
                  formatUnits(minimum(order.out), places) +
                  " " +
                  output}
            </p>
            <p>Контракт</p>
            <code>{swapCall(order).to}</code>
            <p>
              {order.action === "approve"
                ? "Получатель разрешения"
                : "Получатель"}
            </p>
            <code>{order.action === "approve" ? router : from}</code>
            <p>
              Комиссия до{" "}
              {formatUnits(BigInt(plan.gas) * BigInt(plan.gasPrice), 18)} ETH
            </p>
            <form
              onSubmit={(event) => {
                event.preventDefault()
                const second = String(
                  new FormData(event.currentTarget).get("second") ?? "",
                )
                const password = String(
                  new FormData(event.currentTarget).get("password"),
                )
                event.currentTarget.reset()
                void run(() => confirm(password, second, order, plan))
              }}
            >
              <AccessInput />
              {error && <p role="alert">{error}</p>}
              <button className="primary" disabled={busy}>
                Подписать и отправить
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => dialog.current?.close()}
              >
                Отмена
              </button>
            </form>
          </section>
        </dialog>
      )}
    </section>
  )
}
