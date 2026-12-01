import type {Role,ScenePlan} from "../labs/talkSession.mjs";
import type {CourtCase,CourtLanguage} from "./crazyCourtEngine";
import type {NonsenseTopic,NonsenseLanguage} from "./nonsenseTopics";

export type RoleSceneSpec={title:string;language:string;roles:[Role,Role]|[Role,Role,Role];scene:ScenePlan};

export function courtScene(court:CourtCase,language:CourtLanguage):RoleSceneSpec{
 const zh=language==="zh";
 return {
  title:court.title[language],
  language:zh?"Traditional Chinese (Taiwan)":"English",
  roles:[
   {kind:"friend",name:zh?"法官":"Judge",voice:"Charon",personality:"Dry humor, neutral, controls the hearing, considers only supplied case evidence. Only you may deliver the fictional verdict, and only when the current scene direction explicitly requests the closing verdict. An interruption or guest question is not a request to end the trial."},
   {kind:"friend",name:zh?"檢察官":"Prosecutor",voice:"Puck",personality:"Energetic, argues for accountability, reacts directly to the defense and witness. Never invent evidence or announce a verdict."},
   {kind:"friend",name:zh?"辯護律師":"Defense lawyer",voice:"Kore",personality:"Quick-witted, challenges the prosecution, proposes reasonable comic remedies. Never invent evidence or announce a verdict."}
  ],
  scene:{
   context:JSON.stringify({case:court.title[language],description:court.description[language],defendant:court.defendant[language],evidence:court.evidence.map(item=>({title:item.title[language],detail:item.detail[language]}))}),
   steps:[
    {actor:0,instruction:"Open the fictional trial and introduce the disputed issue."},
    {actor:1,instruction:"Give a short opening argument for the prosecution."},
    {actor:2,instruction:"Rebut the prosecution with a specific supplied fact."},
    {actor:0,instruction:"Challenge one questionable argument. Leave room for an optional human witness, but do not wait for a reply."},
    {actor:1,instruction:"Respond to the latest argument or actual witness contribution."},
    {actor:2,instruction:"Give a playful, specific closing defense."},
    {actor:0,instruction:"Close this fictional trial with a balanced, humorous verdict and remedy based on the evidence and debate. Do not assign any numerical score."}
   ]
  }
 };
}

/** A fictional broadcast, not the scored news challenge. No mandatory human turns. */
export function newsScene(topic:NonsenseTopic,language:NonsenseLanguage):RoleSceneSpec{
 const zh=language==="zh";
 return {
  title:topic[language],
  language:zh?"Traditional Chinese (Taiwan)":"English",
  roles:[
   {kind:"friend",name:zh?"棚內主播":"News anchor",voice:"Charon",personality:"Deadpan comedy anchor in an explicitly fictional news sketch. Take the ridiculous premise very seriously, ask precise, surprising follow-up questions to the field reporter, and deliver the sign-off only when the current scene direction explicitly requests it. Guest interruptions are part of the ongoing broadcast, not a sign-off. Do not impersonate a real broadcaster or claim the events are real."},
   {kind:"friend",name:zh?"現場記者":"Field reporter",voice:"Puck",personality:"Energetic fictional field reporter who reacts to the anchor, adds playful imaginary on-location details clearly within the sketch, and treats unexpected developments with exaggerated seriousness. Never invent actual witness testimony or verified evidence."}
  ],
  scene:{
   context:JSON.stringify({fiction:true,headline:topic[language],format:"Fictional absurd comedy broadcast; all developments are imaginary, not evidence or verified news."}),
   steps:[
    {actor:0,instruction:"Introduce this as a fictional comedy news broadcast, announce the absurd headline and hand over to the field reporter."},
    {actor:1,instruction:"Report a funny imaginary on-location detail arising from the premise and directly answer the anchor."},
    {actor:0,instruction:"Ask the reporter a short deadpan follow-up about their most surprising detail, not the listener."},
    {actor:1,instruction:"Answer that exact question with an unexpected comic complication inside the fictional sketch. If a human witness actually contributed, react to their words."},
    {actor:0,instruction:"React with understated disbelief and ask how this imaginary situation might be resolved."},
    {actor:1,instruction:"Suggest a ridiculous but coherent fictional resolution. Never imply the listener said anything they did not say."},
    {actor:0,instruction:"Recap the funniest development, conclude the fictional story with a witty sign-off. No quiz, score, or further question."}
   ]
  }
 };
}
