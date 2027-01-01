import {readFileSync,writeFileSync} from "node:fs";
import {join} from "node:path";
import {SEO_ORIGIN,canonicalUrl,alternatesFor,alternateTags} from "./seo-publication.mjs";
import {escapeHtml,decodeHtmlText} from "./research-seo.mjs";

// Build-only reading alternatives for the actual public, interactive pages.
// No user state, bot-specific markup, extra client JS or new indexable routes.
const hubCopy={
 "zh-TW":{
  "/":{title:"認識 Koolo 英文口說學習",body:"拍下生活場景，留下想問的話，跟 AI 老師練習自然英文。也可以直接跟 AI 朋友聊天、學習單字與句型。"},
  "/learn":{title:"不開啟 JavaScript 也可以閱讀英文學習資源",body:"英文小技巧以常見用法比較、例句與小鴨情境學習；情境劇場、跟讀、單字及片語練習需要開啟 JavaScript。"},
  "/teacher":{title:"如何使用 AI 英文老師",body:"選擇想練習的語言，從生活照片、自己的教材或自由對話開始。登入後可以查看每日免費語音額度，也可以選擇自備 API Key。"}
 },
 en:{
  "/":{title:"Learn English with Koolo",body:"Take a photo of an everyday situation and practise what you want to say with an AI tutor. You can also talk with AI friends or practise vocabulary and phrases."},
  "/learn":{title:"Read English learning resources without JavaScript",body:"The English tips compare common usages with examples and illustrated stories. Scenario theater, pronunciation, vocabulary and phrase practice require JavaScript."},
  "/teacher":{title:"How to use the AI English tutor",body:"Choose a practice language, then start with a photo, your own learning material or an open conversation. Sign in to see the daily free voice allowance; bringing your own API key is optional."}
 }
};
const resources={
 "zh-TW":[["/learn/","英文學習"],["/teacher/","AI 英文老師"],["/teacher/confusing-words/","易混淆英文單字"],["/guides/ai-english-speaking/","AI 英文口說練習指南"],["/guides/free-english-speaking/","免費英文口說指南"]],
 en:[["/en/learn/","English learning"],["/en/teacher/","AI English tutor"],["/en/teacher/confusing-words/","Confusing English words"],["/en/guides/ai-english-speaking/","AI English speaking guide"],["/en/guides/free-english-speaking/","Free English speaking guide"]]
};
function noScriptSection(title,body){
 return '<noscript><section class="seo-reading-fallback" aria-label="'+escapeHtml(title)+'" style="max-width:60rem;margin:1rem auto;padding:1rem 1rem 6rem;line-height:1.7"><h2>'+escapeHtml(title)+'</h2>'+body+'</section></noscript>';
}
function links(items){return "<ul>"+items.map(([href,title])=>'<li><a href="'+escapeHtml(href)+'">'+escapeHtml(title)+'</a></li>').join("")+"</ul>"}
export function hubReadingFallback(locale,path,lessons){
 const copy=hubCopy[locale]?.[path];
 if(!copy)return "";
 const items=resources[locale].filter(([href])=>href!==new URL(canonicalUrl(locale,path)).pathname);
 // Interactive lesson landings are currently only published in Traditional Chinese.
 // Link only the actual catalog entries, not guessed /en/ equivalents.
 const lessonItems=locale==="zh-TW"?lessons.map(({path:route,prompt})=>[route+"/",prompt+" 是什麼意思？"]):[];
 const notice=locale==="en"?"Enable JavaScript to use the interactive voice and recording features.":"開啟 JavaScript 後即可使用語音、動畫與互動作答功能。";
 return noScriptSection(copy.title,"<p>"+escapeHtml(copy.body)+"</p>"+links([...items,...lessonItems])+"<p>"+escapeHtml(notice)+"</p>");
}
export function lessonReadingFallback(lesson){
 return noScriptSection("文字版課程："+lesson.prompt,
  "<p>"+escapeHtml(lesson.prompt)+" — "+escapeHtml(lesson.meaning)+"</p><p>"+escapeHtml(lesson.core)+"</p>"+
  "<dl>"+lesson.blocks.map(({text,cue})=>"<dt lang=\"en\">"+escapeHtml(text)+"</dt><dd>"+escapeHtml(cue)+"</dd>").join("")+"</dl>"+
  '<p lang="en">'+escapeHtml(lesson.reply)+'</p><p>開啟 JavaScript 後可作答、練習說話與收藏。</p>'+links([["/learn/","瀏覽更多英文學習資源"]]));
}
export function addLessonSitemapEntries(sitemap,lessons,lastmod){
 const existing=new Set([...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]));
 const entries=lessons.map(({path})=>{
  const url=canonicalUrl("zh-TW",path);
  if(existing.has(url))throw Error("Duplicate lesson sitemap URL: "+url);
  existing.add(url);
  return "  <url><loc>"+url+"</loc><lastmod>"+lastmod(path.slice(1))+"</lastmod>"+alternateTags(alternatesFor(path,["zh-TW"]),true).join("")+"</url>";
 });
 return sitemap.replace("</urlset>",entries.join("\n")+"\n</urlset>");
}
function readPublicPage(out,path,sitemap){
 const url=SEO_ORIGIN+path;
 if(!sitemap.includes("<loc>"+url+"</loc>"))throw Error("AI discovery URL is not in published sitemap: "+url);
 const html=readFileSync(join(out,path.slice(1),"index.html"),"utf8");
 if(!html.includes('<link rel="canonical" href="'+url+'">')||!html.includes('name="robots" content="index,follow"'))throw Error("AI discovery URL is not a public canonical: "+url);
 const title=decodeHtmlText(html.match(/<title>([\s\S]*?)<\/title>/i)?.[1]||"");
 const description=decodeHtmlText(html.match(/<meta name="description" content="([^"]+)"/i)?.[1]||"");
 if(!title.trim()||!description.trim())throw Error("AI discovery missing page metadata: "+url);
 return "- ["+title.replace(/[\[\]\r\n]/g," ")+"]("+url+"): "+description.replace(/[\r\n]+/g," ");
}
export function writeAiDiscovery(out,sitemap,lessons){
 const topics=[
  ["Koolo / 酷囉",["/","/en/","/teacher/","/en/teacher/","/learn/","/en/learn/"]],
  ["English learning guides / 英文學習指南",["/guides/ai-english-speaking/","/en/guides/ai-english-speaking/","/guides/free-english-speaking/","/en/guides/free-english-speaking/","/teacher/confusing-words/","/en/teacher/confusing-words/"]],
  ["Interactive lessons / 小鴨英文",lessons.map(({path})=>path+"/")]
 ];
 const text="# Koolo / 酷囉\n\n> Koolo is a browser-based AI language learning site for everyday conversation, illustrated English tips and scenario practice.\n\nThe following links are public, published pages. Interactive voice, recording and animation require JavaScript; account-based usage is subject to the current displayed allowance.\n\n"+
  topics.filter(([,paths])=>paths.length).map(([heading,paths])=>"## "+heading+"\n\n"+paths.map(path=>readPublicPage(out,path,sitemap)).join("\n")).join("\n\n")+"\n";
 writeFileSync(join(out,"llms.txt"),text);
}
