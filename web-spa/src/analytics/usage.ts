import {usagePlatform} from "./usagePlatform";

/**
 * Minimal first-party analytics. Never send user speech, prompts, Gemini keys,
 * story titles, birth details, profile IDs, or full URLs.
 */
export type UsageEvent=
  |"ai_voice_exchange"|"app_opened"|"visitor_first_seen"|"user_returned"
  |"retention_cohort_started"|"retention_d1_returned"|"retention_d7_returned"|"user_returned_engaged"
  |"teacher_conversation"|"friend_conversation"
  |"teacher_conversation_start"|"friend_conversation_start"|"timeline_conversation_start"
  |"teacher_user_spoke"|"friend_user_spoke"|"timeline_user_spoke"
  |"teacher_ai_replied"|"friend_ai_replied"|"timeline_ai_replied"
  |"timeline_view"|"timeline_conversation"|"timeline_session_end"
  |"game_open"|"game_started"|"game_completed"
  |"game_route_loaded"|"game_route_stalled"|"game_route_asset_error"
  |"teacher_session_end"|"friend_session_end"
  |"seo_quiz_started"|"seo_quiz_completed"|"seo_quiz_cta_click"|"guide_cta_click"|"start_cta_click"|"start_quiz_started"|"start_view"|"quiz_start"|"quiz_complete"|"login_complete"|"first_voice_exchange"|"home_stranger_view"|"home_stranger_click"
  |"vocabulary_practice"|"textbook_open"|"textbook_study"
  |"shorts_view"|"shorts_chat_click"|"shorts_conversation"|"shorts_hook_click"|"shorts_story_followup"
  |"story_reading"|"story_narration"|"story_created"
  |"fortune_calculated"|"fortune_ai_interpreted"|"fortune_price_view"|"fortune_price_interest"|"fortune_identity_shared"|"fortune_identity_feedback"|"fortune_identity_copy_link"
  |"commerce_offer_view"|"commerce_buy_click"|"commerce_login_click"|"commerce_free_exhausted"|"voice_paid_purchase_click"|"voice_paid_order_created"|"voice_paid_checkout_ready"|"voice_paid_payment_success"|"voice_paid_credit_granted"
  |"fortune_paid_entry_view"|"fortune_paid_purchase_click"|"fortune_paid_order_created"|"fortune_paid_checkout_redirect"|"fortune_paid_payment_success"|"fortune_paid_payment_failed"|"fortune_paid_payment_canceled"|"fortune_paid_generation_started"|"fortune_paid_generation_completed"|"fortune_paid_generation_failed"|"fortune_paid_reader_opened"|"fortune_paid_pdf_downloaded"
  |"gemini_key_missing"|"gemini_key_verified"
  |"guest_trial_entry_view"|"guest_trial_unavailable"|"guest_trial_start_click"|"guest_trial_mic_denied"|"guest_trial_setup_failed"
  |"guest_trial_voice_ready"|"guest_trial_voice_audio"|"guest_trial_voice_spoke"|"guest_trial_voice_exchange"
  |"guest_trial_token_issued"|"guest_trial_token_failed"|"guest_trial_connected"|"guest_trial_connect_failed"|"guest_trial_ended"|"guest_trial_diagnostic"
  |"home_friend_chat"|"home_friend_journey"|"home_entry_click"|"explore_entry_click"|"menu_open"|"menu_item_click"|"route_load_error"|"route_asset_error_context"
  |"pwa_install_view"|"pwa_install_click"|"pwa_install_dismiss"|"pwa_install_success"
  |"home_live_bubble_view"|"home_live_bubble_click"|"home_live_bubble_connected"|"home_live_bubble_conversation"
  |"home_gift_view"|"home_gift_open"|"home_gift_result"|"home_gift_go"|"home_gift_minimize"
  |"souls_open"|"souls_photo_ready"|"souls_created"|"souls_live_attempt"|"souls_live_connected"|"souls_live_failed"|"souls_user_input"|"souls_ai_replied"|"souls_conversation"|"souls_mask_repaired"
  |"town_enter"|"town_interaction"|"town_chat_click"|"town_3d_fallback"
  |"magic_enter"|"magic_spell"|"magic_challenge_answer"|"magic_panel_choice"|"magic_voice_connected"|"magic_voice_failed"|"magic_3d_fallback"|"magic_world_reset"
  |"mate_open"|"mate_briefing_ready"|"mate_handoff_started"|"mate_handoff_completed"|"mate_handoff_failed"
  |"research_article_open"|"research_article_saved"|"research_article_completed"|"research_source_open"
  |"pronunciation_started"|"pronunciation_exchange"|"pronunciation_failed"|"ai_talk_started"|"ai_talk_exchange"|"ai_talk_learner_joined"|"text_chat_exchange"|"self_study_started"|"self_study_completed"|"self_study_marked"
  |"circle_thread_open"|"circle_post_published"|"circle_comment_posted";
