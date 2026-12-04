// One in-flight request, latest cumulative transcript wins. Keep completed blocks
// fixed once a reasonably long sentence boundary is available.
const BLOCK=600,HARD=1200;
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
 let confirmed="",draft="",source="",frozen="",blocks=[],translatedSource="",translated="",timer=null,busy=false,failed=false,disposed=false,lastStart=-Infinity;
 const emit=()=>{if(!disposed)publish({source,translation:[...blocks,translated].filter(Boolean).join("\n\n"),pending:busy||timer!==null,failed})};
 const freeze=(chunk,value)=>{frozen+=chunk;blocks.push(value);translatedSource="";translated=""};
 const current=()=>rollingChunk(source.slice(frozen.length));
 const schedule=()=>{
  if(disposed||failed||busy||timer!==null)return;
  let chunk=current();
  // A previously translated draft may have become a complete block as speech continued.
  if(chunk.freeze&&chunk.text===translatedSource&&translated){freeze(chunk.text,translated);chunk=current()}
  if(!chunk.text.trim()||chunk.text===translatedSource)return;
  timer=setTimer(()=>{timer=null;void run()},Math.max(0,intervalMs-(now()-lastStart)));
 };
 const run=async()=>{
  if(disposed||failed||busy)return;
  const chunk=current(),context=frozen.slice(-220),at=frozen;
  if(!chunk.text.trim()||chunk.text===translatedSource){emit();return}
  busy=true;lastStart=now();emit();
  try{
   const value=String(await translate(chunk.text.trim(),context)||"").trim();
   if(!value)throw Error("Empty translation");
   if(disposed)return;
   // Do not apply a response to a corrected or superseded prefix.
   if(frozen===at&&source.slice(frozen.length).startsWith(chunk.text)){
    if(chunk.freeze)freeze(chunk.text,value);
    else{translatedSource=chunk.text;translated=value}
   }
  }catch{if(!disposed)failed=true}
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
  retry(){if(disposed)return;failed=false;schedule();emit()},
  dispose(){disposed=true;if(timer!==null)clearTimer(timer);timer=null}
 };
}
