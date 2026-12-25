self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting())
})

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim())
})

self.addEventListener("fetch", (event) => {
  const request = event.request
  const url = new URL(request.url)
  if (
    request.mode !== "navigate" ||
    url.origin !== self.location.origin ||
    url.pathname !== "/" ||
    request.method !== "GET"
  )
    return
  event.respondWith(
    fetch(request).catch(
      () =>
        new Response(
          '<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="dark"><title>Degen Wallet</title><main><h1>Вы офлайн</h1><p>Для загрузки Degen Wallet требуется сеть. Данные кошелька остались на устройстве.</p><a href="/">Повторить</a></main></html>',
          {
            status: 503,
            headers: {
              "Content-Type": "text/html; charset=utf-8",
              "Content-Security-Policy":
                "default-src 'none'; frame-ancestors 'self' https://web.telegram.org; base-uri 'none'; form-action 'none'",
              "Cache-Control": "no-store",
            },
          },
        ),
    ),
  )
})
