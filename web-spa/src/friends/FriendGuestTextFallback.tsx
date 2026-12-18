import {lazy,Suspense,useRef} from "react";
import {useNavigate,useSearchParams} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {useTeacherStore} from "../store/teacherStore";
import {buildFriendSystem} from "./friendMemory";
import {getCrewFriend} from "./friendProfiles";
import {friendLanguageReminder} from "./friendLanguage";
import {useFriendTextViewport} from "./useFriendTextViewport";
const TextChatPanel=lazy(()=>import("../live/TextChatPanel").then(module=>({default:module.TextChatPanel})));

export function FriendGuestTextFallback(){
 const [params]=useSearchParams(),navigate=useNavigate(),{t}=useTranslation(["voice","common"]);
 const friend=getCrewFriend(params.get("id"));
 const language=useTeacherStore(s=>s.targetLanguage),nativeLanguage=useTeacherStore(s=>s.nativeLanguage);
 const mode=useTeacherStore(s=>s.friendChatMode),stage=useRef<HTMLElement|null>(null);
 useFriendTextViewport(true,stage);
 const back=()=>navigate("/friend/live?id="+encodeURIComponent(friend.id));
 return <><header className="app-header"><div className="shell inner"><button type="button" className="back-btn" onClick={back}>{t("common:guestTrial.retryMic")}</button><strong>{friend.name}</strong></div></header>
  <main className="session-shell friend-live-page"><div className="desktop-live-workspace friend-desktop-workspace"><section ref={stage} className="live-stage friend-live-stage friend-text-stage" aria-label={t("friendLive.stageAria",{name:friend.name})}>
   <Suspense fallback={<p role="status">{t("common:loading")}</p>}>
    <TextChatPanel system={buildFriendSystem(friend,language,nativeLanguage,mode)+"\n"+friendLanguageReminder(language,nativeLanguage,mode)}
     speaker={friend.name} sessionScope={"friend:"+friend.id} friendMode={mode} targetLanguage={language}/>
   </Suspense>
  </section></div></main></>;
}
