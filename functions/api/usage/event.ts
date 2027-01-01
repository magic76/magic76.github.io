/**
 * Privacy-limited product analytics ingestion.
 * Client-provided event names are allowlisted; no chat content, keys, IP or URLs are persisted.
 */
type Dataset={writeDataPoint(point:{indexes:string[];blobs:string[];doubles:number[]}):void};
type SessionDb={prepare(sql:string):{bind(...values:(string|number)[]):{first<T>():Promise<T|null>}}};
type Context={request:Request;env:{ANALYTICS_ENGINE?:Dataset;CREW_AUTH_DB?:SessionDb}};
// Only explicit purchase clicks may be associated with a verified logged-in account.
// Never trust a user ID supplied by the browser or attach identity to general usage.
async function purchaseMember(request:Request,db?:SessionDb){
 if(!db)return "";
 const token=(request.headers.get("Cookie")||"").split(";").map(x=>x.trim()).find(x=>x.startsWith("__Host-crew_session="))?.slice("__Host-crew_session=".length)||"";
 if(!/^[A-Za-z0-9_-]{43}$/.test(token))return "";
 try{
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(token))),x=>x.toString(16).padStart(2,"0")).join("");
  const row=await db.prepare("SELECT user_id FROM crew_auth_sessions WHERE token_hash=? AND expires_at>?").bind(hash,Math.floor(Date.now()/1000)).first<{user_id:string}>();
  return typeof row?.user_id==="string"&&identifier.test(row.user_id)?row.user_id:"";
 }catch{return ""}
}
const events=new Set([
  "ai_voice_exchange",
  "app_opened","visitor_first_seen","user_returned",
  "retention_cohort_started","retention_d1_returned","retention_d7_returned","user_returned_engaged",
  "teacher_conversation","friend_conversation",
  "teacher_conversation_start","friend_conversation_start","timeline_conversation_start",
  "teacher_user_spoke","friend_user_spoke","timeline_user_spoke",
  "teacher_ai_replied","friend_ai_replied","timeline_ai_replied",
  "timeline_view","timeline_conversation","timeline_session_end",
  "game_open","game_started","game_completed",
  "game_route_loaded","game_route_stalled","game_route_asset_error",
  "teacher_session_end","friend_session_end",
  "seo_quiz_started","seo_quiz_completed","seo_quiz_cta_click","guide_cta_click","start_cta_click","start_quiz_started","start_view","quiz_start","quiz_complete","login_complete","first_voice_exchange","home_stranger_view","home_stranger_click",
  "vocabulary_practice","textbook_open","textbook_study",
  "shorts_view","shorts_chat_click","shorts_conversation","shorts_hook_click","shorts_story_followup",
  "story_reading","story_narration","story_created",
  "fortune_calculated","fortune_ai_interpreted","fortune_price_view","fortune_price_interest","fortune_identity_shared","fortune_identity_feedback","fortune_identity_copy_link",
  "commerce_offer_view","commerce_buy_click","commerce_login_click","commerce_free_exhausted","voice_paid_purchase_click","voice_paid_order_created","voice_paid_checkout_ready","voice_paid_payment_success","voice_paid_credit_granted",
  "fortune_paid_entry_view","fortune_paid_purchase_click","fortune_paid_order_created","fortune_paid_checkout_redirect","fortune_paid_payment_success","fortune_paid_payment_failed","fortune_paid_payment_canceled","fortune_paid_generation_started","fortune_paid_generation_completed","fortune_paid_generation_failed","fortune_paid_reader_opened","fortune_paid_pdf_downloaded",
  "gemini_key_missing","gemini_key_verified",
  "guest_trial_entry_view","guest_trial_unavailable","guest_trial_start_click","guest_trial_mic_denied","guest_trial_setup_failed",
  "guest_trial_voice_ready","guest_trial_voice_audio","guest_trial_voice_spoke","guest_trial_voice_exchange",
  "guest_trial_token_issued","guest_trial_token_failed","guest_trial_connected","guest_trial_connect_failed","guest_trial_ended","guest_trial_diagnostic",
  "home_friend_chat","home_friend_journey","home_entry_click","explore_entry_click","menu_open","menu_item_click","route_load_error","route_asset_error_context",
  "pwa_install_view","pwa_install_click","pwa_install_dismiss","pwa_install_success",
  "home_live_bubble_view","home_live_bubble_click","home_live_bubble_connected","home_live_bubble_conversation",
  "home_gift_view","home_gift_open","home_gift_result","home_gift_go","home_gift_minimize",
  "souls_open","souls_photo_ready","souls_created","souls_live_attempt","souls_live_connected","souls_live_failed","souls_user_input","souls_ai_replied","souls_conversation","souls_mask_repaired",
  "town_enter","town_interaction","town_chat_click","town_3d_fallback",
  "magic_enter","magic_spell","magic_challenge_answer","magic_panel_choice",
  "magic_voice_connected","magic_voice_failed","magic_3d_fallback","magic_world_reset",
  "mate_open","mate_briefing_ready","mate_handoff_started","mate_handoff_completed","mate_handoff_failed",
  "research_article_open","research_article_saved","research_article_completed","research_source_open",
  "pronunciation_started","pronunciation_exchange","pronunciation_failed","ai_talk_started","ai_talk_exchange","ai_talk_learner_joined","text_chat_exchange","self_study_started","self_study_completed","self_study_marked",
  "circle_thread_open","circle_post_published","circle_comment_posted"
]);
const details=new Set(["free","byok","paid","bazi_admin","tarot_admin","vedic_admin","voice_admin","","guest_config_unavailable","guest_login_required","guest_quota_exhausted","guest_capacity_limited","guest_verification_error","guest_verification_script_error","guest_verification_render_error","guest_verification_challenge_error","guest_verification_timeout","guest_verification_expired","guest_ticket_rejected","guest_ticket_request_failed","guest_token_rejected","guest_token_request_failed","guest_runtime_failed","guest_mic_failed","guest_session_failed","guest_voice_start","guest_text_start","ed_ending","travel_english","bazi","tarot","vedic","bazi_yes","bazi_partly","bazi_no","tarot_yes","tarot_partly","tarot_no","vedic_yes","vedic_partly","vedic_no","shorts_home","shorts_feed",
  "ai-english-speaking","ai-conversation-partner","travel-english-dialogues","english-pronunciation","gemini-key-for-ai-practice","ai-reading-aloud","japanese-learning","english-prefix-re","employee-english-training",
  "under_1m","from_1_to_3m","from_3_to_10m","over_10m",
  "under_1s","from_1_to_3s","from_3_to_8s","over_8s",
  "teacher","friend","under_15s","from_15_to_45s","from_45_to_60s","from_60_to_120s","from_120_to_180s","from_180_to_300s",
  "mira","ethan","hana","settings","learn","story","fortune","timeline","play","briefing","town","magic","mate","souls","shorts","circle",
  "home","explore","other","discover","me","footer","menu","nudge","native","asset","runtime","start",
  "android_app_google_play","home_stranger",
  "voice","demo","live","person","object","place","manual","render_error","unsupported","quiz","photo",
  "nonsense","crazy-court","taboo","1a2b","number-bomb","memory","gomoku","connect4","reversi","twenty-questions","mystery","werewolf"]);
