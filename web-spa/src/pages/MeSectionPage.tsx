import {lazy,Suspense} from "react";
import {useTranslation} from "react-i18next";
import {MyAccountGroups} from "./MyAccountGroups";
import {SectionFrame} from "./SectionFrame";

const PrescriptionCard=lazy(()=>import("./PrescriptionCard"));

export function MeSectionPage(){
 const {t}=useTranslation("common");
 return <SectionFrame section="me">
  <header className="crew-section-heading"><h1>{t("nav.me")}</h1></header>
  <Suspense fallback={null}><PrescriptionCard/></Suspense>
  <MyAccountGroups/>
 </SectionFrame>;
}
export default MeSectionPage;
