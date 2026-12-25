interface MiniAppWindow extends Window {
  TelegramWebviewProxy?: { postEvent: (name: string, data: string) => void }
}

export function notifyTelegram(host: MiniAppWindow) {
  const params = new URLSearchParams(host.location.hash.slice(1))
  if (!params.has("tgWebAppVersion")) return
  const eventType = "web_app_ready"
  const message = JSON.stringify({ eventType, eventData: "" })
  if (host.TelegramWebviewProxy) {
    host.TelegramWebviewProxy.postEvent(eventType, JSON.stringify(""))
  } else if (
    host.external &&
    "notify" in host.external &&
    typeof host.external.notify === "function"
  ) {
    host.external.notify(message)
  } else if (host.parent !== host) {
    host.parent.postMessage(message, "https://web.telegram.org")
  }
}
