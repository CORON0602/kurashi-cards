"use strict";
// Change BUILD here and in index.html for each release.
const BUILD = "kurashi-7-1";
const base = self.registration.scope;
const prefix = "kurashi-cards:" + base + ":";
const name = prefix + BUILD;
const files = ["index.html","manifest.webmanifest","icon-180.png","icon-192.png","icon-512.png"].map(path=>new URL(path,base).href);
async function cacheAssets(){
  const responses = await Promise.all(files.map(async url=>{
    const response = await fetch(url,{cache:"no-store",credentials:"omit",redirect:"error"});
    if(!response.ok) throw Error("Missing app asset");
    return response;
  }));
  if(!(await responses[0].clone().text()).includes('name="app-build" content="'+BUILD+'"')) throw Error("Release mismatch");
  const manifest = await responses[1].clone().json();
  if(manifest.start_url !== "./" || responses.slice(2).some(r=>!r.headers.get("content-type")?.startsWith("image/png"))) throw Error("Invalid app assets");
  const cache = await caches.open(name);
  await Promise.all(files.map((url,i)=>cache.put(url,responses[i])));
}
self.addEventListener("install",event=>event.waitUntil(cacheAssets()));
self.addEventListener("activate",event=>event.waitUntil((async()=>{
  for(const key of await caches.keys()) if(key.startsWith(prefix) && key!==name) await caches.delete(key);
  await self.clients.claim();
})()));
self.addEventListener("fetch",event=>{
  const req=event.request;
  if(req.method!=="GET") return;
  const url=new URL(req.url);
  if(req.mode==="navigate") url.search="";
  const key=url.href===base ? files[0] : url.href;
  if(!files.includes(key)) return;
  event.respondWith((async()=> (await (await caches.open(name)).match(key)) || fetch(req))());
});
self.addEventListener("message",event=>{
  if(event.data!=="check" || !event.ports[0]) return;
  event.waitUntil((async()=>{
    const cache=await caches.open(name);
    let ready=(await Promise.all(files.map(url=>cache.match(url)))).every(Boolean);
    if(!ready) {
      try { await cacheAssets(); ready=true; } catch { /* Remain unready until the release is available. */ }
    }
    event.ports[0].postMessage({build:BUILD,ready});
  })());
});
