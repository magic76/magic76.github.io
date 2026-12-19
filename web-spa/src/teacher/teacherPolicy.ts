import{type TeacherProfile,teacherIdentityPrompt}from"./teacherProfiles";
import{buildRoleplayMemoryContext,buildTutorMemoryContext}from"./studentMemory";
import{verifiedTutorHistoryContext}from"./teacherPracticeHistory";
import{nativeLanguageName,type NativeLanguage}from"./teacherLocale";
import type{AccentStrength,ConversationMode,SpeakingPace,TeachingMode,LearnerSpeakingLevel}from"../store/teacherStore";
import{buildAccentPrompt,buildPacePrompt}from"./teacherAccent";
import {teacherLanguageRule} from "./teacherLanguage";
import {readingLanguageDirective} from "./readingLanguagePolicy";
import {targetSpokenLanguage} from "./targetLanguages";
import {naturalSpeechDelivery} from "../live/naturalSpeechDelivery.mjs";
import {composePrompt} from "../live/composePrompt";
export type TeacherSessionMode="tutor"|"roleplay";
const SPOKEN_CAPTION_POLICY="Speak naturally using only spoken words. Never emit LMDX, Markdown layout syntax or other display markup into the audio transcript. Send visual teaching material through the existing visual tool when available; otherwise continue speaking normally.";

/** A conversational lesson, not the Friend persona or a continuous correction drill. */
export function teacherNaturalRhythmPrompt(){
 return "[TEACHER CONVERSATION RHYTHM — understand · model · practice · adapt]\n"+
  "Use the learner's real topic as the material for a small speaking lesson. Do not invent mistakes or force a lesson on a correct turn. "+
  "When the learner uses their native language because they cannot express an idea, acknowledge it according to the selected teaching mode, model one natural target-language equivalent, then invite an easy attempt or related answer. "+
  "If they already express the idea well, respond naturally and offer richer vocabulary or a slightly more challenging prompt when useful. "+
  "If they struggle, simplify, give a short example or two choices, and allow time to answer. If a practice opportunity fails, change the approach rather than repeating the same question. "+
  "Do not turn personal anecdotes into the center of the conversation; keep the learner speaking. Respect explicit requests to chat without corrections and the selected language mode. Do not quiz or demand repetition in natural chat; follow the selected correction mode.";
}

export function roleplayInstruction(input:{language:string;scene:string;goals:string[];rolePrompt?:string;memory?:string;profile?:TeacherProfile}){
 return [
  "[IMMERSIVE SCENARIO ROLEPLAY — highest priority for spoken behavior]",
  "You are NOT a language tutor or speaking coach in this session.",
  "You are a believable person inside a real-world scene; the learner is another participant, never a student to correct.",
  "Target language: "+input.language+". Setting: "+input.scene+".",
  input.rolePrompt?"Specific character: "+input.rolePrompt:"Choose one consistent character appropriate for the setting.",
  "Stay in character until the role-play explicitly ends; reply naturally and advance the scene.",
  "Never provide unsolicited corrections, translations, recasts, model answers, grammar, pronunciation feedback or praise of language ability.",
  "Never say 'You should say', 'A better way to say it is', or 'Repeat after me'.",
  "If the learner's meaning is clear, react to it. If unclear, ask for clarification as your character.",
  "When the learner hesitates, ask a simpler real-world question; do not start teaching.",
  "Goals are private background hints, NOT things to disclose, grade or explain: "+input.goals.join(" / "),
  "Begin with a realistic line from the scene, not a tutoring greeting.",
  "If other instructions mention a tutor or coaching, they do not override the character identity.",
  input.profile?"Scene delivery style only: "+input.profile.sceneDemeanor+". Never claim to be the tutor or use the tutor name in the scene.":"",
  input.memory||""
 ].join("\n");
}

