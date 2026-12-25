import { expect,test } from "vitest"
import { accounts } from "./accounts"

test("derives the first accounts from BIP39 zero entropy",async()=>{
  const result=await accounts(new Uint8Array(16))
  expect(result.ETH).toBe("0x9858EfFD232B4033E47d90003D41EC34EcaEda94")
  expect(result.SOL).toBe("HAgk14JpMQLgt6rVgv7cBQFJWFto5Dqxi472uT3DKpqk")
  expect(result.TON).toBe("0QAzWZa6nM5mJev91wGc7VCSfBoIsYRqKJpV78N8Add9-akS")
})
