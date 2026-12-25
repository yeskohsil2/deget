import { expect, test } from "@playwright/test"
test("switches between separate encrypted wallets and keeps custom names", async ({
  page,
}) => {
  test.setTimeout(70000)
  await page.route("**/api/balance", (route) =>
    route.fulfill({ json: { amount: "0" } }),
  )
  await page.goto("/")
  async function restore(words: string) {
    await page.getByText("Восстановить по фразе").click()
    await page.locator("textarea").fill(words)
    await page.getByText("Продолжить").click()
    for (const digit of "60826082")
      await page.getByRole("button", { name: digit, exact: true }).click()
    await expect(page.getByLabel("Общий баланс")).toHaveText("₸ 0", {
      timeout: 20000,
    })
  }
  await restore("abandon ".repeat(11) + "about")
  const address = await page.locator(".account").innerText()
  await page.locator(".chip").click()
  await page.getByLabel("Имя кошелька").fill("Личный")
  await page.getByText("Переименовать").click()
  await page.getByText("Добавить кошелёк").click()
  await restore("zoo ".repeat(11) + "wrong")
  await expect(page.locator(".account")).not.toHaveText(address)
  await page.locator(".chip").click()
  await page.getByText("Личный", { exact: true }).click()
  for (const digit of "6082")
    await page.getByRole("button", { name: digit, exact: true }).click()
  await expect(page.locator(".account")).toHaveText(address, { timeout: 15000 })
  await expect(page.locator(".chip")).toContainText("Личный")
})
