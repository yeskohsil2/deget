import { useState } from "react"
import { Icon } from "./icons"
import { feedback } from "./bridge"

export function Pad({
  create,
  busy,
  error,
  submit,
  back,
}: {
  create: boolean
  busy: boolean
  error: string
  submit: (pin: string) => void
  back?: () => void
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
      <Icon name="face" />
      <h1>
        {busy
          ? "Подтвердите вход"
          : first
            ? "Повторите код"
            : create
              ? "Придумайте код"
              : "Введите код"}
      </h1>
      <p>
        {mismatch
          ? "Коды не совпали. Попробуйте снова."
          : error || "Затем подтвердите доступ на устройстве"}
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
      {back && (
        <button className="quiet" disabled={busy} onClick={back}>
          Изменить способ входа
        </button>
      )}
    </section>
  )
}
