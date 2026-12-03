import {normalizeVoiceCatalog,type CatalogVoice} from "./characterVoicePolicy.mjs";
export async function fetchLiveVoiceCatalog(key:string,signal:AbortSignal):Promise<CatalogVoice[]>{
 if(!key)throw Error("Missing Gemini API Key");
 const voices=new Map<string,CatalogVoice>();
 let next="";
 const seen=new Set<string>();
 do{
  const url=new URL("https://generativelanguage.googleapis.com/v1beta/voices");
  url.searchParams.set("type","prebuilt");url.searchParams.set("page_size","1000");
  if(next)url.searchParams.set("page_token",next);
  const response=await fetch(url,{headers:{"x-goog-api-key":key},signal});
  if(!response.ok)throw Error("Voice Library HTTP "+response.status);
  const data=await response.json();
  if(!Array.isArray(data.voices))throw Error("Invalid Voice Library response");
  for(const voice of normalizeVoiceCatalog(data.voices))voices.set(voice.id,voice);
  next=String(data.nextPageToken||data.next_page_token||"");
  if(next&&(seen.has(next)||seen.size>=20))throw Error("Voice Library pagination did not finish");
  seen.add(next);
 }while(next);
 if(!voices.size)throw Error("No prebuilt voices returned");
 return [...voices.values()];
}
