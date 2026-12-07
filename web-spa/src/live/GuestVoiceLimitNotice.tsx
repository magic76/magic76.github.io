import {Link} from "react-router-dom";
import {useTranslation} from "react-i18next";

export function GuestVoiceLimitNotice({phase,member,dailyQuota,limit,linkTarget={}}:{phase:"exhausted"|"full";member:boolean;dailyQuota:boolean;limit:number|null;linkTarget?:{target?:string;rel?:string}}){
 const {t}=useTranslation("common");
 return <>
  {phase==="full"?<p role="status">{t("guestTrial.limit")}</p>:<><strong>{t("guestTrial.usedUpTitle")}</strong><p role="status">{(member||dailyQuota)?(limit!==null?t("guestTrial.usedMember",{limit}):t("guestTrial.usedMemberNoCount")):t("guestTrial.used")}</p></>}
  {phase==="exhausted"&&dailyQuota&&!member&&<Link className="btn" to="/account" {...linkTarget}>{t("guestTrial.signInAction")}</Link>}
  <Link className="btn secondary" to="/games?mode=friend" {...linkTarget}>{t("guestTrial.freeGames")}</Link>
  <Link className="btn secondary" to="/teacher/vocabulary" {...linkTarget}>{t("guestTrial.freeVocabulary")}</Link>
  <Link className="btn secondary" to="/fortune" {...linkTarget}>{t("guestTrial.freeFortune")}</Link>
 </>;
}
