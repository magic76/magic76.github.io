import{useCallback,useEffect,useRef,useState}from"react";
import{createPortal}from"react-dom";
import{useTranslation}from"react-i18next";
import{TEACHER_PROFILES,type TeacherProfile}from"./teacherProfiles";
import{teacherProfileDisplay}from"./teacherProfileLocale";
import{characterLifeView,lifeBookLabels}from"../characters/lifeBookLocale";
import{useTeacherStore}from"../store/teacherStore";
import{TeacherAvatar}from"./TeacherAvatar";
import{completedTutorSessions}from"./teacherPracticeHistory";
import{previewTeacherVoiceRecorded,type PreviewStatus}from"./teacherVoicePreview";
import{transitionUI}from"../lib/motion";

/** Matches Android's 16-profile gallery, without creating chat sessions for audition. */
export function TeacherProfilePicker({onClose}:{onClose:()=>void}){
 const {t,i18n:locale}=useTranslation("teacher");const chinese=locale.resolvedLanguage==="zh-TW";
 const copy=(profile:TeacherProfile)=>teacherProfileDisplay(profile,locale.resolvedLanguage||"en");
 const active=useTeacherStore(s=>s.teacherProfile),targetLanguage=useTeacherStore(s=>s.targetLanguage),activeVoice=useTeacherStore(s=>s.voice),languageStyle=useTeacherStore(s=>s.languageStyle),accentStrength=useTeacherStore(s=>s.accentStrength),customAccent=useTeacherStore(s=>s.customAccent),speakingPace=useTeacherStore(s=>s.speakingPace);
 const select=useTeacherStore(s=>s.setTeacherProfile);
 const[detail,setDetail]=useState<TeacherProfile|null>(null);
 const lastViewed=useRef(active);
 const[preview,setPreview]=useState<PreviewStatus|null>(null);
 const galleryScroll=useRef<HTMLDivElement>(null),previewStop=useRef<null|(()=>void)>(null);
 const closeButton=useRef<HTMLButtonElement>(null),onCloseRef=useRef(onClose);
 onCloseRef.current=onClose;
 const cancelPreview=useCallback(()=>{previewStop.current?.();previewStop.current=null;setPreview(null)},[]);
 const goBack=useCallback(()=>{cancelPreview();transitionUI(()=>setDetail(null))},[cancelPreview]);
 useEffect(()=>{
  // Portal prevents route-transform animations from changing the fixed viewport origin.
  const oldOverflow=document.body.style.overflow,lastFocused=document.activeElement instanceof HTMLElement?document.activeElement:null;
  document.body.style.overflow="hidden";closeButton.current?.focus();
  const onKeyDown=(event:KeyboardEvent)=>{
   if(event.key==="Escape"){event.preventDefault();if(detail)goBack();else onCloseRef.current()}
  };
  document.addEventListener("keydown",onKeyDown);
  return()=>{document.body.style.overflow=oldOverflow;document.removeEventListener("keydown",onKeyDown);previewStop.current?.();if(lastFocused?.isConnected)lastFocused.focus()};
 },[detail,goBack]);
 useEffect(()=>{
  if(detail)return;
  galleryScroll.current?.querySelector<HTMLElement>('[data-teacher-id="'+lastViewed.current+'"]')?.scrollIntoView({block:"nearest",inline:"center",behavior:"auto"});
 },[detail]);
 function moveGallery(direction:number){
  const rail=galleryScroll.current,card=rail?.querySelector<HTMLElement>(".teacher-gallery-card");
  if(!rail||!card)return;
  const rtl=getComputedStyle(rail).direction==="rtl";
  rail.scrollBy({left:direction*(rtl?-1:1)*(card.offsetWidth+12),behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"});
 }
 function playPreview(){
  if(!detail)return;
  cancelPreview();
  previewStop.current=previewTeacherVoiceRecorded(detail,targetLanguage,setPreview,{voice:detail.id===active?activeVoice:detail.recommendedVoice,languageStyle,accentStrength,customAccent,speakingPace});
 }
 function choose(profile:TeacherProfile){cancelPreview();select(profile.id);onCloseRef.current()}
 return createPortal(<div className="teacher-picker-backdrop" role="presentation" onClick={()=>onCloseRef.current()}>
  <section className="teacher-picker teacher-gallery-dialog" role="dialog" aria-modal="true" aria-labelledby="teacher-picker-title" onClick={event=>event.stopPropagation()}>
   <header className="teacher-gallery-header">
    {detail&&<div className="teacher-detail-portrait" data-preview={preview?.state||"idle"} style={{viewTransitionName:"crew-teacher-"+detail.id}}><TeacherAvatar profile={detail}/></div>}
    <div className="teacher-gallery-heading">
    <span className="kicker">Koolo Teacher</span>
    <h2 id="teacher-picker-title">{detail?detail.name:t("picker.choose")}</h2>
    {detail?<p className="teacher-detail-type">{chinese?detail.title:copy(detail).title}</p>:<p className="meta">{t("picker.intro")}</p>}
   </div><button ref={closeButton} className="teacher-picker-close" onClick={()=>onCloseRef.current()} aria-label={t("picker.close")}>×</button></header>
   {!detail?<>
    <div className="teacher-gallery-scroll" ref={galleryScroll}>
     <div className="teacher-gallery-track">
      {TEACHER_PROFILES.map(profile=><button key={profile.id} data-teacher-id={profile.id} className={"teacher-profile-option teacher-gallery-card "+(profile.id===active?"active":"")} type="button" onClick={()=>{lastViewed.current=profile.id;cancelPreview();transitionUI(()=>setDetail(profile))}} aria-label={t("picker.view",{name:profile.name})}>
       <span className="crew-role-portrait" style={{viewTransitionName:"crew-teacher-"+profile.id}}><TeacherAvatar profile={profile} className="teacher-profile-image"/></span>
       <strong>{profile.name}</strong><span className="teacher-gallery-type">{chinese?profile.title:copy(profile).title}</span>
       <small className="teacher-gallery-tagline">{copy(profile).tagline}</small>
       {profile.id===active&&<span className="teacher-gallery-selected">{t("picker.current")}</span>}
      </button>)}
     </div>
    </div>
    <div className="teacher-gallery-navigation">
     <button type="button" onClick={()=>moveGallery(-1)} aria-label={t("board.flash.previous")}>‹</button>
     <button type="button" onClick={()=>moveGallery(1)} aria-label={t("board.flash.next")}>›</button>
    </div>
    <div className="teacher-gallery-footer"><p className="meta">{t("picker.footer")}</p></div>
   </>:<>
    <div className="teacher-detail-scroll" tabIndex={0}>
    {copy(detail).tagline!==copy(detail).title&&<p className="teacher-detail-tagline">「{copy(detail).tagline}」</p>}
    {copy(detail).description!==copy(detail).tagline&&<p>{copy(detail).description}</p>}
    <div className="teacher-detail-facts"><strong>{t("picker.bestFor")}</strong><ul className="teacher-detail-tags">{(copy(detail).bestFor||t("picker.categories."+detail.categoryId)).split(/[·・]/).map(tag=><li key={tag}>{tag.trim()}</li>)}</ul><div className="teacher-detail-voice"><strong>{t("picker.voice")}</strong><span>{chinese?detail.voiceLabel:t("picker.voiceSuggested")}</span></div></div>
    {(()=>{const bio=characterLifeView("teacher",detail.id,locale.language),labels=lifeBookLabels("teacher",locale.language);return bio?<details className="teacher-character-life">
     <summary>{labels.title}</summary>
     <p>{bio.summary}</p><strong>{labels.teaching}</strong><p>{bio.teaching}</p>
     <strong>{labels.moments}</strong><ul>{bio.moments.map((story,i)=><li key={i}>{story}</li>)}</ul>
     <small>{labels.note}</small>
    </details>:null})()}
    {completedTutorSessions(detail.id,targetLanguage)>0&&<p className="teacher-detail-history">{t("picker.history",{count:completedTutorSessions(detail.id,targetLanguage)})}</p>}
    </div>
    <footer className="teacher-detail-actions">
     {preview?.message&&<p className="teacher-preview-error" role="alert" tabIndex={0}>{preview.message}</p>}
     <button type="button" className="btn secondary" onClick={playPreview} disabled={preview?.state==="connecting"||preview?.state==="playing"}>{preview?.state==="connecting"?t("picker.connecting"):preview?.state==="playing"?t("picker.playing"):preview?.state==="error"?t("picker.previewError"):t("picker.preview")}</button>
     <button type="button" className="btn" onClick={()=>choose(detail)}>{detail.id===active?t("picker.continue",{name:detail.name}):t("picker.select",{name:detail.name})}</button>
     <button type="button" className="teacher-detail-back" onClick={goBack}>{t("picker.back")}</button>
    </footer>
   </>}
  </section>
 </div>,document.body);
}
