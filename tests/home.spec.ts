import { test,expect } from "@playwright/test"

test("mobile shell and connectivity",async ({page,context})=>{
  const response = await page.goto("/")
  expect(response?.headers()["content-security-policy"]).toContain("nonce-")
  await expect(page.locator("h1")).toBeVisible()
  expect(await page.evaluate(()=>document.body.scrollWidth)).toBe(375)
  await page.screenshot({path:"test-results/home.png"})
  await context.setOffline(true)
  await expect(page.getByRole("status")).toContainText("Офлайн")
})
