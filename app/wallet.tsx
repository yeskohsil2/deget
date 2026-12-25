"use client"

import { Pad } from "./pad"
import { VerifyWords } from "./verify-words"
import { Icon } from "./icons"
import { registerDevice, sealDevice, usesDevice, unlock } from "./device"
import { feedback } from "./bridge"
import { useEffect, useRef, useState } from "react"
import { accounts, type Accounts } from "./accounts"
import { Portfolio } from "./portfolio"
import { Artwork } from "./artwork"
import { restore, seal, unseal, vaultName, words } from "./vault"

type Step =
  | "start"
  | "backup"
  | "verify"
  | "import"
  | "locked"
  | "open"
  | "protection"
  | "pin"
  | "password"
  | "upgrade"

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
  const previous = useRef<string | null>(null)
  const [credential, bind] = useState("")
  const [supported, available] = useState<boolean>()
  useEffect(() => {
    async function check() {
      try {
        return Boolean(
          (location.hostname === "localhost" ||
            location.protocol === "https:") &&
          window.PublicKeyCredential &&
          (await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()),
        )
      } catch {
        return false
      }
    }
    void check().then(available)
  }, [])

  function reset() {
    setAddresses(undefined)
    epoch.current++
    previous.current = null
    bind("")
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

  function next(target: Step) {
    fail("")
    change(target)
  }
  function reject(message: string) {
    feedback("error")
    fail(message)
  }
  async function enroll() {
    const generation = epoch.current
    wait(true)
    fail("")
    try {
      const id = await registerDevice()
      if (generation !== epoch.current || document.hidden) return
      bind(id)
      next("pin")
    } catch {
      if (generation === epoch.current)
        reject(
          "Устройство не подтвердило доступ. Повторите попытку или отмените настройку.",
        )
    } finally {
      if (generation === epoch.current) wait(false)
    }
  }
  async function submit(input: string) {
    if (busy) return
    const generation = epoch.current
    const unlocking = step === "locked"
    let entropy: Uint8Array<ArrayBuffer> | undefined
    wait(true)
    fail("")
    try {
      const stored = localStorage.getItem(vaultName)
      if (step === "upgrade") {
        if (!stored || usesDevice(stored)) return reset()
        entropy = await unseal(stored, input)
        if (generation !== epoch.current || document.hidden) return
        previous.current = stored
        secret.current = entropy.slice()
        next("protection")
        return
      }
      entropy = unlocking
        ? await unlock(stored ?? "", input)
        : secret.current?.slice()
      if (!entropy || generation !== epoch.current || document.hidden) return
      const derived = await accounts(entropy)
      if (generation !== epoch.current || document.hidden) return
      if (!unlocking) {
        const record =
          step === "pin"
            ? await sealDevice(entropy, credential, input)
            : await seal(entropy, input)
        await navigator.locks.request(vaultName, () => {
          if (generation !== epoch.current || document.hidden) return
          if (localStorage.getItem(vaultName) !== previous.current)
            throw new Error("Wallet changed")
          localStorage.setItem(vaultName, record)
        })
      }
      if (generation !== epoch.current || document.hidden) return
      secret.current?.fill(0)
      secret.current = null
      previous.current = null
      bind("")
      feedback("success")
      setAddresses(derived)
      next("open")
    } catch {
      if (generation === epoch.current)
        reject(
          step === "pin"
            ? "Не удалось сохранить код. Подтвердите доступ или смените способ входа."
            : unlocking && usesDevice(localStorage.getItem(vaultName) ?? "")
              ? "Проверьте код и подтвердите вход на устройстве."
              : unlocking || step === "upgrade"
                ? "Не удалось открыть кошелёк. Проверьте пароль."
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
            feedback("selection")
            change("verify")
          }}
        >
          Проверить запись
        </button>
        <button onClick={reset}>Отменить</button>
      </section>
    )

  if (step === "verify")
    return (
      <VerifyWords
        phrase={phrase}
        done={() => {
          show("")
          next("protection")
        }}
        back={() => next("backup")}
      />
    )
  if (step === "open" && addresses)
    return (
      <Portfolio
        addresses={addresses}
        lock={reset}
        upgrade={() => next("upgrade")}
      />
    )
  if (step === "import")
    return (
      <form
        className="setup"
        autoComplete="off"
        onSubmit={(e) => {
          e.preventDefault()
          try {
            secret.current = restore(
              String(new FormData(e.currentTarget).get("words")),
            )
            e.currentTarget.reset()
            feedback("selection")
            next("protection")
          } catch {
            reject("Проверьте написание и порядок слов.")
          }
        }}
      >
        <section>
          <h1>Восстановление</h1>
          <p>Введите слова тестового кошелька по порядку через пробел.</p>
          <textarea
            name="words"
            aria-label="Фраза восстановления"
            placeholder="Слова на английском"
            required
            rows={5}
            spellCheck={false}
            autoCorrect="off"
            autoCapitalize="off"
            maxLength={300}
          />
          {error && <p role="alert">{error}</p>}
          <button className="primary">Продолжить</button>
          <button type="button" className="quiet" onClick={reset}>
            Отменить
          </button>
        </section>
      </form>
    )
  if (step === "protection")
    return (
      <section className="setup">
        <Icon name="face" />
        <h1>Защитите кошелёк</h1>
        <p>
          {supported === false
            ? "В этом браузере ключи доступа недоступны. Откройте кошелёк в браузере с поддержкой ключей доступа."
            : "Создайте ключ доступа и код из четырёх цифр. Вход подтверждается через Face ID, отпечаток или код устройства."}
        </p>
        {error && <p role="alert">{error}</p>}
        {supported !== false && (
          <button
            className="primary"
            disabled={busy || !supported}
            onClick={enroll}
          >
            {busy ? "Подтвердите на устройстве" : "Код и ключ доступа"}
          </button>
        )}
        {!addresses && (
          <button
            className={supported === false ? "primary" : ""}
            disabled={busy}
            onClick={() => next("password")}
          >
            Использовать пароль
          </button>
        )}
        <button className="quiet" disabled={busy} onClick={reset}>
          Отменить
        </button>
      </section>
    )
  const locked = step === "locked"
  if (
    step === "pin" ||
    (locked && usesDevice(localStorage.getItem(vaultName) ?? ""))
  )
    return (
      <Pad
        create={!locked}
        busy={busy}
        error={error}
        submit={submit}
        back={locked ? undefined : () => next("protection")}
      />
    )
  const existing = locked || step === "upgrade"
  return (
    <form
      className="setup"
      key={step}
      autoComplete="off"
      onSubmit={(event) => {
        event.preventDefault()
        const data = new FormData(event.currentTarget)
        const password = String(data.get("password"))
        if (!existing && password !== data.get("confirm"))
          return reject("Пароли не совпадают.")
        event.currentTarget.reset()
        void submit(password)
      }}
    >
      <section>
        <Icon name="shield" />
        <h1>{existing ? "Введите пароль" : "Придумайте пароль"}</h1>
        {step === "upgrade" && (
          <p>
            Подтвердите текущий пароль. Сохраните фразу восстановления перед
            сменой способа входа.
          </p>
        )}
        <input
          name="password"
          aria-label="Пароль"
          placeholder={existing ? "Пароль" : "От 12 символов"}
          type="password"
          required
          autoComplete="off"
          minLength={12}
          maxLength={256}
        />
        {!existing && (
          <input
            name="confirm"
            aria-label="Повторите пароль"
            type="password"
            required
            placeholder="Повторите пароль"
            autoComplete="off"
          />
        )}
        {error && <p role="alert">{error}</p>}
        <button className="primary" disabled={busy}>
          {busy
            ? "Проверяем…"
            : locked
              ? "Открыть"
              : existing
                ? "Продолжить"
                : "Зашифровать"}
        </button>
        {!locked && (
          <button
            type="button"
            className="quiet"
            disabled={busy}
            onClick={() => (existing ? next("open") : next("protection"))}
          >
            Назад
          </button>
        )}
      </section>
    </form>
  )
}