type HomeFriendStage = `${"funny"|"casual"|"resume"|"fresh"}_${"pick"|"verify"|"reply"|"second"}`;
type Detail=HomeFriendStage|"free"|"byok"|"paid"|"bazi_admin"|"tarot_admin"|"vedic_admin"|"voice_admin"|"ed_ending"|"travel_english"|""|"bazi"|"tarot"|"vedic"|"bazi_yes"|"bazi_partly"|"bazi_no"|"tarot_yes"|"tarot_partly"|"tarot_no"|"vedic_yes"|"vedic_partly"|"vedic_no"|"shorts_home"|"shorts_feed"
  |"ai-english-speaking"|"ai-conversation-partner"|"travel-english-dialogues"|"english-pronunciation"|"gemini-key-for-ai-practice"|"ai-reading-aloud"|"japanese-learning"|"english-prefix-re"|"employee-english-training"
  |"under_1m"|"from_1_to_3m"|"from_3_to_10m"|"over_10m"
  |"under_1s"|"from_1_to_3s"|"from_3_to_8s"|"over_8s"
  |"guest_config_unavailable"|"guest_login_required"|"guest_quota_exhausted"|"guest_capacity_limited"|"guest_verification_error"|"guest_verification_script_error"|"guest_verification_render_error"|"guest_verification_challenge_error"|"guest_verification_timeout"|"guest_verification_expired"|"guest_ticket_rejected"|"guest_ticket_request_failed"|"guest_token_rejected"|"guest_token_request_failed"|"guest_runtime_failed"|"guest_mic_failed"|"guest_session_failed"|"guest_voice_start"|"guest_text_start"
  |"teacher"|"friend"|"under_15s"|"from_15_to_45s"|"from_45_to_60s"|"from_60_to_120s"|"from_120_to_180s"|"from_180_to_300s"
  |"nonsense"|"crazy-court"
  |"mira"|"ethan"|"hana"
  |"settings"|"learn"|"story"|"fortune"|"timeline"|"play"|"briefing"|"town"|"magic"|"mate"|"souls"|"shorts"|"circle"
  |"home"|"explore"|"other"|"discover"|"me"|"footer"|"menu"|"nudge"|"native"|"asset"|"runtime"|"start"
  |"android_app_google_play"|"home_stranger"
  |"voice"|"demo"|"live"|"person"|"object"|"place"|"manual"|"render_error"|"unsupported"|"quiz"|"photo"
  |"taboo"|"1a2b"|"number-bomb"|"memory"|"gomoku"|"connect4"|"reversi"|"twenty-questions"|"mystery"|"crazy-court"|"werewolf";
export function sessionDurationDetail(durationMs:number):Detail{
 if(durationMs<60000)return "under_1m";
 if(durationMs<180000)return "from_1_to_3m";
 if(durationMs<600000)return "from_3_to_10m";
 return "over_10m";
}

const KEY="crew_usage_visitor_v1",SESSION="crew_usage_session_v1",
      LAST="crew_usage_last_day_v1",LOCAL_DAY="crew_usage_taipei_day_v1",
      COHORT_DAY="crew_usage_cohort_taipei_v1",RETURN_DAY="crew_usage_return_day_v1",
      ENGAGED_DAY="crew_usage_engaged_return_day_v1",OPT_OUT="crew_usage_opt_out_v1",
      DEV="crew_usage_dev_mode_v1";
