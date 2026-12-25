import { useState } from "react"
import { z } from "zod"
import { isAddress, formatUnits } from "viem"
import { isAddress as isSolana } from "@solana/kit"
import { Address } from "@ton/core"
import { assets, networks, type Asset } from "./accounts"

const transactions = z
  .array(
    z.object({
      id: z.string().max(128),
      time: z.string().nullable(),
      amount: z.string().regex(/^\d+$/).optional(),
      status: z.boolean().optional(),
      direction: z.enum(["in", "out", "self"]).optional(),
    }),
  )
  .max(10)
export function History({ asset, account }: { asset: Asset; account: string }) {
  const [items, setItems] = useState<z.infer<typeof transactions>>()
  const [status, setStatus] = useState("")
  const [busy, setBusy] = useState(false)
  async function load() {
    setBusy(true)
    setStatus("")
    setItems(undefined)
    try {
      const response = await fetch("/api/history", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ asset, account }),
        signal: AbortSignal.timeout(15000),
      })
      if (!response.ok) throw new Error("Unavailable")
      setItems(transactions.parse(await response.json()))
    } catch {
      setStatus("Не удалось получить историю. Повторите запрос.")
    } finally {
      setBusy(false)
    }
  }
  return (
    <section>
      <h1>История</h1>
      <p>
        {asset === "USDC"
          ? "До 10 переводов среди 100 последних событий ERC-20"
          : "До 10 последних транзакций"}{" "}
        · {asset} · {networks[asset]}
      </p>
      <button disabled={busy} onClick={load}>
        {busy ? "Загрузка…" : "Запросить по адресу"}
      </button>
      {status && <p role="alert">{status}</p>}
      {items?.length === 0 && <p>В выборке нет операций</p>}
      {items?.map((item, index) => (
        <div className="record" key={item.id + index}>
          <p>
            {item.time
              ? new Date(item.time).toLocaleString("ru-RU")
              : "Дата неизвестна"}
          </p>
          {item.status === false ? (
            <p role="alert">Операция не выполнена</p>
          ) : (
            item.amount !== undefined && (
              <p>
                {item.direction === "self"
                  ? "Себе"
                  : item.direction === "in"
                    ? "Получено"
                    : "Отправлено"}{" "}
                · {formatUnits(BigInt(item.amount), asset === "USDC" ? 6 : 18)}{" "}
                {asset}
              </p>
            )
          )}
          <code>{item.id}</code>
        </div>
      ))}
    </section>
  )
}

export function validDestination(asset: Asset, value: string) {
  try {
    if (asset === "ETH" || asset === "USDC")
      return isAddress(value) && !/^0x0{40}$/.test(value)
    if (asset === "SOL") return isSolana(value) && value !== "1".repeat(32)
    return Address.parseFriendly(value).isTestOnly
  } catch {
    return false
  }
}

const contacts = z
  .array(
    z.object({
      name: z.string().min(1).max(48),
      address: z.string().max(96),
      asset: z.enum(assets),
    }),
  )
  .max(200)
const storageKey = "degen.contacts.testnet"

function readContacts() {
  try {
    return contacts.parse(JSON.parse(localStorage.getItem(storageKey) ?? "[]"))
  } catch {
    return null
  }
}

export function Contacts() {
  const [items, setItems] = useState(readContacts)
  const [status, setStatus] = useState("")
  function save(next: z.infer<typeof contacts>) {
    try {
      localStorage.setItem(storageKey, JSON.stringify(contacts.parse(next)))
      setItems(next)
      setStatus("")
      return true
    } catch {
      setStatus(
        "Не удалось сохранить список. Проверьте свободное место и лимит 200 записей.",
      )
      return false
    }
  }
  if (!items)
    return <p role="alert">Адресная книга недоступна. Записи не изменены.</p>
  return (
    <section>
      <h1>Адреса</h1>
      <p>
        Публичные адреса и имена хранятся на этом устройстве без шифрования.
      </p>
      <form
        onSubmit={(event) => {
          event.preventDefault()
          const form = event.currentTarget
          const data = new FormData(form)
          const asset = z.enum(assets).parse(data.get("asset"))
          const name = String(data.get("name")).trim()
          const address = String(data.get("address")).trim()
          if (!name || !validDestination(asset, address))
            return setStatus("Проверьте имя, сеть и адрес.")
          if (
            items.some(
              (item) => item.address === address && item.asset === asset,
            )
          )
            return setStatus("Этот адрес уже сохранён.")
          if (save([...items, { name, address, asset }])) form.reset()
        }}
      >
        <select name="asset" aria-label="Сеть">
          {assets.map((a) => (
            <option key={a} value={a}>
              {a} · {networks[a]}
            </option>
          ))}
        </select>
        <input
          name="name"
          aria-label="Имя"
          maxLength={48}
          required
          placeholder="Имя"
        />
        <input
          name="address"
          aria-label="Адрес"
          maxLength={96}
          required
          placeholder="Адрес"
          spellCheck={false}
        />
        <button className="primary">Сохранить</button>
      </form>
      {status && <p role="status">{status}</p>}
      {!items.length && <p>Нет сохранённых адресов</p>}
      {items.map((item, index) => (
        <details key={item.asset + item.address}>
          <summary>
            {item.name} · {item.asset} · {networks[item.asset]}
          </summary>
          <code>{item.address}</code>
          <button
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(item.address)
                setStatus("Адрес скопирован")
              } catch {
                setStatus("Скопируйте вручную")
              }
            }}
          >
            Скопировать
          </button>
          <button
            onClick={() => {
              if (window.confirm("Удалить адрес?"))
                save(items.filter((_, i) => i !== index))
            }}
          >
            Удалить
          </button>
        </details>
      ))}
    </section>
  )
}
