"use client"

import { useEffect, useState } from "react"
import { Cover } from "./cover"

export default function Home(){
  const [offline,setOffline] = useState(false)
  const [ready,setReady] = useState<boolean>()
  useEffect(()=>{
    function update(){setOffline(!navigator.onLine)}
    update()
    window.addEventListener("online",update)
    window.addEventListener("offline",update)
    if(location.hash.includes("tgWebAppVersion=")){
      window.parent.postMessage(JSON.stringify({eventType:"web_app_ready"}),"https://web.telegram.org")
    }
    function checkDevice(){try {
      localStorage.getItem("vault")
      setReady(Boolean(window.crypto.subtle))
    } catch {
      setReady(false)
    }}
    checkDevice()
    return ()=>{
      window.removeEventListener("online",update)
      window.removeEventListener("offline",update)
    }
  },[])
  return <>
    {offline && <aside role="status">Офлайн · сеть недоступна</aside>}
    {ready === undefined ? <p>Проверяем устройство…</p> : !ready ?
      <p role="alert">Откройте кошелёк по HTTPS и разрешите локальное хранилище.</p> :
      <section><Cover/><h1>Ваши ключи остаются здесь</h1>
        <p>Браузер поддерживает локальное шифрование. Используйте только тестовые активы.</p>
        <details><summary>Как защитить доступ</summary>
          <p>Запишите фразу восстановления на бумаге. Очистка браузера удалит локальную копию. Никому не отправляйте фразу.</p>
        </details>
      </section>}
  </>
}
