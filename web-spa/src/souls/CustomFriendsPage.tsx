import {useCallback,useEffect,useState,type ChangeEvent,type FormEvent} from "react";
import {Link,useNavigate} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {validVoiceId} from "../live/characterVoicePolicy.mjs";
import {centeredPortrait,cropPortrait,CustomPortraitCrop,loadPortrait} from "./CustomPortraitCrop";
import {CustomFriendVoicePicker} from "./CustomFriendVoicePicker";
import {trackUsageEvent} from "../analytics/usage";
import {CUSTOM_FRIEND_KIND,list,save,update,remove,pid,trim,type Photo,type Soul,type SoulHistoryEntry} from "./soulData";
import "./souls.css";
import "./customFriends.css";

const QUICK_SETTINGS=[
 {zh:"關係",en:"Relationship",choices:[["好朋友","Close friend"],["知己","Confidant"],["戀人（虛構）","Fictional partner"],["死對頭","Rival"],["辯論對手","Debate partner"]]},
 {zh:"個性",en:"Personality",choices:[["溫柔","Gentle"],["幽默","Funny"],["毒舌","Sarcastic"],["理性","Analytical"],["活潑","Lively"]]},
 {zh:"說話風格",en:"Speaking style",choices:[["簡短","Concise"],["直接","Direct"],["細膩","Thoughtful"],["愛開玩笑","Playful"]]}
] as const;
type Draft={id?:string;name:string;description:string;voice:string;photo?:Photo;portraitSource?:string;portraitAdjusted?:boolean;frame?:typeof centeredPortrait;remember:boolean};
const empty=():Draft=>({name:"",description:"",voice:"Kore",remember:true});
const validPhoto=(value:unknown):value is string=>typeof value==="string"&&value.length<=1000000&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(value);
function importedRole(value:unknown):Soul{
 if(!value||typeof value!=="object")throw Error("format");
 const v=value as Partial<Soul>;
 if(v.kind!==CUSTOM_FRIEND_KIND||typeof v.name!=="string"||!trim(v.name,40)||typeof v.description!=="string")throw Error("format");
 const photos:Photo[]=Array.isArray(v.photos)&&validPhoto(v.photos[0]?.image)?[{image:v.photos[0].image,hash:"",color:[]}]:[];
 const notes=Array.isArray(v.notes)?v.notes.slice(-30).filter(n=>n&&typeof n.text==="string"&&trim(n.text)).map(n=>({id:pid(),text:trim(n.text),source:"manual" as const})):[];
 const history:SoulHistoryEntry[]=Array.isArray(v.history)?v.history.slice(-80).filter(row=>row&&typeof row==="object").map(row=>({id:pid(),input:typeof row.input==="string"?row.input.slice(0,2000):undefined,output:typeof row.output==="string"?row.output.slice(0,2000):undefined,photo:validPhoto(row.photo)?row.photo:undefined})).filter(row=>row.photo||row.input&&row.output):[];
 let imageCount=0;
 const now=Date.now();
 return {id:pid(),name:trim(v.name,40),description:trim(v.description,500),kind:CUSTOM_FRIEND_KIND,subjectType:"person",personality:"witty",voice:validVoiceId(v.voice)?v.voice:"Kore",photos,notes,history:history.reverse().filter(row=>!row.photo||++imageCount<=5).reverse(),remember:v.remember===true,createdAt:now,lastSeenAt:now};
}
export default function CustomFriendsPage(){
 const {i18n}=useTranslation();
 const en=i18n.language!=="zh-TW"&&i18n.language!=="zh-CN";
 const t=(zh:string,english:string)=>en?english:zh;
 const navigate=useNavigate();
 const [items,setItems]=useState<Soul[]>([]),[draft,setDraft]=useState<Draft|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(false),[pendingDelete,setPendingDelete]=useState<string|null>(null);
 const refresh=useCallback(async()=>{try{setItems((await list()).filter(s=>s.kind===CUSTOM_FRIEND_KIND))}catch{setError(true)}},[]);
 useEffect(()=>{trackUsageEvent("souls_open");void refresh()},[refresh]);
 async function pick(event:ChangeEvent<HTMLInputElement>){
  const file=event.target.files?.[0];event.target.value="";
  if(!file)return;
  setBusy(true);setError(false);
  try{const portraitSource=await loadPortrait(file);setDraft(d=>d?{...d,portraitSource,portraitAdjusted:true,frame:centeredPortrait}:d);trackUsageEvent("souls_photo_ready")}
  catch{setError(true)}finally{setBusy(false)}
 }
 async function commit(event:FormEvent<HTMLFormElement>){
  event.preventDefault();if(!draft||!draft.name.trim()||!draft.description.trim()||busy)return;
  setBusy(true);setError(false);
  try{
   const source=draft.portraitSource||draft.photo?.image;
   const photo=source&&draft.portraitAdjusted?await cropPortrait(source,draft.frame||centeredPortrait):draft.photo;
   const settings={name:trim(draft.name,40),description:trim(draft.description,500),voice:draft.voice,photos:photo?[photo]:[],remember:draft.remember};
   if(draft.id){if(!await update(draft.id,s=>({...s,...settings})))throw Error("missing")}
   else{const now=Date.now();await save({id:pid(),kind:CUSTOM_FRIEND_KIND,subjectType:"person",personality:"witty",notes:[],createdAt:now,lastSeenAt:now,...settings});trackUsageEvent("souls_created","person")}
   setDraft(null);await refresh();
  }catch{setError(true)}finally{setBusy(false)}
 }
 async function action(id:string,erase:boolean){
  if(busy)return;
  setBusy(true);setError(false);
  try{if(erase){await remove(id);setItems(current=>current.filter(item=>item.id!==id));setPendingDelete(null)}else await update(id,s=>({...s,history:[],notes:[]}));await refresh()}catch{setError(true)}finally{setBusy(false)}
 }
 function backup(s:Soul){
  const url=URL.createObjectURL(new Blob([JSON.stringify(s)],{type:"application/json"}));
  const anchor=document.createElement("a");anchor.href=url;anchor.download="koolo-character.json";anchor.click();window.setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 async function restore(event:ChangeEvent<HTMLInputElement>){
  const file=event.target.files?.[0];event.target.value="";
  if(!file||busy)return;
  setBusy(true);setError(false);
  try{if(file.size>8*1024*1024)throw Error("size");await save(importedRole(JSON.parse(await file.text())));await refresh()}catch{setError(true)}finally{setBusy(false)}
 }
 function addTrait(group:string,trait:string){
  setDraft(d=>{if(!d)return d;const token=group+"： "+trait;const existing=d.description.trim();if(existing.split("；").some(part=>part.trim()===token))return d;const next=[existing,token].filter(Boolean).join("；");return next.length<=500?{...d,description:next}:d});
 }
 const avatar=(s:Soul)=><span className="custom-friend-avatar">{s.photos[0]?.image?<img src={s.photos[0].image} alt=""/>:s.name.slice(0,1)}</span>;
 return <main className="souls-page custom-friends">
  <header className="souls-header">
   <Link to="/chat">‹ {t("AI 朋友","AI friends")}</Link>
   <h1>{t("我的 AI 角色","My AI characters")}</h1>
   <p>{t("私人虛構角色，想聊天、吐苦水或辯論都可以。頭像與角色設定只保存在這個瀏覽器；通話設定與必要對話內容會交由 Gemini 處理。","Private fictional characters for chatting, venting or debate. Portraits and settings stay in this browser; call instructions and conversation content are processed by Gemini.")}</p>
  </header>
  {error&&<p role="alert">{t("操作失敗，請確認照片、備份格式或瀏覽器儲存空間後再試。","Could not complete the action. Check the image, backup format or browser storage and try again.")}</p>}
   <div className="souls-actions custom-friend-toolbar">{!draft&&<button type="button" className="souls-primary" disabled={busy} onClick={()=>setDraft(empty())}>＋ {t("新增角色","New character")}</button>}<label className="custom-friend-file custom-friend-import">↥ {t("匯入備份","Import backup")}<input className="souls-hidden" type="file" accept=".json,application/json" disabled={busy} onChange={e=>void restore(e)}/></label></div>
   {draft&&<form className="souls-panel souls-form" onSubmit={e=>void commit(e)}>
    <h2>{draft.id?t("編輯角色","Edit character"):t("新增角色","New character")}</h2>
    <div className="custom-friend-portrait-editor">
     {draft.portraitSource||draft.photo?<CustomPortraitCrop key={draft.portraitSource?"new":"saved"} en={en} source={draft.portraitSource||draft.photo?.image||""} frame={draft.frame||centeredPortrait} disabled={busy} setFrame={frame=>setDraft(d=>d?{...d,frame,portraitAdjusted:d.portraitAdjusted||frame.zoom!==1||frame.x!==0||frame.y!==0}:d)}/>:<span className="custom-friend-avatar">{draft.name.slice(0,1)||"＋"}</span>}
     <label className="custom-friend-file">{draft.portraitSource||draft.photo?t("更換頭像","Change portrait"):t("加入頭像（選填）","Add portrait (optional)")}<input className="souls-hidden" type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={e=>void pick(e)}/></label>
     {(draft.portraitSource||draft.photo)&&<button type="button" disabled={busy} onClick={()=>setDraft(d=>d?{...d,photo:undefined,portraitSource:undefined,portraitAdjusted:false,frame:undefined}:d)}>{t("移除照片","Remove photo")}</button>}
    </div>
    <label>{t("角色名稱","Name")}<input required maxLength={40} value={draft.name} onChange={e=>setDraft({...draft,name:e.target.value})}/></label>
    <div className="custom-friend-traits"><p className="souls-muted">{t("快速加入設定，也可在下方自由修改。","Add traits quickly, then edit them below.")}</p>{QUICK_SETTINGS.map(group=><fieldset key={group.en}><legend>{t(group.zh,group.en)}</legend><div className="souls-pills">{group.choices.map(([zh,english])=>{const title=t(group.zh,group.en),trait=t(zh,english),token=title+"： "+trait;const added=draft.description.split("；").some(part=>part.trim()===token);return <button key={english} type="button" aria-pressed={added} disabled={busy||(!added&&draft.description.trim().length+token.length+(draft.description.trim()?1:0)>500)} onClick={()=>added?setDraft(d=>d?{...d,description:d.description.split("；").filter(part=>part.trim()!==token).join("；")}:d):addTrait(title,trait)}>{trait}</button>})}</div></fieldset>)}</div>
    <label>{t("個性、關係與背景","Personality, relationship and background")}<textarea required maxLength={500} value={draft.description} placeholder={t("例如：嘴硬、愛辯論的虛構死對頭","For example: a stubborn fictional rival who likes debating")} onChange={e=>setDraft({...draft,description:e.target.value})}/><small className="custom-friend-count">{draft.description.length}/500</small></label>
    <CustomFriendVoicePicker key={draft.id||"new"} value={draft.voice} en={en} onChange={voice=>setDraft(d=>d?{...d,voice}:d)}/>
    <label className="souls-checkbox"><input type="checkbox" checked={draft.remember} onChange={e=>setDraft({...draft,remember:e.target.checked})}/>{t("完整 BYOK 通話保留本機紀錄與記憶","Keep local history and memories in full BYOK calls")}</label>
    <p className="souls-muted">{t("試用或短期授權不會自動保留對話或傳送圖片。開啟記憶時，有限的舊文字內容會在下次通話送給 Gemini。","Trial or short-lived grants do not automatically retain conversations or send images. With memory enabled, limited prior text is sent to Gemini in the next call.")}</p>
    <div className="souls-actions"><button className="souls-primary" disabled={busy||!draft.name.trim()||!draft.description.trim()}>{t("儲存角色","Save character")}</button><button type="button" disabled={busy} onClick={()=>setDraft(null)}>{t("取消","Cancel")}</button></div>
   </form>}
   {items.map(s=><section className="souls-panel custom-friend-card" key={s.id}>
    <div className="custom-friend-identity">{avatar(s)}<div><h2>{s.name}</h2><p>{s.description}</p></div></div>
    <div className="souls-actions"><button type="button" className="souls-primary" disabled={busy} onClick={()=>navigate("/friend/live?custom=1",{state:{customFriendId:s.id}})}>{t("開始通話","Start call")}</button><button type="button" disabled={busy} onClick={()=>setDraft({id:s.id,name:s.name,description:s.description,voice:s.voice,photo:s.photos[0],remember:s.remember})}>{t("編輯","Edit")}</button><button type="button" disabled={busy} onClick={()=>backup(s)}>{t("匯出","Export")}</button><button type="button" disabled={busy} onClick={()=>setPendingDelete(s.id)}>{t("刪除","Delete")}</button></div>
    {pendingDelete===s.id&&<div className="souls-actions" role="group" aria-label={t("確認刪除角色","Confirm character deletion")}><p role="alert">{t("刪除角色及所有本機記憶？","Delete this character and its local data?")}</p><button type="button" disabled={busy} onClick={()=>void action(s.id,true)}>{t("確認刪除","Confirm delete")}</button><button type="button" disabled={busy} onClick={()=>setPendingDelete(null)}>{t("取消","Cancel")}</button></div>}
    <details><summary>{t("本機對話與記憶","Local conversations and memories")}</summary>{s.notes.map(n=><p key={n.id}>{n.text}</p>)}{(s.history||[]).map(row=><div key={row.id}>{row.input&&<p>{t("你：","You: ")}{row.input}</p>}{row.output&&<p>{s.name}：{row.output}</p>}{row.photo&&<img className="custom-friend-photo" src={row.photo} alt={t("已傳送照片","Sent photo")}/>}</div>)}<button type="button" disabled={busy} onClick={()=>void action(s.id,false)}>{t("清除對話與記憶","Clear history and memories")}</button></details>
   </section>)}
   {!items.length&&!draft&&<p>{t("還沒有角色。先建立一個自己的 AI 角色吧。","No characters yet. Create your own AI character.")}</p>}
  <p className="souls-muted">{t("清除網站資料或換裝置可能失去角色，請自行匯出備份。照片角色不代表照片中的真人。","Clearing site data or switching devices may remove characters. Export a backup. A photo-based character is not the real person.")}</p>
 </main>;
}
