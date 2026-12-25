import { configureMenu } from "../api/telegram.ts"

try {
  await configureMenu(
    process.env.TELEGRAM_BOT_TOKEN,
    process.env.TELEGRAM_MINI_APP_URL,
  )
  process.stdout.write("Кнопка «Кошелёк» установлена в меню бота.\n")
} catch (error) {
  process.stderr.write(
    (error instanceof Error ? error.message : "Ошибка настройки меню") + "\n",
  )
  process.exitCode = 1
}
