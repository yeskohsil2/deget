import { test, expect } from "@playwright/test"
test("calculates check limits in USDC base units", async ({ page }) => {
  await page.goto("/")
  await page.getByText("Восстановить по фразе").click()
  await page.locator("textarea").fill("abandon ".repeat(11) + "about")
  await page.getByText("Продолжить").click()
  for (const digit of "60826082")
    await page.getByRole("button", { name: digit, exact: true }).click()
  await page.getByRole("button", { name: /Чеки/ }).click()
  await expect(page.getByText("Всего 0,5 USDC")).toBeVisible()
  await page.getByLabel("За активацию").fill("0.0000001")
  await expect(page.getByText("Создать чек")).toBeDisabled()
  await page.getByLabel("За активацию").fill("0.000001")
  await page.getByLabel("Активаций", { exact: true }).fill("1000")
  await expect(page.getByText("Всего 0,001 USDC")).toBeVisible()
  await page.getByLabel("Активаций", { exact: true }).fill("1001")
  await expect(page.getByText("Создать чек")).toBeDisabled()
  await expect(
    page.evaluate(() => document.documentElement.scrollWidth),
  ).resolves.toBe(375)
})
