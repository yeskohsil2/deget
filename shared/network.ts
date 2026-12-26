export const live = process.env.NEXT_PUBLIC_NETWORK === "mainnet"
export const environment = live ? "mainnet" : "testnet"
export const chainId = live ? 1 : 11155111
export const ethName = live ? "Ethereum" : "Sepolia"
export const pendingEvm = live ? "mainnet.eth.pending." : "sepolia.pending."
export const tonApi = live
  ? "https://toncenter.com/api/"
  : "https://testnet.toncenter.com/api/"
export const widgetOrigin = live
  ? "https://global.transak.com"
  : "https://global-stg.transak.com"
