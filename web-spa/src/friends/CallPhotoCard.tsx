import {useRef,useState} from "react";
import {useTranslation} from "react-i18next";
import type {ReturnTypeOfLive} from "../live/types";
import "./callPhotoCard.css";

type PhotoSession=Pick<ReturnTypeOfLive,"state"|"lastImage"|"captionMedia"|"captionTurns">;

export function CallPhotoCard({live,sentNote}:{live:PhotoSession;sentNote:string}){
 // The successful opening handoff mounts a new instance. Match by object
 // identity so even a later upload of the same file loses the original note.
 const [openingImage]=useState(()=>sentNote?live.lastImage:null);
 if(live.state!=="listening"&&live.state!=="speaking")return null;
 let src=live.captionMedia.photo||live.lastImage?.preview;
 for(let i=live.captionTurns.length-1;!src&&i>=0;i--)src=live.captionTurns[i].photo;
 if(!src)return null;
 const note=openingImage&&openingImage===live.lastImage&&openingImage.preview===src?sentNote:"";
 return <PhotoFrame src={src} note={note}/>;
}

function PhotoFrame({src,note}:{src:string;note:string}){
 const {t}=useTranslation("lesson");
 const dialog=useRef<HTMLDialogElement>(null);
 const alt=t("live.tools.latestAlt");
 return <>
  <button type="button" className="call-photo-card" key={src} aria-haspopup="dialog"
   aria-label={t("textbook.camera.zoomIn")+" "+alt} onClick={()=>dialog.current?.showModal()}>
   <img src={src} alt=""/>
   {note&&<span dir="auto">{note}</span>}
  </button>
  <dialog ref={dialog} className="call-photo-dialog" aria-label={alt} onClick={()=>dialog.current?.close()}>
   <button type="button" aria-label={t("common:language.close")}>×</button>
   <img src={src} alt={alt}/>
   {note&&<p dir="auto">{note}</p>}
  </dialog>
 </>;
}
