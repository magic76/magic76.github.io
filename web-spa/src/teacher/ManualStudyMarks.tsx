import {trackUsageEvent} from "../analytics/usage";
import {useEffect,useRef,useState} from "react";
import {decodeManualStudyState,emptyManualStudyState,manualStudyStorageKey,manualStudyVisible,setManualStudyMark,type ManualStudyFilterValue,type ManualStudyState} from "./manualStudyState";
import "./manualStudyMarks.css";

export function useManualStudyMarks(scope:string,readId?:string|null){
 const key=manualStudyStorageKey(scope),[state,setState]=useState(emptyManualStudyState),[ready,setReady]=useState(false),[available,setAvailable]=useState(true);
 const current=useRef(state),storageOK=useRef(true);
 useEffect(()=>{
  function sync(open=false){try{const raw=localStorage.getItem(key);let next=decodeManualStudyState(raw);if(raw===null&&readId!==undefined)next={...next,filter:"all"};if(open&&readId&&!next.marked.includes(readId)){next=setManualStudyMark(next,readId,true);localStorage.setItem(key,JSON.stringify(next))}current.current=next;setState(next);storageOK.current=true;setAvailable(true)}catch{storageOK.current=false;setAvailable(false)}setReady(true)}
  function changed(event:StorageEvent){if(event.key===key||event.key===null)sync()}
  sync(true);window.addEventListener("storage",changed);return()=>window.removeEventListener("storage",changed)
 },[key,readId]);
 function update(change:(old:ManualStudyState)=>ManualStudyState){
  if(!ready)return;
  let next=change(current.current);
  if(storageOK.current){try{next=change(decodeManualStudyState(localStorage.getItem(key)));localStorage.setItem(key,JSON.stringify(next))}catch{storageOK.current=false;setAvailable(false)}}
  current.current=next;setState(next);
 }
 return {ready,available,reading:readId!==undefined,filter:state.filter,view:state.view,isMarked:(id:string)=>state.marked.includes(id),visible:(id:string)=>!ready||manualStudyVisible(state,id),
  mark:(id:string,checked:boolean)=>{if(!ready)return;const wasMarked=current.current.marked.includes(id);update(old=>setManualStudyMark(old,id,checked));if(checked&&!wasMarked&&current.current.marked.includes(id))trackUsageEvent("self_study_marked")},
  setFilter:(filter:ManualStudyFilterValue)=>update(old=>({...old,filter})),
  setView:(view:string)=>update(old=>({...old,view})),
  clear:()=>update(old=>({...old,marked:[]}))};
}
type Marks=ReturnType<typeof useManualStudyMarks>;
function copy(locale:string,reading=false){
 if(reading)return locale.startsWith("zh")?{all:"全部",pending:"未讀",done:"已瀏覽",mark:"標記已瀏覽",unmark:"已瀏覽",filter:"教材篩選",storage:"目前無法保存閱讀紀錄。"}:locale.startsWith("ja")?{all:"すべて",pending:"未読",done:"閲覧済み",mark:"閲覧済みにする",unmark:"閲覧済み",filter:"教材の絞り込み",storage:"閲覧履歴を保存できません。"}:{all:"All",pending:"Unread",done:"Viewed",mark:"Mark viewed",unmark:"Viewed",filter:"Material filter",storage:"Reading history cannot be saved."};
 return locale.startsWith("zh")?{all:"全部",pending:"未完成",done:"已完成",mark:"標記完成",unmark:"已完成（可取消）",filter:"教材篩選",storage:"目前無法保存標記，重新載入後可能遺失。"}:
 locale.startsWith("ja")?{all:"すべて",pending:"未完了",done:"完了",mark:"完了にする",unmark:"完了（取り消し可）",filter:"教材の絞り込み",storage:"保存できないため、再読み込みでマークが失われる場合があります。"}:
 {all:"All",pending:"To do",done:"Completed",mark:"Mark complete",unmark:"Completed (undo)",filter:"Material filter",storage:"Marks cannot be saved and may be lost on reload."};
}
export function ManualStudyFilter({marks,locale}:{marks:Marks;locale:string}){
 const labels=copy(locale,marks.reading);
 if(!marks.ready)return null;
 return <div className="crew-manual-filter"><div role="group" aria-label={labels.filter}>{(["all","pending","done"] as const).map(value=><button key={value} type="button" aria-pressed={marks.filter===value} onClick={()=>marks.setFilter(value)}>{labels[value]}</button>)}</div>{!marks.available&&<p role="status" className="meta">{labels.storage}</p>}</div>;
}
export function ManualStudyMark({marks,id,locale}:{marks:Marks;id:string;locale:string}){
 const labels=copy(locale,marks.reading);
 if(!marks.ready)return null;
 return <div className="crew-manual-mark"><label><input type="checkbox" checked={marks.isMarked(id)} onChange={event=>marks.mark(id,event.target.checked)}/><span>{marks.isMarked(id)?labels.unmark:labels.mark}</span></label>{!marks.available&&<small role="status">{labels.storage}</small>}</div>;
}
export function ManualStudyStatus({marks,id,locale}:{marks:Marks;id:string;locale:string}){
 return marks.ready?(marks.isMarked(id)?<small className="crew-manual-status">✓ {copy(locale,marks.reading).done}</small>:marks.reading?<small>{copy(locale,true).pending}</small>:null):null;
}
