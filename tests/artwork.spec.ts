import { expect, test } from "@playwright/test"

test("loads the coin with the production security policy", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "hardwareConcurrency", { value: 8 })
    const get = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = new Proxy(get, {
      apply(target, canvas, args) {
        if (args[0] === "webgl2")
          args[1] = { ...args[1], failIfMajorPerformanceCaveat: false }
        return Reflect.apply(target, canvas, args)
      },
    })
  })
  await page.goto("/")
  await expect(page.locator(".artwork canvas")).toBeVisible({ timeout: 15000 })
  await expect(page.locator(".underlay")).toHaveCount(0, { timeout: 15000 })
  await page.screenshot({ path: "test-results/coin.png" })
})
