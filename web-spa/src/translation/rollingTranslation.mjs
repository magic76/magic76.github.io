// One in-flight request, latest cumulative transcript wins. Keep completed blocks
// fixed once a reasonably long sentence boundary is available.
const BLOCK=600,HARD=1200;
const RETRY_DELAY=2500;
// CrewAI exposes sanitized failure kinds. Never render raw service errors or credentials.
function errorKind(error){
 const kind=error?.kind,status=error?.status;
 if(kind==="key"||status===401||status===403)return "key";
 if(kind==="quota"||status===429)return "quota";
 if(kind==="model"||status===404)return "model";
 if(kind==="network"||status===408||status===504)return "network";
 if(kind==="response")return "response";
 return "service";
}
export function rollingChunk(text){
 if(text.length<=BLOCK)return {text,freeze:false};
 const prefix=text.slice(0,BLOCK);
 const boundary=[...prefix.matchAll(/[。！？!?；;]|\.(?=\s)/g)].at(-1);
 if(boundary&&boundary.index>=200)return {text:text.slice(0,boundary.index+1),freeze:true};
 if(text.length<=HARD)return {text,freeze:false};
 const space=text.slice(0,HARD).lastIndexOf(" ");
 return {text:text.slice(0,space>=BLOCK?space:HARD),freeze:true};
}
export function createRollingTranslation({translate,publish,intervalMs=1200,now=Date.now,setTimer=setTimeout,clearTimer=clearTimeout}){
 let confirmed="",draft="",source="",frozen="",blocks=[],translatedSource="",translated="",timer=null,busy=false,failed=false,disposed=false,lastStart=-Infinity,error=null,retries=0,retryAfter=0;
 const emit=()=>{if(!disposed)publish({source,translation:[...blocks,translated].filter(Boolean).join("\n\n"),pending:busy||timer!==null,failed,error})};
 const freeze=(chunk,value)=>{frozen+=chunk;blocks.push(value);translatedSource="";translated=""};
 const current=()=>rollingChunk(source.slice(frozen.length));
 const schedule=()=>{
  if(disposed||failed||busy||timer!==null)return;
  let chunk=current();
  // A previously translated draft may have become a complete block as speech continued.
  if(chunk.freeze&&chunk.text===translatedSource&&translated){freeze(chunk.text,translated);chunk=current()}
  if(!chunk.text.trim()||chunk.text===translatedSource)return;
  timer=setTimer(()=>{timer=null;void run()},Math.max(0,intervalMs-(now()-lastStart),retryAfter-now()));
 };
 const run=async()=>{
  if(disposed||failed||busy)return;
  const chunk=current(),context=frozen.slice(-220),at=frozen;
  if(!chunk.text.trim()||chunk.text===translatedSource){emit();return}
  busy=true;lastStart=now();emit();
  try{
   const value=String(await translate(chunk.text.trim(),context)||"").trim();
   if(!value)throw Object.assign(Error("Empty translation"),{kind:"response"});
   if(disposed)return;
   retries=0;retryAfter=0;error=null;
   // Do not apply a response to a corrected or superseded prefix.
   if(frozen===at&&source.slice(frozen.length).startsWith(chunk.text)){
    if(chunk.freeze)freeze(chunk.text,value);
    else{translatedSource=chunk.text;translated=value}
   }
  }catch(reason){
   if(!disposed){
    error=errorKind(reason);
    // One automatic recovery for transient failures. Quota/key/model failures
    // require explicit retry; a growing transcript must not hammer the API.
    if(retries===0&&["network","response","service"].includes(error)){
     retries++;retryAfter=now()+RETRY_DELAY;
    }else failed=true;
   }
  }
  finally{busy=false;if(!disposed){schedule();emit()}}
 };
 const changed=()=>{
  source=[confirmed,draft].filter(Boolean).join("\n");
  if(!source.startsWith(frozen)){frozen="";blocks=[];translatedSource="";translated=""}
  schedule();emit();
 };
 return {
  update(text){if(disposed)return;draft=String(text||"").trim();changed()},
  confirm(text){if(disposed||!String(text||"").trim())return;confirmed=[confirmed,String(text).trim()].filter(Boolean).join("\n");draft="";changed()},
  retry(){if(disposed)return;failed=false;error=null;retries=0;retryAfter=0;schedule();emit()},
  dispose(){disposed=true;if(timer!==null)clearTimer(timer);timer=null}
 };
}
