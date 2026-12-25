interface MiniAppWindow extends Window {
  TelegramWebviewProxy?: { postEvent: (name: string, data: string) => void }
}

function post(
  host: MiniAppWindow,
  eventType: string,
  eventData: object | string,
) {
  if (host.TelegramWebviewProxy) {
    host.TelegramWebviewProxy.postEvent(eventType, JSON.stringify(eventData))
    return true
  }
  const message = JSON.stringify({ eventType, eventData })
  if (
    host.external &&
    "notify" in host.external &&
    typeof host.external.notify === "function"
  ) {
    host.external.notify(message)
    return true
  }
  if (host.parent !== host) {
    host.parent.postMessage(message, "https://web.telegram.org")
    return true
  }
  return false
}

export function notifyTelegram(host: MiniAppWindow) {
  const params = new URLSearchParams(host.location.hash.slice(1))
  if (params.has("tgWebAppVersion")) post(host, "web_app_ready", "")
}

export const hapticSetting = "degen.haptics"
export function feedback(kind: "selection" | "impact" | "success" | "error") {
  try {
    if (localStorage.getItem(hapticSetting) === "off") return
    const version = new URLSearchParams(location.hash.slice(1)).get(
      "tgWebAppVersion",
    )
    const [major, minor] = (version ?? "0.0").split(".").map(Number)
    if (major > 6 || (major === 6 && minor >= 1)) {
      const data =
        kind === "selection"
          ? { type: "selection_change" }
          : kind === "impact"
            ? { type: "impact", impact_style: "soft" }
            : { type: "notification", notification_type: kind }
      if (post(window, "web_app_trigger_haptic_feedback", data)) return
    }
    navigator.vibrate?.(
      kind === "selection"
        ? 8
        : kind === "impact"
          ? 14
          : kind === "error"
            ? [20, 45, 20]
            : [10, 35, 15],
    )
  } catch {
    return
  }
}
