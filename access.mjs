// Device authorization is opt-in. Non-exportable AES keys are stored via structured clone.
const storageName='sl8-apex-v1',tabName='apex-tab-v1'
const latest='https://raw.githubusercontent.com/masonchengggg/sl8-apex/sync/latest.bin'
function device(op,value){
 return new Promise((resolve,reject)=>{
  const req=indexedDB.open(storageName,1)
  req.onupgradeneeded=()=>req.result.createObjectStore('access')
  req.onerror=()=>reject(req.error)
  req.onsuccess=()=>{
   const db=req.result
   const tx=db.transaction('access',op==='get'?'readonly':'readwrite')
   const store=tx.objectStore('access')
   const task=op==='put'?store.put(value,'keys'):store[op]('keys')
   tx.oncomplete=()=>{db.close();resolve(task.result)}
   tx.onabort=()=>{db.close();reject(tx.error)}
  }
 })
}
export const remember=keys=>device('put',keys)
export const saved=()=>device('get').catch(()=>null)
export function tab(value){
 try{
  if(value===null)sessionStorage.removeItem(tabName)
  else if(value)sessionStorage.setItem(tabName,JSON.stringify(value))
  return JSON.parse(sessionStorage.getItem(tabName))
 }catch{return null}
}
export async function forget(){tab(null);await device('delete')}
export async function derive(code){
 const raw=Uint8Array.from(atob(code.trim().replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0))
 if(raw.length!==32)throw Error()
 const sub=crypto.subtle
 const aes=buf=>sub.importKey('raw',buf,'AES-GCM',false,['decrypt'])
 const h=await sub.importKey('raw',raw,{name:'HMAC',hash:'SHA-256'},false,['sign'])
 const cloud=await aes(await sub.sign('HMAC',h,new TextEncoder().encode('sl8-apex-sync-v1')))
 return {base:await aes(raw),cloud}
}
async function read(url,key){
 const res=await fetch(url,{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(12000)})
 if(!res.ok)throw Error()
 const bytes=new Uint8Array(await res.arrayBuffer())
 return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(0,12)},key,bytes.slice(12))))
}
export async function load(keys){
 const [a,b]=await Promise.allSettled([read('vault.bin',keys.base),read(latest+'?minute='+Math.floor(Date.now()/60000),keys.cloud)])
 const base=a.value, fresh=b.value
 if(!base&&!fresh)throw Error()
 if(!fresh)return {...base,fallback:true}
 if(!base)return {...fresh,missingBase:true}
 const health=new Map(base.health.map(x=>[x[0],x]))
 for(const row of fresh.health){
  const prev=health.get(row[0])||[]
  health.set(row[0],row.map((v,i)=>v||prev[i]))
 }
 const newer=base.sync>fresh.sync?base:fresh
 return {...base,...newer,rides:[...base.rides.filter(r=>r[6]==='FIT'),...newer.rides.filter(r=>r[6]!=='FIT')],health:[...health.values()]}
}
