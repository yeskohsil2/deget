import { test, expect } from "@playwright/test"

test("mobile shell and connectivity", async ({ page, context }) => {
  const response = await page.goto("/")
  await expect(page).toHaveTitle("Degen Wallet")
  await expect(page.locator("header")).toContainText("Degen Wallet")
  expect(response?.headers()["content-security-policy"]).toContain("nonce-")
  await expect(page.locator("h1")).toBeVisible()
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(375)
  await page.screenshot({ path: "test-results/home.png" })
  await context.setOffline(true)
  await expect(page.getByRole("status")).toContainText("Офлайн")
})

test("creates and reopens an encrypted local wallet", async ({ page }) => {
  test.setTimeout(60000)
  await page.goto("/")
  await page.getByText("Создать кошелёк").click()
  const phrase = (await page.locator("li").allTextContents()).join(" ")
  const password = crypto.randomUUID()
  await page.getByText("Проверить запись").click()
  for (let index = 0; index < 3; index++) {
    const position = Number(await page.locator(".wordNumber").textContent())
    await page
      .locator(".options")
      .getByText(phrase.split(" ")[position - 1], { exact: true })
      .click()
  }
  await page.getByText("Использовать пароль").click()
  for (const input of await page.locator("input").all())
    await input.fill(password)
  await page.getByText("Зашифровать").click()
  await page.getByText("Настройки", { exact: true }).click()
  await expect(page.getByText("Заблокировать")).toBeVisible({ timeout: 20000 })
  const stored = await page.evaluate(() => JSON.stringify(localStorage))
  expect(stored.includes(phrase) || stored.includes(password)).toBe(false)
  await page.reload()
  await page.locator("input").fill(password)
  await page.getByText("Открыть", { exact: true }).click()
  await page.getByText("Настройки", { exact: true }).click()
  await expect(page.getByText("Заблокировать")).toBeVisible({ timeout: 20000 })
})

test("restores test vector and displays a network-specific QR", async ({
  page,
}) => {
  const password = crypto.randomUUID()
  await page.goto("/")
  await page.getByText("Восстановить по фразе").click()
  await page.locator("textarea").fill("abandon ".repeat(11) + "about")
  await page.getByText("Продолжить").click()
  await page.getByText("Использовать пароль").click()
  for (const input of await page.locator("input").all())
    await input.fill(password)
  await page.getByText("Зашифровать").click()
  await page.getByText("Toncoin").click()
  await page.screenshot({ path: "test-results/assets.png" })
  await page.getByRole("dialog").getByText("Получить").click()
  await expect(page.locator("code")).toHaveText(
    "0QAzWZa6nM5mJev91wGc7VCSfBoIsYRqKJpV78N8Add9-akS",
  )
  await expect(page.locator("canvas")).toHaveAttribute("width", "232")
  await page.keyboard.press("Escape")
  await expect(page.locator("dialog[open]")).toHaveCount(0)
})

test("stores and removes a validated contact", async ({ page }) => {
  const password = crypto.randomUUID()
  await page.goto("/")
  await page.getByText("Восстановить по фразе").click()
  await page.locator("textarea").fill("abandon ".repeat(11) + "about")
  await page.getByText("Продолжить").click()
  await page.getByText("Использовать пароль").click()
  for (const input of await page.locator("input").all())
    await input.fill(password)
  await page.getByText("Зашифровать").click()
  await page.getByText("Адреса", { exact: true }).click()
  await page.getByLabel("Имя").fill("Тест")
  await page
    .getByLabel("Адрес", { exact: true })
    .fill("0x9858EfFD232B4033E47d90003D41EC34EcaEda94")
  await page.getByText("Сохранить", { exact: true }).click()
  await page.locator("summary").click()
  page.on("dialog", (dialog) => dialog.accept())
  await page.getByText("Удалить").click()
  await expect(page.getByText("Нет сохранённых адресов")).toBeVisible()
})

