export async function configureMenu(
  token: string | undefined,
  url: string | undefined,
  request: typeof fetch = fetch,
) {
  if (!token || !/^\d+:[A-Za-z0-9_-]+$/.test(token))
    throw new Error("Проверьте TELEGRAM_BOT_TOKEN в .env.telegram")
  if (!url || !URL.canParse(url))
    throw new Error("Укажите TELEGRAM_MINI_APP_URL в .env.telegram")
  const target = new URL(url)
  if (
    target.protocol !== "https:" ||
    target.username ||
    target.password ||
    target.pathname !== "/" ||
    target.search ||
    target.hash ||
    target.hostname === "localhost" ||
    target.hostname === "127.0.0.1" ||
    target.hostname === "[::1]"
  )
    throw new Error("Нужен публичный HTTPS-адрес корня кошелька")
  try {
    const response = await request(
      "https://api.telegram.org/bot" + token + "/setChatMenuButton",
      {
        method: "POST",
        redirect: "error",
        signal: AbortSignal.timeout(15000),
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          menu_button: {
            type: "web_app",
            text: "Кошелёк",
            web_app: { url: target.href },
          },
        }),
      },
    )
    const data: unknown = await response.json()
    if (
      response.ok &&
      data &&
      typeof data === "object" &&
      "ok" in data &&
      data.ok === true &&
      "result" in data &&
      data.result === true
    )
      return
  } catch {
    throw new Error(
      "Не удалось получить ответ Telegram. Проверьте сеть и меню бота.",
    )
  }
  throw new Error(
    "Telegram не подтвердил изменение. Проверьте токен и адрес приложения.",
  )
}
