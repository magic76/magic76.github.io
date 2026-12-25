import {shortPreviewTitle} from "./shortPreviewTitle";
import {getCrewFriend} from "../friends/friendProfiles";
import {Arrow} from "../components/Arrow";
import {useEffect,useRef,useState,type TouchEvent} from "react";
import {Link,useNavigate} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {useClientReady} from "../lib/useClientReady";
import {fetchShortsFeed,shuffleShortsPosts,type ShortFeed} from "./shortsFeed";
import {trackUsageEvent} from "../analytics/usage";
import {shortsReplyPromptKey,shortsPhotoQuestions,shortsChatUrl,shortsStoryEpisodes,shortsStoryFollowUps} from "./shortsSocial";
import homeThumbnailHashes from "../../../features/teacher/shorts/thumbnails/index.json";
import "./homeShorts.css";

const homeThumbnailSet=new Set<string>(homeThumbnailHashes);
const thumbnailMedia="(max-width: 767px)";
function homeThumbnail(image:string){
 const match=/^\/features\/teacher\/shorts\/media\/([a-f0-9]{24})\.webp$/.exec(image);
 return match&&homeThumbnailSet.has(match[1])?"/features/teacher/shorts/thumbnails/"+match[1]+".webp":undefined;
}

/** Lightweight homepage preview: photo content stays in the network feed, not the JS bundle. */
export function HomeShortsPreview({maxPosts=3,compact=false,excludeFriendIds=[],sharedFeed,sharedStatus,motionEnabled=true,replyMode=false}:{maxPosts?:number;compact?:boolean;excludeFriendIds?:string[];sharedFeed?:ShortFeed|null;sharedStatus?:"loading"|"ready"|"error";motionEnabled?:boolean;replyMode?:boolean}={}){
 const {t,i18n}=useTranslation("teacher");
 const en=i18n.language.startsWith("en");
 const navigate=useNavigate();
 const [pullDistance,setPullDistance]=useState(0);
 const [canPrev,setCanPrev]=useState(false);
 const [canNext,setCanNext]=useState(true);
 const sliderRef=useRef<HTMLDivElement|null>(null);
 const syncArrows=()=>{const el=sliderRef.current;if(!el)return;setCanPrev(el.scrollLeft>2);setCanNext(el.scrollLeft+el.clientWidth<el.scrollWidth-2)};
 const moveArrows=(direction:number)=>{const el=sliderRef.current;if(!el)return;const item=el.querySelector<HTMLElement>(".crew-home-short-card");el.scrollBy({left:(item?.getBoundingClientRect().width||190)*direction+14*direction,behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"})};
 const gesture=useRef<{x:number;y:number;atEnd:boolean}|null>(null);
 const pullRef=useRef(0);
 const handleTouchStart=(event:TouchEvent<HTMLDivElement>)=>{
  const touch=event.touches[0],element=event.currentTarget;
  if(!touch)return;
  // Only a fresh gesture that begins at the right edge can open the full feed.
  // Do not navigate when a normal swipe merely reaches the last preview.
  gesture.current={x:touch.clientX,y:touch.clientY,
   atEnd:element.scrollWidth-element.clientWidth-element.scrollLeft<=3};
  pullRef.current=0;setPullDistance(0);
 };
 const handleTouchMove=(event:TouchEvent<HTMLDivElement>)=>{
  const start=gesture.current,touch=event.touches[0];
  if(!start?.atEnd||!touch)return;
  const dx=start.x-touch.clientX,dy=start.y-touch.clientY;
  const distance=dx>Math.abs(dy)?Math.max(0,dx):0;
  pullRef.current=distance;
  setPullDistance(Math.min(distance,96));
 };
 const handleTouchEnd=()=>{
  const open=gesture.current?.atEnd&&pullRef.current>=72;
  gesture.current=null;pullRef.current=0;setPullDistance(0);
  if(open)navigate("/teacher/shorts");
 };
 const [ownFeed,setFeed]=useState<ShortFeed|null>(null);
 const feed=sharedStatus===undefined?ownFeed:sharedFeed;
 const sectionRef=useRef<HTMLElement|null>(null);
 const impressionSent=useRef(false);
 const [ownStatus,setStatus]=useState<"loading"|"ready"|"error">("loading");
 const status=sharedStatus??ownStatus;
 useEffect(()=>{
  if(sharedStatus!==undefined)return; // HomePage owns the single network request.
  const controller=new AbortController();
  fetchShortsFeed(controller.signal)
   .then(value=>{if(!controller.signal.aborted){
    // Shuffle once per mount before choosing distinct friends; never reorder mid-scroll.
    setFeed({...value,posts:shuffleShortsPosts(value.posts)});setStatus("ready");
   }})
   .catch(()=>{if(!controller.signal.aborted)setStatus("error");});
  return()=>controller.abort();
 },[sharedStatus]);
 // Show up to ten distinct friends; the full Shorts page owns the complete feed.
 const seen=new Set<string>();
 const posts=feed?.posts.filter(post=>{
  if(seen.has(post.friendId)||excludeFriendIds.includes(post.friendId))return false;
  seen.add(post.friendId);return true;
 }).slice(0,maxPosts)||[];
 // Personal story history is never part of the public first render.
 const clientReady=useClientReady();
 const followUps=clientReady?shortsStoryFollowUps(feed?.posts||[]):[];
 const visiblePostIds=posts.map(post=>post.id).join("|");
 useEffect(()=>{
  const slider=sliderRef.current;
  if(status!=="ready"||!slider||!motionEnabled||typeof IntersectionObserver==="undefined"
   ||window.matchMedia("(prefers-reduced-motion: reduce)").matches)return;
  const cards=Array.from(slider.querySelectorAll<HTMLElement>(".crew-home-short-card"));
  const observer=new IntersectionObserver(entries=>{
   for(const entry of entries){
    entry.target.toggleAttribute("data-visible",entry.isIntersecting);
    if(entry.isIntersecting)(entry.target as HTMLElement).dataset.photoEntered="true";
   }
  },{root:slider,threshold:0.35});
  // Already-visible photos must not be faded/moved after the initial paint.
  // Retain the existing entry animation for cards reached by later scrolling.
  const bounds=slider.getBoundingClientRect();
  cards.forEach(card=>{
   const rect=card.getBoundingClientRect();
   if(bounds.width>0&&rect.width>0&&rect.right>bounds.left&&rect.left<bounds.right){
    card.dataset.photoEntered="true";card.toggleAttribute("data-visible",true);
   }
   observer.observe(card);
  });
  slider.dataset.motionReady="true";
  return()=>{observer.disconnect();delete slider.dataset.motionReady};
 },[status,visiblePostIds,motionEnabled]);
 useEffect(()=>{
  if(status!=="ready"||!posts.length||impressionSent.current||!sectionRef.current)return;
  const mark=()=>{if(!impressionSent.current){impressionSent.current=true;trackUsageEvent("shorts_view","shorts_home");}};
  if(typeof IntersectionObserver==="undefined"){mark();return;}
  const observer=new IntersectionObserver(entries=>{
   if(entries.some(entry=>entry.isIntersecting)){mark();observer.disconnect();}
  },{threshold:0.25});
  observer.observe(sectionRef.current);
  return()=>observer.disconnect();
 },[status,feed]);
 return <section ref={sectionRef} className="section crew-home-shorts" aria-labelledby="crew-home-shorts-title">
  <div className="crew-home-shorts-heading">
   <div><span className="kicker">Koolo SHORTS</span>
    <h2 id="crew-home-shorts-title">{t("practice.shortsTitle")}</h2>
    <p>{t("practice.shortsIntro")}</p></div>
   <div className="crew-home-shorts-controls">
    <button type="button" disabled={!canPrev||status!=="ready"} onClick={()=>moveArrows(-1)} aria-label={en?"Previous Shorts":"上一則動態"}><Arrow direction="left" disabled={!canPrev||status!=="ready"}/></button>
    <button type="button" disabled={!canNext||status!=="ready"} onClick={()=>moveArrows(1)} aria-label={en?"Next Shorts":"下一則動態"}><Arrow disabled={!canNext||status!=="ready"}/></button>
   </div>
   <Link to="/teacher/shorts" className="crew-home-shorts-all">{t("practice.shortsAll")} <Arrow/></Link>
  </div>
  {status==="loading"&&<div className="crew-home-shorts-loading" role="status" aria-label={t("practice.shortsLoading")}>
   {Array.from({length:maxPosts},(_,i)=>i).map(i=><div className="crew-home-short-placeholder" key={i} aria-hidden="true"><div/><span/><span/></div>)}
  </div>}
  {status==="error"&&<Link className="crew-home-shorts-unavailable" to="/teacher/shorts">{t("practice.shortsUnavailable")} <Arrow/></Link>}
  {status==="ready"&&posts.length>0&&<>
   {followUps.length?<div className="crew-home-shorts-update">
    <span>{en?"New story chapter":"你聊過的故事更新了"}</span>
    <Link to={shortsChatUrl(followUps[0].post,"next")}
     onClick={()=>{trackUsageEvent("shorts_story_followup","shorts_home");trackUsageEvent("shorts_chat_click","shorts_home")}}>
     {en?"Ask "+followUps[0].post.friendName+" what happened next":"問 "+followUps[0].post.friendName+" 後來呢"} <Arrow/>
    </Link>
   </div>:null}
   <div ref={sliderRef} onScroll={syncArrows} className="crew-home-shorts-grid" role="group" aria-label={t("practice.shortsTitle")}
    onTouchStart={handleTouchStart} onTouchMove={handleTouchMove}
    onTouchEnd={handleTouchEnd} onTouchCancel={handleTouchEnd}>
    {posts.map((post,index)=>{
     const thumbnail=homeThumbnail(post.image);
     const question=replyMode?undefined:shortsPhotoQuestions(post,(key,detail)=>t("home:shorts."+key,{detail}))[0];
     return <article className="crew-home-short-card" key={post.id}>
     <Link className="crew-home-short-photo" to={"/teacher/shorts?post="+encodeURIComponent(post.id)}
      aria-label={en?"Read "+post.friendName+"\u0027s full story":"查看 "+post.friendName+" 的完整動態"}
      >
      <picture style={{display:"contents"}}>
      {thumbnail&&<source media={thumbnailMedia} srcSet={thumbnail+" 320w"} sizes="(max-width: 700px) min(235px, 78vw), 235px"/>}
      <img src={post.image} alt={post.imageAlt} loading={index===0?"eager":"lazy"} fetchPriority={index===0?"high":undefined} decoding="async"
       onError={event=>{
        const image=event.currentTarget;
        const source=image.parentElement?.querySelector("source[srcset]");
        if(source){
         // A stale manifest or unavailable small image must retry the original
         // before the existing friend-portrait fallback.
         const original=new URL(post.image,document.baseURI).href;
         const retryOriginal=window.matchMedia(thumbnailMedia).matches&&image.currentSrc!==original;
         source.removeAttribute("srcset");
         if(retryOriginal)return;
        }
        if(image.dataset.fallback)return;
        image.dataset.fallback="1";
        image.src=getCrewFriend(post.friendId).avatar;
       }}/>
      </picture>
      <span className="crew-home-short-photo-overlay" aria-hidden="true">{post.friendName}</span>
     </Link>
     <div className="crew-home-short-content">
      <strong>{post.friendName}</strong>
      {compact?<Link className="crew-home-short-title" to={"/teacher/shorts?post="+encodeURIComponent(post.id)}>{shortPreviewTitle(post,i18n.language)}</Link>:<>
      {shortsStoryEpisodes(post,feed?.posts||[]).length>1?<small className="crew-home-short-series">{en?"Ongoing story":"連載故事"}</small>:null}
      <p lang={post.language}>{post.caption}</p>
      {replyMode&&<p className="crew-short-reply-prompt">{t("home:shorts."+shortsReplyPromptKey(post))}</p>}
      {replyMode&&i18n.resolvedLanguage==="zh-TW"&&post.translationZh&&post.language!=="zh"?<details className="crew-short-translation-details"><summary>{t("home:shorts.showTranslation")}</summary><div lang="zh-Hant">{post.translationZh}</div></details>:!replyMode&&i18n.resolvedLanguage==="zh-TW"&&post.translationZh&&post.language!=="zh"?<small className="crew-home-short-translation" lang="zh-Hant" title={post.translationZh}>{post.translationZh}</small>:null}
      </>}
      <Link className="crew-home-short-question" onClick={()=>{
       trackUsageEvent("shorts_hook_click","shorts_home");trackUsageEvent("shorts_chat_click","shorts_home");
      }} to={replyMode?shortsChatUrl(post)+"&entry=reply":question?shortsChatUrl(post,undefined,question.index):shortsChatUrl(post,"details")}>
       <span className="crew-home-short-question-copy"><span>{replyMode?t("practice.shortsChatThis",{name:post.friendName}):question?.label||t("home:shorts.hooksDetails")}</span>
        {!replyMode&&<small>{t("home:liveBubble.start")} · {post.friendName}</small>}</span> <Arrow/>
      </Link>
     </div>
    </article>})}
    <div className="crew-home-short-end"
     style={{transform:`translateX(${-Math.min(28,pullDistance*.36)}px) scale(${1+pullDistance/600})`}}>
     <Link to="/teacher/shorts" className="crew-home-short-end-link">
      <Arrow className="crew-home-short-end-arrow"/>
      <strong>{t("practice.shortsAll")}</strong>
      <small>{t(pullDistance>=72?"practice.shortsReleaseHint":"practice.shortsPullHint")}</small>
     </Link>
    </div>
   </div>
   <p className="crew-home-shorts-disclosure">{t("practice.shortsDisclosure")}{feed?.source==="demo"?" · "+t("practice.shortsDemo"):""}</p>
  </>}
 </section>;
}
