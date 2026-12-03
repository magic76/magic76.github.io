import {useTranslation} from "react-i18next";
export function FriendCallMenuPreferences({hintsEnabled,hintsLocked,onHintsToggle,translationEnabled,onTranslationToggle,showHints=true}:{hintsEnabled:boolean;hintsLocked:boolean;onHintsToggle:()=>void;translationEnabled:boolean;onTranslationToggle:()=>void;showHints?:boolean}){
 const {t}=useTranslation("voice");
 return <div className="friend-call-menu-preferences">
  {showHints&&<button type="button" className="friend-call-preference-row" role="switch" aria-checked={hintsEnabled} disabled={hintsLocked} onClick={onHintsToggle}>
   <span className="friend-call-preference-label"><span>{t("suggestReplies.label")}</span>{hintsLocked&&<small>{t("suggestReplies.nextCall")}</small>}</span>
   <span className="friend-call-toggle" aria-hidden="true"/>
  </button>}
  <button type="button" className="friend-call-preference-row" role="switch" aria-checked={translationEnabled} onClick={onTranslationToggle}>
   <span className="friend-call-preference-label">{t("callCaptions.showTranslation")}</span>
   <span className="friend-call-toggle" aria-hidden="true"/>
  </button>
 </div>;
}
