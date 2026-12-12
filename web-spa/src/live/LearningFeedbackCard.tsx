import {useEffect,useState} from "react";
import {useTranslation} from "react-i18next";
import {addDeckItem,rememberLearningCorrection} from "../teacher/learningDeck";
import {normalizeLearningLanguage} from "../teacher/learningSpeech";
import {feedbackTranscriptMark,type LearningFeedback} from "./learningFeedback.mjs";
import {QuickDialog} from "../components/QuickDialog";
import "./learningFeedback.css";
export function LearningFeedbackCard({feedback,language,transcript,transcriptLanguage,inline=false}:{inline?:boolean;feedback:LearningFeedback;language:string;transcript?:string;transcriptLanguage?:string}){
 const {t}=useTranslation("voice");
 const [saved,setSaved]=useState(false),[failed,setFailed]=useState(false),[open,setOpen]=useState(false);
 const {type,original,corrected,explanation}=feedback;
 useEffect(()=>{
  if(type==="natural")return;
  try{rememberLearningCorrection({originalText:corrected,notes:original+" → "+explanation,language:normalizeLearningLanguage(language)});setSaved(true);setFailed(false)}
  catch{setFailed(true)}
 },[type,original,corrected,explanation,language]);
 const label=t("learningFeedback."+feedback.type,{defaultValue:feedback.type==="natural"?"More natural":feedback.type==="grammar"?"Grammar":"Word choice"});
 const save=()=>{try{addDeckItem({category:"correction",originalText:feedback.corrected,translation:"",notes:feedback.original+" → "+feedback.explanation,language:normalizeLearningLanguage(language)});setSaved(true);setFailed(false)}catch{setFailed(true)}};
 const body=<div className="live-learning-feedback-body">
   <p dir="auto">{feedback.type==="natural"?feedback.original:<del>{feedback.original}</del>}</p>
   <p dir="auto">{feedback.explanation}</p>
   <button type="button" disabled={saved} onClick={save}>{t(saved?"learningFeedback.saved":"learningFeedback.save",{defaultValue:saved?"Saved":"Save to phrases"})}</button>
   {failed&&<small role="status">{t("learningFeedback.failed",{defaultValue:"Could not save. Try again."})}</small>}
  </div>;
 if(transcript!==undefined){
  const mark=feedbackTranscriptMark(transcript,feedback);
  return <>
   <p lang={transcriptLanguage} dir="auto">{mark?<>{mark.before}<button type="button" className="live-feedback-mark" data-kind={type} aria-haspopup={inline?undefined:"dialog"} aria-expanded={inline?open:undefined} aria-label={label+": "+mark.marked} onClick={()=>setOpen(value=>inline?!value:true)}>{mark.marked}</button>{mark.after}</>:transcript}</p>
   {inline?<div className="teacher-inline-correction"><button type="button" aria-expanded={open} onClick={()=>setOpen(value=>!value)}><span>{label}</span><strong dir="auto">{corrected}</strong></button>{open&&body}</div>:<>
   <button type="button" className="live-feedback-trigger" data-kind={type} aria-haspopup="dialog" onClick={()=>setOpen(true)}>{label}</button>
   {open&&<QuickDialog title={label} onClose={()=>setOpen(false)}><div className="live-feedback-dialog"><p dir="auto" className="live-feedback-corrected">{corrected}</p>{body}</div></QuickDialog>}</>}
  </>;
 }
 return <details className="live-learning-feedback">
  <summary><span>{label}</span><strong dir="auto">{feedback.corrected}</strong></summary>
  {body}
 </details>;
}
