import {Arrow} from "../components/Arrow";
import {useTranslation} from "react-i18next";

const icons={
 shutter:<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2Z"/><circle cx="12" cy="13" r="4"/></svg>,
 gallery:<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="9" cy="9" r="2"/><path d="m3 17 5-5 4 4 5-6"/></svg>,
 flip:<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"/><path d="M16 16h5v5"/></svg>,
 lens:<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="5" y="3" width="14" height="18" rx="4"/><circle cx="10" cy="8.5" r="2"/><circle cx="10" cy="15.5" r="2"/><circle cx="15" cy="12" r="1.7"/></svg>,
 close:<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m3 3 18 18M10 7h3l2-3h3l2 3h1v10h-3M3 8v9a2 2 0 0 0 2 2h10M9 10a4 4 0 0 0 5 5"/></svg>
};
export function CameraIcon({name}:{name:keyof typeof icons}){return icons[name]}

export function CameraPlaceholder({requesting,connected,open}:{requesting:boolean;connected:boolean;open:()=>void}){
 const {t}=useTranslation("lesson");
 return <div className="material-camera-placeholder">
    <span className="material-camera-orbit" aria-hidden="true"><svg viewBox="0 0 64 64" fill="none"><rect x="9" y="20" width="46" height="34" rx="10" stroke="currentColor" strokeWidth="2.5"/><path d="M22 20l4-7h12l4 7" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round"/><circle cx="32" cy="36.5" r="10" stroke="currentColor" strokeWidth="2.5"/><circle cx="32" cy="36.5" r="4" fill="currentColor" opacity=".32"/></svg></span>
    <strong>{t("textbook.camera.placeholderTitle")}</strong><span className="material-camera-placeholder-copy">{t("textbook.camera.placeholderCopy")}</span>
    <button type="button" className="material-camera-activate" onClick={open} disabled={requesting||!connected}>{requesting?t("textbook.camera.starting"):t("textbook.camera.open")} <Arrow direction="right"/></button>
    <small>{t("textbook.camera.consent")}</small>
   </div>;
}

/** Staged camera image is only sent by the existing speech path. */
export function CameraPendingThumbnail({preview,discard}:{preview:string;discard:()=>void}){
 const{t}=useTranslation(["lesson","teacher"]);
 return <div className="camera-belt-thumbnail"><img src={preview} alt={t("textbook.camera.gestureLook")}/><button className="camera-discard-photo" type="button" onClick={discard} aria-label={t("teacher:englishAssessment.cancel")}>×</button></div>;
}
