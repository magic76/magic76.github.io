import {useNavigate} from "react-router-dom";
import {useTeacherStore} from "../store/teacherStore";
import {useClientReady} from "../lib/useClientReady";
import {queueReviewFocus} from "./learningReview";
import type {SelfStudyQuestion} from "./selfStudyQuiz";
import "./studyTeacherFollowUp.css";

/** Optional handoff of a curated topic and one actual wrong answer's teaching point.
 * No user text, history lookup, scoring or network request is added here. */
export function StudyTeacherFollowUp({topic,locale,mistake}:{topic:string;locale:string;mistake?:SelfStudyQuestion}){
 const navigate=useNavigate(),ready=useClientReady(),target=useTeacherStore(s=>s.targetLanguage);
 const zh=locale.startsWith("zh"),ja=locale.startsWith("ja");
 if(!ready||target!=="英文")return null;
 const note=mistake?topic.slice(0,55)+": "+mistake.explanationEn:topic;
 function start(){
  queueReviewFocus(target,note);
  navigate("/teacher/live?intent=review");
 }
 return <div className="crew-study-teacher-follow-up">
  <strong>{mistake?(zh?"跟老師練習這個錯題":ja?"間違えた問題を講師と練習":"Practice a mistake with your teacher"):(zh?"把今天學到的內容用在對話中":ja?"学んだ内容を会話で使う":"Put what you learned into conversation")}</strong>
  <p>{zh?"選擇後會開啟既有老師口說頁，帶入教材主題與一個錯題提示（如有）。AI 練習適用原有額度，自學結果不受影響。":ja?"教材のテーマと間違いのヒント（あれば）を講師の会話ページに引き継ぎます。既存のAI利用枠が適用されます。":"Opens the existing teacher session with the topic and one mistake hint, if available. Existing AI limits apply; self-study results are unaffected."}</p>
  <button type="button" className="btn primary crew-study-teacher-action" onClick={start}>{zh?"跟老師練習":ja?"講師と練習":"Practice with teacher"}</button>
 </div>;
}
