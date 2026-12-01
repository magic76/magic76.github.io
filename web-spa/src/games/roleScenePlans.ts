import type {Role,ScenePlan} from "../labs/talkSession.mjs";
import type {CourtCase,CourtLanguage} from "./crazyCourtEngine";

export type RoleSceneSpec={title:string;language:string;roles:[Role,Role]|[Role,Role,Role];scene:ScenePlan};

export function courtScene(court:CourtCase,language:CourtLanguage):RoleSceneSpec{
 const zh=language==="zh";
 return {
  title:court.title[language],
  language:zh?"Traditional Chinese (Taiwan)":"English",
  roles:[
   {kind:"friend",name:zh?"法官":"Judge",voice:"Charon",personality:"Dry humor, neutral, controls the hearing, considers only supplied case evidence. Only you may deliver the fictional verdict."},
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
