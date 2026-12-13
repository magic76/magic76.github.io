import {useMemo} from "react";
import {useTranslation} from "react-i18next";
import {getHomeChatTopic} from "./friendMemory";

/** Keep home-only prompts independent of the voice session and its opening. */
export function useHomeFriendStarters(enabled:boolean,friendId:string,language:string){
 const {t}=useTranslation(["friends","voice"]);
 const topic=useMemo(()=>enabled?getHomeChatTopic(friendId,language):undefined,[enabled,friendId,language]);
 return enabled?(topic
  ?[t("home:chatChoices.about",{topic:topic.title}),t("home:chatChoices.fresh")]
  :[t("home:chatChoices.funny"),t("home:chatChoices.casual")]):[];
}
