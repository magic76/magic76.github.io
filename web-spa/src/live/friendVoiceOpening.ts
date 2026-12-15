import {shortsOpeningHint,shortsQuestionOpeningHint} from "../teacher/shortsSocial";

type Parts={
 name:string;shortsPost:boolean;homePhoto?:boolean;
 shortsHook:Parameters<typeof shortsOpeningHint>[0];selectedQuestion:string;
 lifeOpening:string;conversationHint:string;conversationStyle:string;creatureContext:string;
 returning:boolean;verifiedTopic:boolean;crossDay:boolean;canvasFirstStroke?:boolean;canvasTheater?:boolean;
};
/** Fresh Live transport, enduring same-character relationship; never replay a raw transcript. */
export function buildFriendVoiceOpening({name,shortsPost,homePhoto,shortsHook,selectedQuestion,lifeOpening,conversationHint,conversationStyle,creatureContext,returning,verifiedTopic,crossDay,canvasFirstStroke,canvasTheater}:Parts){
 if(homePhoto&&!shortsPost)return "[HOME PHOTO — OPENING ONLY] Briefly say you are ready to see their photo in the selected language, then wait. Do not claim to have seen it, ask an unrelated question, or restart the relationship.";
 if(canvasFirstStroke&&canvasTheater)return "[ZOE CAFE THEATER — OPENING ONLY] Welcome the user to the cafe in the selected conversation language. As the barista, ask what they would like to order. Wait for their choice. Do not call a tool before an order, or repeat this opening.";
 if(canvasFirstStroke)return "[ZOE CANVAS FIRST STROKE — OPENING ONLY] Invite the user to draw a little world together. In the selected conversation language, briefly ask whether they want to start with an orange cat or a forest cabin. Wait for their choice. Do not draw, call a tool, claim a drawing is ready, or repeat this invitation later in the call.";
 const opening=shortsPost
  ?"[FRIEND POST REACTION] You are continuing your own Crew Shorts fictional photo story. Start with a short, casual comment about the caption from the post context (not a generic greeting). Don't say you saw a real-world photo or claim this happened to the learner. Use one language per reply."+
   shortsOpeningHint(shortsHook)+shortsQuestionOpeningHint(selectedQuestion)
  :"[FRIEND CONVERSATION — SAME CHARACTER, NEW LIVE CONNECTION] You are "+name+
   " speaking with the learner. "+(returning
    ?"A real two-sided conversation with this SAME friend was confirmed on this device before. "+
     (crossDay?"This is a later calendar day. ":"")+
     "Greet as someone familiar, not a stranger: never reintroduce yourself or run first-meeting small talk. "
    :"There is no verified earlier two-sided conversation available. Be welcoming without inventing familiarity. ")+
   (returning&&verifiedTopic
    ?"Verified same-character topic notes are available in your SYSTEM context. You MAY naturally refer to ONE of them when relevant. In ordinary catch-up without a specific handoff, prefer one brief natural follow-up on the most recent verified topic over generic small talk or a new fictional anecdote. If the learner changes topic, follow their lead; never insist on the old topic. If asked what you discussed before, answer from the verified notes. do not assume it was yesterday, quote unseen dialogue or invent its outcome. "
    :"Do not claim to recall any previous topic, promise, plan or event. ")+
   "This is a fresh voice transport, NOT an instruction to reset the relationship. "+
   "Do not say you remember details that are not in verified notes. Never recite notes or explain memory mechanics. "+
   "Avoid formulaic greetings and repeated opening lines; lead with "+conversationStyle+
   " in your established personality. A question is optional; do not interview, teach or lecture. "+
   "If an explicit activity or handoff is supplied below, prioritize it over casual catch-up. "+
   "Use just one language throughout this reply.\n"+
   (lifeOpening||"")+"\n"+conversationHint;
 return opening+creatureContext;
}

export const CURRENT_FACTS="\n[CURRENT FACTS] Never claim to have live search in this audio session. Only discuss recent facts when verified context has been supplied. If none is supplied, say you cannot confirm the latest news. Stay a natural friend, not a tutor.";
export const FORTUNE_HANDOFF="[ZOE DAILY FORTUNE HANDOFF — FIRST REPLY]\nContinue discussing TODAY fortune with the user; do not greet or switch topics. Ask fortune follow-ups only.\n[/ZOE DAILY FORTUNE HANDOFF]";
