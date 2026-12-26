import { expect, test } from "@playwright/test"

test("signals Telegram readiness without launch data", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "TelegramWebviewProxy", {
      value: {
        postEvent: (name: string, data: string) =>
          document.body.setAttribute("data-ready", name + data),
      },
    })
  })
  await page.goto("/#tgWebAppVersion=8.0&tgWebAppData=test")
  await expect(page.locator("body")).toHaveAttribute(
    "data-ready",
    'web_app_ready""',
  )
})

test("offline navigation does not cache the vault page", async ({
  page,
  context,
}) => {
  await page.goto("/")
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
    if (!navigator.serviceWorker.controller)
      await new Promise<void>((resolve) =>
        navigator.serviceWorker.addEventListener(
          "controllerchange",
          () => resolve(),
          { once: true },
        ),
      )
  })
  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole("heading")).toHaveText("Вы офлайн")
  await expect(page.locator("script")).toHaveCount(0)
  await context.setOffline(false)
  await page.getByText("Повторить").click()
  await expect(page.getByText("Создать кошелёк")).toBeVisible()
})

test("exposes no payment routes without approved staging credentials", async ({
  request,
}) => {
  const markets = await request.get("/api/markets")
  expect(markets.status()).toBe(200)
  expect(await markets.json()).toEqual([])
  const session = await request.post("/api/checkout", { data: {} })
  expect(session.status()).toBe(404)
})

test("sends only haptic parameters to Telegram", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "TelegramWebviewProxy", {
      value: {
        postEvent: (name: string, data: string) => {
          if (name === "web_app_trigger_haptic_feedback")
            document.body.dataset.haptic = data
        },
      },
    })
  })
  await page.goto("/#tgWebAppVersion=8.0")
  await page.getByText("Создать кошелёк").click()
  await expect(page.locator("body")).toHaveAttribute(
    "data-haptic",
    '{"type":"impact","impact_style":"soft"}',
  )
  await page.evaluate(() => {
    localStorage.setItem("degen.haptics", "off")
    delete document.body.dataset.haptic
  })
  await page.getByText("Отменить").click()
  await page.getByText("Создать кошелёк").click()
  await expect(page.locator("body")).not.toHaveAttribute("data-haptic", /.+/)
})

test("opens a test wallet in Telegram with only the five local slots configured", async ({
  page,
}) => {
  await page.goto("/#tgWebAppVersion=8.0")
  await page.getByText("Восстановить по фразе").click()
  await page.locator("textarea").fill("abandon ".repeat(11) + "about")
  await page.getByText("Продолжить").click()
  for (const digit of "60826082")
    await page.getByRole("button", { name: digit, exact: true }).click()
  await expect(page.locator("nav")).toBeVisible({ timeout: 18000 })
})

test("blocks a testnet build connected to a mainnet API", async ({ page }) => {
  await page.route("**/api/network", (route) =>
    route.fulfill({ json: { environment: "mainnet" } }),
  )
  await page.goto("/")
  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    "Сети сайта и API не совпадают",
  )
  await expect(page.getByText("Создать кошелёк")).toHaveCount(0)
  await page.unroute("**/api/network")
  await page.getByText("Повторить").click()
  await expect(page.getByText("Создать кошелёк")).toBeVisible()
})
