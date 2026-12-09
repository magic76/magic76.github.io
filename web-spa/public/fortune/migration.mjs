// Explicit local file transfer. No network, account tokens, API keys or orders.
const PROFILE="crew_fortune_profile_v2",PRESETS="crew_fortune_presets_v1",HISTORY="crew_fortune_readings_v2",LAST="crew_fortune_last_reading",META="crew_daily_chart_meta_v1",PREFERENCE="crew_home_daily_chart_v1";
const KEYS=[PROFILE,PRESETS,HISTORY,LAST,META,PREFERENCE];
const MAX_BYTES=4*1024*1024;
const object=v=>v!==null&&typeof v==="object"&&!Array.isArray(v);
const mode=v=>["bazi","tarot","vedic"].includes(v);
const profile=v=>object(v)&&typeof v.birthDate==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(v.birthDate);
const reading=v=>object(v)&&typeof v.id==="string"&&v.id.length>0&&v.id.length<=200&&mode(v.mode)&&profile(v.profile)&&object(v.result);
const preset=v=>object(v)&&mode(v.mode)&&profile(v.profile);
const presetId=v=>{const p=v.profile;return JSON.stringify(v.mode==="tarot"?[v.mode,p.birthDate]:v.mode==="bazi"?[v.mode,p.birthDate,p.birthTime,p.gender]:[v.mode,p.birthDate,p.birthTime,p.latitude,p.longitude,p.timeZoneId||p.utcOffset])};
function valid(key,v){
 if(key===PROFILE)return profile(v);
 if(key===LAST)return reading(v);
 if(key===PRESETS||key===HISTORY)return Array.isArray(v)&&v.length<=(key===PRESETS?12:30)&&v.every(key===PRESETS?preset:reading);
 if(key===PREFERENCE)return object(v)&&Object.keys(v).every(k=>["selectedHash","selfHash","manualOverride"].includes(k))&&[v.selectedHash,v.selfHash].every(x=>x===undefined||typeof x==="string"&&/^[a-f0-9]{64}$/.test(x))&&(v.manualOverride===undefined||typeof v.manualOverride==="boolean");
 if(key===META)return object(v)&&Object.entries(v).every(([k,row])=>/^[a-f0-9]{64}$/.test(k)&&object(row)&&Object.keys(row).every(x=>["nickname","hidden"].includes(x))&&(row.nickname===undefined||typeof row.nickname==="string"&&row.nickname.length<=40)&&(row.hidden===undefined||typeof row.hidden==="boolean"));
 return false;
}
function parse(raw){return JSON.parse(raw,(key,value)=>{if(["__proto__","constructor","prototype"].includes(key))throw Error("Unsafe backup field");return value})}
export function exportCharts(storage){
 const entries={};
 for(const key of KEYS){const raw=storage.getItem(key);if(raw===null)continue;const value=parse(raw);if(value===null||object(value)&&!Object.keys(value).length&&key===PROFILE)continue;if(!valid(key,value))throw Error("Existing chart format is invalid: "+key);entries[key]=value}
 const json=JSON.stringify({format:"koolo-fortune-transfer",version:1,entries});
 if(new TextEncoder().encode(json).length>MAX_BYTES)throw Error("Backup too large");
 return json;
}
export function importCharts(storage,json){
 if(typeof json!=="string"||new TextEncoder().encode(json).length>MAX_BYTES)throw Error("Backup too large");
 const data=parse(json);
 if(!object(data)||data.format!=="koolo-fortune-transfer"||data.version!==1||!object(data.entries)||Object.keys(data.entries).some(key=>!KEYS.includes(key)))throw Error("Invalid chart backup");
 const previous=new Map(),writes=new Map();
 for(const [key,value] of Object.entries(data.entries)){
  if(!valid(key,value))throw Error("Invalid chart data: "+key);
  const raw=storage.getItem(key),existing=raw===null?null:parse(raw);previous.set(key,raw);
  if(existing!==null&&!valid(key,existing)&&!(key===PROFILE&&object(existing)&&!Object.keys(existing).length))throw Error("Existing chart format is invalid: "+key);
  let merged=existing??value;
  if(key===PRESETS||key===HISTORY){
   const identify=key===PRESETS?presetId:x=>x.id,seen=new Set(),list=[];
   for(const row of [...(existing||[]),...value]){const id=identify(row);if(!seen.has(id)){seen.add(id);list.push(row)}}
   if(list.length>(key===PRESETS?12:30))throw Error("Not enough chart slots; no records were removed");
   merged=list;
  }else if(key===META)merged={...value,...(existing||{})};
  else if(key===PROFILE&&!profile(existing))merged=value;
  writes.set(key,JSON.stringify(merged));
 }
 const applied=[];
 try{for(const [key,value] of writes){storage.setItem(key,value);applied.push(key)}}
 catch(error){for(const key of applied.reverse()){const raw=previous.get(key);if(raw===null)storage.removeItem(key);else storage.setItem(key,raw)}throw error}
 return writes.size;
}
if(typeof document!=="undefined"){
 const status=document.getElementById("status"),file=document.getElementById("file"),download=document.getElementById("download");
 if(status&&file&&download){
  const report=(zh,en)=>{status.textContent=zh+" / "+en};
  if(!["https://koolo.app","https://fortune.koolo.app"].includes(location.origin)){download.disabled=true;file.disabled=true;report("只支援正式網站","Production origins only")}
  download.addEventListener("click",()=>{try{
   const json=exportCharts(localStorage),url=URL.createObjectURL(new Blob([json],{type:"application/json"})),a=document.createElement("a");a.href=url;a.download="koolo-fortune-charts.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);report("已匯出，原資料保留","Exported; original records kept");
  }catch(error){report("匯出失敗，原資料未變更",String(error.message||error))}});
  file.addEventListener("change",async()=>{const selected=file.files?.[0];if(!selected)return;try{
   if(selected.size>MAX_BYTES)throw Error("Backup too large");
   if(!window.confirm("匯入本機命盤？現有資料優先，原網站資料不會被刪除。\nImport charts? Existing records take priority."))return;
   const count=importCharts(localStorage,await selected.text());report("匯入完成，請返回命理首頁","Imported "+count+" data groups; return to Fortune");
  }catch(error){report("匯入失敗，請保留備份檔",String(error.message||error))}finally{file.value=""}});
 }
}
