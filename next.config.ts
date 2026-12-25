import type { NextConfig } from "next"

const config:NextConfig = {
  async rewrites(){
    return [{source:"/api/balance",destination:"http://127.0.0.1:3100/api/balance"}]
  }
}
export default config
