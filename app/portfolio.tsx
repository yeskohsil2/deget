import { money, quoteLabel, rates, valueInFiat, type Prices } from "./prices"
import { live, ethName } from "../shared/network.ts"
import { Profiles, title } from "./profiles"
import { Checks, linkedCheck } from "./checks"
import { Security } from "./security"
import { usesDevice } from "./device"
import { vaultName } from "./vault"
import { feedback, hapticSetting } from "./bridge"
import { Icon, Token } from "./icons"
import { History } from "./history"
import { Checkout } from "./checkout"
import { Swap } from "./swap"
import { Send } from "./send"
import { Contacts } from "./records"
import { useCallback, useEffect, useRef, useState } from "react"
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
          <Icon name="close" />
        </button>
        <Icon name="deposit" />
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
              feedback("success")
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
  created,
  addresses,
  lock,
  upgrade,
}: {
  created: boolean
  addresses: Accounts
  lock: () => void
  upgrade?: () => void
}) {
  const [name, rename] = useState(() => title(vaultName))
  const [asset, select] = useState<Asset>("ETH")
  const [tab, setTab] = useState(() =>
    !live && linkedCheck() ? "Чеки" : "Кошелёк",
  )
  const [hidden, hide] = useState(false)
  const [currency, setCurrency] = useState("₸")
  const detail = useRef<HTMLDialogElement>(null)
  const start = useRef<number | null>(null)
  const [pull, setPull] = useState(0)
  const [vibrate, toggle] = useState(
    () => localStorage.getItem(hapticSetting) !== "off",
  )
  const [copied, copy] = useState("")
  const profiles = useRef<HTMLDialogElement>(null)
  const picker = useRef<HTMLDialogElement>(null)
  const account = addresses[asset]
  useEffect(() => {
    if (!copied) return
    const timer = setTimeout(() => copy(""), 1800)
    return () => clearTimeout(timer)
  }, [copied])
  useEffect(() => {
    function link() {
      if (!live && linkedCheck()) setTab("Чеки")
    }
    window.addEventListener("hashchange", link)
    return () => window.removeEventListener("hashchange", link)
  }, [])
  function navigate(label: string) {
    if (tab !== label) feedback("selection")
    setTab(label)
    window.scrollTo(0, 0)
  }
  const [receive, open] = useState(false)
  const [send, showSend] = useState(false)
  const [prices, setPrices] = useState<Prices>([])
  useEffect(() => {
    if (!live) return
    const controller = new AbortController()
    function update() {
      void rates(
        AbortSignal.any([controller.signal, AbortSignal.timeout(10000)]),
      )
        .then(setPrices)
        .catch(() => setPrices([]))
    }
    update()
    const timer = setInterval(update, 60000)
    return () => {
      clearInterval(timer)
      controller.abort()
    }
  }, [])
  const [balances, setBalances] = useState<Partial<Record<Asset, bigint>>>({})
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  const request = useRef<AbortController | null>(null)

  const refresh = useCallback(async () => {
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
  }, [addresses])
  useEffect(() => {
    const id = window.setTimeout(() => void refresh(), 0)
    return () => {
      window.clearTimeout(id)
      request.current?.abort()
    }
  }, [refresh])
  function valuation(asset: Asset) {
    return valueInFiat(prices, asset, currency, balances[asset])
  }
  const total = assets.reduce<bigint | undefined>((sum, asset) => {
    const value = valuation(asset)
    return sum === undefined || value === undefined ? undefined : sum + value
  }, 0n)
  function amount(token: Asset) {
    const value = balances[token]
    return hidden
      ? "••••"
      : loading
        ? "…"
        : value === undefined
          ? "—"
          : formatUnits(value, token === "ETH" ? 18 : token === "USDC" ? 6 : 9)
  }
  return (
    <>
      {created && (
        <div aria-live="polite" className="celebration">
          <Icon name="party" />
          Кошелёк готов
        </div>
      )}
      {!live && tab === "Чеки" ? (
        <Checks
          from={addresses.ETH}
          back={() => {
            navigate("Кошелёк")
            void refresh()
          }}
        />
      ) : tab === "Обмен" ? (
        <Swap
          from={addresses.ETH}
          pending={() => {
            select("ETH")
            navigate("Кошелёк")
            showSend(true)
          }}
        />
      ) : tab === "История" ? (
        <History addresses={addresses} />
      ) : tab === "Адреса" ? (
        <Contacts />
      ) : tab === "Настройки" ? (
        <section className="settings">
          <h1>Настройки</h1>
          <Security lock={lock} />
          {usesDevice(localStorage.getItem(vaultName) ?? "") ? (
            <p>Защита включена · Код и ключ доступа</p>
          ) : upgrade ? (
            <button className="deviceOption" onClick={upgrade}>
              <Icon name="face" />
              Настроить подтверждение устройства
            </button>
          ) : (
            <p>Защита включена · Код из 4 цифр</p>
          )}
          <label>
            Валюта баланса
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
            >
              <option value="₸">Казахстанский тенге</option>
              <option value="₽">Российский рубль</option>
              <option value="$">Доллар США</option>
            </select>
          </label>
          <button
            className="toggle"
            role="switch"
            aria-checked={vibrate}
            onClick={() => {
              localStorage.setItem(hapticSetting, vibrate ? "off" : "on")
              toggle(!vibrate)
              if (!vibrate) feedback("impact")
            }}
          >
            Тактильный отклик
            <span />
          </button>
          <button
            onClick={() => {
              feedback("impact")
              lock()
            }}
          >
            Заблокировать
          </button>
          <details>
            <summary>{live ? "Основные сети" : "Тестовые сети"}</summary>
            {live ? (
              <p>
                ETH и USDC в Ethereum, SOL в Solana и TON в TON. Переводы
                необратимы.
              </p>
            ) : (
              <p>
                ETH и USDC · Sepolia, SOL · Solana Devnet, TON · TON Testnet.
                Для тестовых активов нет рыночных цен. Прочерки обозначают
                недоступные данные о цене, изменении за 24 часа и стоимости.
              </p>
            )}
            <p>
              Для EVM доступны переводы на обычные адреса, для Solana — на
              адреса кошельков, для TON — без комментария. Обмен через Uniswap
              V3 в {ethName}.
            </p>
          </details>
          <details>
            <summary>Конфиденциальность</summary>
            <p>
              При загрузке балансов и истории публичные адреса передаются через
              сервер узлам сетей и индексаторам. Имена и адреса контактов
              хранятся на устройстве без шифрования.
            </p>
          </details>
          <details>
            <summary>Покупка и продажа</summary>
            <p>
              {live
                ? "Transak проверяет страну и личность клиента."
                : "Transak в тестовом режиме. Не используйте настоящие деньги или документы."}{" "}
              Провайдер получает IP и при покупке адрес получения. Курс,
              комиссия и проверка личности доступны у провайдера.
            </p>
          </details>
        </section>
      ) : (
        <article
          onTouchStart={(e) => {
            start.current =
              window.scrollY === 0 && e.touches.length === 1
                ? e.touches[0].clientY
                : null
          }}
          onTouchMove={(e) => {
            if (start.current !== null)
              setPull(Math.max(0, e.touches[0].clientY - start.current))
          }}
          onTouchCancel={() => {
            setPull(0)
            start.current = null
          }}
          onTouchEnd={() => {
            if (pull >= 72 && !loading && window.scrollY === 0) {
              feedback("impact")
              void refresh()
            }
            start.current = null
            setPull(0)
          }}
        >
          <div className="toolbar">
            <button
              aria-label={hidden ? "Показать баланс" : "Скрыть баланс"}
              onClick={() => {
                feedback("selection")
                hide(!hidden)
              }}
            >
              <Icon name={hidden ? "hidden" : "eye"} />
            </button>
            <button
              className="chip"
              onClick={() => {
                feedback("impact")
                profiles.current?.showModal()
              }}
            >
              <Icon name="Кошелёк" />
              <span>{name}</span>
              <Icon name="down" />
            </button>
            <button
              aria-label="Открыть настройки"
              onClick={() => navigate("Настройки")}
            >
              <Icon name="Настройки" />
            </button>
          </div>
          {pull > 16 && (
            <p>{pull >= 72 ? "Отпустите для обновления" : "Потяните вниз"}</p>
          )}
          <h1 aria-label="Общий баланс">
            {hidden ? "••••" : loading ? "…" : money(total, currency)}
          </h1>
          <button
            className="account"
            aria-label="Скопировать текущий адрес"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(account)
                copy("Скопировано")
                feedback("success")
              } catch {
                copy("Не удалось скопировать")
                feedback("error")
              }
            }}
          >
            <span>
              {copied ||
                (hidden
                  ? "••••••"
                  : account.slice(0, 6) + "…" + account.slice(-4))}
            </span>
            <Icon name="copy" />
          </button>
          <dialog ref={profiles} aria-label="Мои кошельки">
            <section>
              <button
                className="close"
                aria-label="Закрыть"
                onClick={() => profiles.current?.close()}
              >
                <Icon name="close" />
              </button>
              <Profiles rename={rename} />
            </section>
          </dialog>
          <dialog ref={picker} aria-label="Сеть и актив">
            <section>
              <h2>Сеть и актив</h2>
              <button
                className="close"
                aria-label="Закрыть"
                onClick={() => picker.current?.close()}
              >
                <Icon name="close" />
              </button>
              <div className="list">
                {assets.map((item) => (
                  <button
                    key={item}
                    aria-pressed={asset === item}
                    onClick={() => {
                      select(item)
                      copy("")
                      feedback("selection")
                      picker.current?.close()
                    }}
                  >
                    <Token asset={item} />
                    <span>
                      {item}
                      <em>{networks[item]}</em>
                    </span>
                    {asset === item && <Icon name="check" />}
                  </button>
                ))}
              </div>
            </section>
          </dialog>
          <div className="actions">
            <button
              onClick={() => {
                feedback("impact")
                showSend(true)
              }}
            >
              <Icon name="Отправить" />
              Отправить
            </button>
            <button
              onClick={() => {
                feedback("impact")
                open(true)
              }}
            >
              <Icon name="Получить" />
              Получить
            </button>
            <button onClick={() => navigate("Обмен")}>
              <Icon name="Обменять" />
              Обменять
            </button>
            <Checkout wallet={addresses.ETH} />
          </div>
          <h2>
            Активы{" "}
            <button
              className="scope"
              onClick={() => picker.current?.showModal()}
            >
              {networks[asset]} · {asset}
              <Icon name="down" />
            </button>
          </h2>
          <div className="list" aria-busy={loading}>
            {assets.map((token) => (
              <button
                key={token}
                aria-pressed={asset === token}
                onClick={() => {
                  select(token)
                  copy("")
                  feedback("impact")
                  detail.current?.showModal()
                }}
              >
                <Token asset={token} />
                <span>
                  {
                    {
                      ETH: "Ethereum",
                      USDC: "USDC",
                      SOL: "Solana",
                      TON: "Toncoin",
                    }[token]
                  }
                  <em aria-label="Цена и изменение за 24 часа">
                    {live
                      ? quoteLabel(prices, token, currency)
                      : networks[token] + " · —"}
                  </em>
                </span>
                <b>
                  <span className="quantity">{amount(token)}</span>
                  <em>
                    {hidden
                      ? "••"
                      : loading
                        ? "…"
                        : money(valuation(token), currency)}
                  </em>
                </b>
              </button>
            ))}
          </div>
          {!live && (
            <button className="checkLink" onClick={() => navigate("Чеки")}>
              <Icon name="gift" />
              Чеки <span>Создать или активировать</span>
            </button>
          )}
          {failed && <p role="alert">Часть балансов недоступна</p>}
          <dialog ref={detail}>
            <section>
              <button
                className="close"
                onClick={() => detail.current?.close()}
                aria-label="Закрыть"
              >
                <Icon name="close" />
              </button>
              <Token asset={asset} />
              <h2>
                {amount(asset)} {asset}
              </h2>
              <p>{networks[asset]}</p>
              <button
                className="primary"
                onClick={() => {
                  detail.current?.close()
                  showSend(true)
                }}
              >
                Отправить
              </button>
              <button
                onClick={() => {
                  detail.current?.close()
                  open(true)
                }}
              >
                Получить
              </button>
            </section>
          </dialog>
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
      <nav aria-label="Основные разделы">
        {(["Кошелёк", "История", "Адреса", "Обмен", "Настройки"] as const).map(
          (label) => (
            <button
              key={label}
              aria-current={tab === label ? "page" : undefined}
              onClick={() => navigate(label)}
            >
              <Icon
                key={String(tab === label)}
                name={label === "Обмен" ? "Обменять" : label}
              />
              {label}
            </button>
          ),
        )}
      </nav>
    </>
  )
}
