import {existsSync,readFileSync} from "node:fs";
import {join} from "node:path";

const ORIGIN="https://koolo.app";
const LOCALES=new Set(JSON.parse(readFileSync(new URL("../config/ui-locales.json",import.meta.url),"utf8")).locales.map(entry=>entry.code));
export const V2_DIRECTORY="social/og/v2";
const routes={
 "/":{id:"home",zh:"Koolo｜AI 語音對話與英文學習",en:"Koolo | AI voice chat and English learning"},
 "/teacher":{id:"teacher",zh:"Koolo AI 英文老師｜口說練習與互動白板",en:"Koolo AI English tutor | Speaking and interactive lessons"},
 "/chat":{id:"friend",zh:"Koolo AI 朋友｜自然語音聊天",en:"Koolo AI friends | Natural voice conversations"},
 "/learn":{id:"learn",zh:"Koolo 英文學習｜文法、閱讀、寫作與聽力",en:"Koolo English learning | Grammar, reading, writing and listening"},
 "/lab/ai-talk":{id:"ai-talk",zh:"Koolo AI 雙人對談｜聆聽、翻譯與加入討論",en:"Koolo AI Talk Lab | Listen, translate and join in"}
};
export const V2_FILES=Object.freeze(Object.values(routes).flatMap(({id})=>["zh-TW","en"].map(locale=>V2_DIRECTORY+"/"+id+"-"+locale+"-v2.jpg")));

export function jpegDimensions(data){
 if(data.length<4||data[0]!==0xff||data[1]!==0xd8||data[data.length-2]!==0xff||data[data.length-1]!==0xd9)throw Error("Invalid JPEG signature");
 let p=2;
 while(p+4<=data.length){
  if(data[p++]!==0xff)throw Error("Invalid JPEG marker");
  while(data[p]===0xff)p++;
  const marker=data[p++];
  if(marker===0xda||marker===0xd9)break;
  if(marker===0x01||(marker>=0xd0&&marker<=0xd7))continue;
  if(p+2>data.length)break;
  const n=data.readUInt16BE(p);
  if(n<2||p+n>data.length)throw Error("Invalid JPEG segment");
  if([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf].includes(marker)){
   if(n<8)throw Error("Invalid JPEG frame");
   return {height:data.readUInt16BE(p+3),width:data.readUInt16BE(p+5)};
  }
  p+=n;
 }
 throw Error("Missing JPEG frame");
}

// Activate the complete editorial bundle atomically; existing URLs remain live.
export function v2BundleReady(out){
 const present=V2_FILES.filter(file=>existsSync(join(out,file)));
 if(!present.length)return false;
 if(present.length!==V2_FILES.length)throw Error("Incomplete Koolo OG V2 bundle: "+V2_FILES.filter(file=>!present.includes(file)).join(", "));
 for(const file of V2_FILES){
  const data=readFileSync(join(out,file)),{width,height}=jpegDimensions(data);
  if(width!==1200||height!==630||data.length>300*1024)throw Error("Invalid Koolo OG V2 dimensions or size: "+file);
 }
 return true;
}

export function v2ShareFor(pathname){
 // English fallback is intentional for other locale variants until local art is approved.
 const parts=pathname.split("/").filter(Boolean);
 const first=parts[0]||"";
 const localized=LOCALES.has(first);
 const locale=localized&&first!=="zh-TW"?"en":"zh-TW";
 const route="/"+(localized?parts.slice(1):parts).join("/");
 const item=routes[route];
 if(!item)return null;
 return {url:ORIGIN+"/"+V2_DIRECTORY+"/"+item.id+"-"+locale+"-v2.jpg",title:locale==="en"?item.en:item.zh};
}

const esc=value=>String(value).replaceAll("&","&amp;").replaceAll('"',"&quot;").replaceAll("<","&lt;").replaceAll(">","&gt;");
export function privateShareHead(html,pathname){
 const share=v2ShareFor(pathname);
 if(!share||!['/chat','/learn','/lab/ai-talk'].includes(pathname.replace(/^\/en(?=\/)/,"")))return html;
 if(!html.includes('name="robots" content="noindex,follow"'))throw Error("Share route must remain noindex");
 const split=html.indexOf("</head>");
 if(split<0)throw Error("Missing private share head");
 const head=html.slice(0,split).replace(/<meta\b[^>]*(?:property="og:[^"]+"|name="twitter:[^"]+")[^>]*>/gi,"");
 const tags=[
 ["property","og:type","website"],["property","og:site_name","Koolo"],
 ["property","og:title",share.title],["property","og:description",share.title],
 ["property","og:url",ORIGIN+pathname],["property","og:image",share.url],
 ["property","og:image:secure_url",share.url],["property","og:image:type","image/jpeg"],
 ["property","og:image:width","1200"],["property","og:image:height","630"],
 ["property","og:image:alt",share.title],["name","twitter:card","summary_large_image"],
 ["name","twitter:image",share.url],["name","twitter:image:alt",share.title]
 ].map(([key,name,value])=>'<meta '+key+'="'+name+'" content="'+esc(value)+'">').join("\n");
 return head+"\n"+tags+"\n"+html.slice(split);
}
