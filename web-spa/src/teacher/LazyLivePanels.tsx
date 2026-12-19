import {lazy,Suspense,type ComponentProps} from "react";
import {useTranslation} from "react-i18next";

const History=lazy(()=>import("../components/DesktopLivePanel").then(m=>({default:m.DesktopLivePanel})));

// Suspense is local to optional UI: opening a panel never hides the active call.
export function DesktopLivePanel(props:ComponentProps<typeof History>){
 const {t}=useTranslation("common");
 return <Suspense fallback={<aside className="desktop-live-panel" role="status" aria-busy="true">{t("loading")}</aside>}><History {...props}/></Suspense>;
}
