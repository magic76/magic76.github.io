import {useEffect,useLayoutEffect,useRef,useState,type PointerEvent} from "react";
import {createPortal} from "react-dom";
import {useLocation,useNavigate} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {Icon} from "../components/Icon";
import {QuickDialog} from "../components/QuickDialog";
import {useClientReady} from "../lib/useClientReady";
import {useTeacherStore} from "../store/teacherStore";
import {getTeacherProfile} from "./teacherProfiles";
import {TeacherAvatar} from "./TeacherAvatar";
import {regionBetween,selectedStudyText,studyTextImage,visibleStudyRegion,type Region} from "./studyRegionCapture";
import {STUDY_QUESTION_ROUTE,isStudyQuestionSource,stageStudyQuestion} from "./studyQuestionHandoff";
import "./studyRegionHelp.css";

type Point={x:number;y:number};
type Preview={file:File;text:string;url:string};

export function StudyRegionHelp(){
 const ready=useClientReady(),location=useLocation(),navigate=useNavigate();
 const {i18n}=useTranslation(),locale=i18n.resolvedLanguage||"en",zh=locale.startsWith("zh"),ja=locale.startsWith("ja");
 const copy=(tw:string,jp:string,en:string)=>zh?tw:ja?jp:en;
 const teacher=getTeacherProfile(useTeacherStore(s=>s.teacherProfile));
 const [selecting,setSelecting]=useState(false),[region,setRegion]=useState<Region|null>(null),[preview,setPreview]=useState<Preview|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const button=useRef<HTMLButtonElement>(null),cancelButton=useRef<HTMLButtonElement>(null),start=useRef<Point|null>(null),request=useRef(0);
 const root=()=>button.current?.closest<HTMLElement>("article.crew-topic-material,article.koolo-news-article");
 const label=copy("框選問老師","教材を選んで講師に質問","Select material to ask");
 useLayoutEffect(()=>{
  const top=location.state?.studyReturnScroll;
  if(!ready||typeof top!=="number"||!Number.isFinite(top)||top<0)return;
  window.scrollTo({top,behavior:"instant"});
  const frame=requestAnimationFrame(()=>window.scrollTo({top,behavior:"instant"}));
  return()=>cancelAnimationFrame(frame);
 },[ready,location.key,location.state?.studyReturnScroll]);
 useEffect(()=>()=>{request.current++},[]);
 useEffect(()=>{
  if(!selecting)return;
  const overflow=document.body.style.overflow;
  document.body.style.overflow="hidden";cancelButton.current?.focus();
  return()=>{document.body.style.overflow=overflow};
 },[selecting]);
 useEffect(()=>{const url=preview?.url;return()=>{if(url)URL.revokeObjectURL(url)}},[preview?.url]);
 function cancel(){request.current++;start.current=null;setSelecting(false);setRegion(null);setBusy(false);setError("");button.current?.focus()}
 function begin(){setError("");setRegion(null);setSelecting(true)}
 async function capture(selected:Region){
  const material=root();
  if(!material||busy)return;
  const version=++request.current;
  setBusy(true);setError("");
  try{
   const text=selectedStudyText(material,selected);
   if(!text)throw Error("empty-selection");
   const file=await studyTextImage(text);
   if(version!==request.current)return;
   setPreview({file,text,url:URL.createObjectURL(file)});setSelecting(false);setRegion(null);
  }catch(cause){
   if(version!==request.current)return;
   setError(cause instanceof Error&&cause.message==="selection-too-large"?copy("範圍太大，請縮小。","範囲を狭くしてください。","Select a smaller area."):copy("請框選可見的教材文字。","表示されている教材の文字を選んでください。","Select visible material text."));
  }finally{if(version===request.current)setBusy(false)}
 }
 function pointerDown(event:PointerEvent<HTMLDivElement>){
  if(busy||!event.isPrimary||event.button!==0)return;
  const point={x:event.clientX,y:event.clientY};
  start.current=point;setRegion(regionBetween(point,point));event.currentTarget.setPointerCapture(event.pointerId);
 }
 function pointerMove(event:PointerEvent<HTMLDivElement>){
  if(start.current&&event.isPrimary)setRegion(regionBetween(start.current,{x:event.clientX,y:event.clientY}));
 }
 function pointerUp(event:PointerEvent<HTMLDivElement>){
  if(!start.current||!event.isPrimary)return;
  const selected=regionBetween(start.current,{x:event.clientX,y:event.clientY});start.current=null;
  if(selected.right-selected.left<8||selected.bottom-selected.top<8){setRegion(null);return}
  setRegion(selected);void capture(selected);
 }
 function visibleSelection(){const material=root(),visible=material&&visibleStudyRegion(material);if(visible)void capture(visible)}
 function ask(){
  if(!preview)return;
  const id=stageStudyQuestion(preview.file,preview.text,location,window.scrollY);
  if(!id)return;
  setPreview(null);navigate(STUDY_QUESTION_ROUTE,{state:{studyPhotoId:id}});
 }
 if(!ready||!isStudyQuestionSource(location.pathname))return null;
 return <>
  <button ref={button} type="button" className="study-region-entry" data-study-region-ui aria-label={label} title={label} aria-haspopup="dialog" onClick={begin}>
   <TeacherAvatar profile={teacher} decorative/><span>{label}</span>
  </button>
  {selecting&&createPortal(<div className="study-region-overlay" role="dialog" aria-modal="true" aria-label={label} onKeyDown={event=>{if(event.key==="Escape"){event.preventDefault();cancel()}}}>
   <div className="study-region-drag" onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={pointerUp} onPointerCancel={()=>{start.current=null;setRegion(null)}}>
    {region&&<div className="study-region-selection" style={{left:region.left,top:region.top,width:region.right-region.left,height:region.bottom-region.top}}/>}
   </div>
   <div className="study-region-toolbar">
    <strong>{copy("框選看不懂的地方","わからない箇所を囲んでください","Drag over the part you don't understand")}</strong>
    <div><button type="button" className="btn secondary small" disabled={busy} onClick={visibleSelection}>{copy("選取可見文字","表示中の文字を選択","Use visible text")}</button><button ref={cancelButton} type="button" className="btn secondary small" onClick={cancel}>{copy("取消","キャンセル","Cancel")}</button></div>
    {busy&&<p role="status">{copy("處理中…","処理中…","Preparing…")}</p>}{error&&<p role="alert">{error}</p>}
   </div>
  </div>,document.body)}
  {preview&&<QuickDialog title={copy("確認教材附件","教材の添付を確認","Review material attachment")} onClose={()=>{setPreview(null);button.current?.focus()}}>
   <div className="study-region-preview">
    <p>{copy("已將選取的可見文字整理成圖片，不是原始畫面的截圖。確認後才交給老師。","選択した文字を画像にまとめました。元画面のスクリーンショットではありません。確認後に講師へ送ります。","Selected visible text is rendered into an image, not a screen screenshot. Confirm before sharing with the teacher.")}</p>
    <img src={preview.url} alt={copy("選取的教材文字圖片","選択した教材の文字画像","Selected material text image")}/>
    <details><summary>{copy("查看選取文字","選択した文字を確認","Review selected text")}</summary><pre>{preview.text}</pre></details>
    <button type="button" className="btn primary" onClick={ask}><Icon name="mic"/>{copy("開始語音問老師","音声で講師に質問","Ask teacher by voice")}</button>
    <button type="button" className="btn secondary" onClick={()=>{setPreview(null);begin()}}>{copy("重新框選","選び直す","Select again")}</button>
   </div>
  </QuickDialog>}
 </>;
}