const guestDiagnostics=new Set(["guest_config_unavailable","guest_login_required","guest_quota_exhausted","guest_capacity_limited","guest_verification_error","guest_verification_script_error","guest_verification_render_error","guest_verification_challenge_error","guest_verification_timeout","guest_verification_expired","guest_ticket_rejected","guest_ticket_request_failed","guest_token_rejected","guest_token_request_failed","guest_runtime_failed","guest_mic_failed","guest_session_failed","guest_voice_start","guest_text_start"]);
const routeAssetContexts=new Set(["home","friend","teacher","learn","play","fortune","explore","other"]);
const homeFriendJourney=/^(fresh|resume)_(pick|verify|reply)$/;
const homeFriendStage=/^(funny|casual|resume|fresh)_(pick|verify|reply|second)$/;
const platforms=new Set(["web","pwa","android_shell"]);
const identifier=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const json=(body:unknown,status:number)=>new Response(JSON.stringify(body),{
  status,headers:{"Content-Type":"application/json","Cache-Control":"no-store"}
});
export async function onRequestPost({request,env}:Context):Promise<Response>{
  // Unconfigured deployments should fail closed, without affecting product workflows.
  if(!env.ANALYTICS_ENGINE)return json({error:"Analytics binding unavailable"},503);
  const url=new URL(request.url);
  if(!["www.3sssi.com","3sssi.com","koolo.app"].includes(url.hostname))return json({error:"Production only"},403);
  const origin=request.headers.get("origin");
  if(origin!==url.origin||request.headers.get("sec-fetch-site")==="cross-site")return json({error:"Origin rejected"},403);
  if(!/^application\/json(?:\s*;|$)/i.test(request.headers.get("content-type")||""))return json({error:"JSON required"},415);
  const length=Number(request.headers.get("content-length")||"0");
  if(length>1024)return json({error:"Payload too large"},413);
  const agent=request.headers.get("user-agent")||"";
  if(/bot\b|spider|crawler|curl|wget|headless|lighthouse|playwright|puppeteer/i.test(agent))return new Response(null,{status:204});
  if(typeof request.cf?.botManagement?.score==="number"&&request.cf.botManagement.score<20)return new Response(null,{status:204});
  let body:unknown;
  try{
    const raw=await request.text();
    if(raw.length>1024)return json({error:"Payload too large"},413);
    body=JSON.parse(raw);
  }catch{return json({error:"Invalid JSON"},400)}
  if(!body||typeof body!=="object"||Array.isArray(body))return json({error:"Invalid event"},400);
  const value=body as Record<string,unknown>;
  if(typeof value.event!=="string"||!events.has(value.event)||
     typeof value.visitorId!=="string"||!identifier.test(value.visitorId)||
     typeof value.sessionId!=="string"||!identifier.test(value.sessionId)||
     typeof value.detail!=="string"||!(value.event==="home_friend_chat"?homeFriendStage.test(value.detail):value.event==="home_friend_journey"?homeFriendJourney.test(value.detail):value.event==="route_asset_error_context"?routeAssetContexts.has(value.detail):value.event==="guest_trial_diagnostic"?guestDiagnostics.has(value.detail):value.event.startsWith("guest_trial_voice_")?["teacher","friend"].includes(value.detail):details.has(value.detail)&&!guestDiagnostics.has(value.detail))||
     (value.platform!==undefined&&(typeof value.platform!=="string"||!platforms.has(value.platform)))){
    return json({error:"Invalid event"},400);
  }
  if(value.event==="ai_voice_exchange"?!["","free","byok","paid"].includes(value.detail):["free","byok","paid"].includes(value.detail))return json({error:"Invalid voice source detail"},400);
  if(value.event.startsWith("voice_paid_"))return json({error:"Server event required"},400);
  if(value.event.startsWith("commerce_")&&!(value.event==="commerce_free_exhausted"?value.detail==="voice":["bazi","tarot","vedic","bazi_admin","tarot_admin","vedic_admin","voice","voice_admin"].includes(value.detail as string)))return json({error:"Invalid commerce detail"},400);
  const blobs=[value.event,value.visitorId,value.detail,value.sessionId,value.platform||"legacy"];
  if(value.event==="commerce_buy_click"){
    const member=await purchaseMember(request,env.CREW_AUTH_DB);
    if(member)blobs.push("","","",member);
  }
  env.ANALYTICS_ENGINE.writeDataPoint({
    indexes:[value.visitorId],
    // blob5 is optional for compatibility with pre-deploy clients. Never infer legacy rows.
    blobs,
    doubles:[1]
  });
  return new Response(null,{status:204,headers:{"Cache-Control":"no-store"}});
}
export async function onRequest():Promise<Response>{
  return new Response(null,{status:405,headers:{Allow:"POST","Cache-Control":"no-store"}});
}
