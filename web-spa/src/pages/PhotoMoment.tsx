import {Link} from "react-router-dom";
import {TARGET_LANGUAGES} from "../teacher/targetLanguages";
import type {PagePhoto} from "./photoNoteMedia";
import latte from "../../../assets/guides/learn-scene-coffee.webp";
import "./photoMoment.css";

// Learning material follows the target, independently of the interface language.
const order:Record<typeof TARGET_LANGUAGES[number]["code"],string>={
 en:"Could I have a small latte, please?",ja:"カフェラテを一つください。",ko:"카페라테 한 잔 주세요.",
 es:"Un café con leche, por favor.",fr:"Un café au lait, s’il vous plaît.",de:"Einen Milchkaffee, bitte.",
 it:"Un caffè latte, per favore.",vi:"Cho mình một ly latte nhé.",th:"ขอลาเต้หนึ่งแก้ว",
 zh:"請給我一杯拿鐵。",pt:"Um café com leite, por favor.",id:"Satu latte, ya."
};

export function PhotoMoment({target,hint,photo}:{target:string;hint:string;photo?:PagePhoto}){
 const code=TARGET_LANGUAGES.find(lang=>lang.value===target||lang.code===target)?.code??"en";
 const path=photo?"/notes":code==="en"?"/teacher/scenarios/cafe-order?mode=show":null;
 const taken=photo?new Date(Number(photo.id.split(":")[2])):null;
 const content=<>
  <img width="96" height="82" decoding="async" src={photo?.preview??latte} alt=""/>
  <span>{photo?<>{taken&&Number.isFinite(taken.getTime())&&<small><time dateTime={taken.toISOString()}>{taken.toLocaleDateString()}</time></small>}<strong>{hint}</strong></>
   :<><small>{hint}</small><strong lang={code} dir="auto">{order[code]}</strong></>}</span>
 </>;
 return path?<Link className="photo-moment" to={path} state={photo?{previewPhotoId:photo.id}:undefined}>
  {content}<span aria-hidden="true">›</span>
 </Link>:<div className="photo-moment">{content}</div>;
}
