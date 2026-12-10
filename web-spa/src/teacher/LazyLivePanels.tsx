import {lazy,Suspense,type ComponentProps} from "react";
import {createPortal} from "react-dom";
import {useTranslation} from "react-i18next";

const History=lazy(()=>import("../components/DesktopLivePanel").then(m=>({default:m.DesktopLivePanel})));
const Picker=lazy(()=>import("./TeacherProfilePicker").then(m=>({default:m.TeacherProfilePicker})));

// Suspense is local to optional UI: opening a panel never hides the active call.
export function DesktopLivePanel(props:ComponentProps<typeof History>){
 const {t}=useTranslation("common");
 return <Suspense fallback={<aside className="desktop-live-panel" role="status" aria-busy="true">{t("loading")}</aside>}><History {...props}/></Suspense>;
}
export function TeacherProfilePicker(props:ComponentProps<typeof Picker>){
 const {t}=useTranslation("teacher");
 return <Suspense fallback={createPortal(
  <div className="teacher-picker-backdrop"><section className="teacher-picker teacher-gallery-dialog" role="dialog" aria-label={t("picker.choose")} aria-modal="true" onKeyDown={event=>{if(event.key==="Escape")props.onClose()}}>
   <header className="teacher-gallery-header"><h2>{t("picker.choose")}</h2><button type="button" className="teacher-picker-close" onClick={props.onClose} aria-label={t("picker.close")} autoFocus>×</button></header>
   <p className="meta" role="status">{t("common:loading")}</p>
  </section></div>,document.body)}><Picker {...props}/></Suspense>;
}
