import {Link} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {LiveSearchAction} from "../live/LiveSearchAction";
import type {useLiveSession} from "../live/useLiveSession";
import type {TeacherCallMaterials} from "./teacherCallMaterials";

export function TeacherLiveQuickActions({live,english,sessionActive,isRoleplay,guestStarted,targetLanguage,languageDirective,guidedCourse=false}:{live:ReturnType<typeof useLiveSession>;english:boolean;sessionActive:boolean;isRoleplay:boolean;guestStarted:boolean;targetLanguage:string;languageDirective:string;guidedCourse?:boolean}){
 const {t}=useTranslation(["lesson","teacher"]);
 return <details className="teacher-live-quick-actions"><summary>{t("live.shortcuts")}</summary><div className="live-presets">{!sessionActive&&<Link className="live-mode-shortcut" to="/learn">{t("live.setMode")}</Link>}{!isRoleplay&&!guestStarted&&!guidedCourse&&<><LiveSearchAction live={live} english={english} label={english?"Learn from news":"新聞學習"}
   query={"Find one interesting and verifiable recent news event relevant to "+targetLanguage+" language learners. Include the published date, event date, and credible source."}
   instruction={"Teach this verified news to the student in the configured target language: "+targetLanguage+". Choose 2-3 suitable vocabulary words and ask one practice question. Stay in the same conversation. "+languageDirective}/><button onClick={()=>live.sendText(languageDirective+"\n換一個更生活化的話題，直接問我一個短問題。不要重新打招呼。")}>{t("live.newTopic")}</button><button onClick={()=>live.sendText(languageDirective+"\n請糾正我剛剛最明顯的一個錯誤，給我自然說法後讓我重說一次。不要重新打招呼。")}>{t("live.correctMe")}</button></>}<button onClick={()=>live.sendText(languageDirective+"\n請把接下來的語速稍微放慢，但保持自然發音。直接承接目前對話。")}>{t("live.slower")}</button></div></details>;
}

/** Existing mission and review notes, kept separate from the Live session controller. */
export function TeacherLiveMissionNotes({mission,course,zh,isReview,news,material,reviewFocus}:{mission:{goals:readonly string[]}|null;course:TeacherCallMaterials["course"];zh:boolean;isReview:boolean;news:TeacherCallMaterials["news"];material:TeacherCallMaterials["material"];reviewFocus:string}){
 const {t}=useTranslation(["lesson","teacher"]);
 return <>{mission&&<div className="notice live-mission"><div><b>{t("live.missionGoal")}</b><p>{(course&&!zh?course.missions.map(m=>m.titleEn):mission.goals).join(" · ")}</p></div></div>}
 {isReview&&<div className="notice live-mission"><div><b>{news?(zh?"新聞口說":"News discussion"):material?(zh?"教材講解":"Material lesson"):t("learnToday.reviewTitle")}</b><p>{reviewFocus||t("learnToday.reviewFallback")}</p></div></div>}</>;
}