let recent=new Map<string,number>();
const local=(key:string)=>{try{return localStorage.getItem(key)}catch{return null}};
const store=(key:string,value:string)=>{try{localStorage.setItem(key,value);return localStorage.getItem(key)===value}catch{return false}};
const id=()=>crypto.randomUUID();
const production=()=>typeof window!=="undefined"&&["www.3sssi.com","3sssi.com","koolo.app"].includes(location.hostname);
const globalPrivacy=()=>Boolean((navigator as Navigator&{globalPrivacyControl?:boolean}).globalPrivacyControl)||navigator.doNotTrack==="1";
export const usageDisabled=()=>local(OPT_OUT)==="1";
export const developerUsageMode=()=>local(DEV)==="1";
export function setUsageDisabled(value:boolean){
 if(value){store(OPT_OUT,"1");try{[KEY,SESSION,LAST,LOCAL_DAY,COHORT_DAY,RETURN_DAY,ENGAGED_DAY].forEach(k=>localStorage.removeItem(k))}catch{/* blocked */}}
 else{try{localStorage.removeItem(OPT_OUT)}catch{/* blocked */}}
 updateGa4State();
}
export function setDeveloperUsageMode(value:boolean){
 if(value)store(DEV,"1");
 else{try{localStorage.removeItem(DEV)}catch{/* blocked */}}
 updateGa4State();
}
// The page gallery marks previews explicitly; sessionStorage keeps suppression
// across navigation and reloads in this tab without changing normal visitors.
function tabPreviewFlag(param:string,key:string){
 let enabled=false;
 return ()=>{
  if(typeof window==="undefined")return false;
  const mode=new URLSearchParams(window.location.search).get(param);
  if(mode==="1"||mode==="0"){
   enabled=mode==="1";
   try{if(enabled)sessionStorage.setItem(key,"1");else sessionStorage.removeItem(key)}catch{/* storage blocked */}
  }else if(!enabled){try{enabled=sessionStorage.getItem(key)==="1"}catch{/* storage blocked */}}
  return enabled;
 };
}
const workbenchPreview=tabPreviewFlag("kooloPreview","koolo_workbench_preview_v1");
// QA is tab-scoped; explicit ?qa=0 clears it without changing user consent.
const qaPreview=tabPreviewFlag("qa","koolo_usage_qa_v1");
const allowed=()=>production()&&!workbenchPreview()&&!qaPreview()&&!globalPrivacy()&&!usageDisabled()&&!developerUsageMode();
// Third-party analytics is optional: load its code only when collection is allowed.
// Capture the original landing URL before the async chunk can finish loading.
type Ga4Module=typeof import("./ga4");
let ga4Promise:Promise<Ga4Module>|null=null;
let landing:{pathname:string;search:string;referrer:string}|null=null;
let ga4Start:Promise<void>|null=null;
let ga4Epoch=0;
const STARTUP_MAX_WAIT=5000;
// Let the first interaction win, otherwise wait until the initial page has
// loaded and the browser has idle time. No third-party request is made here.
function waitForGa4Start(){
 return ga4Start??=new Promise<void>(resolve=>{
  let idle:number|undefined,timer:number|undefined,deadline:number|undefined;
  let started=false;
  const start=()=>{
   if(started)return;
   started=true;
   window.removeEventListener("pointerdown",start,true);
   window.removeEventListener("keydown",start,true);
   window.removeEventListener("load",schedule);
   if(idle!==undefined)window.cancelIdleCallback(idle);
   if(timer!==undefined)window.clearTimeout(timer);
   if(deadline!==undefined)window.clearTimeout(deadline);
   flushStartupUsage();
   resolve();
  };
  const schedule=()=>{
   if(started)return;
   if(typeof window.requestIdleCallback==="function"&&typeof window.cancelIdleCallback==="function"){
    idle=window.requestIdleCallback(start,{timeout:5000});
   }else timer=window.setTimeout(start,1000);
  };
  // Bound the wait even when a slow image or third-party resource delays load.
  deadline=window.setTimeout(start,STARTUP_MAX_WAIT);
  window.addEventListener("pointerdown",start,{capture:true,passive:true});
  window.addEventListener("keydown",start,true);
  if(document.readyState==="complete")schedule();
  else window.addEventListener("load",schedule,{once:true});
 });
}
function loadGa4(){
 return ga4Promise??=import("./ga4");
}
function withGa4(send:(ga:Ga4Module)=>void){
 if(!allowed())return;
 landing??={pathname:location.pathname,search:location.search,referrer:document.referrer};
 const epoch=ga4Epoch;
 void waitForGa4Start().then(async()=>{
  if(epoch!==ga4Epoch||!allowed())return;
  const ga=await loadGa4();
  if(epoch!==ga4Epoch||!allowed())return; // An opt-out during loading must win.
  ga.setGa4Enabled(true,landing??undefined);
  send(ga);
 }).catch(()=>{/* Analytics never interrupts Crew functions. */});
}
function updateGa4State(){
 if(!allowed()){
  ga4Epoch++;
  discardStartupUsage();
  if(!ga4Promise)landing=null;
  if(ga4Promise)void ga4Promise.then(ga=>ga.setGa4Enabled(false)).catch(()=>{});
  return;
 }
 const pathname=location.pathname;
 const at=Date.now();
 withGa4(ga=>ga.sendGa4PageView(pathname,at));
}
function visitor(){
 const existing=local(KEY);
 if(existing)return existing;
 const value=id();
 return store(KEY,value)?value:null;
}
function session(){
 try{
  const existing=sessionStorage.getItem(SESSION);
  if(existing)return existing;
  const value=id();
  sessionStorage.setItem(SESSION,value);
  return sessionStorage.getItem(SESSION)===value?value:null;
 }catch{return null}
}
/** UTC+8 Taiwan has no DST; a new date begins at local midnight, not after 24 hours. */
export const taipeiUsageDay=(at=Date.now())=>new Date(at+8*3600000).toISOString().slice(0,10);
export function taipeiDayGap(first:string,next:string){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(first)||!/^\d{4}-\d{2}-\d{2}$/.test(next))return -1;
 return Math.round((Date.parse(next+"T00:00:00Z")-Date.parse(first+"T00:00:00Z"))/86400000);
}
// Kept in sync with the report and dashboard by the analytics contract test.
const effectiveEvents=new Set<UsageEvent>(["ai_voice_exchange","teacher_conversation","friend_conversation","game_completed","vocabulary_practice","textbook_study","story_reading","story_narration","story_created","fortune_calculated","fortune_ai_interpreted","mate_briefing_ready","mate_handoff_completed","souls_created","souls_conversation","research_article_completed","text_chat_exchange","pronunciation_exchange","ai_talk_exchange","ai_talk_learner_joined","self_study_completed","self_study_marked","seo_quiz_completed","guest_trial_voice_exchange","shorts_conversation"]);
// Preserve the historical schema and exports; stop low-value or retired emissions.
const retiredEvents=new Set<UsageEvent>(["home_friend_chat","home_gift_view","home_gift_open","home_gift_result","home_gift_go","home_gift_minimize","timeline_view","timeline_conversation_start","timeline_user_spoke","timeline_ai_replied","timeline_conversation","timeline_session_end","town_enter","town_interaction","town_chat_click","town_3d_fallback","magic_enter","magic_spell","magic_challenge_answer","magic_panel_choice","magic_voice_connected","magic_voice_failed","magic_3d_fallback","magic_world_reset","menu_open","pwa_install_dismiss"]);
// Only passive startup observations may wait. The existing single-event API,
// dedupe, IDs and event vocabulary are unchanged; actual interactions stay immediate.
const startupEvents=new Set<UsageEvent>(["visitor_first_seen","retention_cohort_started","app_opened","user_returned","retention_d1_returned","retention_d7_returned","pwa_install_view","home_live_bubble_view","guest_trial_entry_view","guest_trial_unavailable"]);
let startupUsageReady=false;
let startupListening=false;
const startupPending:string[]=[];
function postUsage(body:string){
 try{void fetch("/api/usage/event",{
   method:"POST",headers:{"Content-Type":"application/json"},
   body,keepalive:true,credentials:"same-origin"
 }).catch(()=>{/* Analytics never interrupts Crew functions. */})}catch{/* best effort */}
}
function stopStartupListeners(){
 if(!startupListening)return;
 startupListening=false;
 window.removeEventListener("pagehide",flushStartupUsage);
 document.removeEventListener("visibilitychange",onStartupVisibility);
}
function discardStartupUsage(){
 startupPending.length=0;
 stopStartupListeners();
}
function flushStartupUsage(){
 startupUsageReady=true;
 stopStartupListeners();
 const pending=startupPending.splice(0);
 if(allowed())for(const body of pending)postUsage(body);
}
function onStartupVisibility(){
 if(document.visibilityState==="hidden")flushStartupUsage();
}
function queueStartupUsage(event:UsageEvent,body:string,now:number){
 // The server records ingestion time, so do not defer across Taipei midnight.
 const untilMidnight=86400000-((now+8*3600000)%86400000);
 if(startupUsageReady||!startupEvents.has(event)||document.visibilityState!=="visible"||
    untilMidnight<=STARTUP_MAX_WAIT*2||startupPending.length>=16){
  flushStartupUsage();
  if(allowed())postUsage(body);
  return;
 }
 startupPending.push(body);
 if(startupListening)return;
 startupListening=true;
 window.addEventListener("pagehide",flushStartupUsage);
 document.addEventListener("visibilitychange",onStartupVisibility);
}
/** Authorized emitter. Does not call day synchronization, avoiding recursive events. */
function sendUsageEvent(event:UsageEvent,detail:Detail="",collectFirstParty=true){
 const key=event+":"+detail,now=Date.now();
 const dedupeMs=event.startsWith("home_gift_")?300:2000;
 if(now-(recent.get(key)||0)<dedupeMs)return;
 recent.set(key,now);
 const pathname=location.pathname;
 withGa4(ga=>ga.sendGa4Event(event,detail,pathname));
 // Never manufacture an identity for an event that cannot be reliably deduplicated.
 if(!collectFirstParty)return;
 const visitorId=local(KEY),sessionId=session();
 if(!visitorId||!sessionId)return;
 const payload={event,detail,visitorId,sessionId,platform:usagePlatform()};
 queueStartupUsage(event,JSON.stringify(payload),now);
}
/** Start a cohort only for a genuinely new UUID; legacy UUIDs lack a reliable Taiwan day. */
function syncVisitDay(){
 const today=taipeiUsageDay(),previous=local(LOCAL_DAY),isNew=!local(KEY);
 if(!session()||!visitor())return false;
 if(!isNew&&previous===today)return true;
 // A stable ID may still record interactions, but do not invent an unpersisted cohort/day.
 if(isNew&&!store(COHORT_DAY,today))return true;
 if(!store(LOCAL_DAY,today))return true;
 if(isNew){
  sendUsageEvent("visitor_first_seen");
  sendUsageEvent("retention_cohort_started");
 }else if(previous&&previous<today){
  if(!store(RETURN_DAY,today))return true;
  sendUsageEvent("user_returned");
  const gap=taipeiDayGap(local(COHORT_DAY)||"",today);
  if(gap===1)sendUsageEvent("retention_d1_returned");
  if(gap===7)sendUsageEvent("retention_d7_returned");
 }
 return true;
}
/** Safe acquisition label for the /start -> login -> first voice funnel. */
export function funnelSourceDetail():"home_stranger"|""{
 try{
  if(new URLSearchParams(location.search).get("utm_source")==="home_stranger"){
   sessionStorage.setItem("crew_funnel_source_v1","home_stranger");
   return "home_stranger";
  }
  return sessionStorage.getItem("crew_funnel_source_v1")==="home_stranger"?"home_stranger":"";
 }catch{return ""}
}

