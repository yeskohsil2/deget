import type { Asset } from "./accounts"

const paths = {
  download: "M12 3v13m-5-5 5 5 5-5M4 16v3q0 2 2 2h12q2 0 2-2v-3",
  erase: "M9 5h12v14H9L2 12zM12 9l6 6m0-6-6 6",
  check: "M4 12l5 5L20 6",
  shield: "M12 2 3 6v5q0 7 9 11 9-4 9-11V6ZM8 12l3 3 5-6",
  face: "M3 8V5q0-2 2-2h3m8 0h3q2 0 2 2v3m0 8v3q0 2-2 2h-3m-8 0H5q-2 0-2-2v-3M8 9v1m8-1v1m-4-1v4h-1m-3 2q4 4 8 0",

  Отправить: "M12 21V3m-7 7 7-7 7 7",
  Получить: "M12 3v18m-7-7 7 7 7-7",
  Обменять: "M7 19V3L2 8m5-5 5 5m5-3v16l-5-5m5 5 5-5",
  Купить: "M3 8h18M3 6q0-2 2-2h14q2 0 2 2v7M3 6v10q0 2 2 2h6m6-5v8m-4-4h8",
  Продать: "M3 8h18M3 6q0-2 2-2h14q2 0 2 2v7M3 6v10q0 2 2 2h6m2-1h8",
  Кошелёк: "M21 8H5a2 2 0 0 1 0-4h13v4M3 6v12q0 2 2 2h16V8m0 4h-6v4h6",
  История: "M3 12a9 9 0 1 0 3-6L3 9m0-5v5h5m4-2v6l4 2",
  Адреса:
    "M5 3h14q2 0 2 2v14q0 2-2 2H5zM3 7h3m-3 5h3m-3 5h3m5-7a2 2 0 1 0 4 0a2 2 0 1 0-4 0m-2 7q4-6 8 0",
  Настройки:
    "M10 2h4l.7 2.5 2 .9L19 4.3l2 3.5-1.8 2v4.4l1.8 2-2 3.5-2.3-1.1-2 .9L14 22h-4l-.7-2.5-2-.9L5 19.7l-2-3.5 1.8-2V9.8L3 7.8l2-3.5 2.3 1.1 2-.9ZM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0",
  eye: "M2 12Q12 -3 22 12Q12 27 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
  hidden: "M3 3l18 18M2 12q3 5 10 7l3-1M9 6q7-2 13 6l-2 3",
  down: "M6 9l6 6 6-6",
  close: "M6 6l12 12M6 18 18 6",
  copy: "M9 9h12v12H9zM15 6V3H3v12h3",
}
export function Icon({ name }: { name: keyof typeof paths }) {
  return (
    <svg className="glyph" aria-hidden="true" viewBox="0 0 24 24">
      <path d={paths[name]} />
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
