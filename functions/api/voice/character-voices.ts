import {verifyAccess} from "../usage/report";
import {validateRoleVoiceMap} from "../../../web-spa/src/live/characterVoicePolicy.mjs";
type Env=Parameters<typeof verifyAccess>[1];
type Context={request:Request;env:Env};
const respond=(body:unknown,status=200,cache="no-store")=>new Response(JSON.stringify(body),{status,headers:{"content-type":"application/json; charset=utf-8","cache-control":cache,"x-content-type-options":"nosniff"}});
export async function onRequestGet({request,env}:Context){
 const editing=new URL(request.url).searchParams.has("admin");
 if(editing&&!await verifyAccess(request,env))return respond({error:"Access denied"},403);
 const db=env.CREW_AUTH_DB;
 if(!db)return editing?respond({error:"Database unavailable"},503):respond({voices:{}});
 try{
  const row=await db.prepare("SELECT voices FROM crew_character_voice_config WHERE id=1").first<{voices:string}>();
  const voices=row?validateRoleVoiceMap(JSON.parse(row.voices)):null;
  if(row&&!voices)return respond({error:"Invalid stored configuration"},503);
  return respond({voices:voices||{}},200,editing?"no-store":"public, max-age=60");
 }catch{
  // New installations have no table until the first authorized save.
  return editing?respond({voices:{},uninitialized:true}):respond({voices:{}});
 }
}
export async function onRequestPost({request,env}:Context){
 if(request.headers.get("origin")!==new URL(request.url).origin||request.headers.get("sec-fetch-site")==="cross-site")return respond({error:"Origin rejected"},403);
 if(!await verifyAccess(request,env))return respond({error:"Access denied"},403);
 const db=env.CREW_AUTH_DB;if(!db)return respond({error:"Database unavailable"},503);
 if(!request.headers.get("content-type")?.startsWith("application/json"))return respond({error:"JSON required"},415);
 try{
  const raw=await request.text();if(raw.length>16000)return respond({error:"Payload too large"},413);
  const voices=validateRoleVoiceMap(JSON.parse(raw)?.voices);
  if(!voices)return respond({error:"Invalid role or voice ID"},400);
  await db.prepare("CREATE TABLE IF NOT EXISTS crew_character_voice_config (id INTEGER PRIMARY KEY CHECK(id=1), voices TEXT NOT NULL, updated_at INTEGER NOT NULL)").run();
  await db.prepare("INSERT INTO crew_character_voice_config(id,voices,updated_at) VALUES(1,?,?) ON CONFLICT(id) DO UPDATE SET voices=excluded.voices,updated_at=excluded.updated_at").bind(JSON.stringify(voices),Date.now()).run();
  return respond({voices});
 }catch{return respond({error:"Unable to save voice configuration"},503)}
}
