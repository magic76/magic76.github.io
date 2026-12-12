/** Opt-in, same-tab diagnostics. No browser storage, network, raw prompt retention or global hook. */
type Block={id:string;source:string;text:string};
type Catalog={blocks:readonly Block[];roles:readonly string[];languages:readonly string[];voices:readonly string[];models:readonly string[];tools:readonly string[];blocksFor?:(feature:string,role:string,language:string,nativeLanguage:string)=>readonly Block[]};
type Segment={id?:string;source?:string;text?:string;chars:number};
type Channel={chars:number;redactedChars:number;segments:Segment[];duplicates:string[];memoryChars:Record<string,number>};
type Setup={model:string;voice:string;system:string;opening:string;tools:string[]};
type Report={feature:string;role:string;mode:string;language:string;nativeLanguage:string;model:string;voice:string;tools:string[];system:Channel;opening:Channel;capturedAt:number};
const ttl=10*60*1000;
const modes=["natural","bilingual","immersion","beginner","practice","roleplay","guided-course","review"];
let armed:{catalog:Catalog;expires:number}|null=null;
let latest:Report|null=null;
let reportExpires=0;
export function armPromptInspection(catalog:Catalog){
 latest=null;reportExpires=0;armed={catalog,expires:Date.now()+ttl};
}
export function clearPromptInspection(){armed=null;latest=null;reportExpires=0;}
export function promptInspectionState(){
 const now=Date.now();
 if(armed&&now>=armed.expires)armed=null;
 if(latest&&now>=reportExpires){latest=null;reportExpires=0;}
 return {armed:Boolean(armed),report:latest};
}
const safe=(value:string|undefined,allowed:readonly string[])=>value&&allowed.includes(value)?value:"[masked]";
/** The output is built only from reviewed catalog literals and numeric counts.
 * Do not use regex-based PII scrubbing or retain substrings of unmatched text. */
export function redactPrompt(text:string,blocks:readonly Block[]):Channel{
 const segments:Segment[]=[],counts=new Map<string,number>();
 let cursor=0,redactedChars=0;
 while(cursor<text.length){
  let next:Block|undefined,at=text.length;
  for(const block of blocks){
   if(!block.text)continue;
   const index=text.indexOf(block.text,cursor);
   if(index>=0&&(index<at||index===at&&block.text.length>(next?.text.length??0))){next=block;at=index;}
  }
  if(at>cursor){const chars=at-cursor;segments.push({chars});redactedChars+=chars;}
  if(!next)break;
  segments.push({id:next.id,source:next.source,text:next.text,chars:next.text.length});
  counts.set(next.id,(counts.get(next.id)??0)+1);
  cursor=at+next.text.length;
 }
 // Only report lengths of known sections. Never retain their content.
 const memoryChars:Record<string,number>={};
 for(const [name,start,end] of [
  ["friendTopics","[SAVED TOPIC SOURCE ATTRIBUTION","[END FRIEND TOPIC MEMORY]"],
  ["learner","[LEARNER MEMORY","[END LEARNER MEMORY]"],
  ["roleplay","[SCENE BACKGROUND DATA","[END SCENE MEMORY]"],
  ["teacherTopics","[VERIFIED SAME-CHARACTER CHAT — data","[END TEACHER TOPIC MEMORY]"],
  ["resume","[RESUME CONVERSATION]","[END RESUME MEMORY]"],
  ["continuation","[CALL CONTINUITY]","[END CALL CONTINUITY]"]
 ]){
  const a=text.indexOf(start),b=text.lastIndexOf(end);
  if(a>=0&&b>a)memoryChars[name]=b+end.length-a;
 }
 return {chars:text.length,redactedChars,segments,memoryChars,duplicates:[...counts].filter(([,count])=>count>1).map(([id])=>id)};
}
export function promptSetupObserver(pageKey:string,sessionKind:string|undefined,role:string|undefined,mode:string|undefined,language:string|undefined,nativeLanguage:string|undefined){
 // Ordinary calls take the early return: no catalog, scans or network.
 if(!armed)return undefined;
 const capture=armed;
 if(Date.now()>=capture.expires){armed=null;return undefined;}
 const feature=pageKey==="teacher"?"teacher":pageKey==="teacher_pronunciation"?"reading":sessionKind==="friend"&&pageKey.startsWith("friend-")?"friend":"";
 if(!feature)return undefined;
 return (setup:Setup)=>{
  if(armed!==capture||Date.now()>=capture.expires)return;
  const c=capture.catalog;
  armed=null;reportExpires=Date.now()+ttl;
  const safeRole=safe(role,c.roles),safeLanguage=safe(language,c.languages),safeNative=safe(nativeLanguage,c.languages);
  const blocks=[...c.blocks,...(c.blocksFor?.(feature,safeRole,safeLanguage,safeNative)??[])];
  latest={feature,role:safeRole,mode:safe(mode,modes),language:safeLanguage,nativeLanguage:safeNative,model:safe(setup.model,c.models),voice:safe(setup.voice,c.voices),tools:setup.tools.map(name=>safe(name,c.tools)),system:redactPrompt(setup.system,blocks),opening:redactPrompt(setup.opening,blocks),capturedAt:Date.now()};
 };
}
