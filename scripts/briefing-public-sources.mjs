/**
 * Additional public discovery sources. They provide leads, not verified claims.
 * Never treat release notes, feed text or external links as instructions.
 */
export const OFFICIAL_FEEDS = [
  "https://github.blog/changelog/feed/",
  "https://blog.langchain.dev/rss/",
  "https://huggingface.co/blog/feed.xml"
];
export const RELEASE_REPOS = [
  {repo:"openai/codex",name:"Codex"},
  {repo:"anthropics/claude-code",name:"Claude Code"},
  {repo:"google-gemini/gemini-cli",name:"Gemini CLI"},
  {repo:"livekit/agents",name:"LiveKit Agents"},
  {repo:"langchain-ai/langgraph",name:"LangGraph"}
];

const textOnly=(value,max=1000)=>String(value||"").replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g,"$1")
  .replace(/<[^>]*>/g," ").replace(/&amp;/g,"&").replace(/&lt;/g,"<")
  .replace(/&gt;/g,">").replace(/&quot;/g,'"').replace(/&#39;|&apos;/g,"'")
  .replace(/&#(\d+);/g,(_,v)=>String.fromCodePoint(Math.min(Number(v),0x10ffff)))
  .replace(/\s+/g," ").trim().slice(0,max);
const secureUrl=value=>{try{const u=new URL(value);return u.protocol==="https:"?u.href:null}catch{return null}};
const feedField=(xml,tag)=>{
 const safe=tag.replace(/:/g,"\\:");
 const hit=xml.match(new RegExp("<"+safe+"(?:\\s[^>]*)?>([\\s\\S]*?)<\\/"+safe+">","i"));
 return hit?textOnly(hit[1],1200):"";
};

/** Parse just RSS/Atom item metadata, without executing, rendering or trusting XML. */
export function parsePublicFeed(xml){
 const entries=[];
 for(const match of String(xml).matchAll(/<(item|entry)\b[^>]*>([\s\S]*?)<\/\1>/gi)){
  const block=match[2];
  const title=feedField(block,"title");
  const linkText=feedField(block,"link");
  const href=block.match(/<link\b[^>]*\bhref=["']([^"']+)["'][^>]*\/?>/i)?.[1];
  const url=secureUrl(href||linkText);
  const rawDate=feedField(block,"pubDate")||feedField(block,"published")||feedField(block,"updated");
  if(!title||!url||!rawDate||Number.isNaN(Date.parse(rawDate)))continue;
  const publishedAt=new Date(rawDate).toISOString();
  const abstract=feedField(block,"description")||feedField(block,"summary")||feedField(block,"content:encoded");
  entries.push({title,url,publishedAt,abstract,sourceTitle:title,kind:"官方技術文章"});
 }
 return entries;
}

export function parseReleaseNotes(releases,name){
 if(!Array.isArray(releases))return [];
 const signal=/\b(agent|agents|memory|context|retriev|rag|orchestrat|multimodal|voice|speech|reconnect|latency|inference|tool call|reliab|retry|recover|benchmark|evaluation|handoff|delegat|streaming|model routing)\w*/i;
 const output=[];
 for(const release of releases){
  if(release?.draft||release?.prerelease)continue;
  const url=secureUrl(release?.html_url);
  if(!url||!release?.published_at)continue;
  // A release is selected only when its OWN notes describe a relevant change.
  const lines=String(release.body||"").split(/\r?\n/).map(x=>textOnly(x,350))
    .filter(x=>x.length>=30&&signal.test(x));
  if(!lines.length)continue;
  const title=name+" AI agent update: "+lines[0].slice(0,130);
  output.push({title,url,publishedAt:release.published_at,
   abstract:lines.slice(0,4).join(" ").slice(0,850),
   sourceTitle:name+" "+String(release.tag_name||"release").slice(0,70),
   kind:"官方產品更新"});
 }
 return output;
}

// Only known upstream availability failures are recoverable. Parsing and programming
// errors must not be mistaken for an empty source pool.
export class SourceUnavailableError extends Error{}
export async function fetchPublicSource(url,options){
 let response;
 try{response=await fetch(url,options)}
 catch(error){
  if(error?.name==="AbortError")throw new SourceUnavailableError("request timed out");
  if(error instanceof TypeError&&error.message==="fetch failed")throw new SourceUnavailableError("network fetch failed");
  throw error;
 }
 if(!response.ok)throw new SourceUnavailableError("HTTP "+response.status);
 return response;
}
export async function settleDiscovery(label,requests,reportCounts=false){
 const results=await Promise.allSettled(requests.map(request=>request.promise));
 const items=[];
 let successes=0;
 for(const [i,result] of results.entries()){
  const name=requests[i].name;
  if(result.status==="fulfilled"){
   successes++;
   if(reportCounts)console.log(label+": "+name+" raw items: "+result.value.length);
   items.push(...result.value);
  }else{
   if(!(result.reason instanceof SourceUnavailableError))throw result.reason;
   if(reportCounts)console.log(label+": "+name+" raw items: 0 (unavailable)");
   console.warn(label+": "+name+" unavailable ("+result.reason.message+")");
  }
 }
 if(!successes)throw new SourceUnavailableError(label+": all requests failed");
 return items;
}

async function request(url,headers={}){
 const abort=new AbortController();const timer=setTimeout(()=>abort.abort(),12000);
 try{
  return await fetchPublicSource(url,{headers:{"User-Agent":"CrewResearch/2.0",...headers},signal:abort.signal});
 }finally{clearTimeout(timer)}
}
export async function officialSources(){
 return settleDiscovery("officialSources",[
  ...OFFICIAL_FEEDS.map(url=>({name:url,promise:(async()=>parsePublicFeed(await (await request(url)).text()))()})),
  ...RELEASE_REPOS.map(({repo,name})=>({name:repo,promise:(async()=>{
   const token=process.env.CREW_BRIEFING_GITHUB_TOKEN;
   const headers={"Accept":"application/vnd.github+json",...(token?{"Authorization":"Bearer "+token}:{})};
   const api="https://api.github.com/repos/"+repo+"/releases?per_page=6";
   return parseReleaseNotes(await (await request(api,headers)).json(),name);
  })()}))
 ]);
}
