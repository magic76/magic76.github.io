import type {DuckAction} from "../components/KooloDuckBuddy";
import {useDuckOutfit} from "./duckWardrobe";

export type {DuckAction};

// The reading tutor uses the very same offline-rendered Godot poses and outfit
// preference as the learning shelf. No sprite manifest or embedded stage.
export function PictureEnglishDuckBuddy({action,actionNonce,message,locale,onPoke}:{
 action:DuckAction;actionNonce:number;message:string;locale:string;onPoke:()=>void
}){
 const [outfit]=useDuckOutfit();
 const pose=action==="celebrate"||action==="aha"||action==="dance"?"celebrate":
  action==="think"||action==="sleep"||action==="shrug"?"think":"point";
 const label=locale.startsWith("ja")?"Kooloアヒル先生とやりとり":locale.startsWith("ko")?"Koolo 오리 선생님과 상호작용":locale.startsWith("zh")?"與 Koolo 鴨助教互動":"Interact with Koolo Duck tutor";
 return <aside className="picture-english-duck-buddy" aria-live="polite">
  <button type="button" className="picture-english-duck-avatar" onClick={onPoke} aria-label={label}>
   <img key={outfit+":"+pose+":"+actionNonce} src={`/images/duck-learn/${outfit}-${pose}.webp`} width={72} height={72} alt="" decoding="async"/>
  </button>
  <div className="picture-english-duck-bubble"><p>{message}</p></div>
 </aside>;
}
