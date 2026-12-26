import { useState } from "react"
import { keccak256, type Hex } from "viem"
import { vaultName, slots } from "./vault"
import { feedback } from "./bridge"
import { Icon } from "./icons"

export function switchTo(slot: string) {
  if (!slots.includes(slot)) return
  sessionStorage.setItem("deget.slot", slot)
  location.reload()
}
export function title(slot: string) {
  return (
    localStorage.getItem(slot + ".label") ||
    "Кошелёк " + (slots.indexOf(slot) + 1)
  )
}
export class QuotaError extends Error {}
export async function reserve(address: Hex) {
  const launch = new URLSearchParams(location.hash.slice(1))
  if (!launch.has("tgWebAppData") && !launch.has("tgWebAppVersion")) return
  const data = launch.get("tgWebAppData")
  if (data || launch.has("tgWebAppVersion")) {
    try {
      const result = await fetch("/api/quota", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        redirect: "error",
        cache: "no-store",
        signal: AbortSignal.timeout(10000),
        body: JSON.stringify({ data: data ?? "", wallet: keccak256(address) }),
      })
      if (result.status === 409)
        throw new QuotaError("У этого аккаунта уже пять кошельков.")
      if (result.status === 403)
        throw new QuotaError(
          "Данные Telegram устарели или не прошли проверку. Запустите приложение через бота.",
        )
      if (result.status === 503)
        throw new QuotaError(
          "Сервер лимитов недоступен. Проверьте настройки бота и базы данных.",
        )
      if (result.status === 404)
        throw new QuotaError(
          "Сервер кошелька не обновлён. Не найден /api/quota.",
        )
      if (result.ok) {
        const body = await result.json()
        if (body.reserved === true) return
        if (
          body.mode === "device" &&
          process.env.NEXT_PUBLIC_NETWORK !== "mainnet"
        )
          return
      }
    } catch (error) {
      if (error instanceof QuotaError) throw error
    }
  }
  throw new QuotaError(
    "Нет ответа сервера кошелька. Проверьте подключение и повторите ввод PIN.",
  )
}

export function Switcher() {
  const others = slots.filter(
    (slot) => slot !== vaultName && localStorage.getItem(slot),
  )
  if (!others.length) return null
  return (
    <details className="switcher">
      <summary>Другой кошелёк</summary>
      {others.map((slot) => (
        <button key={slot} onClick={() => switchTo(slot)}>
          {title(slot)}
        </button>
      ))}
    </details>
  )
}
export function Profiles({ rename }: { rename: (name: string) => void }) {
  const [value, edit] = useState(() => title(vaultName))
  const [status, say] = useState("")
  const free = slots.find((slot) => !localStorage.getItem(slot))
  return (
    <div className="profiles">
      <h2>Мои кошельки</h2>
      {slots
        .filter((slot) => localStorage.getItem(slot))
        .map((slot) => (
          <button
            key={slot}
            disabled={slot === vaultName}
            onClick={() => switchTo(slot)}
          >
            <span>{title(slot)}</span>
            {slot === vaultName ? <Icon name="check" /> : "Открыть"}
          </button>
        ))}
      <form
        onSubmit={(e) => {
          e.preventDefault()
          const cleaned = value.trim()
          if (
            !cleaned ||
            slots.some(
              (slot) =>
                slot !== vaultName &&
                localStorage.getItem(slot) &&
                title(slot) === cleaned,
            )
          )
            return say("Выберите другое имя")
          try {
            localStorage.setItem(vaultName + ".label", cleaned)
            rename(cleaned)
            feedback("success")
            say("Имя сохранено")
          } catch {
            say("Нет доступа к хранилищу")
          }
        }}
      >
        <input
          aria-label="Имя кошелька"
          maxLength={24}
          value={value}
          onChange={(e) => {
            edit(e.target.value)
            say("")
          }}
        />
        <button className="quiet" disabled={!value.trim()}>
          Переименовать
        </button>
      </form>
      {status && <p role="status">{status}</p>}
      {free ? (
        <button className="primary" onClick={() => switchTo(free)}>
          Добавить кошелёк
        </button>
      ) : (
        <p>Достигнут лимит в 5 кошельков</p>
      )}
    </div>
  )
}
