export function LessonSpeechButton({active,label,stopLabel,onClick,slowLabel,disabled=false}:{active:boolean;label:string;stopLabel:string;onClick:()=>void;slowLabel?:string;disabled?:boolean}){
 return <button type="button" className="btn secondary small crew-lesson-speech-button" aria-label={active?stopLabel:label} aria-pressed={active} disabled={disabled} title={active?stopLabel:label} onClick={onClick}>
  <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
   {active?<rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" stroke="none"/>:<><path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15 9a4 4 0 0 1 0 6m3-9a8 8 0 0 1 0 12"/></>}
  </svg>{slowLabel&&<span>{slowLabel}</span>}
 </button>;
}
