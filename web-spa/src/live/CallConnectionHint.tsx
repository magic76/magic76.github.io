import {useTranslation} from "react-i18next";
import type {ReturnTypeOfLive} from "./types";

export function CallConnectionHint({hint}:{hint:ReturnTypeOfLive["connectionHint"]}){
 const {t}=useTranslation("voice");
 if(!hint||hint==="healthy")return null;
 return <div className="call-connection-hint" data-quality={hint} role="status" aria-live="polite" aria-atomic="true">
  <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{hint==="recovered"?<path d="m5 12 4 4L19 6"/>:hint==="slow"?<><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>:<><path d="M3 9a14 14 0 0 1 18 0M6 12a9 9 0 0 1 12 0M9 15a4.5 4.5 0 0 1 6 0M12 19h.01"/>{hint==="disconnected"&&<path d="m3 3 18 18"/>}</>}</svg>
  <span>{t("connectionQuality."+hint)}</span>
 </div>;
}
