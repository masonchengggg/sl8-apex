// Device authorization is opt-in. Non-exportable AES keys are stored via structured clone.
const storageName='sl8-apex-v1',tabName='apex-tab-v1'
const latest='https://raw.githubusercontent.com/masonchengggg/sl8-apex/sync/latest.bin'
function device(op,value,name='keys'){
 return new Promise((resolve,reject)=>{
  const req=indexedDB.open(storageName,1)
  req.onupgradeneeded=()=>req.result.createObjectStore('access')
  req.onerror=()=>reject(req.error)
  req.onsuccess=()=>{
   const db=req.result
   const tx=db.transaction('access',op==='get'?'readonly':'readwrite')
   const store=tx.objectStore('access')
   const task=op==='put'?store.put(value,name):store[op](name)
   tx.oncomplete=()=>{db.close();resolve(task.result)}
   tx.onabort=()=>{db.close();reject(tx.error)}
  }
 })
}
let sealed={}
export async function remember(keys){
 await device('put',keys)
 await device('put',sealed,'cache').catch(()=>{})
}
export const saved=()=>device('get').catch(()=>null)
export function tab(value){
 try{
  if(value===null)sessionStorage.removeItem(tabName)
  else if(value)sessionStorage.setItem(tabName,JSON.stringify(value))
  return JSON.parse(sessionStorage.getItem(tabName))
 }catch{return null}
}
export async function forget(){tab(null);sealed={};await device('delete');await device('delete',null,'cache')}
export async function derive(code){
 const raw=Uint8Array.from(atob(code.trim().replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0))
 if(raw.length!==32)throw Error()
 const sub=crypto.subtle
 const aes=buf=>sub.importKey('raw',buf,'AES-GCM',false,['decrypt'])
 const h=await sub.importKey('raw',raw,{name:'HMAC',hash:'SHA-256'},false,['sign'])
 const cloud=await aes(await sub.sign('HMAC',h,new TextEncoder().encode('sl8-apex-sync-v1')))
 return {base:await aes(raw),cloud}
}
async function decrypt(bytes,key){
 return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(0,12)},key,bytes.slice(12))))
}
async function request(url){
 const res=await fetch(url,{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(12000)})
 if(!res.ok)throw Error()
 return res
}
async function read(url,key,manual){
 let bytes
 if(manual){
  try{
   const res=await request('https://api.github.com/repos/masonchengggg/sl8-apex/contents/latest.bin?ref=sync')
   const blob=await res.json()
   bytes=Uint8Array.from(atob(blob.content),c=>c.charCodeAt(0))
  }catch{/* fall back to the public encrypted file */}
 }
 if(!bytes)bytes=new Uint8Array(await (await request(url)).arrayBuffer())
 return {bytes,data:await decrypt(bytes,key)}
}
export async function load(keys,{trusted=false,manual=false}={}){
 const previous=trusted?await device('get',null,'cache').catch(()=>null):null
 async function part(name,url){
  const key=keys[name]
  const stored=previous?.[name]
  const cached=stored?await decrypt(stored,key).catch(()=>null):null
  try{
   const r=await read(url,key,manual&&name==='cloud')
   if(cached?.updated>r.data.updated)return {data:cached,bytes:stored,local:true}
   return r
  }catch{return {data:cached,bytes:cached?stored:null,local:!!cached}}
 }
 const [a,b]=await Promise.all([part('base','vault.bin'),part('cloud',latest+'?minute='+Math.floor(Date.now()/60000))])
 const base=a.data,fresh=b.data
 if(!base&&!fresh)throw Error()
 sealed={base:a.bytes,cloud:b.bytes}
 if(trusted)await device('put',sealed,'cache').catch(()=>{})
 if(!fresh)return {...base,fallback:true,local:a.local}
 if(!base)return {...fresh,missingBase:true,local:b.local}
 const health=new Map(base.health.map(x=>[x[0],x]))
 for(const row of fresh.health){
  const prev=health.get(row[0])||[]
  health.set(row[0],row.map((v,i)=>v||prev[i]))
 }
 const newer=base.sync>fresh.sync?base:fresh
 return {...base,...newer,local:newer===fresh?b.local:a.local,rides:[...base.rides.filter(r=>r[6]==='FIT'),...newer.rides.filter(r=>r[6]!=='FIT')],health:[...health.values()]}
}
