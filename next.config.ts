import type { NextConfig } from "next"

const config:NextConfig = {
  async rewrites(){
    return [{source:"/api/:action(balance|history|transfer|sol|ton|swap)",destination:"http://127.0.0.1:3100/api/:action"}]
  }
}
export default config
