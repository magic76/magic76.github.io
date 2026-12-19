import {useEffect,useRef,useState} from "react";
import {Link} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {characterLifeView,lifeBookLabels} from "../characters/lifeBookLocale";
import {resolveFriendDailyTopic,friendDailyTopicPath} from "./friendDailyTopics";
import {FriendAvatar} from "./FriendAvatar";
import {getCrewFriend} from "./friendProfiles";
import {ZOE_FLIRT_PATH} from "./zoeFlirt";
import "./zoeStoryEntry.css";

const zoe=getCrewFriend("zoe");
const topic=resolveFriendDailyTopic(zoe.id,"life-1");

export function ZoeStoryEntry(){
 const {i18n}=useTranslation("friends");
 const locale=i18n.resolvedLanguage||i18n.language;
 const life=characterLifeView("friend",zoe.id,locale);
 const labels=lifeBookLabels("friend",locale);
 const zh=life?.language==="zh-TW";
 const [speech,setSpeech]=useState<"idle"|"playing"|"error">("idle");
 const playback=useRef<{token:number;stop?:()=>void}>({token:0});
 useEffect(()=>()=>{const current=playback.current;current.token++;current.stop?.();current.stop=undefined},[]);
 if(!life||!topic)return null;
 const scene=topic;
 const detailLabel=labels.title;
 const sampleLabel=zh?"試聽英文開場（裝置語音）":"Hear the opening in English (device voice)";
 async function playOpening(){
  const current=playback.current;
  if(speech==="playing"){
   current.token++;current.stop?.();current.stop=undefined;setSpeech("idle");return;
  }
  const token=++current.token;
  setSpeech("playing");
  try{
   const {speakLearningText,stopLearningSpeech}=await import("../teacher/learningSpeech");
   if(current.token!==token)return;
   current.stop=stopLearningSpeech;
   await speakLearningText(scene.en,"en-GB");
   if(current.token===token)setSpeech("idle");
  }catch{if(current.token===token)setSpeech("error")}
  finally{if(current.token===token)current.stop=undefined}
 }
 return <section className="zoe-story-entry" aria-labelledby="zoe-story-entry-title">
  <div className="zoe-story-person">
   <FriendAvatar friend={zoe} decorative/>
   <div><p className="zoe-story-kicker">{zh?"Koolo AI 朋友":"Koolo AI Friend"}</p><h2 id="zoe-story-entry-title">{zh?"認識 Zoe":"Meet Zoe"}</h2>
    <p>{life.summary}</p></div>
  </div>
  <div className="zoe-story-opening">
   <p className="zoe-story-kicker">{zh?"她今天想聊":"What's on her mind today"}</p>
   <p lang="en">{scene.en}</p>
   {zh&&<p className="zoe-story-translation">{scene.zh}</p>}
   <button type="button" className="btn secondary" onClick={()=>void playOpening()}>{speech==="playing"?(zh?"停止試聽":"Stop preview"):sampleLabel}</button>
   {speech==="error"&&<p role="status" className="zoe-story-translation">{zh?"目前裝置無法播放。你還是可以直接開聊。":"Playback is unavailable on this device. You can still start a conversation."}</p>}
  </div>
  <details className="zoe-story-details"><summary>{detailLabel}</summary>
   <dl><dt>{labels.current}</dt><dd>{life.current}</dd><dt>{labels.people}</dt><dd>{life.people}</dd></dl>
   <small>{labels.note}</small>
  </details>
  <div className="zoe-story-actions">
   <Link className="btn" to={friendDailyTopicPath(scene)}>{zh?"聊這個話題":"Talk about this"}</Link>
   <Link to="/friend/live?id=zoe">{zh?"直接跟 Zoe 聊":"Just chat with Zoe"}</Link>
   <Link to={ZOE_FLIRT_PATH}>{zh?"輕調情":"Flirt"}</Link>
  </div>
 </section>;
}
