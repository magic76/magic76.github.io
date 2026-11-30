/** A manual reading/practice bookmark, deliberately separate from quiz history and grades. */
export type ManualStudyFilterValue="all"|"pending"|"done";
export type ManualStudyState={version:1;marked:string[];filter:ManualStudyFilterValue;view:string};
export function emptyManualStudyState():ManualStudyState{return {version:1,marked:[],filter:"pending",view:""}}
export function decodeManualStudyState(raw:string|null):ManualStudyState{
 if(raw===null)return emptyManualStudyState();
 const state=JSON.parse(raw) as ManualStudyState;
 if(!state||state.version!==1||!Array.isArray(state.marked)||state.marked.some(id=>typeof id!=="string"||!id.length||id.length>200)||!["all","pending","done"].includes(state.filter)||typeof state.view!=="string"||state.view.length>80)throw Error("Invalid manual study marks");
 return {...state,marked:[...new Set(state.marked)]};
}
export function setManualStudyMark(state:ManualStudyState,id:string,checked:boolean):ManualStudyState{
 if(!id||id.length>200)return state;
 return {...state,marked:checked?[...new Set([...state.marked,id])]:state.marked.filter(value=>value!==id)};
}
export function manualStudyVisible(state:ManualStudyState,id:string){return state.filter==="all"||(state.filter==="done")===state.marked.includes(id)}
export function manualStudyStorageKey(scope:string){return "koolo_manual_study_v1:"+scope}
