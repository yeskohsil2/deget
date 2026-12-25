# Источники решений

Каркас использует [Next CSP](https://nextjs.org/docs/app/guides/content-security-policy), [динамический рендеринг](https://nextjs.org/docs/app/api-reference/functions/connection), [PWA](https://nextjs.org/docs/app/guides/progressive-web-apps), [React](https://react.dev/reference/react) и [Telegram Mini Apps](https://core.telegram.org/bots/webapps). Вход через корневой маршрут. Web Telegram получает только событие готовности. Параметры запуска не являются аутентификацией. Не кэшируем HTML с nonce. Манифест не гарантирует холодный старт без сети.

[Fastify](https://fastify.dev/docs/latest/Reference/Server/) работает на loopback. Проверки через [inject](https://fastify.dev/docs/latest/Guides/Testing/), [Vitest](https://vitest.dev/guide/), [Playwright](https://playwright.dev/docs/test-configuration), [ESLint](https://nextjs.org/docs/app/api-reference/config/eslint), [TypeScript](https://www.typescriptlang.org/docs/) и [Gitleaks](https://github.com/gitleaks/gitleaks). ESLint Next требует TS <6.1, поэтому вместо latest 7.1.2 выбран 6.0.3.

## Рынки

Казахстан и Россия. Расчётные гипотезы KZT и RUB. Валюты и активы требуют подтверждения. Не передавать адреса или документы провайдеру до выбора пользователем доступного маршрута.

| Поставщик | Страны | API и комиссии | KYC |
|---|---|---|---|
| MoonPay | [Россия исключена](https://support.moonpay.com/en/articles/380968-moonpay-s-unsupported-countries). Для KZ отдельно проверить [isBuyAllowed и isSellAllowed](https://dev.moonpay.com/api-reference/widget/getcountries) и валюту | Виджет, [buy](https://dev.moonpay.com/api-reference/widget/getbuyquote) и [sell](https://dev.moonpay.com/api-reference/widget/getsellquote). Сверять feeAmount, сеть, партнёрскую надбавку и итог | [Уровни верификации](https://dev.moonpay.com/platform/guides/verification-tiers), для Platform возможна hosted-проверка |
| Transak | [Покрытие](https://transak.com/global-coverage) и [countries](https://docs.transak.com/api/public/get-countries) требуют сверки с партнёрским ключом для KZ и RU. Оба закрыты до подтверждения | Widget или Whitelabel. [Quote](https://docs.transak.com/api/whitelabel/lookup/get-quote) зависит от региона и метода. Сравнивать выплату после комиссии провайдера, партнёра и сети | [Три уровня](https://docs.transak.com/guides/transak-different-kyc-levels), возможен KYC партнёра по договору |

Для каждого направления сравнить одинаковые суммы и способ оплаты одновременно. Универсальный процент не отражает спред. До включения проверить юрлицо, разрешённые операции и действующую лицензию в реестре соответствующего регулятора. Ключей партнёров, проверенной лицензии и котировок пока нет. При недоступности маршрута покупка и продажа запрещены.

## Реестр npm

Прямые зависимости сверены с registry.npmjs.org. Дата публикации в UTC, исходники и точная версия. Транзитивные зависимости в package-lock.json. Проверка известных уязвимостей через npm audit.
- @types/react-dom 19.3.0 · 2026-09-09 · https://github.com/DefinitelyTyped/DefinitelyTyped.git
- @types/react 19.3.4 · 2026-12-14 · https://github.com/DefinitelyTyped/DefinitelyTyped.git
- fastify 5.12.10 · 2026-12-15 · git+https://github.com/fastify/fastify.git
- eslint 10.17.0 · 2026-12-11 · git+https://github.com/eslint/eslint.git
- vitest 5.1.2 · 2026-11-25 · git+https://github.com/vitest-dev/vitest.git
- react 19.3.1 · 2026-10-14 · git+https://github.com/react/react.git
- eslint-config-next 16.5.3 · 2026-12-17 · vercel/next.js
- typescript 6.0.3 · 2026-04-16 · git+https://github.com/microsoft/TypeScript.git
- @playwright/test 1.66.1 · 2026-12-17 · git+https://github.com/microsoft/playwright.git
- react-dom 19.3.1 · 2026-10-14 · git+https://github.com/react/react.git
- @types/node 26.6.12 · 2026-12-10 · https://github.com/DefinitelyTyped/DefinitelyTyped.git
- next 16.5.3 · 2026-12-17 · vercel/next.js

## Локальное хранилище

[Scure BIP39](https://github.com/paulmillr/scure-bip39) использует английский список без дополнительной фразы. Шифруется исходная энтропия. [Argon2id](https://github.com/paulmillr/noble-hashes/blob/main/src/argon2.ts) по второму профилю [RFC 9106](https://www.rfc-editor.org/rfc/rfc9106), 64 MiB, три прохода, четыре линии. Соль 16 байт, IV 12 байт, далее [AES-GCM](https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto/encrypt) с тегом 128 бит. Идентификатор версии и сети аутентифицирован. [Web Locks](https://developer.mozilla.org/en-US/docs/Web/API/LockManager/request) предотвращает перезапись из второй вкладки. Строки JS нельзя гарантированно стереть. Защита не распространяется на заражённое устройство, расширения и клавиатуру.
- @noble/hashes 2.5.1 · 2026-12-18 · git+https://github.com/paulmillr/noble-hashes.git
- @scure/bip39 2.5.0 · 2026-12-09 · git+https://github.com/paulmillr/scure-bip39.git
