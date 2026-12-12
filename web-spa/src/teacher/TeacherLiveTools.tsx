import {useRef,useState} from "react";
import {QuickDialog} from "../components/QuickDialog";
import {useTranslation} from "react-i18next";
import {useLiveSession} from "../live/useLiveSession";
import {useTeacherStore} from "../store/teacherStore";
import {getTeacherProfile} from "./teacherProfiles";
import {TeacherAvatar} from "./TeacherAvatar";
import {TeacherPinyinSetting} from "./TeacherPinyinSetting";

type Props={
 live:ReturnType<typeof useLiveSession>;
 store:ReturnType<typeof useTeacherStore.getState>;
 profile:ReturnType<typeof getTeacherProfile>;
 sessionActive:boolean;
 includePace?:boolean;
 onPickTeacher:()=>void;
};

/** Optional teacher settings, separate from Live turn management. */
export function TeacherLiveTools({live,store:s,profile,sessionActive,includePace=false,onPickTeacher}:Props){
 const {t,i18n}=useTranslation(["lesson","teacher"]);
 return <details className="live-more"><summary>{t("live.tools.more")}</summary><div className="live-more-body">
   <button className="teacher-current-row live-teacher-row" disabled={sessionActive} onClick={onPickTeacher}><span className="teacher-current-avatar"><TeacherAvatar profile={profile} decorative/></span><span><span className="label">{t("textbook.camera.teacher")}</span><strong>{profile.name} · {profile.title}</strong><small>{sessionActive?t("live.tools.switchLater"):t("live.tools.switchNow")}</small></span></button>
   {includePace&&<div className={"live-config "+(sessionActive?"locked":"")}><div className="live-setup-grid">
    <label><span className="label">{t("tutor.paceLabel")}</span><select className="field" disabled={sessionActive} value={s.speakingPace} onChange={e=>s.setSpeakingPace(e.target.value as any)}><option value="slow">{t("tutor.shortSpeed.slow")}</option><option value="normal">{t("tutor.shortSpeed.normal")}</option><option value="fast">{t("tutor.shortSpeed.fast")}</option></select></label>
   </div>{sessionActive&&<p className="live-config-note">{t("live.tools.nextNote")}</p>}</div>}
   <TeacherPinyinSetting targetLanguage={s.targetLanguage} value={s.pronunciationAidMode} onChange={s.setPronunciationAidMode} english={i18n.language==="en"} />
   {!sessionActive&&<TeacherImageTools live={live} profile={profile}/> }
  </div></details>;
}

/** The existing image sender is shared by the pre-call settings and the connected dock. */
function TeacherImageTools({live,profile}:Pick<Props,"live"|"profile">){
 const {t}=useTranslation("lesson");
 const cameraFile=useRef<HTMLInputElement>(null),galleryFile=useRef<HTMLInputElement>(null);
 return <div className="vision-box"><div className="vision-head"><strong>{t("live.tools.showImage",{name:profile.name})}</strong><span>{t("live.tools.imageExamples")}</span></div><div className="vision-actions"><button className="vision-btn" disabled={live.state!=="listening"||live.visionSending} onClick={()=>cameraFile.current?.click()}>{live.visionSending?t("live.tools.sending"):t("live.tools.takePhoto")}</button><button className="vision-btn" disabled={live.state!=="listening"||live.visionSending} onClick={()=>galleryFile.current?.click()}>{t("live.tools.fromGallery")}</button></div><input ref={cameraFile} type="file" accept="image/*" capture="environment" hidden onChange={e=>{const f=e.target.files?.[0];if(f)void live.sendImageFile(f,"請先真的看最新這張圖，再以目前目標語言直接帶我學。先問一個和圖片直接相關的問題，不要重新打招呼。");e.currentTarget.value=""}}/><input ref={galleryFile} type="file" accept="image/*" hidden onChange={e=>{const f=e.target.files?.[0];if(f)void live.sendImageFile(f,"請先真的看最新這張圖，再以目前目標語言直接帶我學。先問一個和圖片直接相關的問題，不要重新打招呼。");e.currentTarget.value=""}}/>{live.lastImage&&<div className="vision-latest"><img src={live.lastImage.preview} alt={t("live.tools.latestAlt")}/><span><b>{t("live.tools.sentTo",{name:profile.name})}</b><small>{t("live.tools.latest")}{live.lastImage.width&&live.lastImage.height?" · "+live.lastImage.width+"×"+live.lastImage.height:""}</small></span></div>}{live.visionError&&<p className="vision-error">{live.visionError}</p>}</div>;
}

/** No extra session or credentials: open the existing image tools on demand. */
export function TeacherImageDock({live,profile}:Pick<Props,"live"|"profile">){
 const {t}=useTranslation("lesson");
 const [open,setOpen]=useState(false);
 const label=t("live.tools.showImage",{name:profile.name});
 const connected=live.state==="listening"||live.state==="speaking";
 return <><button type="button" className="friend-phone-button teacher-image-dock-button" aria-label={label} title={label} aria-haspopup="dialog" aria-expanded={open} disabled={!connected} onClick={()=>setOpen(true)}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></button>{open&&<QuickDialog title={label} onClose={()=>setOpen(false)}><div className="teacher-image-dock-content"><TeacherImageTools live={live} profile={profile}/></div></QuickDialog>}</>;
}
