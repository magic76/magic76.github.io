import {useRef,useState} from "react";
import {Link,useLocation} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {RolePreferenceSummary} from "../components/ConversationPreferences";
import {Arrow} from "../components/Arrow";
import {Icon,type IconName} from "../components/Icon";
import {captureZoePortrait} from "../friends/zoePortraitTransition";
import {CREW_FRIENDS} from "../friends/friendProfiles";
import {FriendIntentCards} from "../friends/FriendIntentCards";
import {FriendDailyTopics} from "../friends/FriendDailyTopicCards";
import {ZoeStoryEntry} from "../friends/ZoeStoryEntry";
import {HomeShortsPreview} from "../teacher/HomeShortsPreview";
import {readLatestFriendActivity} from "../live/sessionTranscript";
import {useHomeFriendTopic} from "./useHomeFriendTopic";
import {useClientReady} from "../lib/useClientReady";
import {SectionFrame} from "./SectionFrame";
type Entry={title:string;desc:string;to:string;icon:IconName;tag?:string};
type PageCopy={eyebrow:string;title:string;intro:string;hero:Entry;items:Entry[]};
const copy:PageCopy={
  eyebrow:"Koolo FRIENDS",title:"和朋友聊聊",intro:"不是上課，而是從朋友的生活、你的好奇心開始對話。",
  hero:{title:"找一位 Koolo Friend",desc:"認識 16 位不同個性的朋友，選擇你想說的語言。",to:"/chat",icon:"chat",tag:"自然聊天"},
  items:[
   {title:"朋友動態 Shorts",desc:"先看看今天發生什麼，再決定要不要聊天。",to:"/teacher/shorts",icon:"image"},
   {title:"和朋友玩遊戲",desc:"用互動遊戲找話題，不必先想好要說什麼。",to:"/games?mode=friend",icon:"play"},
   {title:"朋友話題與記憶",desc:"管理朋友記住的話題與隱私設定。",to:"/settings#memory-settings",icon:"history"}
  ]
 };
const englishCopy:PageCopy={
  eyebrow:"Koolo FRIENDS",title:"Chat with friends",intro:"This is not a class. Start with a friend's life or something you're curious about.",
  hero:{title:"Meet your Koolo Friends",desc:"Sixteen personalities. Pick a friend and the language you want to speak.",to:"/chat",icon:"chat",tag:"Just talk"},
  items:[
   {title:"Friends' Shorts",desc:"See what happened today before you decide whether to chat.",to:"/teacher/shorts",icon:"image"},
   {title:"Play together",desc:"Find conversation starters through interactive games.",to:"/games?mode=friend",icon:"play"},
   {title:"Friend memories",desc:"Control remembered topics and privacy preferences.",to:"/settings#memory-settings",icon:"history"}
  ]
 };

