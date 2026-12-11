/* Crew PWA: static hashed bundles only. No offline interception of AI, login, analytics or audio APIs. */
"use strict";
const STATIC_CACHE="crew-pwa-static-v2";
const OFFLINE_URL="/offline.html";
const MAX_BUNDLES=72;
// Pages may return an HTML SPA fallback (HTTP 200) for a removed hashed chunk.
// Never cache it as .js/.css, or one failed update poisons future PWA loads.
function isValidAssetResponse(url,response){
 if(!response.ok||response.type!=="basic")return false;
 const mime=(response.headers?.get("content-type")||"").toLowerCase();
 if(url.pathname.endsWith(".js"))return /^(?:text|application)\/(?:javascript|ecmascript|x-javascript)(?:;|$)/.test(mime);
 if(url.pathname.endsWith(".css"))return /^text\/css(?:;|$)/.test(mime);
 return /^(?:font\/(?:woff|woff2)|application\/(?:font-woff|font-woff2|octet-stream))(?:;|$)/.test(mime);
}
self.addEventListener("install",event=>{
 event.waitUntil(caches.open(STATIC_CACHE).then(cache=>cache.add(OFFLINE_URL)));
 // Do not skipWaiting: an ongoing chat/game must keep its current worker.
});
self.addEventListener("activate",event=>{
 event.waitUntil((async()=>{
  const names=await caches.keys();
  await Promise.all(names.filter(name=>name.startsWith("crew-pwa-static-")&&name!==STATIC_CACHE)
   .map(name=>caches.delete(name)));
  await self.clients.claim();
 })());
});
self.addEventListener("fetch",event=>{
 const request=event.request;
 if(request.method!=="GET")return;
 const url=new URL(request.url);
 if(url.origin!==self.location.origin)return;
 // Never proxy or store authentication, usage, speech, websocket-adjacent URLs or version checks.
 if(/^\/(?:api\/|auth\/|usage(?:\/|$)|version\.json$|sw\.js$)/.test(url.pathname))return;
 if(request.mode==="navigate"){
  event.respondWith(fetch(request).catch(async()=>{
   return (await caches.match(OFFLINE_URL))||Response.error();
  }));
  return;
 }
 // Vite content-hashed, immutable build assets are the only runtime cache.
 if(!/^\/assets\/build\/[^/]+\.(?:js|css|woff2?)$/.test(url.pathname)||url.search)return;
 const asset=(async()=>{
  let cache,cached;
  try{
   cache=await caches.open(STATIC_CACHE);
   cached=await cache.match(request);
  }catch{/* Cache Storage is optional; continue to the network. */}
  if(cached&&isValidAssetResponse(url,cached))return {response:cached};
  if(cached)try{await cache.delete(request)}catch{/* Never reuse an invalid cached asset. */}
  let response;
  try{response=await fetch(request)}catch{/* A transient network failure gets one repair attempt below. */}
  // Retry a failed or invalid JS/CSS asset once with a fresh query; this also
  // repairs stale negative CDN entries, nested imports and transient fetch failures.
  if(/\.(?:js|css)$/.test(url.pathname)&&(!response||!isValidAssetResponse(url,response))){
   try{
    const bust=new URL(request.url);
    bust.searchParams.set("__crew_asset_retry",Date.now().toString(36));
    const repaired=await fetch(bust.toString(),{cache:"no-store",credentials:"same-origin"});
    if(isValidAssetResponse(url,repaired))response=repaired;
   }catch{/* Original response remains uncached and reports a MIME failure. */}
  }
  if(!response)return {response:Response.error()};
  // Clone before handing the streaming body to the browser.
  if(cache&&isValidAssetResponse(url,response)){
   try{return {response,cache,copy:response.clone()}}catch{/* Return the original response. */}
  }
  return {response};
 })();
 event.respondWith(asset.then(({response})=>response));
 // Register the lifetime extension synchronously; disk writes and eviction
 // must not delay delivery of the asset or outlive the fetch event.
 event.waitUntil(asset.then(async({cache,copy})=>{
  if(!copy)return;
  await cache.put(request,copy);
  const keys=await cache.keys();
  if(keys.length>MAX_BUNDLES){
   const removable=keys.filter(item=>new URL(item.url).pathname!==OFFLINE_URL).slice(0,keys.length-MAX_BUNDLES);
   await Promise.all(removable.map(item=>cache.delete(item)));
  }
 }).catch(()=>{/* Storage quotas must never break app loading. */}));
});
