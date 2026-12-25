import type { MetadataRoute } from "next"

export default function manifest():MetadataRoute.Manifest {
  return {name:"Degen Wallet",short_name:"Degen",start_url:"/",display:"standalone",
    background_color:"#f6f4ed",theme_color:"#f6f4ed",
    icons:[{src:"/icon.svg",sizes:"any",type:"image/svg+xml"}]}
}
