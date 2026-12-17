// Cache only the public shell. Never intercept API requests, credentials or private summaries.
const version='sl8-apex-shell-7'
const shell=['./','index.html','style.css?v=5','app.mjs?v=6','access.mjs?v=5','model.mjs','import.mjs','track.ttf','sprint.jpg','mark.svg','manifest.webmanifest?v=20261217','apple-touch-icon.png','icon-192.png?v=20261217','icon-512.png?v=20261217']
const urls=shell.map(file=>new URL(file,self.registration.scope).href)
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(version)
 await cache.addAll(urls.map(url=>new Request(url,{cache:'reload'})))
 await self.skipWaiting()
})()))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith('sl8-apex-shell-')&&key!==version)await caches.delete(key)
 await self.clients.claim()
})()))
self.addEventListener('fetch',event=>{
 const req=event.request
 if(req.method!=='GET'||!urls.includes(req.url)||req.headers.has('Authorization'))return
 event.respondWith((async()=>{
  const cache=await caches.open(version)
  try{
   const res=await fetch(req)
   if(res.ok&&!res.redirected){await cache.put(req,res.clone());return res}
   return (await cache.match(req))||res
  }catch{return (await cache.match(req))||Response.error()}
 })())
})
