import {lazy,Suspense} from "react";
import {useTranslation} from "react-i18next";
import {buildFriendSystem} from "./friendMemory";
import {getCrewFriend} from "./friendProfiles";
import {friendLanguageReminder,type FriendChatLanguageMode} from "./friendLanguage";
const TextChatPanel=lazy(()=>import("../live/TextChatPanel").then(module=>({default:module.TextChatPanel})));

export function FriendGuestTextFallback({id,name,language,nativeLanguage,mode,onBack}:{id:string;name:string;language:string;nativeLanguage:string;mode:FriendChatLanguageMode;onBack:()=>void}){
 const {t}=useTranslation(["voice","common"]);
 return <div className="friend-guest-text-fallback">
  <button type="button" className="btn secondary" onClick={onBack}>{t("common:guestTrial.retryMic")}</button>
  <Suspense fallback={<p role="status">{t("common:loading")}</p>}>
   <TextChatPanel system={buildFriendSystem(getCrewFriend(id),language,nativeLanguage,mode)+"\n"+friendLanguageReminder(language,nativeLanguage,mode)}
    speaker={name} sessionScope={"friend:"+id} friendMode={mode} targetLanguage={language}/>
  </Suspense>
 </div>;
}
