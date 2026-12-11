import {useTranslation} from "react-i18next";
import {formatCallClock} from "../live/paidVoiceContinuation.mjs";
import type {ReturnTypeOfLive} from "../live/types";

/** The optional desktop history and BYOK refresh actions share the compact call header. */
export function TeacherCallHeaderButtons({live,endingCourse,historyOpen,onHistoryToggle,canRefresh}:{live:ReturnTypeOfLive;endingCourse:boolean;historyOpen:boolean;onHistoryToggle:()=>void;canRefresh:boolean}){
 const {t}=useTranslation("voice");
 const active=!endingCourse&&["requesting-mic","connecting","listening","speaking"].includes(live.state);
 return <>{active&&<span className="friend-header-clock" aria-hidden="true">{formatCallClock(Math.floor(live.durationMs/1000))}</span>}{!endingCourse&&<button type="button" className="teacher-history-toggle" aria-expanded={historyOpen} aria-label={t("workspace.title.teacher")} title={t("workspace.title.teacher")} onClick={onHistoryToggle}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5M12 7v5l3 2"/></svg></button>}{canRefresh&&<button type="button" className="friend-call-menu-trigger teacher-call-refresh" aria-label={t("controls.reconnect")} title={t("controls.reconnect")} aria-busy={live.state==="connecting"} disabled={live.state!=="listening"&&live.state!=="speaking"} onClick={()=>live.refreshConnection()}><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 4v6h-6M20 10a8 8 0 1 0 .3 4"/></svg></button>}</>;
}
