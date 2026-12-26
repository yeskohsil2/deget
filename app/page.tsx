"use client"
import { environment } from "../shared/network.ts"

import { useEffect, useState } from "react"
import { notifyTelegram } from "./bridge"
import { vaultName } from "./vault"
import { Wallet } from "./wallet"
import { watchSheets } from "./sheets"

export default function Home() {
  useEffect(watchSheets, [])
  const [network, setNetwork] = useState<
    "checking" | "ready" | "mismatch" | "unavailable"
  >("checking")
  const [notice, setNotice] = useState("")
  const [offline, setOffline] = useState(false)
  const [ready, setReady] = useState<boolean>()
  useEffect(() => {
    function update() {
      setOffline(!navigator.onLine)
    }
    update()
    window.addEventListener("online", update)
    window.addEventListener("offline", update)
    function connect() {
      try {
        notifyTelegram(window)
      } catch {
        setNotice("Не удалось уведомить Telegram о запуске.")
      }
      if (
        "serviceWorker" in navigator &&
        process.env.NODE_ENV === "production"
      ) {
        void navigator.serviceWorker
          .register("/sw.js")
          .catch(() => setNotice("Запуск без сети недоступен."))
      }
    }
    connect()
    function checkDevice() {
      try {
        localStorage.getItem(vaultName)
        setReady(Boolean(window.crypto.subtle && navigator.locks))
      } catch {
        setReady(false)
      }
    }
    checkDevice()
    const controller = new AbortController()
    void fetch("/api/network", {
      cache: "no-store",
      signal: AbortSignal.any([controller.signal, AbortSignal.timeout(8000)]),
    })
      .then(async (response) => {
        if (!response.ok) throw new Error("Network unavailable")
        const data: unknown = await response.json()
        if (
          !data ||
          typeof data !== "object" ||
          !("environment" in data) ||
          (data.environment !== "mainnet" && data.environment !== "testnet")
        )
          throw new Error("Invalid environment")
        if (!controller.signal.aborted)
          setNetwork(data.environment === environment ? "ready" : "mismatch")
      })
      .catch(() => {
        if (!controller.signal.aborted) setNetwork("unavailable")
      })
    return () => {
      controller.abort()
      window.removeEventListener("online", update)
      window.removeEventListener("offline", update)
    }
  }, [])
  return (
    <>
      {notice && <aside>{notice}</aside>}
      {offline && <aside role="status">Офлайн · сеть недоступна</aside>}
      {network === "mismatch" || network === "unavailable" ? (
        <section>
          <p role="alert">
            {network === "mismatch"
              ? "Сети сайта и API не совпадают. Проверьте NEXT_PUBLIC_NETWORK и пересоберите сайт."
              : "Не удалось проверить сеть кошелька."}
          </p>
          <button className="primary" onClick={() => window.location.reload()}>
            Повторить
          </button>
        </section>
      ) : ready === undefined || network === "checking" ? (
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
