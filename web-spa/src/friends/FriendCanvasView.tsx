import { useEffect, useRef, useState } from 'react';
import { canvasReviewKey, type CanvasReviewJob } from './friendCanvasPlayback.mjs';
import type { CanvasAnimation, CanvasNode, CanvasScene } from './friendCanvasProtocol.mjs';
import { FriendCanvasIllustration } from './FriendCanvasIllustration';
import { FriendCanvasPerson } from './FriendCanvasPerson';
import { cameraTransform, nodeTransform, useFriendCanvasAnimation } from './useFriendCanvasAnimation';
import "./friendCanvas.css";

const colors:Record<string,string>={rose:"#D66E82",blue:"#5F93C9",mint:"#64A58E",gold:"#E2AD54",purple:"#987AC7",ink:"#42465B",white:"#FFFFFF"};
const backgrounds:Record<string,string>={paper:"#F8EFE1",sky:"#D6EAF4",night:"#303B60",garden:"#DCEBCF",rain:"#C1CDD8",coast:"#E9E5D1"};
function Part({node:n}:{node:CanvasNode}){
 const c=colors[n.color]||colors.ink;
 switch(n.kind){
  case "drawing": {
   const strokes=n.strokes ?? [];
   const duration=Math.min(280,900/strokes.length);
   return <g strokeLinecap="round" strokeLinejoin="round">
    {strokes.map((stroke,index)=><path key={index+':'+stroke.d} className="friend-canvas-stroke"
      d={stroke.d} pathLength={1} stroke={stroke.color ? colors[stroke.color] : c}
      strokeWidth={stroke.width ?? 2} fill={stroke.fill ? colors[stroke.fill] : 'none'}
      style={{animationDuration:duration+'ms',animationDelay:index*duration+'ms'}} />)}
   </g>;
  }
  case "person":return <FriendCanvasPerson node={n} color={c} />;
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
  default:return <FriendCanvasIllustration kind={n.kind} color={c} />;
 }
}
// Export the actual rendered SVG at its stable final geometry. CSS transforms are
// converted to SVG attributes so the isolated image does not depend on page CSS.
async function captureCanvas(svg: SVGSVGElement, scene: CanvasScene) {
  const clone = svg.cloneNode(true) as SVGSVGElement;
  clone.setAttribute('width', '768');
  clone.setAttribute('height', '432');
  clone.setAttribute('font-family', 'sans-serif');
  const camera = clone.querySelector('[data-canvas-camera]');
  camera?.removeAttribute('style');
  if (scene.camera) camera?.setAttribute('transform', 'translate(160 90) scale('+scene.camera.zoom+') translate('+(-scene.camera.x)+' '+(-scene.camera.y)+')');
  const elements = clone.querySelectorAll('[data-canvas-node]');
  scene.nodes.forEach((node, index) => {
    const element = elements[index];
    if (!element) return;
    element.removeAttribute('style');
    element.setAttribute('transform', 'translate('+node.x+' '+node.y+') rotate('+node.rotation+') scale('+(node.size/60)+')');
    element.setAttribute('opacity', String(node.opacity ?? 1));
  });
  const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(clone)], {type:'image/svg+xml;charset=utf-8'}));
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = 768;
    canvas.height = 432;
    const context = canvas.getContext('2d');
    if (!context) return null;
    context.drawImage(image,0,0,canvas.width,canvas.height);
    const data = canvas.toDataURL('image/jpeg',.82);
    return data.startsWith('data:image/jpeg;base64,') && data.length <= 350_000 ? {data:data.split(',')[1],mimeType:'image/jpeg'} : null;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function CafeBackdrop(){
 return <g aria-hidden="true">
  <rect width="320" height="106" fill="#F3E4D0"/>
  <rect x="0" y="89" width="320" height="17" fill="#D8B99A"/>
  <rect x="17" y="14" width="78" height="65" rx="5" fill="#8CAFA9" stroke="#A17C60" strokeWidth="4"/>
  <path d="M56 16V77M19 47H93" stroke="#FFF1DD" strokeWidth="3"/>
  <path d="M22 69L42 49 58 63 72 48 91 68V77H22Z" fill="#70958A" opacity=".7"/>
  <rect x="218" y="14" width="88" height="67" rx="4" fill="#344B49" stroke="#A17C60" strokeWidth="4"/>
  <g fill="#FFF2DB" fontFamily="sans-serif" textAnchor="middle">
   <text x="262" y="30" fontSize="10" fontWeight="bold">MENU</text>
   <text x="262" y="44" fontSize="8">Coffee · Latte · Tea</text>
   <text x="262" y="58" fontSize="8">Cake · Sandwich</text>
   <path d="M232 66H292" stroke="#D2AE80" strokeWidth="1"/>
  </g>
  <path d="M160 0V13" stroke="#B59576" strokeWidth="2"/>
  <path d="M147 23Q148 10 160 10Q172 10 173 23Z" fill="#D6A263"/>
  <rect y="106" width="320" height="74" fill="#E8C7A1"/>
  <rect y="106" width="320" height="7" fill="#B88A65"/>
  <path d="M0 172H320M0 177H320" stroke="#C9A17B" strokeWidth="1"/>
 </g>;
}
type CanvasViewProps = {
  theater: boolean;
  scene: CanvasScene;
  animations: readonly CanvasAnimation[];
  updates: number;
  english: boolean;
  received: number;
  rejected: number;
  connection: 'pending' | 'ready' | 'unavailable';
  model: string;
  lastRejection: string;
  request: 'idle' | 'sent' | 'failed';
  canTest: boolean;
  onTest: () => void;
  onSequenceTest: () => void;
  canInspire: boolean;
  onInspiration: (value:string)=>boolean;
  reviewJob: CanvasReviewJob|null;
  reviewReady: boolean;
  reviewStatus: string;
  onReview: (job:CanvasReviewJob,image:unknown)=>void;
};

