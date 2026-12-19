import {Link} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {characterLifeView} from "../characters/lifeBookLocale";
import {resolveFriendDailyTopic} from "./friendDailyTopics";
import {FriendAvatar} from "./FriendAvatar";
import {getCrewFriend} from "./friendProfiles";
import "./zoeStoryEntry.css";

const zoe=getCrewFriend("zoe");
const topic=resolveFriendDailyTopic(zoe.id,"life-1");

export function ZoeStoryEntry(){
 const {i18n}=useTranslation("friends");
 const life=characterLifeView("friend",zoe.id,i18n.resolvedLanguage||i18n.language);
 if(!life||!topic)return null;
 const zh=life.language==="zh-TW";
 return <section className="zoe-story-entry" aria-labelledby="zoe-story-entry-title">
  <div className="zoe-story-person">
   <FriendAvatar friend={zoe} decorative/>
   <div>
    <h2 id="zoe-story-entry-title">Zoe</h2>
    <p>{zh?topic.zh:topic.en}</p>
   </div>
  </div>
  <Link className="btn zoe-story-chat" to="/friend/live?id=zoe">{zh?"跟 Zoe 聊":"Chat with Zoe"}</Link>
 </section>;
}
