import { Checkout } from "./checkout"
import { Swap } from "./swap"
import { Send } from "./send"
import { Contacts, History } from "./records"
import { useEffect, useRef, useState } from "react"
import { formatUnits } from "viem"
import { toCanvas } from "qrcode"
import { assets, networks, type Accounts, type Asset } from "./accounts"

function Receive({
  asset,
  account,
  close,
}: {
  asset: Asset
  account: string
  close: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const [status, setStatus] = useState("")
  useEffect(() => {
    dialog.current?.showModal()
    if (canvas.current)
      void toCanvas(canvas.current, account, { width: 232, margin: 4 }).catch(
        () => setStatus("QR недоступен. Скопируйте адрес."),
      )
  }, [account])
  return (
    <dialog ref={dialog} onClose={close} aria-label="Получить">
      <section>
        <button
          className="close"
          onClick={() => dialog.current?.close()}
          aria-label="Закрыть"
        >
          ×
        </button>
        <h2>Получить {asset}</h2>
        <p>Только {networks[asset]}</p>
        <canvas ref={canvas} aria-label="QR адреса" />
        <code>{account}</code>
        {status && <p role="status">{status}</p>}
        <button
          className="primary"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(account)
              setStatus("Адрес скопирован")
            } catch {
              setStatus("Выделите и скопируйте адрес вручную.")
            }
          }}
        >
          Скопировать адрес
        </button>
      </section>
    </dialog>
  )
}

async function loadBalance(asset: Asset, account: string, signal: AbortSignal) {
  const response = await fetch("/api/balance", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ asset, account }),
    signal,
  })
  if (!response.ok) throw new Error("RPC unavailable")
  const data: unknown = await response.json()
  if (
    !data ||
    typeof data !== "object" ||
    !("amount" in data) ||
    typeof data.amount !== "string" ||
    !/^\d+$/.test(data.amount)
  )
    throw new Error("Invalid amount")
  return BigInt(data.amount)
}

export function Portfolio({
  addresses,
  lock,
}: {
  addresses: Accounts
  lock: () => void
}) {
  const [asset, select] = useState<Asset>("ETH")
  const [tab, navigate] = useState("Кошелёк")
  const [receive, open] = useState(false)
  const [send, showSend] = useState(false)
  const [balances, setBalances] = useState<Partial<Record<Asset, bigint>>>({})
  const [loading, setLoading] = useState(false)
  const [failed, setFailed] = useState(false)
  const request = useRef<AbortController | null>(null)
  useEffect(() => () => request.current?.abort(), [])
  async function refresh() {
    request.current?.abort()
    const controller = new AbortController()
    request.current = controller
    setLoading(true)
    setFailed(false)
    const next: Partial<Record<Asset, bigint>> = {}
    await Promise.all(
      assets.map(async (token) => {
        try {
          next[token] = await loadBalance(
            token,
            addresses[token],
            AbortSignal.any([controller.signal, AbortSignal.timeout(16000)]),
          )
        } catch {
          if (!controller.signal.aborted) setFailed(true)
        }
      }),
    )
    if (!controller.signal.aborted) {
      setBalances(next)
      setLoading(false)
    }
  }
  function amount(token: Asset) {
    const value = balances[token]
    return loading
      ? "…"
      : value === undefined
        ? "—"
        : formatUnits(value, token === "ETH" ? 18 : token === "USDC" ? 6 : 9)
  }
  return (
    <>
      {tab === "Обмен" ? (
        <Swap
          from={addresses.ETH}
          pending={() => {
            select("ETH")
            navigate("Кошелёк")
            showSend(true)
          }}
        />
      ) : tab === "История" ? (
        <History asset={asset} account={addresses[asset]} />
      ) : tab === "Адреса" ? (
        <Contacts />
      ) : (
        <article>
          <p>{networks[asset]}</p>
          <h1>
            {amount(asset)} {asset}
          </h1>
          <div className="actions">
            {
              <button onClick={() => showSend(true)}>
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M12 21V4m-7 7 7-7 7 7" />
                </svg>
                Отправить
              </button>
            }
            <button onClick={() => open(true)}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M12 3v17m-7-7 7 7 7-7" />
              </svg>
              Получить
            </button>
            <button onClick={refresh} disabled={loading}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M20 10a8 8 0 1 0-1 6M20 4v6h-6" />
              </svg>
              Обновить
            </button>
            <button onClick={lock}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <rect x="5" y="10" width="14" height="11" rx="3" />
                <path d="M8 10V7a4 4 0 0 1 8 0v3M12 15v2" />
              </svg>
              Заблокировать
            </button>
          </div>
          {asset === "ETH" && <Checkout wallet={addresses.ETH} />}
          <h2>Активы</h2>
          <div className="list">
            {assets.map((token) => (
              <button
                key={token}
                aria-pressed={token === asset}
                onClick={() => select(token)}
              >
                <strong>{token[0]}</strong>
                <span>
                  {token}
                  <em>{networks[token]}</em>
                </span>
                <b>{amount(token)}</b>
              </button>
            ))}
          </div>
          {failed && (
            <p role="alert">Не все сети ответили. Повторите обновление.</p>
          )}
          <p>
            {loading
              ? "Получаем балансы…"
              : "При обновлении публичные адреса передаются узлам тестовых сетей через сервер кошелька."}
          </p>
          {send && (
            <Send
              tonPublic={addresses.tonPublic}
              asset={asset}
              from={addresses[asset]}
              close={() => showSend(false)}
            />
          )}
          {receive && (
            <Receive
              asset={asset}
              account={addresses[asset]}
              close={() => open(false)}
            />
          )}
        </article>
      )}
      <nav>
        {["Кошелёк", "История", "Адреса", "Обмен"].map((label, index) => (
          <button
            key={label}
            aria-current={tab === label ? "page" : undefined}
            onClick={() => navigate(label)}
          >
            <svg aria-hidden="true" viewBox="0 0 24 24">
              <path
                d={
                  [
                    "M3 7h18v13H3V7l14-4v4m4 5h-6v4h6",
                    "M3 12a9 9 0 1 0 3-6L3 9m0-5v5h5m4-2v6l4 2",
                    "M5 3h15v18H5zM3 7h3m-3 5h3m-3 5h3m5-7a2 2 0 1 0 4 0a2 2 0 1 0-4 0m-2 7q4-6 8 0",
                    "M3 7h18l-5-5m5 15H3l5 5",
                  ][index]
                }
              />
            </svg>
            {label}
          </button>
        ))}
      </nav>
    </>
  )
}
