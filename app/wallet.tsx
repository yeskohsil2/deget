"use client"
import { live } from "../shared/network.ts"

import { reserve, QuotaError, Switcher } from "./profiles"
import { SecondInput } from "./access-input"
import { protection } from "./factor"
import { usesLocalPin, sealLocal, PinDelay } from "./local-pin"
import { Pad } from "./pad"
import { VerifyWords } from "./verify-words"
import { Icon } from "./icons"
import { registerDevice, sealDevice, usesDevice, unlock } from "./device"
import { feedback } from "./bridge"
import { useEffect, useRef, useState } from "react"
import { accounts, type Accounts } from "./accounts"
import { Portfolio } from "./portfolio"
import { Artwork } from "./artwork"
import { restore, vaultName, words } from "./vault"

type Step =
  | "start"
  | "backup"
  | "verify"
  | "import"
  | "locked"
  | "open"
  | "pin"
  | "upgrade"

export function Wallet() {
  const [step, change] = useState<Step>(() =>
    localStorage.getItem(vaultName) === null ? "start" : "locked",
  )
  const [held, hold] = useState("")
  const [created, celebrate] = useState(false)
  const [addresses, setAddresses] = useState<Accounts>()
  const [error, fail] = useState("")
  const [busy, wait] = useState(false)
  const secret = useRef<Uint8Array<ArrayBuffer> | null>(null)
  const [phrase, show] = useState("")
  const epoch = useRef(0)
  const [session, renew] = useState(0)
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
    hold("")
    setAddresses(undefined)
    epoch.current++
    renew((value) => value + 1)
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
        reject("Подтверждение отменено. Можно продолжить с кодом.")
    } finally {
      if (generation === epoch.current) wait(false)
    }
  }
  async function submit(input: string, second = "") {
    if (busy) return
    const generation = epoch.current
    const original = localStorage.getItem(vaultName) ?? ""
    const unlocking =
      step === "locked" && (usesLocalPin(original) || usesDevice(original))
    let entropy: Uint8Array<ArrayBuffer> | undefined
    wait(true)
    fail("")
    try {
      const stored = localStorage.getItem(vaultName)
      if (step === "upgrade" || (step === "locked" && !unlocking)) {
        if (!stored || usesDevice(stored)) return reset()
        entropy = await unlock(stored, input)
        if (generation !== epoch.current || document.hidden) return
        previous.current = stored
        secret.current = entropy.slice()
        next("pin")
        return
      }
      entropy = unlocking
        ? await unlock(stored ?? "", input, second)
        : secret.current?.slice()
      if (!entropy || generation !== epoch.current || document.hidden) return
      const derived = await accounts(entropy)
      if (generation !== epoch.current || document.hidden) return
      if (!unlocking) {
        if (!original) await reserve(derived.ETH as `0x${string}`)
        if (generation !== epoch.current || document.hidden) return
        const record = credential
          ? await sealDevice(entropy, credential, input)
          : await sealLocal(entropy, input)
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
      celebrate(
        !unlocking && previous.current === null && step === "pin" && !original,
      )
      setAddresses(derived)
      next("open")
    } catch (error) {
      if (generation === epoch.current)
        reject(
          error instanceof PinDelay || error instanceof QuotaError
            ? error.message
            : step === "pin"
              ? "Не удалось сохранить код. Проверьте доступ к хранилищу."
              : unlocking || step === "upgrade"
                ? "Проверьте код и повторите попытку."
                : "Проверьте прежний пароль.",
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
          <p>
            {live
              ? "Ethereum, Solana и TON. Используйте новую фразу для реальных средств."
              : "Ethereum, Solana и TON. Для тестов используйте отдельную фразу."}
          </p>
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
          <Switcher />
        </div>
      </section>
    )
  if (step === "backup")
    return (
      <section>
        <Icon name="backup" />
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
          next("pin")
        }}
        back={() => next("backup")}
      />
    )
  if (step === "open" && addresses)
    return (
      <Portfolio
        created={created}
        addresses={addresses}
        lock={reset}
        upgrade={
          supported && !protection(localStorage.getItem(vaultName) ?? "")
            ? () => next("upgrade")
            : undefined
        }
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
            next("pin")
          } catch {
            reject("Проверьте написание и порядок слов.")
          }
        }}
      >
        <section>
          <h1>Восстановление</h1>
          <p>
            {live
              ? "Введите фразу кошелька. Не используйте тестовую фразу."
              : "Введите слова тестового кошелька по порядку через пробел."}
          </p>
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
  const stored = localStorage.getItem(vaultName) ?? ""
  const legacy =
    step === "locked" && !usesDevice(stored) && !usesLocalPin(stored)
  if (legacy)
    return (
      <form
        className="setup"
        autoComplete="off"
        onSubmit={(e) => {
          e.preventDefault()
          const old = String(new FormData(e.currentTarget).get("old"))
          e.currentTarget.reset()
          void submit(old)
        }}
      >
        <section>
          <Icon name="shield" />
          <h1>Переход на код</h1>
          <p>
            Чтобы сохранить прежний кошелёк, введите старый пароль один раз.
            Затем задайте четыре цифры.
          </p>
          <input
            name="old"
            aria-label="Прежний пароль"
            type="password"
            autoComplete="off"
            placeholder="Прежний пароль"
            required
            maxLength={256}
          />
          {error && <p role="alert">{error}</p>}
          <button disabled={busy} className="primary">
            Продолжить
          </button>
        </section>
      </form>
    )
  const method = step === "locked" ? protection(stored) : ""
  if (method && held)
    return (
      <form
        className="setup"
        onSubmit={(e) => {
          e.preventDefault()
          const value = String(new FormData(e.currentTarget).get("second"))
          e.currentTarget.reset()
          void submit(held, value)
        }}
      >
        <section>
          <Icon name="shield" />
          <h1>
            {method === "password" ? "Введите пароль" : "Подтвердите вход"}
          </h1>
          {method !== "password" && (
            <p>
              Введите новый код из приложения. Каждый код действует один раз.
            </p>
          )}
          <SecondInput method={method} />
          {error && (
            <p role="alert">
              {method === "password"
                ? "Проверьте код и пароль."
                : "Проверьте PIN и подключение. Дождитесь нового кода."}
            </p>
          )}
          <button className="primary" disabled={busy}>
            {busy ? "Проверяем…" : "Открыть"}
          </button>
          <button type="button" disabled={busy} onClick={reset}>
            Ввести PIN заново
          </button>
        </section>
      </form>
    )
  return (
    <Pad
      key={step + credential + session}
      create={step === "pin"}
      busy={busy}
      error={error}
      submit={method ? hold : submit}
      device={Boolean(credential) || usesDevice(stored)}
      enroll={step === "pin" && supported && !credential ? enroll : undefined}
      cancel={
        step === "upgrade"
          ? () => next("open")
          : step === "pin"
            ? reset
            : undefined
      }
      local={
        credential
          ? () => {
              bind("")
              fail("")
            }
          : undefined
      }
    />
  )
}
