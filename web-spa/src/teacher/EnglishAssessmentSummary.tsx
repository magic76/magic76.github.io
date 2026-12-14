import {useTranslation} from "react-i18next";
import {Link} from "react-router-dom";
import type {EnglishAssessmentResult} from "./englishAssessmentResult";
import {ASSESSMENT_AXES} from "../live/englishAssessment.mjs";
import {EnglishAssessmentRadar} from "./EnglishAssessmentRadar";
import {ShareCardActions} from "../components/ShareCardActions";
import {buildEnglishAssessmentShareCard} from "./englishAssessmentShareCard";
export function EnglishAssessmentSummary({result,showActions=false,saved=true,embedded=false,reason,evidence}:{result:EnglishAssessmentResult|null;showActions?:boolean;saved?:boolean;embedded?:boolean;reason?:"insufficient"|"unverified";evidence?:{turns:number;words:number}}){
 const {t}=useTranslation("teacher",{keyPrefix:"englishAssessment"});
 return <section className={embedded?undefined:"panel"} aria-label={t("reportTitle")} style={{padding:embedded?0:16,display:"grid",gap:8}}>
  {!embedded&&<h2>{t("reportTitle")}</h2>}
  {result?<><strong style={{fontSize:32}}>{result.level}</strong><p className="meta">{t("reportNote")}</p>
  <EnglishAssessmentRadar result={result} title={t("chartTitle")} labels={ASSESSMENT_AXES.map(skill=>t(skill))} unassessed={t("notAssessed")}/>
  <ShareCardActions surface="assessment" title={t("reportTitle")} filename="koolo-english-assessment.png" build={()=>buildEnglishAssessmentShareCard(result,t("reportTitle"),ASSESSMENT_AXES.map(skill=>t(skill)),t("notAssessed"),t("reportNote"))}/>
  {result.focus.length>0&&<p><b>{t("practiceNext")}</b>{result.focus.map(f=>t(f)).join(" · ")}</p>}
  {!saved&&<p className="meta">{t("unsaved")}</p>}</>:<><p role="status">{reason==="unverified"?t("unverified"):t("insufficient")}</p>{evidence&&<p className="meta">{t("evidence",evidence)}</p>}</>}
  {showActions&&<div className="english-assessment-actions"><Link className="btn primary" to="/learn/plan">{t("returnPlan")}</Link>{result&&<Link className="btn secondary" to="/teacher/live?intent=continue">{t("practice")}</Link>}</div>}
 </section>
}
