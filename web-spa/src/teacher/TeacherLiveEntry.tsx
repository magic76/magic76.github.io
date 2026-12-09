import {lazy,Suspense} from "react";
import {useSearchParams} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {TeacherLivePage as RegularTeacherLivePage} from "./LivePage";

const EnglishAssessmentPage=lazy(()=>import("./EnglishAssessmentPage"));

/** Route selection happens before the normal lesson/material hooks mount. */
export function TeacherLivePage(){
 const [params]=useSearchParams();
 const {t}=useTranslation("teacher",{keyPrefix:"englishAssessment"});
 return params.get("intent")==="assessment"
  ?<Suspense fallback={<p role="status">{t("loading")}</p>}><EnglishAssessmentPage/></Suspense>
  :<RegularTeacherLivePage/>;
}
