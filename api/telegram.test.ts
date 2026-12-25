import { expect, test } from "vitest"
import { configureMenu } from "./telegram.ts"

const token = "123:" + crypto.randomUUID()
const url = "https://wallet.example.org"

test("sets only the default web app menu button", async () => {
  let body: unknown
  let endpoint = ""
  await configureMenu(token, url, async (input, init) => {
    endpoint = String(input)
    body = JSON.parse(String(init?.body))
    return Response.json({ ok: true, result: true })
  })
  expect(endpoint).toBe(
    "https://api.telegram.org/bot" + token + "/setChatMenuButton",
  )
  expect(body).toEqual({
    menu_button: {
      type: "web_app",
      text: "Кошелёк",
      web_app: { url: url + "/" },
    },
  })
})

test("rejects missing credentials and unsafe launch links before calling Telegram", async () => {
  let sent = false
  const request = async () => {
    sent = true
    return Response.json({ ok: true, result: true })
  }
  await expect(configureMenu(undefined, url, request)).rejects.toThrow(
    "TELEGRAM_BOT_TOKEN",
  )
  for (const link of [
    "http://wallet.example.org",
    "https://localhost",
    url + "?key=secret",
    "https://user@wallet.example.org",
  ])
    await expect(configureMenu(token, link, request)).rejects.toThrow("HTTPS")
  expect(sent).toBe(false)
})

test("keeps request URLs and provider errors out of diagnostics", async () => {
  await expect(
    configureMenu(token, url, async (input) => {
      throw new Error(String(input))
    }),
  ).rejects.toThrow(
    /^Не удалось получить ответ Telegram\. Проверьте сеть и меню бота\.$/,
  )
  await expect(
    configureMenu(token, url, async () =>
      Response.json({ ok: false, description: token }),
    ),
  ).rejects.toThrow(
    /^Telegram не подтвердил изменение\. Проверьте токен и адрес приложения\.$/,
  )
})
