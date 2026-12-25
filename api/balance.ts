import { createPublicClient, http, isAddress } from "viem"
import { sepolia } from "viem/chains"
import { address, createSolanaRpc } from "@solana/kit"
import { tokenAbi, usdc } from "../shared/swap.ts"
import { Address } from "@ton/core"

export const ethereum = createPublicClient({
  chain: sepolia,
  transport: http("https://ethereum-sepolia-rpc.publicnode.com", {
    timeout: 7000,
    retryCount: 0,
  }),
})
export const solana = createSolanaRpc("https://api.devnet.solana.com")

export async function balance(asset: string, account: string) {
  if ((asset === "ETH" || asset === "USDC") && isAddress(account)) {
    if ((await ethereum.getChainId()) !== sepolia.id)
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
  if (asset === "TON" && Address.parseFriendly(account).isTestOnly) {
    const result = await fetch(
      "https://testnet.toncenter.com/api/v2/getAddressBalance?address=" +
        encodeURIComponent(account),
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
