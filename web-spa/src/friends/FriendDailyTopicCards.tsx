import {useState} from "react";
import {Link,useNavigate} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {Arrow} from "../components/Arrow";
import {useClientReady} from "../lib/useClientReady";
import {FriendAvatar} from "./FriendAvatar";
import {getCrewFriend} from "./friendProfiles";
import {lifeBookLocale} from "../characters/lifeBookLocale";
import {friendDailyTopics,randomFriendDailyTopic,friendDailyTopicPath} from "./friendDailyTopics";
import "./friendDailyTopics.css";

export function FriendDailyTopics(){
 const {i18n}=useTranslation("friends");
 const zh=lifeBookLocale(i18n.resolvedLanguage||i18n.language)==="zh-TW";
 const ready=useClientReady();
 const [dailyTopics]=useState(()=>friendDailyTopics());
 // The build date may differ from the visitor’s date. Hydrate a stable public sample first.
 const topics=ready?dailyTopics:friendDailyTopics(0);
 const navigate=useNavigate();
 return <section className="crew-friend-daily" aria-labelledby="friend-daily-heading">
  <div className="crew-friend-daily-heading">
   <h2 id="friend-daily-heading">{zh?"朋友們今天在聊什麼":"What friends are talking about today"}</h2>
   <button type="button" onClick={()=>navigate(friendDailyTopicPath(randomFriendDailyTopic()))}>{zh?"隨機聊聊":"Surprise me"}</button>
  </div>
  <div className="crew-friend-daily-list">
   {topics.map(topic=>{
    const friend=getCrewFriend(topic.friendId);
    return <Link key={topic.friendId} className="crew-friend-daily-card" to={friendDailyTopicPath(topic)}>
     <FriendAvatar friend={friend} decorative/>
     <span className="crew-friend-daily-copy"><strong>{friend.name}</strong><span>{zh?topic.zh:topic.en}</span></span>
     <Arrow/>
    </Link>;
   })}
  </div>
  <small className="crew-friend-daily-note">{zh?"角色的虛構生活情境，接下來由即時 AI 跟你聊。":"Fictional character scenes, continued with live AI."}</small>
 </section>;
}
