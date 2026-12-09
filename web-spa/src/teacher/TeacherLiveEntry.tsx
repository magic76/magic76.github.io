import {lazy,Suspense} from "react";
import {useSearchParams} from "react-router-dom";
import {TeacherLivePage as RegularTeacherLivePage} from "./LivePage";

const EnglishAssessmentPage=lazy(()=>import("./EnglishAssessmentPage"));

/** Route selection happens before the normal lesson/material hooks mount. */
export function TeacherLivePage(){
 const [params]=useSearchParams();
 return params.get("intent")==="assessment"
  ?<Suspense fallback={<p role="status">Loading assessment…</p>}><EnglishAssessmentPage/></Suspense>
  :<RegularTeacherLivePage/>;
}
