import {readFileSync, writeFileSync, existsSync} from "node:fs";
import {join} from "node:path";
import {jpegDimensions,v2ShareFor} from "./seo-image-v2.mjs";

const ORIGIN="https://koolo.app";
const HOME=ORIGIN+"/social/koolo-shared-v3.png";
const HOME_EN=ORIGIN+"/social/koolo-shared-v3-en.png";
const STATIC_OG=new Map([["/teacher","teacher"],["/chat","chat"],["/learn","learn"],["/lab/ai-talk","ai-talk"],["/story","story"],["/fortune","fortune"],["/games","games"],["/research","research"]]);
const escape=value=>String(value).replaceAll("&","&amp;").replaceAll('"',"&quot;").replaceAll("<","&lt;").replaceAll(">","&gt;");
const decode=value=>value.replaceAll("&quot;",'"').replaceAll("&lt;","<").replaceAll("&gt;",">").replaceAll("&amp;","&");

export function fallbackSeoImage(pathname){
 const path=pathname.replace(/^\/(?:en|ja|vi|ko|es|pt-BR|fr|de|id|th|it|ru|zh-CN|ar|hi|ms|fil|tr)(?=\/|$)/,"");
 const route=[...STATIC_OG].find(([base])=>path===base||path.startsWith(base+"/"))?.[1];
 if(route)return ORIGIN+"/social/og/og-"+route+"-v3"+(pathname.startsWith("/en/")?"-en":"")+".png";
 return pathname.startsWith("/en/")?HOME_EN:HOME;
}

function metaValue(head,key,name){
 const tag=head.match(new RegExp('<meta\\s+'+key+'="'+name+'"\\s+content="([^"]*)"\\s*/?>',"i"));
 return tag?decode(tag[1]):"";
}

function setMeta(head,key,name,value){
 const re=new RegExp('<meta\\s+'+key+'="'+name+'"\\s+content="[^"]*"\\s*/?>',"gi");
 return head.replace(re,"")+ '\n<meta '+key+'="'+name+'" content="'+escape(value)+'">';
}

function inspectLocalImage(out,url){
 const parsed=new URL(url);
 if(parsed.origin!==ORIGIN||parsed.search||parsed.hash||!/^\/[A-Za-z0-9_./-]+\.(?:png|webp|jpe?g)$/i.test(parsed.pathname))throw Error("Invalid public SEO image URL: "+url);
 const file=join(out,parsed.pathname.slice(1));
 if(!existsSync(file))throw Error("Missing public SEO image: "+url);
 const data=readFileSync(file);
 if(data.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))&&data.length>=24){
  const width=data.readUInt32BE(16),height=data.readUInt32BE(20);
  if(!width||!height)throw Error("Invalid SEO PNG dimensions: "+url);
  return {type:"image/png",width,height};
 }
 if(data.length>=12&&data.toString("ascii",0,4)==="RIFF"&&data.toString("ascii",8,12)==="WEBP")return {type:"image/webp"};
 if(data.length>=3&&data[0]===255&&data[1]===216&&data[2]===255)return {type:"image/jpeg",...(parsed.pathname.startsWith("/social/og/v2/")?jpegDimensions(data):{})};
 throw Error("Unsupported or corrupt public SEO image: "+url);
}

export function normalizeSeoImage(html,pathname,inspect,selected=null){
 const split=html.indexOf("</head>");
 if(split<0)throw Error("Missing public SEO head: "+pathname);
 let head=html.slice(0,split);
 const robots=metaValue(head,"name","robots");
 if(!robots.split(",").map(s=>s.trim()).includes("index")||robots.includes("noindex"))throw Error("Expected indexable SEO page: "+pathname);
 const image=selected?.url||metaValue(head,"property","og:image")||fallbackSeoImage(pathname);
 const info=inspect(image);
 const title=metaValue(head,"property","og:title");
 const alt=selected?(title||selected.title):(metaValue(head,"property","og:image:alt")||title||"Koolo");
 for(const [key,name,value] of [
  ["property","og:image",image],["property","og:image:secure_url",image],
  ["property","og:image:type",info.type],["property","og:image:alt",alt],
  ["name","twitter:image",image],["name","twitter:image:alt",alt],
  ["name","twitter:card","summary_large_image"]
 ])head=setMeta(head,key,name,value);
 if(info.width&&info.height){
  head=setMeta(head,"property","og:image:width",info.width);
  head=setMeta(head,"property","og:image:height",info.height);
 }
 // Retain the existing explicit robots directive; Googlebot adds only the image preview policy.
 const googlebot=metaValue(head,"name","googlebot");
 if(!googlebot)head=setMeta(head,"name","googlebot","max-image-preview:large");
 else if(!/max-image-preview:/i.test(googlebot))head=setMeta(head,"name","googlebot",googlebot+",max-image-preview:large");
 return head+html.slice(split);
}

/** Only final sitemap URLs are eligible: never modify private, preview or TV HTML. */
export function normalizePublicSeoImages(out,sitemap,v2Ready=false){
 const urls=new Set([...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match=>match[1]));
 const cache=new Map();
 const inspect=url=>{
  if(!cache.has(url))cache.set(url,inspectLocalImage(out,url));
  return cache.get(url);
 };
 for(const url of urls){
  const parsed=new URL(url);
  if(parsed.origin!==ORIGIN||!parsed.pathname.endsWith("/")||parsed.search||parsed.hash)throw Error("Unexpected sitemap URL: "+url);
  const file=join(out,parsed.pathname.slice(1),"index.html");
  const original=readFileSync(file,"utf8");
  const updated=normalizeSeoImage(original,parsed.pathname,inspect,v2Ready?v2ShareFor(parsed.pathname):null);
  if(updated!==original)writeFileSync(file,updated);
 }
 return urls.size;
}
