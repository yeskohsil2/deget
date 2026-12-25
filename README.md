# Deget Wallet

[Настройка Telegram Mini App, токена бота, PostgreSQL и Transak](docs/environment.md)

Локальный тестовый кошелёк для Sepolia, Solana Devnet и TON Testnet. Не импортируйте рабочие фразы. Не используйте реальные средства.

Для разработки нужен Node.js 24. Сначала выполните `npm ci` и `npm run build`. В двух терминалах запустите `npm run api` и `npm start`. Откройте http://localhost:3000. Для удалённого устройства нужен HTTPS. Порт Fastify 3100 доступен только локально.

Проверки выполняются командами `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`, `npm run e2e` и `npm audit`. Для e2e установите Chromium через Playwright или задайте CHROMIUM с путём к браузеру. Перед коммитом проверьте индекс через `gitleaks git --staged --redact`.

[План](docs/plan.md) · [Дизайн](docs/design.md) · [Инженерные решения и ограничения](docs/decisions.md)
