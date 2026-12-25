"use client"

import { useEffect, useState } from "react"
import { Wallet } from "./wallet"

export default function Home() {
  const [offline, setOffline] = useState(false)
  const [ready, setReady] = useState<boolean>()
  useEffect(() => {
    function update() {
      setOffline(!navigator.onLine)
    }
    update()
    window.addEventListener("online", update)
    window.addEventListener("offline", update)
    if (location.hash.includes("tgWebAppVersion=")) {
      window.parent.postMessage(
        JSON.stringify({ eventType: "web_app_ready" }),
        "https://web.telegram.org",
      )
    }
    function checkDevice() {
      try {
        localStorage.getItem("vault")
        setReady(Boolean(window.crypto.subtle && navigator.locks))
      } catch {
        setReady(false)
      }
    }
    checkDevice()
    return () => {
      window.removeEventListener("online", update)
      window.removeEventListener("offline", update)
    }
  }, [])
  return (
    <>
      {offline && <aside role="status">Офлайн · сеть недоступна</aside>}
      {ready === undefined ? (
        <p>Проверяем устройство…</p>
      ) : !ready ? (
        <p role="alert">
          Откройте кошелёк по HTTPS и разрешите локальное хранилище.
        </p>
      ) : (
        <Wallet />
      )}
    </>
  )
}
