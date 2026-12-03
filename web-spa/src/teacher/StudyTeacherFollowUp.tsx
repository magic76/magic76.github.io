import {useNavigate} from "react-router-dom";
import {useTeacherStore} from "../store/teacherStore";
import {useClientReady} from "../lib/useClientReady";
import {queueReviewFocus} from "./learningReview";
import type {SelfStudyQuestion} from "./selfStudyQuiz";
import "./studyTeacherFollowUp.css";

/** Optional handoff of a curated topic and one actual wrong answer's teaching point.
 * No user text, history lookup, scoring or network request is added here. */
export function StudyTeacherFollowUp({topic,locale,mistake,compact=false}:{topic:string;locale:string;mistake?:SelfStudyQuestion;compact?:boolean}){
 const navigate=useNavigate(),ready=useClientReady(),target=useTeacherStore(s=>s.targetLanguage);
 const zh=locale.startsWith("zh"),ja=locale.startsWith("ja");
 if(!ready||target!=="英文")return null;
 const note=mistake?topic.slice(0,55)+": "+mistake.explanationEn:topic;
 function start(){
  queueReviewFocus(target,note);
  navigate("/teacher/live?intent=review");
 }
 if(compact)return <button type="button" className="btn secondary small" onClick={start}>{zh?"問 AI 老師":ja?"AI 講師に質問":"Ask AI teacher"}</button>;
 return <div className="crew-study-teacher-follow-up">
  <strong>{mistake?(zh?"跟老師練習這個錯題":ja?"間違えた問題を講師と練習":"Practice a mistake with your teacher"):(zh?"把今天學到的內容用在對話中":ja?"学んだ内容を会話で使う":"Put what you learned into conversation")}</strong>
  <p>{zh?"跟老師練習本次主題，有錯題時可針對錯題加強。":ja?"教材のテーマや間違えた問題を講師と練習できます。":"Practice this topic with your teacher, including a mistake if available."}</p>
  <button type="button" className="btn primary crew-study-teacher-action" onClick={start}>{zh?"跟老師練習":ja?"講師と練習":"Practice with teacher"}</button>
 </div>;
}
