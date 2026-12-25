import { expect, test, type Page } from "@playwright/test"

async function prepare(page: Page) {
  const context = page.context()
  const cdp = await context.newCDPSession(page)
  await cdp.send("WebAuthn.enable")
  await cdp.send("WebAuthn.addVirtualAuthenticator", {
    options: {
      protocol: "ctap2",
      ctap2Version: "ctap2_1",
      transport: "internal",
      hasResidentKey: true,
      hasUserVerification: true,
      isUserVerified: true,
      automaticPresenceSimulation: true,
      hasPrf: true,
    },
  })
  const accounts = new Map<string, string>()
  await page.route("**/api/balance", (route) => {
    const { asset, account } = route.request().postDataJSON() as {
      asset: string
      account: string
    }
    accounts.set(asset, account)
    return route.fulfill({ json: { amount: "0" } })
  })
  await page.goto("http://localhost:3000/")
  await page.getByText("Восстановить по фразе").click()
  await page.locator("textarea").fill("abandon ".repeat(11) + "about")
  await page.getByText("Продолжить").click()
  const press = async (code: string) => {
    for (const digit of code)
      await page.getByRole("button", { name: digit, exact: true }).click()
  }
  return { press, accounts }
}

test("requires device verification and the correct PIN after a reload", async ({
  page,
}) => {
  test.setTimeout(65000)
  const { press } = await prepare(page)
  await page.getByText("Код и ключ доступа").click()
  await expect(page.getByText("Придумайте код")).toBeVisible()
  await press("5829")
  await press("5828")
  await expect(page.getByText(/Коды не совпали/)).toBeVisible()
  await press("5829")
  await press("5829")
  await expect(page.locator("nav")).toBeVisible({ timeout: 16000 })
  const record = await page.evaluate(() =>
    localStorage.getItem("degen.testnet.v1"),
  )
  expect(record?.startsWith("device2:")).toBe(true)
  await page.reload()
  await press("5828")
  await expect(page.getByText(/Проверьте код/)).toBeVisible({ timeout: 16000 })
  await expect(page.locator("nav")).toHaveCount(0)
  await press("5829")
  await expect(page.locator("nav")).toBeVisible({ timeout: 16000 })
})

test("preserves the password vault until migration succeeds and restores every address", async ({
  page,
}) => {
  test.setTimeout(65000)
  const { press, accounts } = await prepare(page)
  const password = crypto.randomUUID()
  await page.getByText("Использовать пароль").click()
  for (const input of await page.locator("input").all())
    await input.fill(password)
  await page.getByText("Зашифровать").click()
  await expect.poll(() => accounts.size, { timeout: 16000 }).toBe(4)
  const before = new Map(accounts)
  const record = () =>
    page.evaluate(() => localStorage.getItem("degen.testnet.v1"))
  const original = await record()
  await page.getByText("Настройки", { exact: true }).click()
  await page.getByText("Настроить вход по коду").click()
  await page.locator("input").fill(password)
  await page.getByText("Продолжить").click()
  await page.getByText("Код и ключ доступа").click()
  await expect(page.getByText("Придумайте код")).toBeVisible()
  expect(await record()).toBe(original)
  accounts.clear()
  await press("6031")
  await press("6031")
  await expect(page.locator("nav")).toBeVisible({ timeout: 16000 })
  expect((await record())?.startsWith("device2:")).toBe(true)
  await page.reload()
  accounts.clear()
  await press("6031")
  await expect.poll(() => accounts.size, { timeout: 16000 }).toBe(4)
  expect(accounts).toEqual(before)
})
