import type { MetadataRoute } from "next"

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Deget Wallet",
    short_name: "Deget",
    start_url: "/",
    display: "standalone",
    background_color: "#10151e",
    theme_color: "#10151e",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  }
}
