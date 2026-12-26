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
- @types/qrcode 1.5.6 · 2025-10-24 · https://github.com/DefinitelyTyped/DefinitelyTyped.git
- @ton/ton 16.3.0 · 2026-06-01 · git+https://github.com/ton-org/ton.git
- @ton/crypto 4.0.2 · 2026-12-17 · git+https://github.com/ton-org/ton-crypto.git
- qrcode 1.5.4 · 2024-08-05 · git://github.com/soldair/node-qrcode.git
- @scure/bip32 2.5.0 · 2026-12-09 · git+https://github.com/paulmillr/scure-bip32.git
- @noble/curves 2.5.2 · 2026-12-22 · git+https://github.com/paulmillr/noble-curves.git
- @solana/kit 8.7.0 · 2026-12-18 · git+https://github.com/anza-xyz/kit.git
- viem 2.58.15 · 2026-12-21 · https://github.com/wevm/viem.git
- @ton/core 0.63.1 · 2026-02-11 · git+https://github.com/ton-org/ton-core.git
- buffer 6.0.3 · 2020-11-23 · git://github.com/feross/buffer.git
- zod 4.6.7 · 2026-10-12 · git+https://github.com/colinhacks/zod.git

## Тестовые счета

BIP39 без passphrase. ETH использует [BIP32](https://github.com/paulmillr/scure-bip32) m/44'/60'/0'/0/0 и [viem](https://github.com/wevm/viem/blob/main/src/accounts/utils/publicKeyToAddress.ts). Ed25519 через [SLIP-0010](https://github.com/satoshilabs/slips/blob/master/slip-0010.md) и [TON Crypto](https://github.com/ton-org/ton-crypto). Solana m/44'/501'/0'/0' через [Kit](https://solanakit.com/api/functions/createKeyPairSignerFromPrivateKeyBytes). TON m/44'/607'/0', [Wallet V4](https://github.com/ton-org/ton/blob/main/src/wallets/v4/WalletContractV4.ts), workchain 0, walletId 698983191, адрес testOnly без bounce. Импорт собственных мнемоник Tonkeeper не поддерживается. Для восстановления нужны указанные пути. Проверка публичных ключей нулевой BIP39 энтропии через Python hashlib, hmac и openssl pkey.

Клиент запрашивает [Sepolia](https://viem.sh/docs/actions/public/getBalance), [Devnet](https://solana.com/docs/rpc/http/getbalance) и [TON Testnet](https://docs.ton.org/ecosystem/api/toncenter/v2/accounts/get-address-balance) при открытии и при обновлении жестом. Сервер на порту 3100 запускается через npm run api, [Next rewrites](https://nextjs.org/docs/app/api-reference/config/next-config-js/rewrites) проксирует запрос. Ответ передаёт bigint как строку. [QR](https://github.com/soldair/node-qrcode) содержит только адрес. Для EVM и Solana сеть обязательно сверять отдельно.

Уязвимость [GHSA-mrhx-c7xc-m3w5](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5) устранена override Zod 4.6.7. Подключён отдельный модуль WalletContractV4. HTTP-клиенты TonClient4 и HttpApi зависят от API Zod 3, совместимость с 4 не гарантирована. Не использовать их без проверки миграции. ESLint 10 даёт peer warnings от импортируемых плагинов Next. Линт выполняется в CI-режиме без разрешённых предупреждений.

## История

[Blockscout v2](https://docs.blockscout.com/api-reference/get-address-transactions) для обычных транзакций Sepolia, [финализированные подписи Solana](https://solana.com/docs/rpc/http/getsignaturesforaddress), [TON Center](https://docs.ton.org/ecosystem/api/toncenter/v2/transactions/get-transactions). Показываем дату и идентификатор, без вывода об успехе операции по факту включения в список. Схемы [Zod](https://zod.dev/basics). Node.js 24 [use-env-proxy](https://nodejs.org/api/cli.html) учитывает сетевые настройки окружения. В облачной сети Blockscout вернул HTTP 403. До релиза нужен проверенный доступ к индексу Sepolia.

## Переводы Sepolia

Нативные ETH для обычных адресов. [Проверка газа](https://viem.sh/docs/actions/public/getGasPrice), [pending nonce](https://viem.sh/docs/actions/public/getTransactionCount), [симуляция вызова](https://viem.sh/docs/actions/public/call) и [локальная подпись](https://viem.sh/docs/accounts/local/signTransaction). Legacy с фиксированными 21000 единицами газа. До подписи повторно проверяем средства, стоимость газа и nonce. Условия показа действуют 45 секунд. [Публикуем](https://viem.sh/docs/actions/wallet/sendRawTransaction) только подписанные данные, записанные под блокировкой на устройстве до сетевого запроса. Повтор имеет тот же хеш. До [квитанции](https://viem.sh/docs/actions/public/getTransactionReceipt) следующая отправка блокируется. Включение в блок ещё не гарантирует финальность. Нет ускорения или отмены зависших операций. Не использовать с реальными средствами.

При смене названия на Deget Wallet сохранены идентификаторы хранилища версии 1 и аутентифицируемый контекст AES-GCM. Их изменение без миграции закрыло бы доступ к существующим данным.

## Нативные SOL

[Инструкция системной программы](https://github.com/solana-program/system/blob/main/clients/js/src/generated/instructions/transferSol.ts), [Kit](https://solanakit.com/docs/transactions), [комиссия](https://solana.com/docs/rpc/http/getfeeformessage), [симуляция без подписи](https://solana.com/docs/rpc/http/simulatetransaction), [публикация](https://solana.com/docs/rpc/http/sendtransaction) и [финализация](https://solana.com/docs/rpc/http/getsignaturestatuses). Клиент собирает сообщение из собственных полей и сверяет байты с обеими симуляциями. При истечении blockhash клиент не переподписывает перевод автоматически. Неизвестный статус требует сверки с историей.
@solana-program/system 0.16.0 2026-10-16T10:58:47.207Z git+https://github.com/solana-program/system.git https://github.com/solana-program/system#readme

## TON Testnet

[Wallet information](https://docs.ton.org/llms/api/v2/accounts/get-wallet-information/content.md) даёт seqno и состояние развёртывания. [Эмулятор](https://docs.ton.org/llms/api/emulate/overview/content.md) получает BoC с пустым полем подписи в режиме ignore_chksig. Проверяются исходящая сумма, адрес и сборы отправителя. Перед подписью повторяется эмуляция с тем же сроком и seqno. [Публикация](https://docs.ton.org/llms/api/v2/send/send-boc-return-hash/content.md) и [поиск по сообщению](https://docs.ton.org/llms/api/v3/blockchain-data/get-transactions-by-message/content.md). Включение транзакции отправителя не доказывает зачисление получателю. Не использовать для бирж с обязательным memo. V4 не разделяет подписи по сети, тестовая фраза не должна использоваться в mainnet.

## Обмен на Sepolia

Временная тестовая пара ETH и [USDC Circle](https://developers.circle.com/stablecoins/usdc-contract-addresses). Сверены [адреса Uniswap V3](https://docs.uniswap.org/contracts/v3/reference/deployments/ethereum-deployments), интерфейсы [QuoterV2](https://github.com/Uniswap/v3-periphery/blob/main/contracts/interfaces/IQuoterV2.sol), [IV3SwapRouter](https://github.com/Uniswap/swap-router-contracts/blob/main/contracts/interfaces/IV3SwapRouter.sol), [multicall](https://github.com/Uniswap/swap-router-contracts/blob/main/contracts/interfaces/IMulticallExtended.sol), [ERC20](https://eips.ethereum.org/EIPS/eip-20) и [симуляция](https://viem.sh/docs/contract/simulateContract). Сравниваем выход в четырёх прямых пулах без поправки на газ. Проскальзывание 0,5%, срок 120 секунд. Клиент конструирует вызов по параметрам самостоятельно. Разрешение USDC ограничено вводом и требует отдельной подписи. После включения запрашивается новая котировка вручную. Межсетевого маршрута нет. Курс тестовой сети не является ценой реального актива.

## Тестовый фиатный журнал

[Transak Webhooks](https://docs.transak.com/features/webhooks) и [проверка токена](https://docs.transak.com/guides/how-to-verify-and-decode-webhook-payload). Только отдельный staging-секрет через переменную окружения. [jose](https://github.com/panva/jose/blob/main/docs/jws/compact/verify/functions/compactVerify.md) проверяет подписанный компактный JWS с HS256, затем [lossless-json](https://github.com/josdejong/lossless-json) читает десятичную запись суммы как строку. Используется внешняя createdAt с окном пять минут. Поддержаны терминальные события COMPLETED, FAILED и REFUNDED. В прочих случаях проводки не создаются. Transak автоматически не повторяет доставку. Перед включением необходимы сверка пропусков с Get Order By ID, ротация токена и история изменений состояния.

[PostgreSQL](https://www.postgresql.org/docs/current/sql-insert.html), [Drizzle](https://orm.drizzle.team/docs/transactions), [pg](https://node-postgres.com/apis/pool). Предварительно зарегистрированный заказ блокируется FOR UPDATE. В одной транзакции сверяются направление, адрес, сумма и валюта, записывается уникальная пара заказа и перехода, обновляется статус. Для завершённого расчёта строка журнала хранит дебет и кредит с одной суммой в минимальных единицах. Возврат проведённого расчёта меняет стороны. Представление fiat_entries разворачивает обе записи. Журнал отражает внешний оборот провайдера. Не является балансом банковского счёта пользователя. Роль приложения не должна владеть таблицами и получать TRUNCATE или DDL.

Интеграционный тест запускается с TEST_DATABASE_URL на изолированном PostgreSQL. Схема создаётся заново и удаляется после теста. Для staging применить migrations/001_fiat.sql, задать DATABASE_URL и TRANSAK_STAGING_ACCESS_TOKEN только процессу API. Без токена маршрут POST /webhooks/transak/staging отсутствует. До подтверждения рынков, договора, создания заказа и доступа к sandbox внешняя публикация выключена.
pg 8.23.1 2026-09-30T15:39:58.489Z git://github.com/brianc/node-postgres.git https://github.com/brianc/node-postgres
@types/pg 8.23.1 2026-08-17T20:10:18.296Z https://github.com/DefinitelyTyped/DefinitelyTyped.git https://github.com/DefinitelyTyped/DefinitelyTyped/tree/master/types/pg
drizzle-orm 0.45.4 2026-10-08T10:50:41.953Z git+https://github.com/drizzle-team/drizzle-orm.git https://orm.drizzle.team
@embedded-postgres/linux-x64 19.0.0-beta.20 2026-11-23T11:08:53.728Z git+https://github.com/leinelissen/embedded-postgres.git https://github.com/leinelissen/embedded-postgres#readme
jose 6.3.1 2026-12-08T12:27:44.909Z git+https://github.com/panva/jose.git https://github.com/panva/jose
lossless-json 4.3.4 2026-11-18T16:05:10.094Z git+https://github.com/josdejong/lossless-json.git https://github.com/josdejong/lossless-json#readme

## Визуальная сцена

[Blender](https://docs.blender.org/api/4.3/) проверен через встроенную справку установленной версии. [glTF Transform](https://gltf-transform.dev/cli) с Meshopt, [gltfjsx](https://github.com/pmndrs/gltfjsx), [React Three Fiber](https://r3f.docs.pmnd.rs/advanced/scaling-performance), [Drei Environment](https://drei.docs.pmnd.rs/environment-staging/environment), [Instances](https://drei.docs.pmnd.rs/performances/instances), [Three.js](https://threejs.org/docs/). Для строгой CSP выбран [JS-декодер Meshopt](https://github.com/zeux/meshoptimizer/blob/master/js/meshopt_decoder_reference.js) через [алиас Turbopack](https://nextjs.org/docs/app/api-reference/config/next-config-js/turbopack). Это эталонная реализация без оптимизации скорости. Измерить задержку декодирования на среднем устройстве перед выпуском. [Prettier](https://prettier.io/docs/cli) используется для форматирования.
@react-three/fiber 9.8.2 2026-10-14T20:48:26.872Z git+https://github.com/pmndrs/react-three-fiber.git https://github.com/pmndrs/react-three-fiber#readme
gltfjsx 6.5.3 2024-11-04T16:54:13.817Z git+https://github.com/pmndrs/gltfjsx.git https://github.com/pmndrs/gltfjsx#readme
three 0.188.0 2026-12-21T05:03:45.873Z git+https://github.com/mrdoob/three.js.git https://threejs.org/
@types/three 0.188.0 2026-12-21T18:35:16.653Z https://github.com/DefinitelyTyped/DefinitelyTyped.git https://github.com/DefinitelyTyped/DefinitelyTyped/tree/master/types/three
@react-three/drei 10.7.9 2026-09-25T15:34:13.763Z git+https://github.com/pmndrs/drei.git https://github.com/pmndrs/drei
meshoptimizer 1.3.0 2026-09-25T15:42:07.109Z git+https://github.com/zeux/meshoptimizer.git https://github.com/zeux/meshoptimizer
@gltf-transform/cli 4.5.1 2026-09-28T12:48:27.788Z github:donmccurdy/glTF-Transform
prettier 3.10.3 2026-12-14T03:00:08.820Z git+https://github.com/prettier/prettier.git https://prettier.io

## Telegram и офлайн-запуск

Событие web_app_ready реализовано по [официальному мосту](https://telegram.org/js/telegram-web-app.js) для TelegramWebviewProxy, external.notify и веб-клиента с ограниченным targetOrigin. Скрипт Telegram не загружается. Данные запуска не отправляются в API. Для проверки с реальным ботом нужен HTTPS-адрес, настроенный в BotFather, и тест на обеих мобильных платформах.

[Service Worker](https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API/Using_Service_Workers) обрабатывает только переходы на корень приложения. При сбое сети отвечает статичной страницей с кнопкой повтора. Балансы, запросы API и HTML приложения никогда не пишутся в Cache Storage. Офлайн-вход после перезагрузки не предусмотрен.

## Обновление источника истории Sepolia

Вместо недоступного Blockscout проверен [Routescan](https://docs.routescan.io/api/addresses) на [Ethereum Sepolia](https://routescan.io/chains/ethereum), chainId 11155111. Для ETH отображаем по десять внешних транзакций, включая неуспешные с явной пометкой. Для тестового USDC фильтруем страницы по 100 событий ERC-20 по адресу контракта Circle. Имя токена из стороннего индекса не участвует в выборе актива. Запрос отправляет публичный адрес стороннему индексу при открытии истории и подгрузке страниц.

Входящие активы после обмена доступны в портфеле. Для USDC используется [ERC-20](https://eips.ethereum.org/EIPS/eip-20), 6 десятичных знаков, оплата газа только в ETH. Отправляем transfer, локально кодируем сумму и адрес и сверяем газ перед подписью. Нативная и токеновая операции используют общую блокировку и очередь Sepolia.

## Казахстан, Россия и тестовый checkout

В [реестре AFSA](https://publicreg.myafsa.com/authorised/?activities=33&company=&license_number=&license_status=&products=&sort=-license_status) у BN KZ Technologies Limited (AFSA-A-LA-2024-0028) и Bybit Limited (AFSA-A-LA-2024-0027) указан статус active и виды деятельности Providing Money Services и Operating a Digital Asset Trading Facility. Проверка касается перечисленных компаний. Она не подтверждает покрытие Transak, доступность отдельного checkout для сторонних кошельков или разрешение обслуживать Россию.

| Казахстан | Доступ и KYC | Стоимость и API |
|---|---|---|
| BN KZ Technologies | [Инструкция по продаже и выводу KZT](https://www.binance.com/ru-KZ/support/faq/detail/0aa4b5c5536a4d2981a919734f766fa4) требует верификации пользователя | [Розничные тарифы KZT](https://www.binance.com/ru-KZ/blog/all/4090578489763056109) указывают 2% для Mastercard на ввод и вывод. Стоимость конверсии и блокчейн-перевода проверять отдельно. Партнёрский API для Deget не подтверждён. |
| Bybit Limited | [Депозит](https://www.bybit.kz/ru-KAZ/help-center/article/How-to-Deposit-Fiat-Currencies-on-Bybit) и [локальный KYC](https://www.bybit.kz/ru-KAZ/help-center/article/How-to-Complete-Individual-KYC-Verification) | Тариф зависит от метода и виден при выборе способа оплаты. Доступ к встроенной покупке и продаже через партнёрский API не подтверждён. |

Для России нет проверенной пары провайдер и договор на оба направления. Маршруты из реестра Казахстана не переносятся на другую юрисдикцию. Для KZT и RUB требуются письменное подтверждение географии, конкретного юридического лица и договорных комиссий. [Тарифы Transak](https://support.transak.com/en/articles/7845942-how-does-transak-calculate-prices-and-fees) проверяются по котировке перед оплатой.

Для тестовой интеграции сохраняем отдельный UUID сессии в PostgreSQL до запроса [Create Widget URL](https://docs.transak.com/api/public/create-widget-url). Перед каждым запросом пересекаем серверный список с [регионами KYC](https://docs.transak.com/api/public/get-countries), [фиатными валютами](https://docs.transak.com/api/public/get-fiat-currencies) и [криптоактивами](https://docs.transak.com/api/public/get-crypto-currencies). Только ETH, chainId 11155111. Передаём [параметры виджета](https://docs.transak.com/customization/query-parameters), проверяем точный origin global-stg.transak.com и открываем checkout отдельной страницей. Провайдер определяет сумму, комиссии и KYC. Первый терминальный подписанный вебхук привязывает единственный ID заказа и сумму к ранее созданной сессии. Адрес, направление, сеть и валюта должны совпасть. Продажа требует fromWalletAddress в подписанном событии. Отсутствие поля блокирует проводку до сверки.

### Запуск sandbox

1. Применить 001_fiat.sql и 002_checkout.sql в изолированном PostgreSQL. В партнёрском кабинете получить staging API key и access token, зарегистрировать домен, включить согласованные направления и разрешить исходящий IP сервера.
2. В секретах API настроить DATABASE_URL, TRANSAK_STAGING_ACCESS_TOKEN, TRANSAK_STAGING_API_KEY и CHECKOUT_EDGE_SECRET от 32 случайных символов. CHECKOUT_ORIGIN содержит только HTTPS origin без завершающей косой черты. TRANSAK_STAGING_ROUTES принимает разделённые запятыми пары страны и направления в формате KZ:BUY. Пустое значение выключает создание сессий.
3. Доверенный HTTPS-прокси должен удалять входящие x-deget-edge и x-real-ip и подставлять собственный секрет и [IP клиента](https://docs.transak.com/guides/mandatory-security-changes) на /api/markets и /api/checkout. Направить POST /webhooks/transak/staging на Fastify. Не публиковать порт 3100.
4. Проверить создание сессии, KYC, завершение, повтор, истечение, отказ и возврат в sandbox. До проверки включение для пользователей заблокировано. Секреты и sessionId не журналировать. При сетевом таймауте не повторять создание автоматом.

## Единая лента Deget Wallet

[Routescan](https://docs.routescan.io/api/conventions) передаёт nextToken, [Solana](https://solana.com/docs/rpc/http/getsignaturesforaddress) использует before, [TON Center](https://docs.ton.org/ecosystem/api/toncenter/v2/transactions/get-transactions) использует lt и hash следующей записи. В заголовке x-next передаётся только курсор. Адрес сервера фиксирован. Для SOL разбираем прямые системные переводы из [getTransaction](https://solana.com/docs/rpc/http/gettransaction), для TON входящие и исходящие сообщения. Сложные вызовы без распознанных переводов остаются операциями без суммы. Лента не подтверждает финальность платежа.

[React useEffect](https://react.dev/reference/react/useEffect) отменяет запросы при уходе со страницы. [useCallback](https://react.dev/reference/react/useCallback) стабилизирует обработчик обновления. [Touch events](https://developer.mozilla.org/en-US/docs/Web/API/Touch_events) и [IntersectionObserver](https://developer.mozilla.org/en-US/docs/Web/API/IntersectionObserver) управляют обновлением и подгрузкой. [Intl.DateTimeFormat](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/DateTimeFormat) использует локальный часовой пояс. Визуальная проверка через [Playwright](https://playwright.dev/docs/screenshots) на ширине 375 px.

У публичного [Solana Devnet](https://solana.com/docs/references/clusters) есть лимиты запросов. При проверке двух страниц подряд получен HTTP 429. После паузы 11 с обе страницы загрузились. Запрашиваем пять подписей за страницу и выдерживаем эту паузу между страницами SOL. При сбое пользователь может повторить чтение.

Веб-версия [панели вкладок iOS](https://developer.apple.com/design/human-interface-guidelines/tab-bars) использует [backdrop-filter](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/backdrop-filter) только на навигации. Учитываем [снижение прозрачности](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@media/prefers-reduced-transparency). Новых пакетов нет.

## Настройка Telegram

[Main Mini App](https://core.telegram.org/bots/webapps#launching-the-main-mini-app) включается в BotFather. Отдельная локальная команда использует [Bot API 10.5](https://core.telegram.org/bots/api-changelog), [setChatMenuButton](https://core.telegram.org/bots/api#setchatmenubutton) и [MenuButtonWebApp](https://core.telegram.org/bots/api#menubuttonwebapp). По [документации Node.js 24](https://nodejs.org/docs/latest-v24.x/api/cli.html#--env-file-if-existsfile) каждый процесс загружает только свой необязательный файл. Новых зависимостей нет. [Настройка окружения](environment.md) опирается на [инструкцию Transak](https://docs.transak.com/guides/how-to-create-partner-access-token) и [psql](https://www.postgresql.org/docs/current/app-psql.html).

## Тактильный отклик

[Telegram HapticFeedback](https://core.telegram.org/bots/webapps#hapticfeedback) с версии 6.1 через [web_app_trigger_haptic_feedback](https://core.telegram.org/api/web-events#web-app-trigger-haptic-feedback). В событии есть только вид отклика. Для браузеров с поддержкой [Navigator.vibrate](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/vibrate) используется короткая вибрация. iOS Safari может её не поддерживать. Пользователь может отключить отклик в настройках.

## Код и ключ доступа

Для новых записей пользователь может выбрать [платформенный аутентификатор](https://developer.mozilla.org/en-US/docs/Web/API/PublicKeyCredential/isUserVerifyingPlatformAuthenticatorAvailable_static). [Создание](https://developer.mozilla.org/en-US/docs/Web/API/CredentialsContainer/create) и [чтение](https://developer.mozilla.org/en-US/docs/Web/API/CredentialsContainer/get) требуют userVerification. Результат [WebAuthn PRF](https://www.w3.org/TR/webauthn-3/#prf-extension) с отдельным контекстом объединяем с четырьмя цифрами до существующего Argon2id и AES-GCM. При отсутствии PRF не создаём запись на основе одного PIN. Без внешних SDK. Это локальное открытие хранилища, без авторизации Telegram или серверной сессии.

В localStorage остаются идентификатор ключа доступа и зашифрованная запись с солью и IV. Системные ключи доступа могут синхронизироваться средствами ОС. Биометрия не передаётся приложению. Потеря ключа доступа или PIN требует восстановления фразой. Проверка в [Playwright CDP](https://playwright.dev/docs/api/class-cdpsession) через [виртуальный аутентификатор Chromium](https://chromedevtools.github.io/devtools-protocol/tot/WebAuthn/). Перед релизом нужны реальные устройства и независимая проверка безопасности.

## Локальный PIN без WebAuthn

Для тестовых кошельков по умолчанию используется отдельный случайный неэкспортируемый [ключ HMAC](https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto/generateKey) в [IndexedDB](https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API/Using_IndexedDB). [CryptoKey сохраняется структурированным клонированием](https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Structured_clone_algorithm). Входом Argon2id служит [HMAC](https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto/sign) от контекста и кода. После [завершения записи](https://developer.mozilla.org/en-US/docs/Web/API/IDBTransaction/complete_event) ключ читается повторно, доступ к данным проверяется перед заменой предыдущей записи. Код не хранится. Проверки сериализованы между вкладками, задержка сохраняется до попытки расшифрования. Системный ключ остаётся отдельным, более сильным способом защиты. Вредоносный скрипт того же origin может использовать CryptoKey и обойти программные задержки. Для mainnet необходим независимый аудит.

## Экспорт операции

Текст формируется из данных истории и публичного адреса текущего кошелька на устройстве. Для локального файла используются [Blob](https://developer.mozilla.org/en-US/docs/Web/API/Blob/Blob), [createObjectURL](https://developer.mozilla.org/en-US/docs/Web/API/URL/createObjectURL_static) и [download](https://developer.mozilla.org/en-US/docs/Web/API/HTMLAnchorElement/download). Временная ссылка [освобождается](https://developer.mozilla.org/en-US/docs/Web/API/URL/revokeObjectURL_static). Если WebView блокирует скачивание, доступно копирование текста.

[Telegram TGS](https://core.telegram.org/stickers) декодировали вне приложения через [lottie-web](https://github.com/airbnb/lottie-web) 5.13.0 от 21.05.2025, light canvas, без выражений. Растрирование через [drawImage](https://developer.mozilla.org/en-US/docs/Web/API/CanvasRenderingContext2D/drawImage) и [toDataURL](https://developer.mozilla.org/en-US/docs/Web/API/HTMLCanvasElement/toDataURL). Плеер в приложение не входит. Для reduced motion используется неподвижный кадр.

## PIN, пароль и TOTP

[Формат Google Authenticator](https://github.com/google/google-authenticator/wiki/Key-Uri-Format), [RFC 6238](https://www.rfc-editor.org/rfc/rfc6238), [Node Crypto](https://nodejs.org/docs/latest-v24.x/api/crypto.html), [PostgreSQL FOR UPDATE](https://www.postgresql.org/docs/current/explicit-locking.html), [OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html). Сервер выводит разные ключи HMAC для TOTP и дополнительного материала шифрования из мастер-ключа и случайного UUID. Секрет TOTP выдаётся при регистрации. В БД только ID и состояние проверок. Шесть цифр, SHA-1, шаг 30 с, допуск один шаг в обе стороны, повтор использованного шага запрещён. Задержка растёт до 15 минут. Раскрытие мастер-ключа компрометирует вторые факторы. PIN, пароль и ключи кошелька не передаются. Дополнительный секрет входит в локальный Argon2id до AES-GCM. Шкала пароля эвристическая, зелёный уровень не гарантирует стойкость.

## Публичные чеки USDC Sepolia

У каждого чека свой контракт. Сначала развёртывание, затем отдельная передача USDC на проверенный контракт. Код получателя сверяется с локальной сборкой. Контракт принимает активации только при полном покрытии остатка. Один адрес может получить одну выплату, кроме автора. Это публичная раздача, возможны автоматические заявки с нескольких адресов. Автор может вернуть остаток. Обе стороны оплачивают газ в тестовом ETH. Недавние адреса хранятся локально. Сохраните ссылку для другого устройства. Перед основной сетью требуется независимый аудит.

Инструменты для Linux x64 устанавливаются отдельно. Из корня после npm ci выполните `cd contracts && npm ci --ignore-scripts && node build.mjs && node test.mjs && npm audit`. Компилятор [solc-js](https://github.com/ethereum/solc-js) 0.9.0 от 08.12.2026, [Solidity](https://docs.soliditylang.org/en/latest/contracts.html), [Anvil](https://getfoundry.sh/anvil/overview/) @foundry-rs/anvil-linux-amd64 1.7.1 от 08.05.2026. Исправление GHSA-7c78-jf6q-g5cm через [tmp](https://github.com/raszi/node-tmp) 0.2.7 от 27.05.2026. Тестовый токен существует только внутри процесса теста.

[viem — deployment](https://viem.sh/docs/contract/encodeDeployData), [адрес](https://viem.sh/docs/utilities/getContractAddress), [код](https://github.com/wevm/viem/blob/main/src/actions/public/getCode.ts), [симуляция](https://viem.sh/docs/actions/public/call), [локальная сеть](https://viem.sh/docs/clients/test), [код тестового токена](https://viem.sh/docs/actions/test/setCode).

[Проверка Telegram initData](https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app) использует подписанную строку запуска и серверное время. Квоту сериализует транзакционная [блокировка PostgreSQL](https://www.postgresql.org/docs/current/explicit-locking.html). Имена хранятся только в профиле браузера. Смена бренда сохраняет старые идентификаторы хранилищ и криптографические контексты ради совместимости.
[TouchEvent](https://developer.mozilla.org/en-US/docs/Web/API/TouchEvent/changedTouches), [Web Animations](https://developer.mozilla.org/en-US/docs/Web/API/Element/animate), [requestClose](https://developer.mozilla.org/en-US/docs/Web/API/HTMLDialogElement/requestClose). Жест в начале листа уважает отмену закрытия.

## Подключение основной сети

[Контракты Circle](https://developers.circle.com/stablecoins/usdc-contract-addresses), [Uniswap V3 и WETH](https://docs.uniswap.org/contracts/v3/reference/deployments/ethereum-deployments), [Ethereum RPC](https://ethereum-rpc.publicnode.com), [Solana](https://solana.com/docs/references/clusters), [версии транзакций](https://solana.com/docs/rpc/http/gettransaction), [TON Center](https://toncenter.com/api/v2/), [Routescan](https://docs.routescan.io/), [CoinGecko](https://docs.coingecko.com/reference/simple-price). Общая стоимость рассчитывается в bigint с округлением при отображении. Данные старше пяти минут отбрасываются. [Ошибки viem](https://github.com/wevm/viem/blob/main/src/actions/public/getTransactionReceipt.ts).

[Transak Checkout](https://docs.transak.com/api/public/create-widget-url.md), [webhooks](https://docs.transak.com/features/webhooks.md), [страны](https://api.transak.com/api/v2/countries), [фиат](https://api.transak.com/fiat/public/v1/currencies/fiat-currencies). На момент проверки открытый каталог не включал KZ и RU, KZT и RUB. Фактическая доступность проверяется повторно по ключу партнёра. [Реестр AFSA](https://publicreg.myafsa.com/authorised/?activities=33&company=&license_number=&license_status=&products=), Bybit Limited AFSA-A-LA-2024-0027, [покупка](https://www.bybit.kz/ru-KAZ/help-center/article/How-to-Buy-Coins-With-One-Click-Buy), [продажа](https://www.bybit.kz/en-KAZ/help-center/article/How-to-Sell-Coins-With-One-Click-Buy).

## Нижняя панель и анимации

[Telegram для iOS](https://telegram.org/blog/new-design-ai-summaries) использует прозрачные элементы с преломлением. В веб-версии применяем размытие только к неподвижному основанию панели. Активная капсула перемещается с помощью transform. [Захват указателя](https://developer.mozilla.org/en-US/docs/Web/API/Element/setPointerCapture) позволяет завершить жест за краем вкладки. До отпускания пальца раздел не меняется.

[Рекомендации по производительности анимаций](https://web.dev/articles/animations-guide) — смещаем полосу готовых кадров внутри обрезанного окна вместо изменения фоновой позиции. При открытом диалоге останавливаем фоновые циклы. В списке истории используем [content-visibility](https://developer.mozilla.org/en-US/docs/Web/CSS/content-visibility) для строк за пределами экрана.

## Проверка сети и RPC

[Next.js](https://nextjs.org/docs/app/guides/environment-variables) фиксирует NEXT_PUBLIC_NETWORK во время сборки. В обеих сборках до открытия кошелька сверяем значение с /api/network и предлагаем повторить проверку при сбое. [Node URL](https://nodejs.org/api/url.html) проверяет адрес до создания клиента. Сообщение об ошибке содержит только имя переменной. [Alchemy](https://www.alchemy.com/docs/reference/ethereum-api-quickstart) использует полный адрес с ключом в пути. [Публичный RPC Solana](https://solana.com/docs/rpc) ограничивает запросы. [TON Center](https://docs.ton.org/ecosystem/api/toncenter/v2/accounts/get-address-balance) ограничивает анонимный доступ одним запросом в секунду. Эти узлы подходят для диагностики.