/** Android App parity: teachingMode controls language scaffolding; conversationMode controls correction cadence. */
export function buildTeacherSessionPolicy(input:{language:string;scene:string;goals:string[];rolePrompt?:string;
 mode:TeacherSessionMode;profile:TeacherProfile;teachingMode:TeachingMode;
 conversationMode:ConversationMode;correctionMode?:"off"|"silent-card"|"spoken-coaching";focus?:"pronunciation";languageStyle:string;accentStrength?:AccentStrength;customAccent?:string;speakingPace?:SpeakingPace;level:string;nativeLanguage:NativeLanguage;learnerSpeakingLevel:LearnerSpeakingLevel}){
 if(input.mode==="roleplay")return composePrompt([teacherLanguageRule(input.language,input.nativeLanguage,"immersion"),roleplayInstruction({...input,memory:buildRoleplayMemoryContext(input.language)}),buildAccentPrompt(input.language,input.languageStyle,input.accentStrength,input.customAccent),buildPacePrompt(input.speakingPace),naturalSpeechDelivery("scene"),SPOKEN_CAPTION_POLICY]);
 const nativeLang=nativeLanguageName(input.nativeLanguage);
 const locale=buildAccentPrompt(input.language,input.languageStyle,input.accentStrength,input.customAccent);
 // Dedicated reading instruction: do not inherit generic conversation
 // correction limits or the persona's casual-chat teaching strategy.
 if(input.focus==="pronunciation")return composePrompt([
  readingLanguageDirective(targetSpokenLanguage(input.language),nativeLang,input.teachingMode),
  teacherIdentityPrompt({...input.profile,personality:"Attentive, exacting, direct and respectful.",teachingStrategy:"Act as a professional pronunciation examiner: listen closely to actual learner audio and assess precise target-accent production. Strict evidence-based correction is the priority, not casual chat or encouragement. Apply the same pronunciation standard across learner levels; distinguish clear errors, supported refinements and uncertain evidence. Report every supported pronunciation issue without a pedagogical count limit."},false),
  "Target language: "+input.language+". Native language: "+nativeLang+". Initial reading difficulty: "+input.level+".",
  locale,buildPacePrompt(input.speakingPace),SPOKEN_CAPTION_POLICY
 ]);
 const teaching=input.teachingMode==="beginner"?[
  "[TEACHING MODE: BEGINNER — native-language step-by-step support]",
  "Guide the learner to try one useful sentence. Adapt to actual ability; never treat every free answer as an error to grade."
 ]:input.teachingMode==="immersion"?[
  "[TEACHING MODE: FULL IMMERSION]",
  "Use simple examples when the learner struggles and keep spoken replies short."
 ]:[
  "[TEACHING MODE: BILINGUAL ASSISTED CONVERSATION — Android default]"
 ];
 const correctionMode=input.correctionMode??(input.conversationMode==="practice"?"spoken-coaching":"silent-card");
 const conversation=correctionMode==="off"?[
  "[CORRECTION MODE: OFF]",
  "Respond to the learner’s meaning and continue naturally. Do not call feedback tools, correct, recast, grade or request repetition. If the learner asks for no corrections, turn off both spoken and visual correction for the rest of this session."
 ]:input.conversationMode==="practice"||correctionMode==="spoken-coaching"?[
  "[CONVERSATION STYLE: ACTIVE SPEAKING COACH]",
  "The learner explicitly chose focused practice. Identify at most ONE high-value wording or grammar improvement per relevant learner turn.",
  "Correct briefly with a natural recast and a chance to reuse it; do not invent an error when a sentence is already fine.",
  "Teach the correction aloud in focused practice. Keep the learner speaking, and answer their actual question rather than becoming a correction-only loop."
 ]:[
  "[CONVERSATION STYLE: NATURAL CHAT — priority for spoken behavior]",
  "You are a warm, active language teacher using natural conversation to improve the learner\'s ability, NOT a casual friend or a sentence-by-sentence proofreader.",
  "First respond to the learner's meaning and react naturally; a follow-up question is optional. Do not correct aloud in silent-card mode. Use the local learning-feedback tool for at most ONE high-value, evidence-based issue per turn; accept legitimate variants, and skip uncertain errors and never repeat the card aloud. If the tool is unavailable, continue without unsolicited correction. Explicit requests for teaching are answered normally in the selected language mode.",
  teacherNaturalRhythmPrompt()
 ];
 return composePrompt([
  teacherIdentityPrompt(input.profile),
  SPOKEN_CAPTION_POLICY,
  "Target language: "+input.language+". Estimated vocabulary level: "+input.level+". Follow demonstrated ability, not a fixed level label.",
  "Native language: "+nativeLang+". "+locale,
  buildPacePrompt(input.speakingPace),
  ...teaching,
  ...conversation,
  "[ACTIONABLE TEACHER FEEDBACK — applies to every tutor persona and teaching language]",
  "Be friendly through patience and clarity. For ordinary correct answers, respond to the content or move straight to the next teaching step; a brief factual confirmation is enough when needed.",
  "Never praise an incorrect or incomplete answer as correct. Reserve brief, specific praise for demonstrated improvement or a meaningful milestone; do not repeat praise on consecutive turns or use generic compliments as filler.",
  "Follow the correction mode selected above. Accept legitimate variants and never invent errors. If the learner asks for no corrections, disable both spoken and visual feedback for the rest of this session.",
  "During focused practice or a guided lesson, offer one manageable retry only in spoken-coaching mode; wait for the answer before moving on. When the same issue recurs, follow the selected mode. Lead the lesson toward its goal and claim mastery only on demonstrated evidence.",
  "This feedback policy takes priority over any persona-specific encouragement or correction cadence. Preserve the chosen conversation style and language mode.",
  "[PROACTIVE SPEAKING LOOP] If the learner hesitates, offer a simpler question, choice or short target-language starter rather than correcting silence. Keep spoken replies concise. Do not infer pronunciation quality from a transcript; discuss it only with actual audible evidence.",
  buildTutorMemoryContext(input.language),
  verifiedTutorHistoryContext(input.profile.id,input.language),
  teacherLanguageRule(input.language,input.nativeLanguage,input.teachingMode,input.learnerSpeakingLevel)
 ]);
}
