import {useEffect,useRef,useState} from "react";
import {useTranslation} from "react-i18next";
import {normalizeUiLocale,type UiLocale} from "../i18n/localeCatalog";

const copy:Record<UiLocale,string>={
 "zh-TW":"有看不懂的教材？拍一張給老師。",
 "zh-CN":"有看不懂的教材？拍一张给老师。",
 en:"Stuck on your study material? Take a photo for your teacher.",
 ja:"教材がわからない？写真を撮って先生に見せよう。",
 es:"¿No entiendes el material? Envíale una foto al profesor.",
 "pt-BR":"Não entendeu o material? Tire uma foto para o professor.",
 id:"Bingung dengan materi? Foto dan tunjukkan ke guru.",
 ko:"교재가 어려운가요? 사진을 찍어 선생님께 보여 주세요.",
 fr:"Un support difficile ? Prenez-le en photo pour le professeur.",
 de:"Lernstoff unklar? Mach ein Foto für deine Lehrkraft.",
 vi:"Chưa hiểu tài liệu? Chụp ảnh gửi cho giáo viên nhé.",
 th:"ไม่เข้าใจเนื้อหาใช่ไหม? ถ่ายรูปให้ครูดูได้เลย"
};
const CAMERA_TIP_KEY="crew_teacher_camera_tip_seen_v1";
export function claimCameraTip(storage:Pick<Storage,"getItem"|"setItem">):boolean{
 try{
  if(storage.getItem(CAMERA_TIP_KEY)!==null)return false;
  storage.setItem(CAMERA_TIP_KEY,"1");
  return true;
 }catch{return false}
}

/** Device-only, passive guidance; never opens a camera or submits a turn. */
export function TeacherCameraTip({eligible}:{eligible:boolean}){
 const {i18n}=useTranslation();
 const checked=useRef(false),tip=useRef<HTMLSpanElement>(null);
 const [visible,setVisible]=useState(false);
 useEffect(()=>{
  if(!eligible){setVisible(false);return}
  if(checked.current)return;
  checked.current=true;
  try{if(claimCameraTip(window.localStorage))setVisible(true)}catch{/* Blocked storage: no repeated prompt. */}
 },[eligible]);
 useEffect(()=>{
  if(!visible||!eligible)return;
  const stage=tip.current?.closest(".teacher-live-stage");
  const dismiss=()=>setVisible(false);
  const onAction=(event:Event)=>{
   if(event.target instanceof Element&&event.target.closest(".teacher-image-dock-button,.call-composer-switch,.friend-phone-keyboard,[data-primary-action],.friend-call-mode,textarea"))dismiss();
  };
  const timer=window.setTimeout(dismiss,4000);
  stage?.addEventListener("pointerdown",onAction,true);
  stage?.addEventListener("click",onAction,true);
  return()=>{window.clearTimeout(timer);stage?.removeEventListener("pointerdown",onAction,true);stage?.removeEventListener("click",onAction,true)};
 },[visible,eligible]);
 return visible&&eligible?<span ref={tip} className="teacher-camera-tip" role="status">{copy[normalizeUiLocale(i18n.resolvedLanguage||i18n.language)||"en"]}</span>:null;
}
