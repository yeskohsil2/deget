"use client"
import { environment, live } from "../shared/network.ts"

import { useEffect, useState } from "react"
import { notifyTelegram } from "./bridge"
import { vaultName } from "./vault"
import { Wallet } from "./wallet"
import { watchSheets } from "./sheets"

export default function Home() {
  useEffect(watchSheets, [])
  const [checked, confirmNetwork] = useState(!live)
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
    if (live)
      void fetch("/api/network", {
        cache: "no-store",
        signal: AbortSignal.timeout(8000),
      })
        .then((r) => r.json())
        .then((result) => {
          if (result.environment !== environment)
            throw new Error("Network mismatch")
          confirmNetwork(true)
        })
        .catch(() =>
          setNotice(
            "Основная сеть API недоступна. Проверьте настройки сети и обновите страницу.",
          ),
        )
    return () => {
      window.removeEventListener("online", update)
      window.removeEventListener("offline", update)
    }
  }, [])
  return (
    <>
      {notice && <aside>{notice}</aside>}
      {offline && <aside role="status">Офлайн · сеть недоступна</aside>}
      {ready === undefined || !checked ? (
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
