import { usesDevice } from "./device"
import { vaultName } from "./vault"

export function AccessInput() {
  const code = usesDevice(localStorage.getItem(vaultName) ?? "")
  const label = code ? "Код из 4 цифр" : "Пароль кошелька"
  return (
    <input
      required
      name="password"
      type="password"
      autoComplete="off"
      aria-label={label}
      placeholder={label}
      inputMode={code ? "numeric" : undefined}
      pattern={code ? "[0-9]{4}" : undefined}
      maxLength={code ? 4 : 256}
    />
  )
}
