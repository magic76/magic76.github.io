import type {CanvasNode,CanvasScene} from "./friendCanvasProtocol.mjs";
import "./friendCanvas.css";

const colors:Record<string,string>={rose:"#D66E82",blue:"#5F93C9",mint:"#64A58E",gold:"#E2AD54",purple:"#987AC7",ink:"#42465B",white:"#FFFFFF"};
const backgrounds:Record<string,string>={paper:"#F8EFE1",sky:"#D6EAF4",night:"#303B60",garden:"#DCEBCF"};
function Part({node:n}:{node:CanvasNode}){
 const c=colors[n.color]||colors.ink;
 switch(n.kind){
  case "person":return <><circle cy="-14" r="11" fill="#F0C29A"/><path d="M-11 -16Q-12 -30 0 -27Q13 -26 11 -14L5 -20L-5 -18Z" fill="#514350"/><circle cx="-4" cy="-13" r="1.2" fill="#514350"/><circle cx="4" cy="-13" r="1.2" fill="#514350"/><path d="M-3 -7Q0 -4 3 -7" fill="none" stroke="#514350" strokeWidth="1.4"/><path d="M-9 -3L-17 17H17L9 -3Z" fill={c}/><path d="M-10 2L-23 10M10 2L23 10M-7 17L-9 27M7 17L9 27" fill="none" stroke="#514350" strokeWidth="4" strokeLinecap="round"/></>;
  case "cat":return <><path d="M-12 15Q-29 18 -25 -2" fill="none" stroke={c} strokeWidth="5" strokeLinecap="round"/><ellipse cx="-5" cy="12" rx="17" ry="12" fill={c}/><path d="M1 -6L2 -23L13 -14L24 -23L25 -5Z" fill={c}/><circle cx="13" cy="-3" r="14" fill={c}/><circle cx="8" cy="-4" r="1.7" fill="#3B3440"/><circle cx="19" cy="-4" r="1.7" fill="#3B3440"/><path d="M11 2L15 2L13 4Z" fill="#3B3440"/></>;
  case "house":return <><rect x="-21" y="-5" width="42" height="31" rx="2" fill="#EAD4AF"/><path d="M-29 -3L0 -28L29 -3Z" fill={c}/><rect x="-5" y="9" width="10" height="17" fill="#866C58"/><rect x="-17" y="1" width="9" height="10" fill="#8CB6CA"/><rect x="8" y="1" width="9" height="10" fill="#8CB6CA"/></>;
  case "tree":return <><rect x="-5" y="1" width="10" height="26" rx="2" fill="#99765B"/><circle cx="-11" cy="-5" r="16" fill={c}/><circle cx="11" cy="-5" r="16" fill={c}/><circle cy="-16" r="17" fill={c}/></>;
  case "car":return <><path d="M-26 5L-20 -8L-10 -17H13L23 -6L28 6V14H-28V6Z" fill={c}/><path d="M-14 -7L-7 -13H10L17 -7Z" fill="#DCEAF5"/><circle cx="-17" cy="14" r="7" fill="#42465B"/><circle cx="17" cy="14" r="7" fill="#42465B"/><circle cx="-17" cy="14" r="3" fill="#AAB3C3"/><circle cx="17" cy="14" r="3" fill="#AAB3C3"/></>;
  case "coffee":return <><ellipse cy="20" rx="24" ry="5" fill="#B5A08F"/><path d="M-17 -11H13V10Q13 21 -2 21Q-17 21 -17 10Z" fill={c}/><path d="M13 -7H19Q31 -7 27 5Q24 11 13 10" fill="none" stroke={c} strokeWidth="5"/><ellipse cx="-2" cy="-11" rx="15" ry="5" fill="#835D49"/><path d="M-8 -19Q-14 -24 -7 -28M4 -19Q-2 -24 5 -28" fill="none" stroke="#A99283" strokeWidth="2" strokeLinecap="round"/></>;
  case "cloud":return <g fill={c}><ellipse cy="7" rx="29" ry="13"/><circle cx="-12" cy="-2" r="15"/><circle cx="8" cy="-7" r="19"/><circle cx="23" cy="5" r="11"/></g>;
  case "sun":return <><g stroke={c} strokeWidth="3" strokeLinecap="round">{Array.from({length:8},(_,i)=><path key={i} d="M0 -21V-29" transform={"rotate("+i*45+")"}/>)}</g><circle r="16" fill={c}/></>;
  case "desk":return <><rect x="-27" y="-10" width="54" height="8" rx="2" fill={c}/><path d="M-22 -2V26M22 -2V26" stroke="#82664E" strokeWidth="5"/><rect x="-11" y="-27" width="23" height="15" rx="2" fill="#697B93"/><path d="M-15 -12H16" stroke="#A8B8C8" strokeWidth="3"/></>;
  case "book":return <><path d="M0 -19Q-15 -26 -26 -20V19Q-12 13 0 21Q12 13 26 19V-20Q15 -26 0 -19Z" fill={c}/><path d="M0 -18V20M-21 -10Q-12 -13 -5 -8M5 -8Q12 -13 21 -10M-21 -2Q-12 -5 -5 0M5 0Q12 -5 21 -2" fill="none" stroke="#FFF8E9" strokeWidth="2"/></>;
  case "heart":return <path d="M0 25L-23 3Q-39 -18 -16 -24Q-6 -26 0 -15Q6 -26 16 -24Q39 -18 23 3Z" fill={c}/>;
  case "star":return <path d="M0 -29L8 -9L29 -9L12 4L18 26L0 13L-18 26L-12 4L-29 -9L-8 -9Z" fill={c}/>;
  case "phone":return <><rect x="-15" y="-29" width="30" height="58" rx="5" fill={c}/><rect x="-11" y="-22" width="22" height="43" rx="2" fill="#DDEAF4"/><circle cy="25" r="1.5" fill="#DDEAF4"/></>;
  case "bag":return <><path d="M-10 -9V-17Q-10 -27 0 -27Q10 -27 10 -17V-9" stroke={c} strokeWidth="4" fill="none"/><rect x="-23" y="-10" width="46" height="38" rx="5" fill={c}/><path d="M-23 2H23" stroke="#FFF2DA" strokeWidth="2"/></>;
  case "circle":return <circle r="27" fill={c}/>;
  case "square":return <rect x="-27" y="-27" width="54" height="54" rx="4" fill={c}/>;
  case "line":return <path d="M-29 0H29" stroke={c} strokeWidth="4" strokeLinecap="round"/>;
  case "label":return <text fill={c} fontSize="12" textAnchor="middle" dominantBaseline="central" fontWeight="600">{n.text}</text>;
  default:return null;
 }
}
type CanvasViewProps={scene:CanvasScene;updates:number;english:boolean;received:number;rejected:number;connection:"pending"|"ready"|"unavailable";model:string;request:"idle"|"sent"|"failed";canTest:boolean;onTest:()=>void};
export function FriendCanvasView({scene,updates,english,received,rejected,connection,model,request,canTest,onTest}:CanvasViewProps){
 const name=english?"Live Canvas":"即時創意畫布";
 return <figure className="friend-canvas" aria-label={name}>
  <figcaption><strong>{name} · LAB</strong><button type="button" disabled={!canTest} onClick={onTest}>{english?"Test drawing":"測試繪圖"}</button></figcaption>
  <div className="friend-canvas-diagnostics" role="status">
   <span>{connection==="ready"?(english?"Tool ready":"工具已註冊"):connection==="unavailable"?(english?"Tool unavailable":"工具未註冊"):(english?"Connecting":"等待工具連線")}</span>
   <span>{english?"Calls / Draws / Rejected":"呼叫 / 更新 / 拒絕"} {received} / {updates} / {rejected}</span>
   {model&&<span>{model}</span>}
   {request!=="idle"&&<span>{request==="sent"?(english?"Request sent; waiting for model":"已送出，等待模型呼叫"):(english?"Send failed; retry when connected":"送出失敗，連線後重試")}</span>}
  </div>
  <svg viewBox="0 0 320 180" role="img" aria-label={scene.title||name}>
   <rect width="320" height="180" rx="10" fill={backgrounds[scene.background]||backgrounds.paper}/>
   {scene.nodes.length===0&&<text x="160" y="90" textAnchor="middle" fill="#616575" fontSize="12">{connection==="unavailable"?(english?"Drawing tool unavailable":"繪圖工具未啟用"):english?"Ask your friend to draw something!":"試試請朋友畫點什麼！"}</text>}
   {scene.nodes.map(n=><g key={n.id} transform={"translate("+n.x+" "+n.y+") rotate("+n.rotation+") scale("+n.size/60+")"}>
    <g className={"friend-canvas-motion-"+n.motion}><Part node={n}/></g>
   </g>)}
  </svg>
  {scene.title&&<small>{scene.title}</small>}
 </figure>;
}