const itemKeys=["shorts","games","memory"] as const;
export function ChatSectionPage(){
 const {t,i18n}=useTranslation("home");
 const en=i18n.language!=="zh-TW";
 const source=en?englishCopy:copy;
 const prefix="sectionHubs.chat.";
 const x={
  ...source,title:t(prefix+"title"),intro:t(prefix+"intro"),
  hero:{...source.hero,title:t(prefix+"hero.title"),desc:t(prefix+"hero.desc"),tag:t(prefix+"hero.tag")},
  items:source.items.map((item,i)=>({...item,title:t(prefix+"items."+itemKeys[i]+".title"),desc:t(prefix+"items."+itemKeys[i]+".desc")}))
 };
 const clientReady=useClientReady();
 const sharedFriendId=new URLSearchParams(useLocation().search).get("friend");
 const lastChatFriend=clientReady?readLatestFriendActivity()?.friendId:undefined;
 const resumeTopic=useHomeFriendTopic(lastChatFriend);
 const returningFriend=resumeTopic?CREW_FRIENDS.find(friend=>friend.id===lastChatFriend):undefined;
 const sharedFriend=clientReady?CREW_FRIENDS.find(friend=>friend.id===sharedFriendId):undefined;
 const firstFriend=sharedFriend||returningFriend;
 const featuredFriends=firstFriend?[firstFriend,...CREW_FRIENDS.filter(friend=>friend.id!==firstFriend.id)].slice(0,6):CREW_FRIENDS.slice(0,6);
 const friendsSliderRef=useRef<HTMLDivElement|null>(null);
 const [friendsPosition,setFriendsPosition]=useState({start:true,end:false});
 const syncFriends=()=>{
  const el=friendsSliderRef.current;if(!el)return;
  setFriendsPosition({start:el.scrollLeft<=3,end:el.scrollLeft+el.clientWidth>=el.scrollWidth-3});
 };
 const browseFriends=(direction:-1|1)=>{
  const el=friendsSliderRef.current;if(!el)return;
  const card=el.querySelector<HTMLElement>(".crew-section-friend");
  el.scrollBy({left:((card?.getBoundingClientRect().width||250)+13)*direction,behavior:window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches?"instant":"smooth"});
 };
 return <SectionFrame section="chat">
  <header className="crew-section-heading">
   <h1>{x.title}</h1>
   <Link className="crew-chat-heading-all" to="/chat" state={{openFriendDirectory:true}}>{t("sectionHubs.chat.allFriends")} <Arrow/></Link>
   <RolePreferenceSummary role="friend"/>
  </header>
  <Link className="crew-section-card" to="/chat?custom=1"><span className="crew-section-card-icon" aria-hidden="true">＋</span><span className="crew-section-card-copy"><strong>{en?"My AI characters":"我的 AI 角色"}</strong><small>{en?"Create a private character with your own photo and personality.":"用自己的照片與設定，建立私人 AI 角色。"}</small></span><Arrow className="crew-section-arrow"/></Link>
  <ZoeStoryEntry/>
  <FriendDailyTopics/>
  <section className="crew-section-people" aria-label={t("sectionHubs.chat.meetFriends")}>
   <div className="crew-section-row-title"><h2>{t("sectionHubs.chat.meetFriends")}</h2>
    <div className="crew-section-people-toolbar">
     <Link to="/chat" state={{openFriendDirectory:true}}>{t("sectionHubs.chat.allFriends")} <Arrow/></Link>
     <div className="crew-section-carousel-actions">
      <button type="button" onClick={()=>browseFriends(-1)} disabled={friendsPosition.start} aria-label={t("sectionHubs.chat.previous",{defaultValue:"Previous friends"})}><Arrow direction="left" disabled={friendsPosition.start}/></button>
      <button type="button" onClick={()=>browseFriends(1)} disabled={friendsPosition.end} aria-label={t("sectionHubs.chat.next",{defaultValue:"Next friends"})}><Arrow disabled={friendsPosition.end}/></button>
     </div>
    </div>
   </div>
   <div className="crew-section-people-strip" ref={friendsSliderRef} onScroll={syncFriends} role="group" aria-label={t("sectionHubs.chat.meetFriends")}>
    {featuredFriends.map(friend=>
     <Link key={friend.id} className="crew-section-friend" to={"/friend/live?id="+encodeURIComponent(friend.id)} onClick={friend.id==="zoe"?event=>captureZoePortrait(event,event.currentTarget.querySelector<HTMLImageElement>(".crew-section-friend-photo img")):undefined}>
      <span className="crew-section-friend-photo" aria-hidden="true">
       <span>{friend.name.charAt(0)}</span>
       <img className="crew-friend-avatar" src={friend.avatar} alt="" width="120" height="180" loading="lazy" decoding="async" onError={event=>{event.currentTarget.style.display="none"}}/>
      </span>
      <span className="crew-section-friend-copy">
       <strong>{friend.name}</strong>
       {friend.id!==returningFriend?.id&&<span className="crew-section-friend-bio">{t("sectionHubs.chat.friendBios."+friend.id,{defaultValue:en?friend.bioEn:friend.bioZh})}</span>}
       <span className="crew-section-friend-cta">{t(lastChatFriend===friend.id&&resumeTopic?"resume.friend":"sectionHubs.chat.chatWith",{name:friend.name})} <Arrow/></span>
      </span>
     </Link>
    )}
   </div>
  </section>
  <FriendIntentCards/>
  <div className="crew-section-chat-life"><HomeShortsPreview maxPosts={3} replyMode excludeFriendIds={featuredFriends.map(friend=>friend.id)}/></div>
  <section className="crew-section-discover">
   <div className="crew-section-row-title"><h2>{t("sectionHubs.more")}</h2></div>
   <div className="crew-section-grid">
    {x.items.filter(item=>item.to!=="/teacher/shorts").map(item=>
     <Link className="crew-section-card" to={item.to} key={item.to}>
      <span className="crew-section-card-icon"><Icon name={item.icon}/></span>
      <span className="crew-section-card-copy"><strong>{item.title}</strong><small>{item.desc}</small></span>
      <Arrow className="crew-section-arrow"/>
     </Link>)}
   </div>
  </section>
 </SectionFrame>;
}
export default ChatSectionPage;
