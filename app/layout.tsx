import { connection } from "next/server"
import "./screen.css"

export const metadata = {
  title: "Degen Wallet",
  robots: { index: false, follow: false },
}
export const viewport = { themeColor: "#10151e", viewportFit: "cover" }

export default async function Layout({
  children,
}: {
  children: React.ReactNode
}) {
  await connection()
  return (
    <html lang="ru">
      <body>
        <main>
          <header>
            <b>Degen Wallet</b>
            <small>TESTNET</small>
          </header>
          {children}
        </main>
      </body>
    </html>
  )
}
