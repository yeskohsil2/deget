import { useEffect, useRef, useState } from "react"
import { toCanvas } from "qrcode"
import { AccessInput, SecondInput } from "./access-input"
import { extraKey, protection, setup, strength } from "./factor"
import { sealDevice, unlock, usesDevice } from "./device"
import { sealLocal } from "./local-pin"
import { vaultName } from "./vault"
import { Icon } from "./icons"
import { feedback } from "./bridge"

const pending = "degen.pending.totp"
export function Security({ lock }: { lock: () => void }) {
  const record = localStorage.getItem(vaultName) ?? ""
  const current = protection(record)
  const [mode, set] = useState("")
  const [secret, show] = useState("")
  const [error, fail] = useState("")
  const [busy, wait] = useState(false)
  const [level, rate] = useState(0)
  const dialog = useRef<HTMLDialogElement>(null)
  const qr = useRef<HTMLCanvasElement>(null)
  const saved = sessionStorage.getItem(pending)
  useEffect(() => {
    if (!secret || !qr.current) return
    const uri =
      "otpauth://totp/Deget%20Wallet:" +
      mode.slice(0, 8) +
      "?secret=" +
      secret +
      "&issuer=Deget%20Wallet&algorithm=SHA1&digits=6&period=30"
    void toCanvas(qr.current, uri, { width: 210, margin: 4 }).catch(() =>
      fail("Введите ключ вручную."),
    )
  }, [secret, mode])
  async function enroll() {
    wait(true)
    fail("")
    try {
      const result = await setup()
      if (!dialog.current?.open || document.hidden) return
      sessionStorage.setItem(pending, result.id)
      set(result.id)
      show(result.secret)
    } catch {
      fail(
        "Сервис кодов недоступен. Проверьте подключение или выберите пароль.",
      )
    } finally {
      wait(false)
    }
  }
  async function save(data: FormData) {
    if (busy) return
    const pin = String(data.get("password"))
    const second = String(data.get("second") ?? "")
    const method = current ? "" : mode
    if (
      method === "password" &&
      (strength(second) < 2 || second !== data.get("repeat"))
    )
      return fail("Проверьте сложность и совпадение паролей.")
    wait(true)
    fail("")
    try {
      const entropy = await unlock(record, pin, current ? second : "")
      try {
        const extra = await extraKey(method, second)
        if (!dialog.current?.open || document.hidden) return
        const updated = usesDevice(record)
          ? await sealDevice(entropy, record.split(":")[1], pin, extra)
          : await sealLocal(entropy, pin, extra)
        await navigator.locks.request(vaultName, () => {
          if (
            !dialog.current?.open ||
            document.hidden ||
            localStorage.getItem(vaultName) !== record
          )
            throw new Error("Changed")
          localStorage.setItem(
            vaultName,
            updated + (method ? ":" + method : ""),
          )
          sessionStorage.removeItem(pending)
          feedback("success")
          lock()
        })
      } finally {
        entropy.fill(0)
      }
    } catch {
      feedback("error")
      fail(
        "Проверьте введённые данные. Для приложения нужен новый код и интернет.",
      )
    } finally {
      wait(false)
    }
  }
  return (
    <>
      <button
        className="deviceOption"
        onClick={() => dialog.current?.showModal()}
      >
        <Icon name="shield" />
        {!current
          ? "Дополнительная защита"
          : current === "password"
            ? "PIN и пароль"
            : "PIN и приложение · 2FA"}
      </button>
      <dialog
        ref={dialog}
        aria-label="Дополнительная защита"
        onCancel={(e) => {
          if (busy) e.preventDefault()
        }}
        onClose={() => {
          show("")
          set("")
          fail("")
          rate(0)
        }}
      >
        <section className="security">
          <button
            className="close"
            disabled={busy}
            aria-label="Закрыть"
            onClick={() => dialog.current?.close()}
          >
            <Icon name="close" />
          </button>
          <Icon name="shield" />
          <h2>
            {current
              ? "Отключить защиту?"
              : mode === "password"
                ? "Создайте пароль"
                : mode
                  ? "Код из приложения"
                  : "Защита кошелька"}
          </h2>
          {!mode && !current ? (
            <>
              <p>Что запрашивать вместе с PIN при входе и подписи?</p>
              <button
                disabled={busy}
                onClick={() => {
                  set("password")
                  fail("")
                }}
              >
                Пароль
              </button>
              <button disabled={busy} onClick={enroll}>
                Приложение-аутентификатор
              </button>
              {saved && (
                <button disabled={busy} onClick={() => set(saved)}>
                  Завершить настройку 2FA
                </button>
              )}
            </>
          ) : (
            <form
              autoComplete="off"
              onSubmit={(e) => {
                e.preventDefault()
                void save(new FormData(e.currentTarget))
              }}
            >
              {current ? (
                <p>
                  Введите PIN и{" "}
                  {current === "password"
                    ? "пароль"
                    : "новый код из приложения"}
                  . Остальные способы входа сохранятся.
                </p>
              ) : mode === "password" ? (
                <>
                  <input
                    name="second"
                    type="password"
                    aria-label="Новый пароль"
                    autoComplete="new-password"
                    required
                    maxLength={128}
                    placeholder="Новый пароль"
                    onChange={(e) =>
                      rate(e.target.value ? strength(e.target.value) : 0)
                    }
                  />
                  <div className="meter" data-level={level}>
                    <i />
                    <i />
                    <i />
                  </div>
                  <small aria-live="polite">
                    {
                      [
                        "Минимум 12 символов · от среднего",
                        "Пароль слишком лёгкий",
                        "Средний",
                        "Идеальный",
                      ][level]
                    }
                  </small>
                  <input
                    name="repeat"
                    type="password"
                    aria-label="Повторите пароль"
                    autoComplete="new-password"
                    placeholder="Повторите пароль"
                    required
                    maxLength={128}
                  />
                </>
              ) : (
                <>
                  {secret && (
                    <>
                      <p>
                        Добавьте ключ в Google Authenticator или другое
                        приложение TOTP.
                      </p>
                      <canvas ref={qr} aria-label="QR для приложения" />
                      <code>{secret}</code>
                      <p>
                        Если кошелёк заблокируется, вернитесь сюда и нажмите
                        «Завершить настройку 2FA».
                      </p>
                    </>
                  )}
                  <SecondInput method={mode} />
                  <p>
                    Для входа нужен интернет. Сохраните фразу восстановления.
                    Код можно использовать один раз.
                  </p>
                </>
              )}
              <AccessInput />
              <button
                className="primary"
                disabled={busy || (mode === "password" && level < 2)}
              >
                {busy
                  ? "Проверяем…"
                  : current
                    ? "Отключить и заблокировать"
                    : "Включить и заблокировать"}
              </button>
            </form>
          )}
          {error && <p role="alert">{error}</p>}
        </section>
      </dialog>
    </>
  )
}
