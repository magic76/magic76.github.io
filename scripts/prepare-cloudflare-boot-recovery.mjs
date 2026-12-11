// Only Cloudflare SPA documents need this guard. It must run before Vite's
// entry module, since React cannot catch an error in its own module graph.
const entryTag=/<script\b(?=[^>]*\btype="module")(?=[^>]*\bsrc="\/assets\/build\/[^"/]+-[^"/]+\.js")[^>]*>/;
const guard=String.raw`<script id="crew-boot-recovery" data-cfasync="false">(function(){
 var start=location.href,url=new URL(start);
 if(url.searchParams.has("__crew_reload"))return;
 var failed=false;
 function entry(event){
  var target=event.target;
  if(!target||target.tagName!=="SCRIPT"||target.type!=="module"||!target.src)return false;
  var asset=new URL(target.src,start);
  return asset.origin===url.origin&&/^\/assets\/build\/[^/]+-[^/]+\.js$/.test(asset.pathname);
 }
 function stop(){document.removeEventListener("error",onError,true);document.removeEventListener("load",onLoad,true);}
 function onLoad(event){if(entry(event))stop();}
 async function onError(event){
  if(failed||!entry(event))return;
  failed=true;stop();
  url.searchParams.set("__crew_reload",Date.now().toString(36));
  var controller=new AbortController();
  var timer=setTimeout(function(){controller.abort();},3000);
  try{
   var response=await fetch(url.toString(),{cache:"no-store",credentials:"same-origin",redirect:"error",headers:{Accept:"text/html"},signal:controller.signal});
   var ready=response.ok&&/^text\/html(?:;|$)/i.test(response.headers.get("content-type")||"");
   if(response.body)void response.body.cancel().catch(function(){});
   if(ready&&location.href===start)location.replace(url.toString());
  }catch(e){/* Offline or invalid HTML: do not navigate to a WebView error. */}
  finally{clearTimeout(timer);}
 }
 document.addEventListener("error",onError,true);
 document.addEventListener("load",onLoad,true);
})();</script>`;

export function addBootRecovery(html){
 if(html.includes('id="crew-boot-recovery"'))return html;
 return html.replace(entryTag,tag=>guard+"\n"+tag);
}
