import {useTranslation} from "react-i18next";
import {MyAccountGroups} from "./MyAccountGroups";
import {SectionFrame} from "./SectionFrame";
import type {IconName} from "../components/Icon";

export function MeSectionPage(){
 const {t}=useTranslation(["home","common"]);
 const items:{title:string;to:string;icon:IconName}[]=[
  {title:t("sectionHubs.me.groups.purchased"),to:"/fortune/purchases",icon:"book"},
  {title:t("sectionHubs.me.items.stories.title"),to:"/story/me",icon:"story"},
  {title:t("sectionHubs.me.items.gifts.title"),to:"/me/gifts",icon:"sparkles"},
  {title:t("shorts.translation"),to:"/explore/translate",icon:"audio-lines"},
  {title:t("common:nav.settings"),to:"/settings",icon:"settings"}
 ];
 return <SectionFrame section="me">
  <header className="crew-section-heading"><h1>{t("common:nav.me")}</h1></header>
  <MyAccountGroups items={items}/>
 </SectionFrame>;
}
export default MeSectionPage;
