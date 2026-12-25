import { useEffect,useRef,useState } from "react"
import { formatUnits,isAddress,isHex,keccak256,parseUnits,recoverTransactionAddress,type Hex } from "viem"
import { z } from "zod"
import { signTransfer,legacyTransfer } from "./accounts"
import { unseal,vaultName } from "./vault"
import { validDestination } from "./records"

const simulation=z.object({gasPrice:z.string().regex(/^[1-9]\d{0,20}$/),nonce:z.number().int().nonnegative()})
type Plan=z.infer<typeof simulation>&{to:Hex,value:string,expires:number}

async function request(data:Record<string,string>){
  const response=await fetch("/api/transfer",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(data),signal:AbortSignal.timeout(20000)})
  if(!response.ok) throw new Error("Transfer unavailable")
  const result:unknown=await response.json()
  return result
}

export function Send({from,close}:{from:string,close:()=>void}){
  const ref=useRef<HTMLDialogElement>(null)
  const storage="sepolia.pending."+from
  const [plan,review]=useState<Plan>()
  const [pending,remember]=useState(()=>localStorage.getItem(storage))
  const [status,message]=useState("")
  const [busy,wait]=useState(false)
  useEffect(()=>{ref.current?.showModal()},[])

  async function execute(action:()=>Promise<void>){
    if(busy) return
    wait(true)
    message("")
    try {
      await action()
    } catch {
      message("Проверка не прошла. Проверьте сеть, адрес и пароль. Если операция подписана, сначала проверьте её статус.")
    } finally {
      wait(false)
    }
  }

  async function broadcast(raw:Hex){
    const data=z.object({hash:z.string()}).parse(await request({raw}))
    if(keccak256(raw)!==data.hash) throw new Error("Hash mismatch")
    message("Отправлено в сеть. Ожидается подтверждение.")
  }

  async function confirm(password:string,tx:Plan){
    await navigator.locks.request(storage,async()=>{
      if(localStorage.getItem(storage)){
        remember(localStorage.getItem(storage))
        return
      }
      const entropy=await unseal(localStorage.getItem(vaultName)??"",password)
      try {
        const current=simulation.parse(await request({from,to:tx.to,value:tx.value,gasPrice:tx.gasPrice}))
        if(current.nonce!==tx.nonce || current.gasPrice!==tx.gasPrice || Date.now()>tx.expires){
          review(undefined)
          return message("Условия изменились. Проверьте перевод заново.")
        }
        if(!ref.current?.open || document.hidden) return
        const raw=await signTransfer(entropy,from,tx.to,BigInt(tx.value),BigInt(tx.gasPrice),tx.nonce)
        if(!ref.current?.open || document.hidden) return
        localStorage.setItem(storage,raw)
        remember(raw)
        review(undefined)
        await broadcast(raw)
      } finally {
        entropy.fill(0)
      }
    })
  }

  async function check(raw:Hex){
    const receipt=z.object({status:z.enum(["success","reverted"])}).parse(await request({hash:keccak256(raw)}))
    if(localStorage.getItem(storage)===raw) localStorage.removeItem(storage)
    remember(null)
    message(receipt.status==="success"?"Перевод включён в блок.":"Перевод отклонён сетью. Газ списан.")
  }

  return <dialog ref={ref} onClose={close} aria-label="Отправить ETH"><section>
    <button className="close" aria-label="Закрыть" onClick={()=>ref.current?.close()}>×</button>
    <h2>ETH · Sepolia</h2>
    {pending ? isHex(pending)?<>
      <p>Подписанный перевод · хеш</p><code>{keccak256(pending)}</code>
      <button disabled={busy} onClick={()=>execute(()=>check(pending))}>Проверить статус</button>
      <button disabled={busy} onClick={()=>execute(async()=>{
        if(!legacyTransfer(pending) || await recoverTransactionAddress({serializedTransaction:pending})!==from) throw new Error("Invalid record")
        await broadcast(pending)
      })}>Повторить отправку тех же байтов</button>
    </>:<p role="alert">Повреждена запись операции.</p>:plan?
      <form key="confirm" onSubmit={event=>{
        event.preventDefault()
        const password=String(new FormData(event.currentTarget).get("password"))
        event.currentTarget.reset()
        void execute(()=>confirm(password,plan))
      }}>
        <p>Получатель</p><code>{plan.to}</code>
        <b>{formatUnits(BigInt(plan.value),18)} ETH</b>
        <p>Комиссия {formatUnits(BigInt(plan.gasPrice)*21000n,18)} ETH</p>
        <input required type="password" name="password" placeholder="Пароль кошелька" autoComplete="off" aria-label="Пароль кошелька"/>
        <button className="primary" disabled={busy}>Подписать и отправить</button>
        <button type="button" disabled={busy} onClick={()=>review(undefined)}>Изменить</button>
      </form>:
      <form key="details" onSubmit={event=>{
        event.preventDefault()
        const form=new FormData(event.currentTarget)
        const to=String(form.get("to")).trim()
        const amount=String(form.get("amount")).trim().replace(",",".")
        if(!isAddress(to)||!validDestination("ETH",to)||to.toLowerCase()===from.toLowerCase()) return message("Проверьте адрес получателя.")
        if(!/^\d{1,18}(\.\d{1,18})?$/.test(amount) || parseUnits(amount,18)===0n) return message("Укажите положительную сумму до 18 знаков после запятой.")
        const value=parseUnits(amount,18).toString()
        void execute(async()=>{
          const data=await request({from,to,value})
          if(z.object({error:z.literal("funds")}).safeParse(data).success) return message("Недостаточно тестовых ETH для суммы и комиссии.")
          review({...simulation.parse(data),to,value,expires:Date.now()+60000})
        })
      }}>
        <p>Только обычные адреса без контракта</p>
        <input name="to" required aria-label="Получатель" placeholder="0x…" spellCheck={false}/>
        <input name="amount" required aria-label="Сумма" placeholder="Сумма ETH" inputMode="decimal"/>
        <button className="primary" disabled={busy}>Симулировать</button>
      </form>}
    {busy && <p>Проверяем операцию…</p>}
    {status && <p role="status">{status}</p>}
  </section></dialog>
}
