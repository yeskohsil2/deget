import { useEffect, useRef, useState } from "react"
import {
  formatUnits,
  getContractAddress,
  isHex,
  keccak256,
  parseUnits,
  type Hex,
} from "viem"
import { z } from "zod"
import {
  address,
  checkCall,
  checkOrder,
  details,
  type CheckOrder,
  type Details,
} from "../shared/check"
import { gasPlan } from "../shared/swap"
import { AccessInput } from "./access-input"
import { signTransfer } from "./accounts"
import { unlock } from "./device"
import { vaultName } from "./vault"
import { Icon } from "./icons"
import { feedback } from "./bridge"

const labels = {
  create: "Создать чек",
  fund: "Пополнить чек",
  claim: "Активировать",
  close: "Закрыть чек",
}
const planSchema = gasPlan.extend({
  contract: address,
  gas: z
    .string()
    .regex(/^[1-9]\d{0,5}$/)
    .refine((v) => BigInt(v) <= 600000n),
  gasPrice: z
    .string()
    .regex(/^[1-9]\d{0,11}$/)
    .refine((v) => BigInt(v) <= 100000000000n),
})
const reviewSchema = z.object({ order: checkOrder, plan: planSchema })
type Review = z.infer<typeof reviewSchema>
const signed = reviewSchema.extend({
  raw: z
    .string()
    .refine((v) => isHex(v))
    .transform((v) => v as Hex),
})
function targetOf(value: string) {
  return address.safeParse(value.trim().split("#check=").at(-1)).data
}
export function linkedCheck() {
  return location.hash.startsWith("#check=")
    ? targetOf(location.hash)
    : undefined
}
async function request(body: object, path = "check"): Promise<unknown> {
  const response = await fetch("/api/" + path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(25000),
  })
  if (!response.ok) throw new Error("Unavailable")
  return response.json()
}
function amountOf(value: string) {
  if (!/^\d{1,7}([.,]\d{1,6})?$/.test(value)) return 0n
  return parseUnits(value.replace(",", "."), 6)
}
function display(value: bigint) {
  return formatUnits(value, 6).replace(".", ",") + " USDC"
}
function short(value: string) {
  return value.slice(0, 7) + "…" + value.slice(-5)
}
export function Checks({ from, back }: { from: string; back: () => void }) {
  const account = address.parse(from)
  const storage = "check.pending." + account
  const recent = "check.recent." + account
  const [saved, remember] = useState(() => localStorage.getItem(storage))
  const [list, update] = useState(() =>
    (localStorage.getItem(recent) ?? "")
      .split(",")
      .filter((v) => address.safeParse(v).success),
  )
  const [amount, price] = useState("0,10")
  const [count, limit] = useState("5")
  const [link, edit] = useState("")
  const [selected, select] = useState<{ target: Hex; info: Details }>()
  const [review, preview] = useState<Review>()
  const [busy, wait] = useState(false)
  const [error, fail] = useState("")
  const [status, say] = useState("")
  const [confirmed, mark] = useState(false)
  const root = useRef<HTMLElement>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const units = amountOf(amount)
  const copies = /^[1-9]\d{0,3}$/.test(count) ? BigInt(count) : 0n
  const valid =
    units > 0n && units <= 1000000000000n && copies > 0n && copies <= 1000n
  const pending = (() => {
    try {
      return signed.safeParse(saved ? JSON.parse(saved) : null).data
    } catch {
      return undefined
    }
  })()
  const info = selected?.info
  const owner = info?.creator.toLowerCase() === account.toLowerCase()
  const funded =
    info && BigInt(info.balance) >= BigInt(info.amount) * BigInt(info.remaining)
  async function run(task: () => Promise<void>) {
    if (busy) return
    wait(true)
    fail("")
    say("")
    mark(false)
    try {
      await task()
    } catch {
      feedback("error")
      fail(
        !navigator.onLine
          ? "Нет подключения к сети."
          : localStorage.getItem(storage)
            ? "Подпись сохранена. Проверьте статус перед повторной отправкой."
            : "Проверьте адрес чека, баланс ETH и USDC, данные входа и подключение.",
      )
    } finally {
      wait(false)
    }
  }
  async function view(target: Hex) {
    const info = details.parse(await request({ from, target }))
    select({ target, info })
  }
  useEffect(() => {
    let active = true
    function open() {
      const target = linkedCheck()
      if (!target || saved) return
      edit(target)
      wait(true)
      void request({ from, target })
        .then((data) => {
          if (active) select({ target, info: details.parse(data) })
        })
        .catch(() => {
          if (active) fail("Не удалось открыть чек. Проверьте ссылку и сеть.")
        })
        .finally(() => {
          if (active) wait(false)
        })
    }
    open()
    window.addEventListener("hashchange", open)
    return () => {
      active = false
      window.removeEventListener("hashchange", open)
    }
  }, [from, saved])
  useEffect(() => {
    if (review) dialog.current?.showModal()
  }, [review])
  function simulate(action: CheckOrder["action"]) {
    void run(async () => {
      const order = checkOrder.parse({
        action,
        from,
        target: selected?.target ?? account,
        amount: info?.amount ?? String(units),
        count: info?.total ?? count,
      })
      const plan = planSchema.parse(await request({ order }))
      const target =
        action === "create"
          ? getContractAddress({ from: account, nonce: BigInt(plan.nonce) })
          : order.target
      if (plan.contract.toLowerCase() !== target.toLowerCase())
        throw new Error("Wrong contract")
      preview({ order, plan })
    })
  }
  async function publish(entry: z.infer<typeof signed>) {
    const result = z.object({ hash: z.string() }).parse(await request(entry))
    if (result.hash !== keccak256(entry.raw)) throw new Error("Wrong hash")
    say("Отправлено. Дождитесь подтверждения сети.")
  }
  async function sign(data: FormData, { order, plan }: Review) {
    await navigator.locks.request("sepolia.pending." + from, async () => {
      if (
        localStorage.getItem(storage) ||
        localStorage.getItem("sepolia.pending." + from)
      )
        return fail("Сначала проверьте предыдущую операцию в Sepolia.")
      const entropy = await unlock(
        localStorage.getItem(vaultName) ?? "",
        String(data.get("password")),
        String(data.get("second") ?? ""),
      )
      try {
        const updated = planSchema.parse(await request({ order, plan }))
        if (JSON.stringify(updated) !== JSON.stringify(plan))
          throw new Error("Expired")
        const call = checkCall(order)
        const raw = await signTransfer(
          entropy,
          from,
          call.to,
          call.value,
          BigInt(plan.gasPrice),
          plan.nonce,
          BigInt(plan.gas),
          call.data,
          order,
        )
        if (!dialog.current?.open || document.hidden || !root.current) return
        const entry = { order, plan, raw }
        const encoded = JSON.stringify(entry)
        localStorage.setItem(storage, encoded)
        remember(encoded)
        dialog.current.close()
        await publish(entry)
      } finally {
        entropy.fill(0)
      }
    })
  }
  async function receipt() {
    if (!pending) return
    const { status } = z
      .object({ status: z.enum(["success", "reverted"]) })
      .parse(await request({ hash: keccak256(pending.raw) }, "transfer"))
    const target = pending.plan.contract
    if (status === "success") {
      const next = [target, ...list.filter((v) => v !== target)].slice(0, 40)
      localStorage.setItem(recent, next.join(","))
      update(next)
    }
    if (localStorage.getItem(storage) === saved)
      localStorage.removeItem(storage)
    remember(null)
    if (status !== "success")
      return fail("Сеть отклонила операцию. Газ списан.")
    feedback("success")
    mark(true)
    say("Подтверждено сетью")
    await view(target)
  }
  return (
    <section className="checks" ref={root}>
      <button className="quiet" onClick={back}>
        К кошельку
      </button>
      <div className="checkHero">
        <Icon name={confirmed ? "check" : "gift"} />
        <h1>{selected || saved ? "Чек" : "Чеки"}</h1>
        <p>USDC · Sepolia</p>
      </div>
      {saved ? (
        pending ? (
          <>
            <h2>{labels[pending.order.action]}</h2>
            <p>Ожидаем подтверждение</p>
            <code>{keccak256(pending.raw)}</code>
            <button
              disabled={busy}
              className="primary"
              onClick={() => run(receipt)}
            >
              Проверить статус
            </button>
            <button disabled={busy} onClick={() => run(() => publish(pending))}>
              Повторить отправку
            </button>
          </>
        ) : (
          <p role="alert">Запись операции повреждена</p>
        )
      ) : selected && info ? (
        <>
          <h2>{display(BigInt(info.amount))} за активацию</h2>
          <p>
            Осталось {info.remaining} из {info.total} · На чеке{" "}
            {display(BigInt(info.balance))}
          </p>
          <code>{selected.target}</code>
          <p>Автор {short(info.creator)}</p>
          {info.remaining === "0" ? (
            <p>Чек закрыт</p>
          ) : funded ? (
            <>
              {info.used ? (
                <p>Вы уже активировали этот чек</p>
              ) : (
                !owner && (
                  <button
                    className="primary"
                    disabled={busy}
                    onClick={() => simulate("claim")}
                  >
                    Активировать
                  </button>
                )
              )}
              <button
                onClick={() =>
                  run(async () => {
                    await navigator.clipboard.writeText(
                      location.origin + "/#check=" + selected.target,
                    )
                    say("Ссылка скопирована")
                  })
                }
              >
                Скопировать ссылку
              </button>
            </>
          ) : owner ? (
            <button
              className="primary"
              disabled={busy}
              onClick={() => simulate("fund")}
            >
              Пополнить на {display(BigInt(info.amount) * BigInt(info.total))}
            </button>
          ) : (
            <p>Чек ещё не пополнен</p>
          )}
          {owner && (info.remaining !== "0" || info.balance !== "0") && (
            <button disabled={busy} onClick={() => simulate("close")}>
              Закрыть и вернуть остаток
            </button>
          )}
          <button
            disabled={busy}
            onClick={() => run(() => view(selected.target))}
          >
            Проверить остаток
          </button>
          <button
            className="quiet"
            disabled={busy}
            onClick={() => {
              if (linkedCheck())
                history.replaceState(
                  history.state,
                  "",
                  location.pathname + location.search,
                )
              select(undefined)
              edit("")
              say("")
              mark(false)
            }}
          >
            Все чеки
          </button>
        </>
      ) : (
        <>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              const target = targetOf(link)
              if (!target) return fail("Проверьте ссылку или адрес чека.")
              void run(() => view(target))
            }}
          >
            <input
              placeholder="Ссылка или адрес чека"
              aria-label="Ссылка или адрес чека"
              value={link}
              onChange={(e) => edit(e.target.value)}
              maxLength={512}
            />
            {link && <button disabled={busy}>Открыть чек</button>}
          </form>
          <div className="checkFields">
            <label>
              За активацию
              <input
                inputMode="decimal"
                value={amount}
                maxLength={14}
                onChange={(e) => price(e.target.value)}
              />
            </label>
            <label>
              Активаций
              <input
                inputMode="numeric"
                maxLength={4}
                value={count}
                onChange={(e) => limit(e.target.value)}
              />
            </label>
          </div>
          <h2>Всего {valid ? display(units * copies) : "—"}</h2>
          <p>
            {valid
              ? "Две подписи с комиссией в ETH. Сначала создайте чек, затем пополните его."
              : "Укажите от 1 до 1 000 активаций и до 1 000 000 USDC с точностью до 6 знаков."}
          </p>
          <button
            className="primary"
            disabled={busy || !valid}
            onClick={() => simulate("create")}
          >
            Создать чек
          </button>
          {list.length > 0 && (
            <>
              <h2>Недавние</h2>
              {list.map((item) => (
                <button
                  disabled={busy}
                  key={item}
                  onClick={() => run(() => view(address.parse(item)))}
                >
                  {short(item)}
                </button>
              ))}
            </>
          )}
        </>
      )}
      {busy && <p role="status">Проверяем…</p>}
      {status && <p role="status">{status}</p>}
      {!review && error && <p role="alert">{error}</p>}
      <p>
        Публичный чек. Одна активация на адрес. Любой участник сети может найти
        чек. Получатель платит газ в ETH.
      </p>
      <dialog ref={dialog} onClose={() => preview(undefined)}>
        <section>
          {review && (
            <>
              <h2>{labels[review.order.action]}</h2>
              <p>Sepolia · Контракт чека</p>
              <code>{review.plan.contract}</code>
              <b>
                {display(BigInt(review.order.amount))} × {review.order.count}
              </b>
              <p>
                {review.order.action === "create"
                  ? "Сейчас спишется только газ. Бюджет чека " +
                    display(
                      BigInt(review.order.amount) * BigInt(review.order.count),
                    )
                  : review.order.action === "fund"
                    ? "Отправить " +
                      display(
                        BigInt(review.order.amount) *
                          BigInt(review.order.count),
                      )
                    : review.order.action === "claim"
                      ? "Получить " + display(BigInt(review.order.amount))
                      : "Вернуть остаток до " +
                        display(BigInt(info?.balance ?? "0"))}
              </p>
              <p>
                Комиссия до{" "}
                {formatUnits(
                  BigInt(review.plan.gas) * BigInt(review.plan.gasPrice),
                  18,
                )}{" "}
                ETH
              </p>
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  const data = new FormData(e.currentTarget)
                  e.currentTarget.reset()
                  void run(() => sign(data, review))
                }}
              >
                <AccessInput />
                {error && <p role="alert">{error}</p>}
                <button disabled={busy} className="primary">
                  {busy ? "Проверяем…" : "Подписать и отправить"}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => dialog.current?.close()}
                >
                  Отменить
                </button>
              </form>
            </>
          )}
        </section>
      </dialog>
    </section>
  )
}
