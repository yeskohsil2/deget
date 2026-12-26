import { defineConfig } from "@playwright/test"

export default defineConfig({
  testDir: "tests",
  use: {
    baseURL: "http://127.0.0.1:3000",
    viewport: { width: 375, height: 760 },
    launchOptions: { executablePath: process.env.CHROMIUM },
  },
  webServer: [
    {
      command: "npm run api",
      url: "http://127.0.0.1:3100/health",
      env: {
        TELEGRAM_QUOTA_REQUIRED: "",
        TELEGRAM_BOT_TOKEN: "",
        TRANSAK_STAGING_ACCESS_TOKEN: "",
        TRANSAK_STAGING_API_KEY: "",
      },
    },
    {
      command: "npm start -- -H 127.0.0.1",
      url: "http://127.0.0.1:3000",
    },
  ],
})
