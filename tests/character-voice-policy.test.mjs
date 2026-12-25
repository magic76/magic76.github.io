import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {PINNED_LEGACY_VOICE_ROLES,ROLE_VOICE_PROFILES,recommendRoleVoices,normalizeVoiceCatalog,validateRoleVoiceMap,voiceProfile} from "../web-spa/src/live/characterVoicePolicy.mjs";

test("every existing friend, teacher and game role has a distinct recommendation profile",()=>{
 assert.equal(ROLE_VOICE_PROFILES.length,37);
 assert.equal(new Set(ROLE_VOICE_PROFILES.map(role=>role.key)).size,37);
 assert.equal(ROLE_VOICE_PROFILES.filter(role=>role.key.startsWith("friend:")).length,16);
 assert.equal(ROLE_VOICE_PROFILES.filter(role=>role.key.startsWith("teacher:")).length,16);
 assert.equal(voiceProfile("friend:zoe").legacy,"Leda");
 assert.equal(voiceProfile("teacher:lina").legacy,"Callirrhoe");
});
test("catalog normalization and role assignment preserve actual returned IDs and avoid duplicates",()=>{
 const sample=ROLE_VOICE_PROFILES.map((role,index)=>({id:"catalog-"+index,type:"prebuilt",displayName:role.name,languageCode:"en-US",gender:role.gender,pitch:role.pitch,persona:role.keywords,contexts:[role.context]}));
 const catalog=normalizeVoiceCatalog([...sample,{id:"voicekey_private",type:"replicated"},{id:"custom",type:"prompted"}]);
 assert.equal(catalog.length,37);
 const assigned=recommendRoleVoices(catalog,"en-US");
 assert.equal(Object.keys(assigned).length,37);
 assert.equal(new Set(Object.values(assigned)).size,37);
 for(const role of ROLE_VOICE_PROFILES){
  const voice=catalog.find(item=>item.id===assigned[role.key]);
  assert.equal(voice.gender,role.gender);
 }
 assert.deepEqual(recommendRoleVoices([]),{});
 assert.equal(Object.keys(recommendRoleVoices(catalog.slice(0,1))).length,1);
 assert.deepEqual(validateRoleVoiceMap(assigned),assigned);
 assert.equal(validateRoleVoiceMap({"friend:unknown":"catalog-0"}),null);
 assert.equal(validateRoleVoiceMap({"friend:zoe":"voicekey_private"}),null);
 assert.deepEqual(validateRoleVoiceMap({}),{});
});
test("published configuration is read-only to public clients and writes require server authorization",()=>{
 const endpoint=readFileSync("functions/api/voice/character-voices.ts","utf8");
 const post=endpoint.slice(endpoint.indexOf("export async function onRequestPost"));
 const auth=post.indexOf("await verifyAccess(request,env)");
 const write=post.indexOf("INSERT INTO crew_character_voice_config");
 assert.ok(auth>=0&&write>auth);
 assert.ok(post.indexOf("validateRoleVoiceMap")>auth&&post.indexOf("validateRoleVoiceMap")<write);
 assert.doesNotMatch(post,/CREATE TABLE/i);
 const migration=readFileSync("migrations/crew-auth/0093_runtime_schema.sql","utf8");
 assert.match(migration,/CREATE TABLE IF NOT EXISTS crew_character_voice_config/);
 assert.match(post,/sec-fetch-site/);
 assert.match(post,/validateRoleVoiceMap/);
 const client=readFileSync("web-spa/src/live/characterVoices.ts","utf8");
 assert.match(client,/model!=="gemini-4-live"/);
 assert.match(client,/voiceProfile\(roleKey\)\?\.legacy!==original/);
});

test("Ryan stays on his legacy low male voice instead of the female-sounding overlay",()=>{
 assert.equal(voiceProfile("friend:ryan").legacy,"Iapetus");
 assert.equal(voiceProfile("friend:ryan").gender,"male");
 assert.ok(PINNED_LEGACY_VOICE_ROLES.has("friend:ryan"));
 const client=readFileSync("web-spa/src/live/characterVoices.ts","utf8");
 assert.match(client,/PINNED_LEGACY_VOICE_ROLES\.has\(roleKey\)\)return original/);
});
