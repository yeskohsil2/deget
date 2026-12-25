"use client"

import { feedback } from "./bridge"
import { useEffect, useRef, useState } from "react"
import { accounts, type Accounts } from "./accounts"
import { Portfolio } from "./portfolio"
import { Artwork } from "./artwork"
import { restore, seal, unseal, vaultName, words } from "./vault"

type Step = "start" | "backup" | "verify" | "import" | "locked" | "open"

export function Wallet() {
  const [step, change] = useState<Step>(() =>
    localStorage.getItem(vaultName) === null ? "start" : "locked",
  )
  const [addresses, setAddresses] = useState<Accounts>()
  const [error, fail] = useState("")
  const [busy, wait] = useState(false)
  const secret = useRef<Uint8Array<ArrayBuffer> | null>(null)
  const [phrase, show] = useState("")
  const epoch = useRef(0)

  function reset() {
    setAddresses(undefined)
    epoch.current++
    secret.current?.fill(0)
    secret.current = null
    show("")
    fail("")
    wait(false)
    change(localStorage.getItem(vaultName) === null ? "start" : "locked")
  }

  useEffect(() => {
    function hide() {
      if (document.hidden) reset()
    }
    function sync(event: StorageEvent) {
      if (!event.key || event.key === vaultName) reset()
    }
    document.addEventListener("visibilitychange", hide)
    window.addEventListener("pagehide", reset)
    window.addEventListener("storage", sync)
    const timeout = setTimeout(reset, 300000)
    return () => {
      clearTimeout(timeout)
      document.removeEventListener("visibilitychange", hide)
      window.removeEventListener("pagehide", reset)
      window.removeEventListener("storage", sync)
    }
  }, [step])

  async function submit(form: HTMLFormElement) {
    if (busy) return
    const generation = epoch.current
    const fields = new FormData(form)
    const password = String(fields.get("password"))
    const unlocking = step === "locked"
    if (!unlocking && password !== fields.get("confirm"))
      return fail("Пароли не совпадают.")
    let entropy: Uint8Array<ArrayBuffer> | undefined
    if (!unlocking) {
      try {
        entropy = restore(String(fields.get("words")))
      } catch {
        return fail("Проверьте написание и порядок слов.")
      }
      if (
        step === "verify" &&
        (!secret.current || words(entropy) !== words(secret.current))
      ) {
        entropy.fill(0)
        return fail("Запись не совпадает. Проверьте фразу.")
      }
    }
    fail("")
    form.reset()
    wait(true)
    try {
      if (!entropy)
        entropy = await unseal(localStorage.getItem(vaultName) ?? "", password)
      const derived = await accounts(entropy)
      if (!unlocking) {
        const record = await seal(entropy, password)
        await navigator.locks.request(vaultName, () => {
          if (generation !== epoch.current) return
          if (localStorage.getItem(vaultName) !== null)
            throw new Error("Vault exists")
          localStorage.setItem(vaultName, record)
        })
      }
      if (generation !== epoch.current || document.hidden) return
      secret.current?.fill(0)
      secret.current = null
      feedback("success")
      setAddresses(derived)
      change("open")
    } catch {
      if (generation === epoch.current)
        fail(
          unlocking
            ? "Неверный пароль или повреждены данные."
            : "Не удалось сохранить кошелёк. Проверьте место на устройстве.",
        )
    } finally {
      entropy?.fill(0)
      if (generation === epoch.current) wait(false)
    }
  }

  if (step === "start")
    return (
      <section className="welcome">
        <Artwork />
        <div>
          <h1>Один кошелёк для трёх сетей</h1>
          <p>Ethereum, Solana и TON. Для тестов используйте отдельную фразу.</p>
        </div>
        <div className="welcomeActions">
          <button
            className="primary"
            onClick={() => {
              feedback("impact")
              secret.current = crypto.getRandomValues(new Uint8Array(16))
              show(words(secret.current))
              change("backup")
            }}
          >
            Создать кошелёк
          </button>
          <button onClick={() => change("import")}>
            Восстановить по фразе
          </button>
        </div>
      </section>
    )
  if (step === "backup")
    return (
      <section>
        <h1>Запишите 12 слов</h1>
        <p>
          Сохраните порядок на бумаге. Не делайте снимок экрана и никому не
          отправляйте слова.
        </p>
        <ol>
          {phrase.split(" ").map((word, index) => (
            <li key={index}>{word}</li>
          ))}
        </ol>
        <button
          className="primary"
          onClick={() => {
            show("")
            change("verify")
          }}
        >
          Проверить запись
        </button>
        <button onClick={reset}>Отменить</button>
      </section>
    )
  if (step === "open" && addresses)
    return <Portfolio addresses={addresses} lock={reset} />
  const locked = step === "locked"
  return (
    <form
      key={step}
      autoComplete="off"
      onSubmit={(event) => {
        event.preventDefault()
        void submit(event.currentTarget)
      }}
    >
      <section>
        <h1>
          {locked
            ? "Введите пароль"
            : step === "verify"
              ? "Проверьте запись"
              : "Восстановление"}
        </h1>
        {!locked && (
          <label>
            Слова на английском через пробел
            <textarea
              name="words"
              required
              rows={4}
              spellCheck={false}
              autoCorrect="off"
              autoCapitalize="off"
              maxLength={300}
            />
          </label>
        )}
        <label>
          {locked ? "Пароль" : "Пароль от 12 символов"}
          <input
            name="password"
            required
            type="password"
            autoComplete="off"
            minLength={12}
            maxLength={256}
          />
        </label>
        {!locked && (
          <label>
            Повторите пароль
            <input name="confirm" required type="password" autoComplete="off" />
          </label>
        )}
        {error && <p role="alert">{error}</p>}
        <button className="primary" disabled={busy}>
          {busy ? "Обработка…" : locked ? "Открыть" : "Зашифровать"}
        </button>
        {!locked && (
          <button type="button" onClick={reset}>
            Отменить
          </button>
        )}
      </section>
    </form>
  )
}
