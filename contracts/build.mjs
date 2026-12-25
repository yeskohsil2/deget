import solc from "solc"
import { readFileSync, writeFileSync } from "node:fs"
const input = {
  language: "Solidity",
  sources: { "Check.sol": { content: readFileSync("Check.sol", "utf8") } },
  settings: {
    optimizer: { enabled: true, runs: 200 },
    evmVersion: "shanghai",
    outputSelection: {
      "*": { "*": ["evm.bytecode.object", "evm.deployedBytecode.object"] },
    },
  },
}
const result = JSON.parse(solc.compile(JSON.stringify(input)))
for (const error of result.errors ?? [])
  if (error.severity === "error") throw new Error(error.formattedMessage)
const { bytecode, deployedBytecode } = result.contracts["Check.sol"].Check.evm
writeFileSync(
  "../shared/check-code.ts",
  'export const creation = "0x' +
    bytecode.object +
    '"\nexport const runtime = "0x' +
    deployedBytecode.object +
    '"\n',
)
