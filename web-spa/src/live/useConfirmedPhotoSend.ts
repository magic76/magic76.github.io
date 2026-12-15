import {useEffect,useRef,useState,type Dispatch,type SetStateAction} from "react";
import type {ReturnTypeOfLive} from "./types";
import {canSendHomePhoto} from "../pages/homePhotoHandoff";

/** A confirmed source attachment is delivered once, on the ordinary Live socket. */
export function useConfirmedPhotoSend(file:File|null,setFile:Dispatch<SetStateAction<File|null>>,confirmed:boolean,live:ReturnTypeOfLive,prompt:string){
 const [failed,setFailed]=useState(false);
 const sending=useRef(false);
 const ready=canSendHomePhoto(live);
 const send=live.sendImageFile;
 useEffect(()=>{
  if(!file||!confirmed||!ready||failed||sending.current)return;
  sending.current=true;
  void send(file,prompt).then(ok=>{if(ok)setFile(current=>current===file?null:current);else setFailed(true)}).catch(()=>setFailed(true)).finally(()=>{sending.current=false});
 },[file,confirmed,ready,failed,send,prompt,setFile]);
 return {failed,setFailed,ready};
}
