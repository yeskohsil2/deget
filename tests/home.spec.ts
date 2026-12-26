import { readFile } from "node:fs/promises"
import { test, expect, type Page } from "@playwright/test"

async function enterPin(page: Page, code = "6082") {
  for (const digit of code)
    await page.getByRole("button", { name: digit, exact: true }).click()
}
async function createPin(page: Page) {
  await expect(page.getByText("Придумайте код")).toBeVisible()
  await enterPin(page)
  await enterPin(page)
  await expect(page.locator("nav")).toBeVisible({ timeout: 20000 })
}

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
  await page.getByText("Проверить запись").click()
  const first = await page.locator(".wordNumber").innerText()
  const correct = phrase.split(" ")[Number(first) - 1]
  for (let i = 0; i < 3; i++) {
    await page
      .locator(".options button")
      .filter({ hasNotText: new RegExp("^" + correct + "$") })
      .first()
      .click()
    if (i < 2) await expect(page.locator(".wordNumber")).toHaveText(first)
  }
  await expect(page.locator(".wordNumber")).not.toHaveText(first)
  await expect(page.getByRole("status")).toContainText("Новые номера")
  const used = new Set<number>()
  for (let index = 0; index < 4; index++) {
    const position = Number(await page.locator(".wordNumber").textContent())
    used.add(position)
    await page
      .locator(".options")
      .getByText(phrase.split(" ")[position - 1], { exact: true })
      .click()
  }
  expect(used.size).toBe(4)
  await createPin(page)
  await page.getByText("Настройки", { exact: true }).click()
  await expect(page.getByText("Заблокировать")).toBeVisible({ timeout: 20000 })
  const stored = await page.evaluate(() => JSON.stringify(localStorage))
  expect(stored.includes(phrase)).toBe(false)
  await page.reload()
  await enterPin(page)
  await page.getByText("Настройки", { exact: true }).click()
  await expect(page.getByText("Заблокировать")).toBeVisible({ timeout: 20000 })
})

test("restores test vector and displays a network-specific QR", async ({
  page,
}) => {
  await page.goto("/")
  await page.getByText("Восстановить по фразе").click()
  await page.locator("textarea").fill("abandon ".repeat(11) + "about")
  await page.getByText("Продолжить").click()
  await createPin(page)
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
  await page.goto("/")
  await page.getByText("Восстановить по фразе").click()
  await page.locator("textarea").fill("abandon ".repeat(11) + "about")
  await page.getByText("Продолжить").click()
  await createPin(page)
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
  await page.goto("/")
  await page.getByText("Восстановить по фразе").click()
  await page.locator("textarea").fill("abandon ".repeat(11) + "about")
  await page.getByText("Продолжить").click()
  await createPin(page)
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
  await page.goto("/")
  await page.getByText("Восстановить по фразе").click()
  await page.locator("textarea").fill("abandon ".repeat(11) + "about")
  await page.getByText("Продолжить").click()
  await createPin(page)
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
        status: true,
        direction: asset === "SOL" ? "out" : "in",
        amount: "1000000000",
      })),
    })
  })
  await page.goto("/")
  await page.getByText("Восстановить по фразе").click()
  await page.locator("textarea").fill("abandon ".repeat(11) + "about")
  await page.getByText("Продолжить").click()
  await createPin(page)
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
  await page.getByRole("button", { name: "Скопировать чек" }).click()
  await expect(page.getByText("Данные скопированы")).toBeVisible()
  const copied = await page.evaluate(() => navigator.clipboard.readText())
  expect(copied).toContain(id)
  expect(copied).toContain(peer)
  expect(copied).toContain("Sepolia")
  expect(copied).toContain("+0.000000001 ETH")
  const file = page.waitForEvent("download")
  await page.getByRole("button", { name: "Сохранить в TXT" }).click()
  const downloaded = await file
  expect(downloaded.suggestedFilename()).toMatch(/^Deget-ETH-.*\.txt$/)
  expect(await readFile(await downloaded.path(), "utf8")).toBe(copied)
  await page.getByRole("button", { name: "Скопировать хеш" }).click()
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

test("slides between sections on release and keeps keyboard navigation", async ({
  page,
}) => {
  test.setTimeout(60000)
  await page.goto("/")
  await page.getByText("Восстановить по фразе").click()
  await page.locator("textarea").fill("abandon ".repeat(11) + "about")
  await page.getByText("Продолжить").click()
  await createPin(page)
  const nav = page.getByRole("navigation")
  const wallet = nav.getByText("Кошелёк")
  const settings = nav.getByText("Настройки")
  const bounds = await nav.boundingBox()
  if (!bounds) throw new Error("Missing navigation")
  const y = bounds.y + bounds.height / 2
  await page.mouse.move(bounds.x + 36, y)
  await page.mouse.down()
  await page.mouse.move(bounds.x + bounds.width - 36, y, { steps: 8 })
  await expect(nav).toHaveAttribute("data-dragging", "true")
  await expect(wallet).toHaveAttribute("aria-current", "page")
  await page.mouse.up()
  await expect(settings).toHaveAttribute("aria-current", "page")
  await expect(page.getByRole("heading", { name: "Настройки" })).toBeVisible()
  await wallet.press("Enter")
  await expect(wallet).toHaveAttribute("aria-current", "page")
  await page.emulateMedia({ reducedMotion: "reduce" })
  await expect
    .poll(() =>
      settings
        .locator("i")
        .evaluate((el) => getComputedStyle(el, "::before").animationName),
    )
    .toBe("none")
})

test("distinguishes failed assets from zero and retries failed loads", async ({
  page,
}) => {
  test.setTimeout(60000)
  let retry = false
  await page.route("**/api/balance", (route) => {
    if (!retry && route.request().postDataJSON().asset === "SOL")
      return route.fulfill({ status: 503 })
    return route.fulfill({ json: { amount: "0" } })
  })
  await page.goto("/")
  await page.getByText("Восстановить по фразе").click()
  await page.locator("textarea").fill("abandon ".repeat(11) + "about")
  await page.getByText("Продолжить").click()
  await createPin(page)
  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    "Нет данных по SOL",
  )
  await expect(page.locator(".quantity")).toHaveText(["0", "0", "—", "0"])
  retry = true
  await page.getByRole("main").getByRole("alert").getByText("Повторить").click()
  await expect(page.locator(".quantity")).toHaveText(["0", "0", "0", "0"])
  await expect(page.getByRole("main").getByRole("alert")).toHaveCount(0)
})
