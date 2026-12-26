export function mainnetRpc(
  name: "ETHEREUM_MAINNET_RPC" | "SOLANA_MAINNET_RPC",
  value: string | undefined,
) {
  const endpoint = value?.trim()
  if (!endpoint)
    return name === "ETHEREUM_MAINNET_RPC"
      ? "https://ethereum-rpc.publicnode.com"
      : "https://api.mainnet.solana.com"
  const url = URL.canParse(endpoint) ? new URL(endpoint) : null
  if (
    !url ||
    !/^https:\/\//i.test(endpoint) ||
    url.username ||
    url.password ||
    url.hash ||
    /\s/.test(endpoint)
  )
    throw new Error(name + " requires a full HTTPS URL or an empty value")
  return endpoint
}
