import type { NextConfig } from "next"

const config: NextConfig = {
  turbopack: {
    resolveAlias: {
      "degen-meshopt":
        "./node_modules/meshoptimizer/meshopt_decoder_reference.js",
    },
  },
  async rewrites() {
    return [
      {
        source:
          "/api/:action(balance|history|transfer|sol|ton|swap|markets|checkout|factor|check|quota|network|prices)",
        destination: "http://127.0.0.1:3100/api/:action",
      },
    ]
  },
}
export default config
