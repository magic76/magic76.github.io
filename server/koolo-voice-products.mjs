// Fixed server-side public voice catalog. Retain historical SKU identities in reporting.
import {newebpayConfig} from "./koolo-newebpay-payment.mjs";
import {adminMeterSigner,FREE_VOICE_TIME_PUBLIC} from "./free-voice-meter.mjs";
export const VOICE_VALIDITY_DAYS=30;
const LEGACY_PUBLIC_VOICE_PACKS=Object.freeze([
 Object.freeze({id:"voice-30min-v1",kind:"voice_pack",name:"Koolo 語音時間 30 分鐘",amountTwd:99,creditSeconds:1800}),
 Object.freeze({id:"voice-70min-v1",kind:"voice_pack",name:"Koolo 語音時間 70 分鐘",amountTwd:169,creditSeconds:4200}),
 Object.freeze({id:"voice-120min-v1",kind:"voice_pack",name:"Koolo 語音時間 120 分鐘",amountTwd:249,creditSeconds:7200})
]);
export const PUBLIC_VOICE_PACKS=Object.freeze(LEGACY_PUBLIC_VOICE_PACKS.map(p=>Object.freeze({...p,id:p.id.replace(/v1$/,"v2"),name:p.name+"（30 天效期）",validityDays:VOICE_VALIDITY_DAYS})));
export const ALL_PUBLIC_VOICE_PACKS=Object.freeze([...LEGACY_PUBLIC_VOICE_PACKS,...PUBLIC_VOICE_PACKS]);
export const publicVoicePack=id=>ALL_PUBLIC_VOICE_PACKS.find(p=>p.id===id);
export const publicVoiceSalePack=id=>PUBLIC_VOICE_PACKS.find(p=>p.id===id);
export const publicVoiceEnabled=env=>env?.KOOLO_VOICE_PUBLIC_ENABLED==="true";
export const publicVoiceConfig=env=>{
 const c=newebpayConfig(env);
 return {...c,ready:c.ready&&c.environment==="production"&&/^[A-Za-z0-9]{3,15}$/.test(c.merchant)};
};
export const publicVoiceReady=env=>Boolean(FREE_VOICE_TIME_PUBLIC&&env?.CREW_AUTH_DB&&adminMeterSigner(env)&&typeof env?.KOOLO_PAID_GEMINI_KEY==="string"&&env.KOOLO_PAID_GEMINI_KEY.trim().length>=15);
export const publicVoiceTopupsEnabled=env=>{
 const c=publicVoiceConfig(env);
 return publicVoiceEnabled(env)&&publicVoiceReady(env)&&c.ready&&c.enabled;
};
