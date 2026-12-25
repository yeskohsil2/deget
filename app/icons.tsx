import type { Asset } from "./accounts"

const paths = {
  erase: "M9 5h12v14H9L2 12zM12 9l6 6m0-6-6 6",
  face: "M3 8V5q0-2 2-2h3m8 0h3q2 0 2 2v3m0 8v3q0 2-2 2h-3m-8 0H5q-2 0-2-2v-3M8 9v1m8-1v1m-4-1v4h-1m-3 2q4 4 8 0",

  eye: "M2 12Q12 -3 22 12Q12 27 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
  hidden: "M3 3l18 18M2 12q3 5 10 7l3-1M9 6q7-2 13 6l-2 3",
  down: "M6 9l6 6 6-6",
  close: "M6 6l12 12M6 18 18 6",
}
const symbols = {
  Отправить: "🚀",
  Получить: "📥",
  Обменять: "🔄",
  Купить: "💳",
  Продать: "💸",
  shield: "🛡️",
  gift: "🎁",
  backup: "📝",
  copy: "🔗",
}
const animations = {
  Отправить: "send",
  Получить: "receive",
  Обменять: "swap",
  Купить: "buy",
  Продать: "sell",
  Кошелёк: "wallet",
  История: "clock",
  Адреса: "contacts",
  Настройки: "gear",
  shield: "shield",
  check: "success",
  copy: "link",
  download: "send",
  party: "party",
  gift: "gift",
  backup: "backup",
  spark: "spark",
}
export function Icon({
  name,
}: {
  name: keyof typeof paths | keyof typeof animations
}) {
  if (name in symbols)
    return (
      <span
        className={
          "glyph symbol symbol-" + animations[name as keyof typeof symbols]
        }
        aria-hidden="true"
      >
        <span data-symbol={symbols[name as keyof typeof symbols]} />
      </span>
    )
  if (!(name in paths))
    return (
      <span
        aria-hidden="true"
        className={
          "glyph motion " +
          animations[name as keyof typeof animations] +
          (name === "download" ? " reverse" : "")
        }
      />
    )

  return (
    <svg className="glyph" aria-hidden="true" viewBox="0 0 24 24">
      <path d={paths[name as keyof typeof paths]} />
    </svg>
  )
}
function Mark({ asset }: { asset: Asset }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 40 40">
      <circle
        cx="20"
        cy="20"
        r="20"
        fill={
          { ETH: "#627eea", SOL: "#050506", USDC: "#2775ca", TON: "#0098ea" }[
            asset
          ]
        }
      />
      {asset === "ETH" ? (
        <>
          <path
            fill="white"
            d="M20 4 10 21l10 6 10-6zm0 25-10-6 10 13 10-13z"
          />
          <path
            fill="#627eea"
            opacity=".45"
            d="M20 4v32l10-13-10 6v-2l10-6zM10 21l10-5v11z"
          />
        </>
      ) : asset === "USDC" ? (
        <path
          stroke="white"
          strokeWidth="2.3"
          fill="none"
          strokeLinecap="round"
          d="M14 7a14.3 14.3 0 0 0 0 26m12-26a14.3 14.3 0 0 1 0 26M25 16c-1-5-10-5-10 0 0 6 10 2 10 8 0 5-9 5-10 0m5-14v2m0 16v2"
        />
      ) : asset === "SOL" ? (
        <>
          <path fill="#39e6b0" d="M8 15l4-5h20l-4 5z" />
          <path fill="#59a6ed" d="M8 18h20l4 5H12z" />
          <path fill="#aa60ff" d="M8 31l4-5h20l-4 5z" />
        </>
      ) : (
        <path
          stroke="white"
          strokeWidth="2.8"
          strokeLinejoin="round"
          fill="none"
          d="M20 32 9 14q-2-4 3-4h16q5 0 3 4L20 32V10"
        />
      )}
    </svg>
  )
}
export function Token({ asset }: { asset: Asset }) {
  return (
    <span className="token">
      <Mark asset={asset} />
      <span>
        <Mark asset={asset === "USDC" ? "ETH" : asset} />
      </span>
    </span>
  )
}