export function FriendCanvasView({
  theater, scene, animations, updates, english, received, rejected, connection, model, lastRejection, request, canTest, onTest, onSequenceTest,
  reviewJob, reviewReady, reviewStatus, onReview, canInspire, onInspiration,
}: CanvasViewProps) {
  const ref = useRef<SVGSVGElement>(null);
  useFriendCanvasAnimation(ref, scene, animations);
  const reviewCallback = useRef(onReview);
  reviewCallback.current = onReview;
  useEffect(() => {
    if (!reviewJob || !reviewReady || canvasReviewKey(scene) !== reviewJob.key) return;
    let active = true;
    const timer = window.setTimeout(() => {
      if (!ref.current || document.hidden || Date.now() > reviewJob.settleAt + 15_000) {
        reviewCallback.current(reviewJob,null);
        return;
      }
      void captureCanvas(ref.current,scene).then(image => {
        if (active && !document.hidden && Date.now() <= reviewJob.settleAt + 15_000) reviewCallback.current(reviewJob,image);
      }).catch(() => {
        if (active) reviewCallback.current(reviewJob,null);
      });
    },Math.max(0,reviewJob.settleAt-Date.now()));
    return () => {active=false;window.clearTimeout(timer);};
  },[reviewJob,reviewReady,scene]);
  const name = theater ? (english ? 'AI Live Theater · Cafe' : 'AI 互動劇場 · 咖啡廳') : (english ? 'Live Canvas' : '即時創意畫布');
  const [draftUnavailable,setDraftUnavailable] = useState(false);
  const inspirations = theater ? (english ? [{label:'Order a latte',prompt:"I'd like a latte."},{label:'Add cake',prompt:'Could I also have a cake?'},{label:'Change order',prompt:'Actually, could I have tea instead?'}] : [{label:'點杯拿鐵',prompt:"I'd like a latte."},{label:'加點蛋糕',prompt:'Could I also have a cake?'},{label:'更換餐點',prompt:'Actually, could I have tea instead?'}]) : english
    ? [{label:'Orange cat',prompt:'Draw an orange cat.'},{label:'Forest cabin',prompt:'Draw a little cabin in the forest.'},{label:'Starry sky',prompt:'Draw a starry night sky.'}]
    : [{label:'橘貓',prompt:'畫一隻橘貓。'},{label:'森林小屋',prompt:'畫一間森林小屋。'},{label:'星空',prompt:'畫一片星空。'}];
  const connectionLabel = connection === 'ready' ? (english ? 'Tool ready' : '工具已註冊')
    : connection === 'unavailable' ? (english ? 'Tool unavailable' : '工具未註冊')
      : (english ? 'Connecting' : '等待工具連線');
  const requestLabel = request === 'sent' ? (english ? 'Waiting for the model' : '等待模型呼叫')
    : request === 'failed' ? (english ? 'Send failed. Try again.' : '送出失敗，請重試') : '';

  return <figure className={theater?"friend-canvas friend-canvas-theater":"friend-canvas"} aria-label={name}>
    <figcaption>
      <strong>{scene.title || name}</strong>

    </figcaption>
    <div className="friend-canvas-stage">
    <svg ref={ref} viewBox="0 0 320 180" role="img" aria-label={scene.title || name}>
      <rect width="320" height="180" fill={backgrounds[scene.background] || backgrounds.paper} />
      {theater && <CafeBackdrop/>}
      <g data-canvas-camera="" className="friend-canvas-position" style={{ transform: cameraTransform(scene.camera) }}>
        {scene.nodes.map(node => <g key={node.id} data-canvas-node={node.id} className="friend-canvas-position"
          style={{ transform: nodeTransform(node), opacity: node.opacity ?? 1 }}>
          <g className="friend-canvas-accent">
            <g className={'friend-canvas-motion-' + node.motion}><Part node={node} /></g>
          </g>
        </g>)}
      </g>
    </svg>
    {(scene.nodes.length === 0 || theater && scene.nodes.length === 1) && <section className="friend-canvas-first-stroke" aria-label={theater?(english?'Order ideas':'點餐靈感'):(english?'Drawing ideas':'繪畫靈感')}>
      <strong>{theater?(english?'What would you like?':'今天想點什麼？'):(english?'What shall we draw today?':'今天想畫什麼？')}</strong>
      <div className="friend-canvas-inspirations">
        {inspirations.map(({label,prompt})=><button key={label} type="button" disabled={!canInspire} onClick={()=>setDraftUnavailable(!onInspiration(prompt))}>{label}</button>)}
      </div>
      <p role="status">{canInspire&&!draftUnavailable
        ? (english?'Choose an idea to edit and send, or say it aloud.':'選個靈感，編輯後送出，也可以直接說。')
        : connection==='unavailable'?connectionLabel:theater?(english?'When ready, say: “I would like a latte.”':'準備好後，可以直接說：「I would like a latte.」'):(english?'When ready, say: “Draw an orange cat.”':'準備好後，可以直接說：「畫一隻橘貓。」')}</p>
    </section>}
    </div>
    <div className="friend-canvas-status">
      <details>
        <summary>{english ? 'Diagnostics' : '診斷資訊'}</summary>
        <div className="friend-canvas-diagnostics" role="status">
          <span>{connectionLabel}</span>
          <span>{english ? 'Calls / Updates / Rejected' : '呼叫 / 更新 / 拒絕'} {received} / {updates} / {rejected}</span>
          {model && <span>{model}</span>}
          {reviewStatus && <span>{reviewStatus}</span>}
          {lastRejection && <span>{english ? "Last rejection" : "最近拒絕"} · {lastRejection}</span>}
        </div>
      <div className="friend-canvas-actions">
        <button type="button" disabled={!canTest} onClick={onTest}>{theater?(english?'Test order':'測試點餐'):(english ? 'Test drawing' : '測試繪圖')}</button>
        <button type="button" disabled={!canTest} onClick={onSequenceTest}>{theater?(english?'Test reaction':'測試表情'):(english ? 'Test sequence' : '測試動畫序列')}</button>
      </div>
      </details>
      {requestLabel && <span role="status">{requestLabel}</span>}
    </div>
  </figure>;
}
