export function AccessInput() {
  return (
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
  )
}
