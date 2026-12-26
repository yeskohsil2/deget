import { mainnetRpc } from "./rpc-url.ts"
import { live, tonApi } from "../shared/network.ts"
import { createPublicClient, http, isAddress } from "viem"
import { sepolia, mainnet } from "viem/chains"
import { address, createSolanaRpc } from "@solana/kit"
import { tokenAbi, usdc } from "../shared/swap.ts"
import { Address } from "@ton/core"

export const chain = live ? mainnet : sepolia
export const rpc = live
  ? mainnetRpc("ETHEREUM_MAINNET_RPC", process.env.ETHEREUM_MAINNET_RPC)
  : "https://ethereum-sepolia-rpc.publicnode.com"
export const ethereum = createPublicClient({
  chain,
  transport: http(rpc, {
    timeout: 7000,
    retryCount: 0,
  }),
})
export const solana = createSolanaRpc(
  live
    ? mainnetRpc("SOLANA_MAINNET_RPC", process.env.SOLANA_MAINNET_RPC)
    : "https://api.devnet.solana.com",
)

export async function balance(asset: string, account: string) {
  if ((asset === "ETH" || asset === "USDC") && isAddress(account)) {
    if ((await ethereum.getChainId()) !== chain.id)
      throw new Error("Wrong chain")
    if (asset === "USDC")
      return ethereum.readContract({
        address: usdc,
        abi: tokenAbi,
        functionName: "balanceOf",
        args: [account],
      })
    return ethereum.getBalance({ address: account })
  }
  if (asset === "SOL") {
    const result = await solana
      .getBalance(address(account))
      .send({ abortSignal: AbortSignal.timeout(8000) })
    return result.value
  }
  if (asset === "TON" && Address.parseFriendly(account).isTestOnly !== live) {
    const result = await fetch(
      tonApi + "v2/getAddressBalance?address=" + encodeURIComponent(account),
      { signal: AbortSignal.timeout(8000) },
    )
    if (result.ok) {
      const data: unknown = await result.json()
      if (
        data &&
        typeof data === "object" &&
        "ok" in data &&
        data.ok === true &&
        "result" in data &&
        typeof data.result === "string" &&
        /^\d+$/.test(data.result)
      )
        return BigInt(data.result)
    }
  }
  throw new Error("Unavailable")
}