test("rejects an invalid recipient before simulation", async ({ page }) => {
  const password = crypto.randomUUID()
  await page.goto("/")
  await page.getByText("Восстановить по фразе").click()
  await page.locator("textarea").fill("abandon ".repeat(11) + "about")
  await page.getByText("Продолжить").click()
  await page.getByText("Использовать пароль").click()
  for (const input of await page.locator("input").all())
    await input.fill(password)
  await page.getByText("Зашифровать").click()
  await page.getByRole("button", { name: "Отправить", exact: true }).click()
  await page.getByLabel("Получатель").fill("0x0")
  await page.getByLabel("Сумма").fill("1")
  await page.getByText("Симулировать").click()
  await expect(page.getByRole("status")).toContainText("Проверьте адрес")
})

test("keeps the static cover with reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" })
  await page.goto("/")
  await expect(page.locator(".artwork svg")).toBeVisible()
  await expect(page.locator(".artwork canvas")).toHaveCount(0)
})

test("enforces USDC precision before submitting a simulation", async ({
  page,
}) => {
  const password = crypto.randomUUID()
  await page.goto("/")
  await page.getByText("Восстановить по фразе").click()
  await page.locator("textarea").fill("abandon ".repeat(11) + "about")
  await page.getByText("Продолжить").click()
  await page.getByText("Использовать пароль").click()
  for (const input of await page.locator("input").all())
    await input.fill(password)
  await page.getByText("Зашифровать").click()
  await page.getByRole("button", { name: /USDC/ }).click()
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Отправить", exact: true })
    .click()
  await page
    .getByLabel("Получатель")
    .fill("0x1111111111111111111111111111111111111111")
  await page.getByLabel("Сумма").fill("1.0000001")
  await page.getByText("Симулировать").click()
  await expect(page.getByRole("status")).toContainText("до 6")
})

test("merges transfer pages by local day and keeps hashes inside details", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"])
  const id = "0x" + "a".repeat(64)
  const peer = "0xc820" + "b".repeat(32) + "920f"
  const calls = new Set<string>()
  let unavailable = true
  await page.route("**/api/balance", (route) =>
    route.fulfill({ json: { amount: "0" } }),
  )
  await page.route("**/api/history", (route) => {
    const { asset, cursor } = route.request().postDataJSON() as {
      asset: string
      cursor?: string
    }
    calls.add(asset)
    if (asset === "TON" && unavailable) {
      unavailable = false
      return route.fulfill({ status: 503 })
    }
    const first = asset === "ETH" && !cursor
    const size = first ? 16 : 1
    return route.fulfill({
      headers: first ? { "x-next": "older" } : {},
      json: Array.from({ length: size }, (_, i) => ({
        id,
        peer,
        time: new Date(
          Date.UTC(2026, 0, cursor ? 2 : 5, 19, 59 - i),
        ).toISOString(),
        direction: asset === "SOL" ? "out" : "in",
        amount: "1000000000",
      })),
    })
  })
  const password = crypto.randomUUID()
  await page.goto("/")
  await page.getByText("Восстановить по фразе").click()
  await page.locator("textarea").fill("abandon ".repeat(11) + "about")
  await page.getByText("Продолжить").click()
  await page.getByText("Использовать пароль").click()
  for (const input of await page.locator("input").all())
    await input.fill(password)
  await page.getByText("Зашифровать").click()
  await expect(page.locator(".actions > button")).toHaveCount(5)
  await page.getByText("История", { exact: true }).click()
  const rows = page.locator(".feed .list button")
  await page.getByText("Повторить загрузку · TON").click()
  await expect(rows).toHaveCount(19)
  expect(calls.size).toBe(4)
  await expect(page.getByText(id)).toHaveCount(0)
  await expect(rows.first()).toContainText("0xc820…920f")
  await expect(page.locator(".income").first()).toHaveCSS(
    "color",
    "rgb(54, 206, 145)",
  )
  await expect(page.getByText("−1", { exact: true })).toBeVisible()
  await rows.first().click()
  await expect(page.getByText(id)).toBeVisible()
  await page.getByText("Скопировать хеш").click()
  await expect(page.getByText("Скопировано")).toBeVisible()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(id)
  await expect(page.getByRole("link")).toHaveAttribute(
    "href",
    "https://sepolia.etherscan.io/tx/" + id,
  )
  await page.keyboard.press("Escape")
  await rows.last().scrollIntoViewIfNeeded()
  await expect(rows).toHaveCount(20)
  await expect(page.locator(".feed h2")).toHaveCount(2)
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(375)
})
