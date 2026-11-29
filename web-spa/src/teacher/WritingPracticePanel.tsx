import {useId,useState} from "react";
import type {WritingPractice} from "./writingPractice";
import "./writingPractice.css";

export function WritingPracticePanel({practice,locale}:{practice:WritingPractice;locale:string}){
 const zh=locale.startsWith("zh"),draftId=useId();
 const [draft,setDraft]=useState("");
 const [checked,setChecked]=useState<number[]>([]);
 const hasDraft=Boolean(draft.trim());
 return <div className="crew-writing-practice">
  <details>
   <summary>{zh?"改寫前後對照與解析":"Before / after revision and explanation"}</summary>
   <div className="crew-writing-comparison">
    <div><strong>{zh?"改寫前":"Before"}</strong><p className="crew-topic-example" lang="en">{practice.before}</p></div>
    <div><strong>{zh?"改寫後":"After"}</strong><p className="crew-topic-example" lang="en">{practice.after}</p></div>
   </div>
   <p>{zh?practice.whyZh:practice.whyEn}</p>
  </details>
  <label className="crew-writing-label" htmlFor={draftId}>{zh?"寫下你的英文草稿":"Write your English draft"}</label>
  <textarea id={draftId} lang="en" value={draft} maxLength={6000} rows={5} spellCheck autoComplete="off"
   placeholder={zh?"在這裡練習寫英文…":"Practice writing in English here…"}
   onChange={event=>{setDraft(event.target.value);setChecked([])}}/>
  <p className="meta">{zh?"草稿只保留在當前頁面；離開或重新整理會清除。不傳送給 AI，不自動評分。":"Your draft stays on this page and is cleared when you leave or reload. It is not sent to AI or automatically graded."}</p>
  <fieldset disabled={!hasDraft} className="crew-writing-checklist">
   <legend>{zh?"自我檢查":"Self-check"}</legend>
   {practice.checks.map(([zhText,enText],index)=><label key={index}><input type="checkbox" checked={checked.includes(index)} onChange={event=>{
    const value=event.target.checked;setChecked(current=>value?[...new Set([...current,index])]:current.filter(item=>item!==index));
   }}/><span>{zh?zhText:enText}</span></label>)}
  </fieldset>
  <p role="status" className="meta">{hasDraft?(zh?"已自行檢查":"Self-checked")+" "+checked.length+" / "+practice.checks.length:(zh?"先完成草稿，再逐項自行確認。":"Write your draft first, then check each item yourself.")}</p>
  <p className="meta">{zh?"勾選代表你已自行確認，不是寫作分數；編輯草稿後需重新檢查。":"Checks reflect your own review, not a writing score. Editing the draft resets the checklist."}</p>
 </div>;
}
