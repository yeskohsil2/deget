import { test, expect } from "@playwright/test"

test("mobile shell and connectivity", async ({ page, context }) => {
  const response = await page.goto("/")
  await expect(page).toHaveTitle("Deget Wallet")
  await expect(page.locator("header")).toContainText("Deget Wallet")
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
  await page.locator("textarea").fill(phrase)
  for (const input of await page.locator("input").all())
    await input.fill(password)
  await page.getByText("Зашифровать").click()
  await expect(page.getByText("Заблокировать")).toBeVisible({ timeout: 20000 })
  const stored = await page.evaluate(() => JSON.stringify(localStorage))
  expect(stored.includes(phrase) || stored.includes(password)).toBe(false)
  await page.reload()
  await page.locator("input").fill(password)
  await page.getByText("Открыть", { exact: true }).click()
  await expect(page.getByText("Заблокировать")).toBeVisible({ timeout: 20000 })
})

test("restores test vector and displays a network-specific QR", async ({
  page,
}) => {
  const password = crypto.randomUUID()
  await page.goto("/")
  await page.getByText("Восстановить по фразе").click()
  await page.locator("textarea").fill("abandon ".repeat(11) + "about")
  for (const input of await page.locator("input").all())
    await input.fill(password)
  await page.getByText("Зашифровать").click()
  await page.getByText("TON Testnet").click()
  await page.screenshot({ path: "test-results/assets.png" })
  await page.getByText("Получить").click()
  await expect(page.locator("code")).toHaveText(
    "0QAzWZa6nM5mJev91wGc7VCSfBoIsYRqKJpV78N8Add9-akS",
  )
  await expect(page.locator("canvas")).toHaveAttribute("width", "232")
  await page.keyboard.press("Escape")
  await expect(page.locator("dialog")).toHaveCount(0)
})

test("stores and removes a validated contact", async ({ page }) => {
  const password = crypto.randomUUID()
  await page.goto("/")
  await page.getByText("Восстановить по фразе").click()
  await page.locator("textarea").fill("abandon ".repeat(11) + "about")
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
  for (const input of await page.locator("input").all())
    await input.fill(password)
  await page.getByText("Зашифровать").click()
  await page.getByText("Отправить", { exact: true }).click()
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
  for (const input of await page.locator("input").all())
    await input.fill(password)
  await page.getByText("Зашифровать").click()
  await page.getByRole("button", { name: /USDC/ }).click()
  await page.getByText("Отправить", { exact: true }).click()
  await page
    .getByLabel("Получатель")
    .fill("0x1111111111111111111111111111111111111111")
  await page.getByLabel("Сумма").fill("1.0000001")
  await page.getByText("Симулировать").click()
  await expect(page.getByRole("status")).toContainText("до 6")
})
