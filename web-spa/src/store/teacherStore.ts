import{create}from"zustand";import{persist}from"zustand/middleware";
import{type TeacherProfileId}from"../teacher/teacherProfiles";import{resolveTeacherVoice}from"../teacher/teacherVoices";import{nativeFromUiLocale,detectNativeLanguage,type NativeLanguage}from"../teacher/teacherLocale";import i18n from"../i18n";
import{normalizePinyinAidMode,type PinyinAidMode}from"../teacher/pinyinAid";
import{readRegionalPreference,writeRegionalPreference,normalizedAccent,type RegionalRole,type RegionalPreference}from"../teacher/teacherAccent";
export type LiveModel="gemini-4-live"|"gemini-3.8-live"|"gemini-3.1-flash-live-preview";
export const DEFAULT_LIVE_MODEL:LiveModel="gemini-4-live";
export function validateLiveModel(value:string|undefined|null):LiveModel{return value==="gemini-3.1-flash-live-preview"||value==="gemini-3.8-live"?value:DEFAULT_LIVE_MODEL}
export type FriendChatLanguageMode="natural"|"bilingual"|"immersion";
export type LearnerSpeakingLevel="auto"|"A1"|"A2"|"B1"|"B2";
export const DEFAULT_FRIEND_CHAT_LANGUAGE_MODE:FriendChatLanguageMode="bilingual";
export const normalizeFriendChatLanguageMode=(v:unknown):FriendChatLanguageMode=>v==="natural"||v==="immersion"?v:DEFAULT_FRIEND_CHAT_LANGUAGE_MODE;
export const normalizeLearnerSpeakingLevel=(v:unknown):LearnerSpeakingLevel=>v==="A1"||v==="A2"||v==="B1"||v==="B2"?v:"auto";
export type ConversationMode="natural"|"scenario"|"practice";export type Guidance="light"|"normal"|"strict";export type TeachingMode="beginner"|"bilingual"|"immersion";export type LanguageStyle="auto"|"us"|"gb"|"au"|"sg"|"in"|"es"|"mx"|"ar"|"co"|"standard"|"kansai"|"seoul"|"gyeongsang"|"fr"|"qc"|"be"|"ch"|"tw"|"cn"|"de"|"at"|"rome"|"milan"|"north"|"south"|"central"|"isan"|"br"|"pt"|"jakarta"|"custom";export type SpeakingPace="slow"|"normal"|"fast";export type AccentStrength="subtle"|"natural"|"noticeable";
type S={friendSpeakingPace:SpeakingPace;setFriendSpeakingPace(v:SpeakingPace):void;friendLanguageStyle:LanguageStyle;setFriendLanguageStyle(v:LanguageStyle):void;friendAccentStrength:AccentStrength;setFriendAccentStrength(v:AccentStrength):void;friendCustomAccent:string;setFriendCustomAccent(v:string):void;friendChatMode:FriendChatLanguageMode;setFriendChatMode(v:FriendChatLanguageMode):void;learnerSpeakingLevel:LearnerSpeakingLevel;setLearnerSpeakingLevel(v:LearnerSpeakingLevel):void;nativeLanguage:NativeLanguage;setNativeLanguage(v:NativeLanguage):void;targetLanguage:string;conversationMode:ConversationMode;guidance:Guidance;teachingMode:TeachingMode;pronunciationAidMode:PinyinAidMode;setPronunciationAidMode(v:PinyinAidMode):void;voice:string;liveModel:LiveModel;setLiveModel(v:LiveModel):void;languageStyle:LanguageStyle;speakingPace:SpeakingPace;accentStrength:AccentStrength;customAccent:string;teacherProfile:TeacherProfileId;setTargetLanguage(v:string):void;setConversationMode(v:ConversationMode):void;setGuidance(v:Guidance):void;setTeachingMode(v:TeachingMode):void;setVoice(v:string):void;setLanguageStyle(v:LanguageStyle):void;setSpeakingPace(v:SpeakingPace):void;setAccentStrength(v:AccentStrength):void;setCustomAccent(v:string):void;setTeacherProfile(v:TeacherProfileId):void};
const read=(k:string,f:string)=>{try{return localStorage.getItem("crew_teacher_"+k)||f}catch{return f}},write=(k:string,v:string)=>{try{localStorage.setItem("crew_teacher_"+k,v)}catch{}};
const explicitFriendChatMode=():FriendChatLanguageMode=>{
 // This key is written only when the learner explicitly selects a mode.
 // Zustand's legacy persisted snapshot could include the former natural default
 // even when it was never chosen. Do not mistake that snapshot for an opt-in.
 let selected:string|null=null;
 try{selected=localStorage.getItem("crew_teacher_friendChatMode");}catch{/* Restricted storage falls back to default. */}
 return selected===null?DEFAULT_FRIEND_CHAT_LANGUAGE_MODE:normalizeFriendChatLanguageMode(selected);
};
const initialProfile=(read("profile","emma") as TeacherProfileId);
// The dedicated key records a deliberate choice. Ignore legacy persisted defaults
// when the user has never selected a mother tongue.
const nativePreference=():NativeLanguage=>{
 let saved:string|null=null;
 try{saved=localStorage.getItem("crew_teacher_native_lang");}catch{/* Restricted storage falls back to UI locale. */}
 return saved===null?nativeFromUiLocale(i18n.language||detectNativeLanguage()):saved as NativeLanguage;
};
const normalizePace=(v:unknown):SpeakingPace=>v==="slow"||v==="fast"?v:"normal";
const friendPacePreference=()=>normalizePace(read("friendSpeakingPace",read("speakingPace","normal")));
const safeStorage={getItem:(k:string)=>{try{return localStorage.getItem(k)}catch{return null}},setItem:(k:string,v:string)=>{try{localStorage.setItem(k,v)}catch{}}};
const activeRegional=(language=read("lang","英文"),legacy=true)=>{
 const teacher=readRegionalPreference(safeStorage,language,"teacher",legacy),friend=readRegionalPreference(safeStorage,language,"friend",legacy);
 return {languageStyle:teacher.region,accentStrength:teacher.strength,customAccent:teacher.custom,friendLanguageStyle:friend.region,friendAccentStrength:friend.strength,friendCustomAccent:friend.custom};
};
function saveRegional(s:S,role:RegionalRole,patch:Partial<RegionalPreference>={}){
 const teacher=role==="teacher";
 writeRegionalPreference(safeStorage,s.targetLanguage,role,{region:teacher?s.languageStyle:s.friendLanguageStyle,strength:teacher?s.accentStrength:s.friendAccentStrength,custom:teacher?s.customAccent:s.friendCustomAccent,...patch});
}
export const useTeacherStore=create<S>()(persist((set,get)=>({
 friendSpeakingPace:friendPacePreference(),setFriendSpeakingPace:v=>{const pace=normalizePace(v);write("friendSpeakingPace",pace);set({friendSpeakingPace:pace})},
 ...activeRegional(),
 setFriendLanguageStyle:v=>{const s=get(),region=normalizedAccent(s.targetLanguage,v);saveRegional(s,"friend",{region});set({friendLanguageStyle:region})},
 setFriendAccentStrength:v=>{saveRegional(get(),"friend",{strength:v});set({friendAccentStrength:v})},
 setFriendCustomAccent:v=>{const custom=v.slice(0,180);saveRegional(get(),"friend",{custom});set({friendCustomAccent:custom})},
 friendChatMode:explicitFriendChatMode(),
 setFriendChatMode:v=>{const mode=normalizeFriendChatLanguageMode(v);write("friendChatMode",mode);set({friendChatMode:mode})},
 learnerSpeakingLevel:normalizeLearnerSpeakingLevel(read("learnerSpeakingLevel","auto")),
 setLearnerSpeakingLevel:v=>{const level=normalizeLearnerSpeakingLevel(v);write("learnerSpeakingLevel",level);set({learnerSpeakingLevel:level})},
 nativeLanguage:nativePreference(),
 setNativeLanguage:v=>{write("native_lang",v);set({nativeLanguage:v})},
 targetLanguage:read("lang","英文"),conversationMode:read("chatMode","natural") as ConversationMode,guidance:read("guidance","normal") as Guidance,teachingMode:read("teachingMode","bilingual") as TeachingMode,pronunciationAidMode:normalizePinyinAidMode(read("pinyinAidMode","auto")),voice:read("voice",resolveTeacherVoice(initialProfile).recommendedVoice),liveModel:validateLiveModel(read("liveModelV2",DEFAULT_LIVE_MODEL)),speakingPace:read("speakingPace","normal") as SpeakingPace,teacherProfile:initialProfile,
 setTargetLanguage:v=>{write("lang",v);const s=get();if(s.targetLanguage===v)return;saveRegional(s,"teacher");saveRegional(s,"friend");const next=activeRegional(v,false);writeRegionalPreference(safeStorage,v,"teacher",{region:next.languageStyle,strength:next.accentStrength,custom:next.customAccent});writeRegionalPreference(safeStorage,v,"friend",{region:next.friendLanguageStyle,strength:next.friendAccentStrength,custom:next.friendCustomAccent});set({targetLanguage:v,...next})},
 setConversationMode:v=>{write("chatMode",v);set({conversationMode:v})},
 setGuidance:v=>{write("guidance",v);set({guidance:v})},
 setTeachingMode:v=>{write("teachingMode",v);set({teachingMode:v})},
 setPronunciationAidMode:v=>{const mode=normalizePinyinAidMode(v);write("pinyinAidMode",mode);set({pronunciationAidMode:mode})},
 setVoice:v=>{write("voice",v);set({voice:v})},
 setLiveModel:v=>{const model=validateLiveModel(v);write("liveModelV2",model);set({liveModel:model})},
 setLanguageStyle:v=>{const s=get(),region=normalizedAccent(s.targetLanguage,v);saveRegional(s,"teacher",{region});set({languageStyle:region})},
 setSpeakingPace:v=>{if(safeStorage.getItem("crew_teacher_friendSpeakingPace")===null)write("friendSpeakingPace",friendPacePreference());write("speakingPace",v);set({speakingPace:v})},
 setAccentStrength:v=>{saveRegional(get(),"teacher",{strength:v});set({accentStrength:v})},
 setCustomAccent:v=>{const custom=v.slice(0,180);saveRegional(get(),"teacher",{custom});set({customAccent:custom})},
 setTeacherProfile:v=>{const profile=resolveTeacherVoice(v);write("profile",profile.id);write("voice",profile.recommendedVoice);set({teacherProfile:profile.id,voice:profile.recommendedVoice})}
}),{
 name:"crew_teacher_spa_state",
 // Explicit friend preference wins over legacy Zustand snapshots on hydration.
 merge:(persisted,current)=>({...current,...(persisted&&typeof persisted==="object"?persisted:{}),liveModel:validateLiveModel(read("liveModelV2",DEFAULT_LIVE_MODEL)),friendChatMode:explicitFriendChatMode(),friendSpeakingPace:friendPacePreference(),targetLanguage:read("lang","英文"),...activeRegional(),nativeLanguage:nativePreference(),pronunciationAidMode:normalizePinyinAidMode(read("pinyinAidMode","auto"))})
}));

// A UI-language change updates only implicit defaults, never an explicit choice.
if(typeof window!=="undefined")i18n.on("languageChanged",locale=>{
 try{if(localStorage.getItem("crew_teacher_native_lang")===null)
  useTeacherStore.setState({nativeLanguage:nativeFromUiLocale(locale)})}
 catch{/* Restricted storage must not interrupt switching UI language. */}
});
