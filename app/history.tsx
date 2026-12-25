import { feedback } from "./bridge"
import { useEffect, useRef, useState } from "react"
import { formatUnits } from "viem"
import { z } from "zod"
import { assets, networks, type Accounts, type Asset } from "./accounts"
import { Icon } from "./icons"

const entry = z.object({
  id: z.string().min(1).max(128),
  time: z.iso.datetime().nullable(),
  status: z.boolean().optional(),
  amount: z.string().regex(/^\d+$/).optional(),
  peer: z.string().nullish(),
  direction: z.enum(["in", "out", "self"]).optional(),
})
type Entry = z.infer<typeof entry> & { asset: Asset }
const day = new Intl.DateTimeFormat("ru-RU", {
  day: "numeric",
  month: "long",
  year: "numeric",
})
const clock = new Intl.DateTimeFormat("ru-RU", {
  hour: "2-digit",
  minute: "2-digit",
})
function label(row: Entry) {
  if (row.status === false) return "Не выполнено"
  return row.direction === "in"
    ? "Получено"
    : row.direction === "out"
      ? "Отправлено"
      : row.direction === "self"
        ? "Себе"
        : "Операция"
}
function amount(row: Entry) {
  if (row.amount === undefined || row.status === false) return ""
  const sign = row.direction === "in" ? "+" : row.direction === "out" ? "−" : ""
  return (
    sign +
    formatUnits(
      BigInt(row.amount),
      row.asset === "ETH" ? 18 : row.asset === "USDC" ? 6 : 9,
    )
  )
}
function explorer(row: Entry) {
  const hash = encodeURIComponent(row.id)
  if (row.asset === "SOL")
    return "https://explorer.solana.com/tx/" + hash + "?cluster=devnet"
  if (row.asset === "TON")
    return "https://testnet.tonviewer.com/transaction/" + hash
  return "https://sepolia.etherscan.io/tx/" + hash
}
function Details({ row, close }: { row: Entry; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [message, setMessage] = useState("")
  useEffect(() => {
    dialog.current?.showModal()
  }, [])
  return (
    <dialog ref={dialog} onClose={close} aria-label="Детали операции">
      <section>
        <button
          className="close"
          aria-label="Закрыть"
          onClick={() => dialog.current?.close()}
        >
          <Icon name="close" />
        </button>
        <h2>{label(row)}</h2>
        <b>
          {amount(row)} {row.asset}
        </b>
        <p>
          {networks[row.asset]}
          {row.time && " · " + new Date(row.time).toLocaleString("ru-RU")}
        </p>
        {row.peer && <code>{row.peer}</code>}
        <h2>Хеш транзакции</h2>
        <code>{row.id}</code>
        <button
          className="primary"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(row.id)
              setMessage("Скопировано")
              feedback("success")
            } catch {
              setMessage("Выделите хеш и скопируйте вручную")
            }
          }}
        >
          Скопировать хеш
        </button>
        {message && <p role="status">{message}</p>}
        <a href={explorer(row)} target="_blank" rel="noreferrer noopener">
          Открыть в обозревателе
        </a>
      </section>
    </dialog>
  )
}
export function History({ addresses }: { addresses: Accounts }) {
  const [rows, setRows] = useState<Entry[]>([])
  const [failed, setFailed] = useState<Asset[]>([])
  const [selected, select] = useState<Entry>()
  const [busy, wait] = useState(true)
  const marker = useRef<HTMLDivElement>(null)
  const retry = useRef<() => void>(null)
  const next = useRef<() => void>(null)
  useEffect(() => {
    if (busy || !marker.current || !next.current) return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) void next.current?.()
      },
      { rootMargin: "40px" },
    )
    observer.observe(marker.current)
    return () => observer.disconnect()
  }, [busy, rows])
  useEffect(() => {
    const controller = new AbortController()
    const streams = assets.map((asset) => ({
      asset,
      cursor: "",
      done: false,
      failed: false,
      buffer: [] as Entry[],
    }))
    let active = false
    let solanaReady = 0
    const list: Entry[] = []
    async function more(retryOnly = false) {
      if (active || controller.signal.aborted) return
      active = true
      wait(true)
      await Promise.all(
        streams.map(async (stream) => {
          if (
            stream.done ||
            stream.buffer.length ||
            retryOnly !== stream.failed
          )
            return
          stream.failed = false
          const { asset, cursor } = stream
          if (asset === "SOL" && solanaReady > Date.now()) {
            await new Promise<void>((resolve) => {
              const timer = window.setTimeout(resolve, solanaReady - Date.now())
              controller.signal.addEventListener(
                "abort",
                () => {
                  window.clearTimeout(timer)
                  resolve()
                },
                { once: true },
              )
            })
            if (controller.signal.aborted) return
          }
          try {
            const response = await fetch("/api/history", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                asset,
                account: addresses[asset],
                cursor: cursor || undefined,
              }),
              signal: AbortSignal.any([
                controller.signal,
                AbortSignal.timeout(15000),
              ]),
            })
            if (asset === "SOL") solanaReady = Date.now() + 11000
            if (!response.ok) throw new Error("History unavailable")
            const items = entry.array().parse(await response.json())
            stream.buffer = items.map((item) => ({ ...item, asset }))
            stream.cursor = response.headers.get("x-next") ?? ""
            stream.done = !stream.cursor || stream.cursor === cursor
          } catch {
            stream.failed = true
          }
        }),
      )
      if (controller.signal.aborted) return
      while (
        retryOnly ||
        !streams.some((s) => !s.buffer.length && !s.done && !s.failed)
      ) {
        const source = streams
          .filter((s) => s.buffer.length)
          .sort((a, b) =>
            (b.buffer[0].time ?? "").localeCompare(a.buffer[0].time ?? ""),
          )[0]
        const item = source?.buffer.shift()
        if (!item) break
        list.push(item)
      }
      setRows(
        [...list].sort((a, b) => (b.time ?? "").localeCompare(a.time ?? "")),
      )
      setFailed(streams.filter((s) => s.failed).map((s) => s.asset))
      wait(false)
      active = false
      next.current = streams.some(
        (s) => !s.failed && (!s.done || s.buffer.length),
      )
        ? more
        : null
    }
    retry.current = () => {
      void more(true)
    }
    void more()
    return () => {
      controller.abort()
      next.current = null
    }
  }, [addresses])
  const groups = new Map<string, Entry[]>()
  for (const row of rows) {
    const date = row.time ? day.format(new Date(row.time)) : "Без даты"
    if (!groups.has(date)) groups.set(date, [])
    groups.get(date)?.push(row)
  }
  return (
    <div className="feed">
      <h1>История</h1>
      {!!failed.length && (
        <button disabled={busy} onClick={() => retry.current?.()}>
          Повторить загрузку · {failed.join(", ")}
        </button>
      )}
      {Array.from(groups, ([date, items]) => (
        <div key={date}>
          <h2>{date}</h2>
          <div className="list">
            {items.map((item, i) => (
              <button
                key={item.id + item.asset + i}
                onClick={() => {
                  feedback("impact")
                  select(item)
                }}
              >
                <Icon
                  name={
                    item.status === false
                      ? "close"
                      : item.direction === "in"
                        ? "Получить"
                        : item.direction === "out"
                          ? "Отправить"
                          : "История"
                  }
                />
                <span>
                  {label(item)}
                  <em>
                    {item.peer
                      ? item.peer.slice(0, 6) + "…" + item.peer.slice(-4)
                      : networks[item.asset]}
                  </em>
                </span>
                <b
                  className={
                    item.direction === "in" && item.status !== false
                      ? "income"
                      : ""
                  }
                >
                  <span className="quantity">{amount(item)}</span>
                  <span>{item.asset}</span>
                  <em>{item.time ? clock.format(new Date(item.time)) : "—"}</em>
                </b>
              </button>
            ))}
          </div>
        </div>
      ))}
      {!rows.length && !busy && !failed.length && <p>Операций пока нет</p>}
      <div ref={marker} role="status">
        {busy ? "Загрузка…" : ""}
      </div>
      {selected && <Details row={selected} close={() => select(undefined)} />}
    </div>
  )
}
