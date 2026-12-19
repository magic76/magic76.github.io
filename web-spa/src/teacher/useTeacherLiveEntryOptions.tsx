import {useTranslation} from "react-i18next";
import type {getTeacherProfile} from "./teacherProfiles";
import {teacherProfileDisplay} from "./teacherProfileLocale";

export function useTeacherLiveEntryOptions({profile,compact=false}:{profile:ReturnType<typeof getTeacherProfile>;compact?:boolean}){
 const {i18n:locale}=useTranslation(["lesson","teacher"]);
 return !compact&&<p>{teacherProfileDisplay(profile,locale.resolvedLanguage||"en").description}</p>;
}
