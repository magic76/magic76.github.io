import {lazy,Suspense} from "react";
import {useTranslation} from "react-i18next";
import {useClientReady} from "../lib/useClientReady";
import {useTeacherStore} from "../store/teacherStore";
import {SectionFrame} from "./SectionFrame";
import "./notesPage.css";

const LearnCollectionWall=lazy(()=>import("./LearnCollectionWall").then(module=>({default:module.LearnCollectionWall})));

export function NotesPage(){
 const {t}=useTranslation("common"),ready=useClientReady();
 const target=useTeacherStore(state=>state.targetLanguage),native=useTeacherStore(state=>state.nativeLanguage);
 return <SectionFrame section="notes"><header className="crew-section-heading"><h1>{t("nav.notesTitle")}</h1></header>
  <Suspense fallback={<div className="notes-skeleton" role="status" aria-label={t("loading")}><div className="notes-skeleton-grid">{Array.from({length:6},(_,i)=><div key={i} className="notes-skeleton-card"/>)}</div></div>}><LearnCollectionWall target={ready?target:"英文"} native={ready?native:"zh-TW"}/></Suspense>
 </SectionFrame>;
}
