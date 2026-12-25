import { feedback } from "./bridge"
import { Icon } from "./icons"
import { useEffect, useRef, useState } from "react"
import { z } from "zod"

const markets = z.array(
  z.object({
    country: z.enum(["KZ", "RU"]),
    currency: z.enum(["KZT", "RUB"]),
    direction: z.enum(["BUY", "SELL"]),
  }),
)
type Market = z.infer<typeof markets>[number]

export function Checkout({ wallet }: { wallet: string }) {
  const [routes, show] = useState<Market[]>([])
  const [choice, select] = useState<Market>()
  const [url, ready] = useState("")
  const [status, message] = useState("")
  const [busy, wait] = useState(false)
  const sheet = useRef<HTMLDialogElement>(null)
  const active = useRef(false)
  useEffect(() => {
    const controller = new AbortController()
    async function discover() {
      try {
        const response = await fetch("/api/markets", {
          cache: "no-store",
          signal: AbortSignal.any([
            controller.signal,
            AbortSignal.timeout(8500),
          ]),
        })
        if (response.ok) show(markets.parse(await response.json()))
      } catch {
        if (!controller.signal.aborted) show([])
      }
    }
    void discover()
    return () => controller.abort()
  }, [])
  async function begin(route: Market) {
    if (active.current) return
    active.current = true
    wait(true)
    const key =
      "checkout." + wallet + "." + route.country + "." + route.direction
    try {
      await navigator.locks.request(key, async () => {
        const expiry = localStorage.getItem(key)
        if (expiry && Number(expiry) > Date.now())
          return message(
            "Сессия уже запрошена. Проверьте её у провайдера. Повтор будет доступен через пять минут.",
          )
        localStorage.setItem(key, String(Date.now() + 300000))
        const response = await fetch("/api/checkout", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id: crypto.randomUUID(),
            country: route.country,
            direction: route.direction,
            wallet,
          }),
          signal: AbortSignal.timeout(20000),
        })
        if (!response.ok) throw new Error("Checkout failed")
        const location = new URL(
          z.object({ url: z.string() }).parse(await response.json()).url,
        )
        if (
          location.origin !== "https://global-stg.transak.com" ||
          location.username ||
          location.password ||
          !location.searchParams.has("sessionId")
        )
          throw new Error("Invalid URL")
        if (sheet.current?.open) ready(location.href)
      })
    } catch {
      message(
        "Сессия не подтверждена. Проверьте статус у провайдера до повтора.",
      )
    } finally {
      wait(false)
      active.current = false
    }
  }
  const [direction, setDirection] = useState<Market["direction"]>("BUY")
  const available = routes.filter((item) => item.direction === direction)
  return (
    <>
      {(["BUY", "SELL"] as const).map((side) => {
        const label = side === "BUY" ? "Купить" : "Продать"
        return (
          <button
            key={side}
            onClick={() => {
              feedback("impact")
              setDirection(side)
              sheet.current?.showModal()
            }}
          >
            <Icon name={label} />
            {label}
          </button>
        )
      })}
      <dialog
        ref={sheet}
        aria-label="Фиат"
        onCancel={(event) => {
          if (busy) event.preventDefault()
        }}
        onClose={() => {
          ready("")
          select(undefined)
          message("")
        }}
      >
        <section>
          <h2>{direction === "BUY" ? "Купить" : "Продать"} ETH</h2>
          {!available.length && <p>Сейчас недоступно</p>}
          {!choice &&
            available.map((item) => (
              <button
                key={item.country + item.direction}
                onClick={() => select(item)}
              >
                {item.direction === "BUY" ? "Купить" : "Продать"} ETH ·{" "}
                {item.currency}
              </button>
            ))}
          {choice && (
            <>
              <b>
                {choice.direction === "BUY"
                  ? "Получение ETH за"
                  : "Продажа ETH за"}{" "}
                {choice.currency}
              </b>
              <code>{wallet}</code>
              {status && <p role="status">{status}</p>}
              {url ? (
                <a
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => sheet.current?.close()}
                >
                  Перейти в Transak
                </a>
              ) : (
                <button
                  className="primary"
                  disabled={busy || Boolean(status)}
                  onClick={() => begin(choice)}
                >
                  {busy ? "Создаём сессию…" : "Создать тестовую сессию"}
                </button>
              )}
            </>
          )}
          <button disabled={busy} onClick={() => sheet.current?.close()}>
            Закрыть
          </button>
        </section>
      </dialog>
    </>
  )
}
