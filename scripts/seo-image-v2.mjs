import {existsSync,readFileSync} from "node:fs";
import {join} from "node:path";

const ORIGIN="https://koolo.app";
const LOCALES=new Set(JSON.parse(readFileSync(new URL("../config/ui-locales.json",import.meta.url),"utf8")).locales.map(entry=>entry.code));
export const V2_DIRECTORY="social/og/v2";
const routes={
 "/":{id:"home",zh:"拍下身邊的東西，AI 老師陪你說",en:"Snap what's around you, say it in English with your AI tutor",image:"/social/koolo-shared-v3"},
 "/teacher":{id:"teacher",zh:"Koolo AI 老師｜教材陪讀與英文口說",en:"Koolo AI Tutor | Read your materials and practice English",image:"/social/og/og-teacher-v3"},
 "/chat":{id:"friend",zh:"Koolo AI 朋友｜語音陪伴與英文練習",en:"Koolo AI Friends | Voice companionship and English practice",image:"/social/og/og-chat-v3"},
 "/learn":{id:"learn",zh:"免費英文小技巧｜一課一句、跟 AI 老師開口說 | Koolo",en:"Free English Tips | One Line a Lesson, Say It with Your AI Tutor | Koolo",image:"/social/og/og-learn-v3"},
 "/lab/ai-talk":{id:"ai-talk",zh:"Koolo AI Talk Lab｜聽懂、開口，再說得更好",en:"Koolo AI Talk Lab | Listen, speak, and improve",image:"/social/og/og-ai-talk-v3"}
};
const v3Routes={
 "/story":{zh:"Koolo Story｜AI 故事創作與陪讀",en:"Koolo Story | AI Stories and Reading Companion",image:"/social/og/og-story-v3"},
 "/fortune":{zh:"Koolo Fortune｜八字、塔羅生命靈數與印度星盤",en:"Koolo Fortune | BaZi, Numerology and Vedic Astrology",image:"/social/og/og-fortune-v3"},
 "/games":{zh:"Koolo Games｜線上遊戲與 AI 互動體驗",en:"Koolo Games | Browser Games and AI Experiences",image:"/social/og/og-games-v3"},
 "/research":{zh:"Koolo Research｜AI 研究情報與工程實作",en:"Koolo Research | AI Research and Engineering",image:"/social/og/og-research-v3"}
};
export const V2_FILES=Object.freeze(Object.values(routes).flatMap(({id})=>["zh-TW","en"].map(locale=>V2_DIRECTORY+"/"+id+"-"+locale+"-v3.jpg")));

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
 if(present.length!==V2_FILES.length)throw Error("Incomplete Koolo OG V3 bundle: "+V2_FILES.filter(file=>!present.includes(file)).join(", "));
 for(const file of V2_FILES){
  const data=readFileSync(join(out,file)),{width,height}=jpegDimensions(data);
  if(width!==1200||height!==630||data.length>300*1024)throw Error("Invalid Koolo OG V3 dimensions or size: "+file);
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
 const item=v3Routes[route]||routes[route];
 if(!item)return null;
 return {url:item.image?ORIGIN+item.image+(locale==="en"?"-en":"")+".png":ORIGIN+"/"+V2_DIRECTORY+"/"+item.id+"-"+locale+"-v3.jpg",title:locale==="en"?item.en:item.zh};
}

const esc=value=>String(value).replaceAll("&","&amp;").replaceAll('"',"&quot;").replaceAll("<","&lt;").replaceAll(">","&gt;");
export function privateShareHead(html,pathname){
 const share=v2ShareFor(pathname);
 if(!share||pathname.replace(/^\/en(?=\/)/,"")!=="/lab/ai-talk")return html;
 if(!html.includes('name="robots" content="noindex,follow"'))throw Error("Share route must remain noindex");
 const split=html.indexOf("</head>");
 if(split<0)throw Error("Missing private share head");
 const head=html.slice(0,split).replace(/<meta\b[^>]*(?:property="og:[^"]+"|name="twitter:[^"]+")[^>]*>/gi,"");
 const tags=[
 ["property","og:type","website"],["property","og:site_name","Koolo"],
 ["property","og:title",share.title],["property","og:description",share.title],
 ["property","og:url",ORIGIN+pathname],["property","og:image",share.url],
 ["property","og:image:secure_url",share.url],["property","og:image:type",share.url.endsWith(".png")?"image/png":"image/jpeg"],
 ["property","og:image:width","1200"],["property","og:image:height","630"],
 ["property","og:image:alt",share.title],["name","twitter:card","summary_large_image"],
 ["name","twitter:image",share.url],["name","twitter:image:alt",share.title]
 ].map(([key,name,value])=>'<meta '+key+'="'+name+'" content="'+esc(value)+'">').join("\n");
 return head+"\n"+tags+"\n"+html.slice(split);
}
