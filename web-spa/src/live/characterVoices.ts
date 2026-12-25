import {PINNED_LEGACY_VOICE_ROLES,validVoiceId,validateRoleVoiceMap,voiceProfile,type RoleVoiceMap} from "./characterVoicePolicy.mjs";
const URL="/api/voice/character-voices";
let cached:RoleVoiceMap={},expires=0,pending:Promise<RoleVoiceMap>|null=null;
export function invalidateCharacterVoices(){expires=0}
export async function loadCharacterVoices():Promise<RoleVoiceMap>{
 if(Date.now()<expires)return cached;
 if(pending)return pending;
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),1500);
 pending=(async()=>{
  try{
   const response=await fetch(URL,{credentials:"same-origin",signal:controller.signal});
   if(!response.ok)throw Error("Voice configuration unavailable");
   const data=await response.json(),voices=validateRoleVoiceMap(data.voices);
   if(!voices)throw Error("Invalid voice configuration");
   cached=voices;expires=Date.now()+300000;return cached;
  }catch{return cached}finally{clearTimeout(timer);pending=null}
 })();
 return pending;
}
export async function resolveCharacterVoice(roleKey:string,original:string,model:string){
 // Older models cannot play expanded IDs; keep deliberate user voice overrides.
 if(PINNED_LEGACY_VOICE_ROLES.has(roleKey))return original;
 if((model!=="gemini-4-live"&&model!=="gemini-4-live-translate")||voiceProfile(roleKey)?.legacy!==original)return original;
 const id=(await loadCharacterVoices())[roleKey];
 return validVoiceId(id)?id:original;
}