export function trackUsageEvent(event:UsageEvent,detail:Detail=""){
 // UX eligibility is independent of analytics consent and stores no chat content.
 if(event==="friend_conversation"||event==="teacher_conversation"||event==="game_completed"||
    event==="story_created"||event==="fortune_calculated"||event==="mate_handoff_completed"){
  try{
   if(localStorage.getItem("crew_pwa_engaged_v1")!=="1"){
    localStorage.setItem("crew_pwa_engaged_v1","1");
    window.dispatchEvent(new Event("crew-pwa-engaged"));
   }
  }catch{/* Optional local-only state. */}
 }
 if(retiredEvents.has(event)||!allowed())return;
 const collectFirstParty=syncVisitDay();
 sendUsageEvent(event,detail,collectFirstParty);
 if(["ai_voice_exchange","teacher_conversation","friend_conversation","guest_trial_voice_exchange","pronunciation_exchange"].includes(event)&&local("crew_first_voice_exchange_v1")!=="1"&&store("crew_first_voice_exchange_v1","1")){
  sendUsageEvent("first_voice_exchange",funnelSourceDetail(),collectFirstParty);
 }
 if(!collectFirstParty)return;
 const today=taipeiUsageDay();
 if(effectiveEvents.has(event)&&local(RETURN_DAY)===today&&local(ENGAGED_DAY)!==today){
  if(store(ENGAGED_DAY,today))sendUsageEvent("user_returned_engaged");
 }
}
export function trackAppOpen(){
 if(!allowed())return;
 // A still-open tab may cross midnight: synchronize before the session guard.
 const collectFirstParty=syncVisitDay();
 try{
  if(sessionStorage.getItem("crew_usage_opened_v1")==="1")return;
  sessionStorage.setItem("crew_usage_opened_v1","1");
  if(sessionStorage.getItem("crew_usage_opened_v1")!=="1")return;
 }catch{return}
 sendUsageEvent("app_opened","",collectFirstParty);
}

/** Manual GA4 pageviews for React Router navigation (only safe campaign labels). */
export function trackLessonLanding(step:"open"|"answer"|"speak",slug:string){
 const {pathname,search}=window.location;
 withGa4(ga=>ga.sendGa4Event("lesson_"+step,slug,pathname,search));
}

export function trackPageView(pathname:string){
 const at=Date.now();
 withGa4(ga=>ga.sendGa4PageView(pathname,at));
}

/** Share telemetry uses fixed categories only; GA4 consent and safe page paths are unchanged. */
export function trackShareAction(action:import("../lib/shareTools").ShareAction,surface:import("../lib/shareTools").ShareSurface){
 const pathname=typeof location==="undefined"?"/":location.pathname;
 withGa4(ga=>ga.sendGa4Event("share_"+action,surface,pathname));
}
