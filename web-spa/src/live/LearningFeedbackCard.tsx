import {Fragment,useEffect,useState} from "react";
import {useTranslation} from "react-i18next";
import {addDeckItem,rememberLearningCorrection} from "../teacher/learningDeck";
import {normalizeLearningLanguage} from "../teacher/learningSpeech";
import {feedbackTranscriptMark,type LearningFeedback} from "./learningFeedback.mjs";
import {QuickDialog} from "../components/QuickDialog";
import "./learningFeedback.css";
export function LearningFeedbackCard({feedback,language,transcript,transcriptLanguage,inline=false,detailsOnly=false}:{inline?:boolean;detailsOnly?:boolean;feedback:LearningFeedback;language:string;transcript?:string;transcriptLanguage?:string}){
 const {t}=useTranslation("voice");
 const [saved,setSaved]=useState(false),[failed,setFailed]=useState(false),[open,setOpen]=useState(false);
 const {type,corrected}=feedback;
 useEffect(()=>{
  const items=feedback.corrections??[feedback];
  try{
   for(const item of items)if(item.type!=="natural")rememberLearningCorrection({originalText:item.corrected,notes:item.original+" → "+item.explanation,language:normalizeLearningLanguage(language)});
   if(type!=="natural")setSaved(true);
   setFailed(false);
  }catch{setFailed(true)}
 },[feedback,type,language]);
 const label=t("learningFeedback."+feedback.type,{defaultValue:feedback.type==="natural"?"More natural":feedback.type==="grammar"?"Grammar":"Word choice"});
 const save=()=>{try{addDeckItem({category:"correction",originalText:feedback.corrected,translation:"",notes:feedback.original+" → "+feedback.explanation,language:normalizeLearningLanguage(language)});setSaved(true);setFailed(false)}catch{setFailed(true)}};
 const body=<div className="live-learning-feedback-body">
   <p dir="auto" className="live-feedback-original">{feedback.original}</p>
   <p dir="auto">{feedback.explanation}</p>
   <button type="button" disabled={saved} onClick={save}>{t(saved?"learningFeedback.saved":"learningFeedback.save",{defaultValue:saved?"Saved":"Save to phrases"})}</button>
   {failed&&<small role="status">{t("learningFeedback.failed",{defaultValue:"Could not save. Try again."})}</small>}
  </div>;
 if(detailsOnly)return <><p dir="auto" className="live-feedback-corrected">{corrected}</p>{body}</>;
 if(transcript!==undefined&&feedback.corrections)return <AuxiliaryFeedbackMarks transcript={transcript} transcriptLanguage={transcriptLanguage} corrections={feedback.corrections} language={language}/>;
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

function AuxiliaryFeedbackMarks({transcript,transcriptLanguage,corrections,language}:{transcript:string;transcriptLanguage?:string;corrections:LearningFeedback[];language:string}){
 const {t}=useTranslation("voice");
 const [selected,setSelected]=useState<LearningFeedback|null>(null);
 let end=0;
 const spans=corrections.map(item=>({item,start:transcript.indexOf(item.original)})).filter(row=>row.start>=0).sort((a,b)=>a.start-b.start);

 const label=(item:LearningFeedback)=>t("learningFeedback."+item.type,{defaultValue:item.type==="grammar"?"Grammar":item.type==="wording"?"Word choice":"More natural"});
 return <>
  <p lang={transcriptLanguage} dir="auto">{spans.map(({item,start})=>{
   if(start<end)return null;
   const before=transcript.slice(end,start);end=start+item.original.length;
   return <Fragment key={start}>{before}<button type="button" className="live-feedback-mark live-feedback-strict" data-kind={item.type} aria-haspopup="dialog" aria-label={label(item)+": "+item.original} onClick={()=>setSelected(item)}>{item.original}</button></Fragment>;
  })}{transcript.slice(end)}</p>
  {spans.length>0&&<div className="live-feedback-summary">
   {spans.map(({item,start})=><button key={start} type="button" className="live-learning-feedback" data-kind={item.type} aria-haspopup="dialog" onClick={()=>setSelected(item)}>
    <span>{label(item)}</span> · <strong lang={transcriptLanguage} dir="auto">{item.type==="natural"?item.corrected:<>{item.original} → {item.corrected}</>}</strong>
   </button>)}
  </div>}
  {selected&&<QuickDialog title={label(selected)} onClose={()=>setSelected(null)}><div className="live-feedback-dialog"><LearningFeedbackCard key={selected.original} feedback={selected} language={language} detailsOnly/></div></QuickDialog>}
 </>;
}
