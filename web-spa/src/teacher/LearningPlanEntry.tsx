import {lazy,Suspense} from "react";
import {Link} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {useTeacherStore} from "../store/teacherStore";
import {useClientReady} from "../lib/useClientReady";
import {Icon} from "../components/Icon";
import {isEnglishPlacement,loadCoursePlacement} from "./coursePlacement";
import {loadEnglishAssessment} from "./englishAssessmentResult";
import {personalMemoryEnabled} from "./studentMemory";
import {useAssessmentAccount} from "./useAssessmentAccount";
const PersonalizedCoursePlanCard=lazy(()=>import("./PersonalizedCoursePlanCard").then(m=>({default:m.PersonalizedCoursePlanCard})));
export function LearningPlanEntry(){
 const ready=useClientReady(),language=useTeacherStore(s=>s.targetLanguage);
 // Match the public English default on the first render. Do not insert a
 // new row above the tools after hydration; only personal data waits for ready.
 return isEnglishPlacement(ready?language:"英文")?<PlanEntry ready={ready}/>:null;
}
function PlanEntry({ready}:{ready:boolean}){
 const {t}=useTranslation("teacher",{keyPrefix:"englishAssessment"});
 const {account}=useAssessmentAccount();
 const result=ready&&account?.user?loadEnglishAssessment(personalMemoryEnabled()):null;
 const banner=<Link className="crew-section-card crew-learn-tool crew-learning-plan-entry" to="/learn/plan">
  <span className="crew-section-card-icon">{result?<strong>{result.level}</strong>:<Icon name="chart"/>}</span>
  <span className="crew-section-card-copy"><strong>{t("planTitle")}</strong><small>{result?.focus.length? t("practiceNext")+" "+result.focus.map(f=>t(f==="listening"?"listeningSkill":f)).join(" · "):result?t("reportTitle"):t("planStart")}</small></span>
 </Link>;
 if(!result)return banner;
 return <section className="crew-learning-plan-home">
  {banner}
  <Suspense fallback={null}><PersonalizedCoursePlanCard assessment={result} answers={loadCoursePlacement("英文",personalMemoryEnabled())} compact/></Suspense>
 </section>;
}
