import { protection } from "./factor"
import { vaultName } from "./vault"
export function SecondInput({ method }: { method: string }) {
  if (!method) return null
  const otp = method !== "password"
  const label = otp ? "Код из приложения" : "Дополнительный пароль"
  return (
    <input
      name="second"
      type={otp ? "text" : "password"}
      autoComplete={otp ? "one-time-code" : "off"}
      aria-label={label}
      placeholder={label}
      inputMode={otp ? "numeric" : "text"}
      pattern={otp ? "[0-9]{6}" : undefined}
      minLength={otp ? 6 : 12}
      maxLength={otp ? 6 : 128}
      required
    />
  )
}
export function AccessInput() {
  return (
    <>
      <input
        required
        name="password"
        type="password"
        autoComplete="off"
        aria-label="Код из 4 цифр"
        placeholder="Код из 4 цифр"
        inputMode="numeric"
        pattern="[0-9]{4}"
        maxLength={4}
      />
      <SecondInput method={protection(localStorage.getItem(vaultName) ?? "")} />
    </>
  )
}
