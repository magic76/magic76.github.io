import {QuickDialog} from "../components/QuickDialog";
import {useState} from "react";
import {useTranslation} from "react-i18next";
import {useTeacherStore} from "../store/teacherStore";
import {friendSpokenLanguage} from "../friends/friendLanguage";
import {localizedNativeName} from "../teacher/teacherLocale";
import type {Shot} from "./photoNoteMedia";
import VoiceNotes from "./VoiceNotes";

export default function HomeNoteDialog({onClose}:{onClose:()=>void}){
 const [shot,setShot]=useState<Shot|null>(null);
 const native=useTeacherStore(s=>s.nativeLanguage),target=useTeacherStore(s=>s.targetLanguage);
 const {t,i18n}=useTranslation("homePhoto");
 return <QuickDialog title={t("lifeNote.capture")} onClose={onClose}><VoiceNotes shot={shot} changeShot={setShot} native={native} target={target}
  nativeName={localizedNativeName(native,i18n.resolvedLanguage||i18n.language)}
  targetName={t("friends:languages."+target,{defaultValue:friendSpokenLanguage(target)})}/></QuickDialog>;
}
