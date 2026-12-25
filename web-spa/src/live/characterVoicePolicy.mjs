// Web-only Live 4 profile overlay; canonical Android/legacy voices stay intact.
export const ROLE_VOICE_PROFILES=[
 ["friend:zoe","Zoe","Leda","female","high","playful witty lively youthful","Conversational"],
 ["friend:noah","Noah","Charon","male","low","calm warm thoughtful gentle","Conversational"],
 ["friend:iris","Iris","Aoede","female","medium","expressive creative bright breezy","Conversational"],
 ["friend:max","Max","Puck","male","medium","energetic sporty upbeat adventurous","Conversational"],
 ["friend:yuna","Yuna","Achernar","female","medium","gentle soft calm soothing","Conversational"],
 ["friend:felix","Felix","Fenrir","male","medium","curious witty confident thoughtful","Conversational"],
 ["friend:luna","Luna","Vindemiatrix","female","medium","dreamy gentle imaginative soft","Storytelling"],
 ["friend:theo","Theo","Achird","male","medium","curious friendly analytical clear","Conversational"],
 ["friend:isla","Isla","Callirrhoe","female","low","reflective storyteller relaxed thoughtful","Storytelling"],
 ["friend:hugo","Hugo","Orus","male","medium","adventurous warm playful relaxed","Conversational"],
 ["friend:ada","Ada","Despina","female","medium","creative curious practical upbeat","Conversational"],
 ["friend:finn","Finn","Sadachbia","male","high","lively youthful bright upbeat","Conversational"],
 ["friend:maya","Maya","Autonoe","female","medium","empathetic warm thoughtful friendly","Conversational"],
 ["friend:oscar","Oscar","Schedar","male","low","dry witty deadpan calm","Conversational"],
 ["friend:bella","Bella","Laomedeia","female","high","social outgoing expressive energetic","Conversational"],
 ["friend:ryan","Ryan","Iapetus","male","low","grounded composed practical warm","Conversational"],
 ["teacher:emma","Emma","Sulafat","female","medium","warm patient gentle encouraging","Education"],
 ["teacher:alex","Alex","Sadachbia","male","medium","energetic direct crisp confident","Education"],
 ["teacher:james","James","Algieba","male","low","precise articulate composed professional","Education"],
 ["teacher:mia","Mia","Leda","female","high","playful expressive lively youthful","Education"],
 ["teacher:sophie","Sophie","Gacrux","female","low","mature calm polished professional","Education"],
 ["teacher:lina","Lina","Callirrhoe","female","medium","natural relaxed conversational friendly","Conversational"],
 ["teacher:oliver","Oliver","Orus","male","medium","curious witty clear observant","Education"],
 ["teacher:victor","Victor","Fenrir","male","low","bold confident assertive direct","Education"],
 ["teacher:aria","Aria","Pulcherrima","female","medium","theatrical expressive imaginative storyteller","Storytelling"],
 ["teacher:ruby","Ruby","Despina","female","medium","clear rhythmic bright articulate","Education"],
 ["teacher:leo","Leo","Puck","male","medium","friendly adventurous energetic relaxed","Education"],
 ["teacher:nora","Nora","Erinome","female","medium","clear calm analytical precise","Education"],
 ["teacher:kai","Kai","Achird","male","medium","curious friendly clear contemporary","Education"],
 ["teacher:olivia","Olivia","Zephyr","female","medium","elegant warm expressive thoughtful","Education"],
 ["teacher:ethan","Ethan","Charon","male","low","focused calm systematic articulate","Education"],
 ["teacher:chloe","Chloe","Autonoe","female","high","witty playful bright curious","Conversational"],
 ["court:0","法官 / Judge","Charon","male","low","authoritative serious composed deadpan","Character"],
 ["court:1","檢察官 / Prosecutor","Puck","male","medium","assertive energetic confident direct","Character"],
 ["court:2","辯護律師 / Defense","Kore","female","medium","confident witty articulate expressive","Character"],
 ["news:0","新聞主播 / Anchor","Charon","male","low","professional neutral authoritative articulate","News"],
 ["news:1","現場記者 / Reporter","Puck","male","high","expressive energetic lively clear","News"]
].map(([key,name,legacy,gender,pitch,keywords,context])=>({key,name,legacy,gender,pitch,keywords,context}));
const profileMap=new Map(ROLE_VOICE_PROFILES.map(role=>[role.key,role]));
export function voiceProfile(key){return profileMap.get(key)}
// Roles pinned to their legacy voice: the published catalog overlay must not replace them.
// Ryan's overlay voice (en-us-assistant-10) is catalogued male but sounds female, so he
// stays on Iapetus (low male) until a replacement is auditioned and this pin is removed.
export const PINNED_LEGACY_VOICE_ROLES=new Set(["friend:ryan"]);
export function validVoiceId(id){
 return typeof id==="string"&&/^[A-Za-z0-9][A-Za-z0-9_.:/-]{0,159}$/.test(id)&&!/^voice(?:key)?_/i.test(id);
}
export function normalizeVoiceCatalog(raw){
 if(!Array.isArray(raw))return [];
 return raw.flatMap(value=>{
  if(!value||typeof value!=="object")return [];
  const id=value.id;
  if(!validVoiceId(id)||value.type&&!["prebuilt","PREBUILT"].includes(value.type))return [];
  const field=(...keys)=>{for(const key of keys){const v=value[key];if(typeof v==="string")return v.slice(0,500);if(Array.isArray(v))return v.filter(x=>typeof x==="string").join(", ").slice(0,500)}return ""};
  return [{id,name:field("displayName","display_name")||id,language:field("languageCode","language_code"),accent:field("accent"),gender:field("gender").toLowerCase(),pitch:field("pitch").toLowerCase(),persona:field("persona"),context:field("contexts","context"),description:field("description")}];
 });
}
// Prefer role fit and selected language. Never invent IDs or silently reuse one.
export function recommendRoleVoices(catalog,language=""){
 const available=new Map(catalog.filter(v=>validVoiceId(v.id)).map(v=>[v.id,v]));
 const assigned={};
 for(const role of ROLE_VOICE_PROFILES){
  const candidates=[...available.values()].filter(v=>v.gender===role.gender);
  const score=v=>{
   const text=(v.persona+" "+v.description).toLowerCase();
   const locale=v.language.toLowerCase(),wanted=language.toLowerCase();
   return (wanted&&locale===wanted?8:wanted&&locale.split("-")[0]===wanted.split("-")[0]?4:0)
    +(v.pitch===role.pitch?4:0)+(v.context.toLowerCase().includes(role.context.toLowerCase())?4:0)
    +role.keywords.split(" ").reduce((sum,word)=>sum+(text.includes(word)?2:0),0);
  };
  candidates.sort((a,b)=>score(b)-score(a)||a.id.localeCompare(b.id));
  const chosen=candidates[0];if(chosen){assigned[role.key]=chosen.id;available.delete(chosen.id)}
 }
 return assigned;
}
export function validateRoleVoiceMap(input){
 if(!input||typeof input!=="object"||Array.isArray(input))return null;
 const entries=Object.entries(input);
 if(entries.length>ROLE_VOICE_PROFILES.length||entries.some(([key,id])=>!profileMap.has(key)||!validVoiceId(id)))return null;
 return Object.fromEntries(entries);
}
