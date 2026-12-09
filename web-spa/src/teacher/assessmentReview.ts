import {ensureCore,geminiKey,type LiveTurn} from "../lib/runtime";
import {GUEST_TOKEN_ENDPOINT} from "../lib/guestTrial";
import {fetchAccountSession,invalidateAccountSession} from "../lib/accountSession";
import {ASSESSMENT_REVIEW_SYSTEM,assessmentReviewTurns,hasAssessmentEvidence,parseAssessmentReview,verifiedAssessment,type AssessmentResult} from "../live/englishAssessment.mjs";

/** Only invoked after the voice session ends. No new voice session, no transcript storage. */
export async function reviewAssessment(turns:LiveTurn[],ownKey:boolean,memberId:string):Promise<AssessmentResult>{
 const transcript=assessmentReviewTurns(turns);
 if(!hasAssessmentEvidence(transcript))throw Error("INSUFFICIENT_EVIDENCE");
 invalidateAccountSession();
 const account=await fetchAccountSession();
 if(account.user?.id!==memberId)throw Error("SIGNIN_REQUIRED");
 let raw:unknown;
 if(ownKey){
  if(!geminiKey())throw Error("KEY_UNAVAILABLE");
  await ensureCore();
  raw=await window.CrewAI!.call(JSON.stringify(transcript),{system:ASSESSMENT_REVIEW_SYSTEM,preferLive:false,json:true,temperature:0.1,maxOutputTokens:900,textBudgetMs:25000,timeoutMs:15000});
 }else{
  const ticket=await fetch("/api/auth/guest-ticket",{method:"POST",credentials:"same-origin",cache:"no-store",headers:{"content-type":"application/json"},body:"{}",signal:AbortSignal.timeout(8000)});
  if(!ticket.ok)throw Error("SIGNIN_REQUIRED");
  const proof=await ticket.json();
  if(typeof proof.ticket!=="string"||!proof.ticket)throw Error("SIGNIN_REQUIRED");
  const response=await fetch(GUEST_TOKEN_ENDPOINT.replace(/\/token$/,"/text"),{method:"POST",cache:"no-store",headers:{"content-type":"application/json"},body:JSON.stringify({action:"assessment",authTicket:proof.ticket,turns:transcript}),signal:AbortSignal.timeout(30000)});
  if(!response.ok)throw Error("REVIEW_UNAVAILABLE");
  raw=(await response.json()).reply;
 }
 const proposal=parseAssessmentReview(raw);
 const result=proposal?verifiedAssessment([proposal],transcript):null;
 if(!result)throw Error("REVIEW_UNVERIFIED");
 return result;
}
