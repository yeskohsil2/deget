import { strict as assert } from "node:assert"
import { spawn } from "node:child_process"
import { setTimeout as pause } from "node:timers/promises"
import solc from "solc"
import {
  createTestClient,
  createWalletClient,
  createPublicClient,
  http,
  getContractAddress,
  parseAbi,
  encodeFunctionData,
} from "viem"
import { sepolia } from "viem/chains"
import { checkCall, checkAbi } from "../shared/check.ts"
import { runtime } from "../shared/check-code.ts"
import { usdc, tokenAbi } from "../shared/swap.ts"
const source = `pragma solidity 0.9.0;
contract TestToken {
mapping(address=>uint256) public balanceOf;
function mint() external { balanceOf[msg.sender]+=1000000; }
function transfer(address to,uint256 units) external returns(bool){
balanceOf[msg.sender]-=units;
balanceOf[to]+=units;
return true;
}
}`
const compiled = JSON.parse(
  solc.compile(
    JSON.stringify({
      language: "Solidity",
      sources: { "Token.sol": { content: source } },
      settings: {
        evmVersion: "shanghai",
        outputSelection: { "*": { "*": ["evm.deployedBytecode.object"] } },
      },
    }),
  ),
)
const node = spawn(
  "node_modules/.bin/anvil",
  ["--chain-id", "11155111", "--port", "18641", "--silent"],
  { stdio: "ignore" },
)
try {
  await pause(700)
  assert.equal(node.exitCode, null)
  const config = { chain: sepolia, transport: http("http://127.0.0.1:18641") }
  const test = createTestClient({ ...config, mode: "anvil" })
  const reader = createPublicClient(config)
  const wallet = createWalletClient(config)
  const [from, ...users] = await wallet.getAddresses()
  await test.setCode({
    address: usdc,
    bytecode:
      "0x" +
      compiled.contracts["Token.sol"].TestToken.evm.deployedBytecode.object,
  })
  async function submit(account, call, status = "success") {
    const hash = await wallet.sendTransaction({
      ...call,
      account,
      gas: 600000n,
    })
    const receipt = await reader.waitForTransactionReceipt({ hash })
    assert.equal(receipt.status, status)
  }
  await submit(from, {
    to: usdc,
    data: encodeFunctionData({
      abi: parseAbi(["function mint()"]),
      functionName: "mint",
    }),
  })
  async function create() {
    const target = getContractAddress({
      from,
      nonce: BigInt(await reader.getTransactionCount({ address: from })),
    })
    const call = (action) =>
      checkCall({ action, from, target, count: "5", amount: "100000" })
    await submit(from, call("create"))
    assert.equal(await reader.getCode({ address: target }), runtime)
    await submit(users[0], call("claim"), "reverted")
    await submit(from, call("fund"))
    return { call, target }
  }
  const { call, target } = await create()
  await submit(from, call("claim"), "reverted")
  await submit(users[0], call("close"), "reverted")
  for (const user of users.slice(0, 5)) {
    await submit(user, call("claim"))
    assert.equal(
      await reader.readContract({
        address: usdc,
        abi: tokenAbi,
        functionName: "balanceOf",
        args: [user],
      }),
      100000n,
    )
    await submit(user, call("claim"), "reverted")
  }
  await submit(users[5], call("claim"), "reverted")
  assert.equal(
    (
      await reader.readContract({
        address: target,
        abi: checkAbi,
        functionName: "details",
        args: [from],
      })
    )[3],
    0n,
  )
  const another = await create()
  await submit(users[0], another.call("claim"))
  await submit(from, another.call("close"))
  await submit(users[1], another.call("claim"), "reverted")
  assert.equal(
    await reader.readContract({
      address: usdc,
      abi: tokenAbi,
      functionName: "balanceOf",
      args: [from],
    }),
    400000n,
  )
  process.stdout.write("Claims, limits and refunds passed\n")
} finally {
  node.kill()
}
