import { Switcher, title } from "./profiles"
import { vaultName } from "./vault"
import { useState } from "react"
import { Icon } from "./icons"
import { feedback } from "./bridge"

export function Pad({
  create,
  busy,
  error,
  submit,
  device,
  enroll,
  cancel,
  local,
}: {
  create: boolean
  busy: boolean
  error: string
  submit: (pin: string) => void
  device: boolean
  enroll?: () => void
  cancel?: () => void
  local?: () => void
}) {
  const [pin, setPin] = useState("")
  const [first, remember] = useState("")
  const [mismatch, warn] = useState(false)
  function input(value: string) {
    if (busy) return
    warn(false)
    if (!/^\d{0,4}$/.test(value)) return
    setPin(value)
    if (value.length < 4) return
    setPin("")
    if (create && !first) {
      feedback("selection")
      remember(value)
      return
    }
    if (create && value !== first) {
      feedback("error")
      remember("")
      warn(true)
      return
    }
    remember("")
    submit(value)
  }
  return (
    <section className="pad">
      <div className="pinMark">
        <Icon name={device ? "face" : "shield"} />
      </div>
      <h1>
        {busy
          ? device
            ? "Подтвердите вход"
            : "Проверяем…"
          : first
            ? "Повторите код"
            : create
              ? "Придумайте код"
              : "Введите код"}
      </h1>
      <p role="status">
        {mismatch
          ? "Коды не совпали. Попробуйте снова."
          : error ||
            (first
              ? "Введите те же четыре цифры"
              : device
                ? "Затем подтвердите доступ на устройстве"
                : create
                  ? "Четыре цифры для входа и переводов"
                  : title(vaultName))}
      </p>
      <div className="dots" aria-label={`Введено цифр: ${pin.length}`}>
        {[0, 1, 2, 3].map((n) => (
          <span key={n} data-selected={n < pin.length} />
        ))}
      </div>
      <div
        className="digits"
        role="group"
        aria-label="Код из четырёх цифр"
        onKeyDown={(e) => {
          if (/^\d$/.test(e.key)) input(pin + e.key)
          if (e.key === "Backspace") input(pin.slice(0, -1))
        }}
      >
        {["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"].map((d) => (
          <button
            key={d}
            type="button"
            disabled={busy}
            onClick={() => input(pin + d)}
          >
            {d}
          </button>
        ))}
        <button
          type="button"
          aria-label="Стереть цифру"
          disabled={busy}
          onClick={() => input(pin.slice(0, -1))}
        >
          <Icon name="erase" />
        </button>
      </div>
      <div className="padActions">
        {!create && !cancel && <Switcher />}
        {!first && !pin && enroll && (
          <button className="quiet" disabled={busy} onClick={enroll}>
            <Icon name="face" />
            Код и ключ доступа
          </button>
        )}
        {local && (
          <button className="quiet" disabled={busy} onClick={local}>
            Только код
          </button>
        )}
        {cancel && (
          <button className="quiet" disabled={busy} onClick={cancel}>
            Отменить
          </button>
        )}
      </div>
    </section>
  )
}
