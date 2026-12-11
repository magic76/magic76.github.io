import {useRef} from "react";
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

/** Optional teacher settings and image input, separate from Live turn management. */
export function TeacherLiveTools({live,store:s,profile,sessionActive,includePace=false,onPickTeacher}:Props){
 const {t,i18n}=useTranslation(["lesson","teacher"]);
 const cameraFile=useRef<HTMLInputElement>(null);
 const galleryFile=useRef<HTMLInputElement>(null);
 return <details className="live-more"><summary>{t("live.tools.more")}</summary><div className="live-more-body">
   <button className="teacher-current-row live-teacher-row" disabled={sessionActive} onClick={onPickTeacher}><span className="teacher-current-avatar"><TeacherAvatar profile={profile} decorative/></span><span><span className="label">{t("textbook.camera.teacher")}</span><strong>{profile.name} · {profile.title}</strong><small>{sessionActive?t("live.tools.switchLater"):t("live.tools.switchNow")}</small></span></button>
   {includePace&&<div className={"live-config "+(sessionActive?"locked":"")}><div className="live-setup-grid">
    <label><span className="label">{t("tutor.paceLabel")}</span><select className="field" disabled={sessionActive} value={s.speakingPace} onChange={e=>s.setSpeakingPace(e.target.value as any)}><option value="slow">{t("tutor.shortSpeed.slow")}</option><option value="normal">{t("tutor.shortSpeed.normal")}</option><option value="fast">{t("tutor.shortSpeed.fast")}</option></select></label>
   </div>{sessionActive&&<p className="live-config-note">{t("live.tools.nextNote")}</p>}</div>}
   <TeacherPinyinSetting targetLanguage={s.targetLanguage} value={s.pronunciationAidMode} onChange={s.setPronunciationAidMode} english={i18n.language==="en"} />
   <div className="vision-box"><div className="vision-head"><strong>{t("live.tools.showImage",{name:profile.name})}</strong><span>{t("live.tools.imageExamples")}</span></div><div className="vision-actions"><button className="vision-btn" disabled={live.state!=="listening"||live.visionSending} onClick={()=>cameraFile.current?.click()}>{live.visionSending?t("live.tools.sending"):t("live.tools.takePhoto")}</button><button className="vision-btn" disabled={live.state!=="listening"||live.visionSending} onClick={()=>galleryFile.current?.click()}>{t("live.tools.fromGallery")}</button></div><input ref={cameraFile} type="file" accept="image/*" capture="environment" hidden onChange={e=>{const f=e.target.files?.[0];if(f)void live.sendImageFile(f,"請先真的看最新這張圖，再以目前目標語言直接帶我學。先問一個和圖片直接相關的問題，不要重新打招呼。");e.currentTarget.value=""}}/><input ref={galleryFile} type="file" accept="image/*" hidden onChange={e=>{const f=e.target.files?.[0];if(f)void live.sendImageFile(f,"請先真的看最新這張圖，再以目前目標語言直接帶我學。先問一個和圖片直接相關的問題，不要重新打招呼。");e.currentTarget.value=""}}/>{live.lastImage&&<div className="vision-latest"><img src={live.lastImage.preview} alt={t("live.tools.latestAlt")}/><span><b>{t("live.tools.sentTo",{name:profile.name})}</b><small>{t("live.tools.latest")}{live.lastImage.width&&live.lastImage.height?" · "+live.lastImage.width+"×"+live.lastImage.height:""}</small></span></div>}{live.visionError&&<p className="vision-error">{live.visionError}</p>}</div>
  </div></details>;
}
