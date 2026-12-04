import {Fragment} from "react";
import {Link} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {Arrow} from "../components/Arrow";
import {Icon,type IconName} from "../components/Icon";
import {trackUsageEvent} from "../analytics/usage";
import {LatestBriefingTitle} from "../briefing/LatestBriefingTitle";
import {ExploreArtwork,type ExploreKind} from "./ExploreArtwork";
import {SectionFrame} from "./SectionFrame";
import "./crewExplore.css";
type Entry={title:string;desc:string;to:string;icon:IconName;tag?:string};
type PageCopy={eyebrow:string;title:string;intro:string;hero:Entry;items:Entry[]};
const copy:PageCopy={
  eyebrow:"Koolo EXPLORE",title:"探索",intro:"今天想探索什麼？選一件讓你好奇的事，從這裡開始。",
  hero:{title:"命理探索 Fortune",desc:"我的命盤、歷史紀錄、新命盤與 Koolo Friend 講解，全部從這裡開始。",to:"/fortune",icon:"fortune",tag:"命盤與人生"},
  items:[
   {title:"互動遊戲",desc:"海龜湯、猜詞、1A2B 與更多遊戲。",to:"/games",icon:"play"},
   {title:"互動故事 Story",desc:"創作、閱讀並探索角色的故事。",to:"/story",icon:"story"},
   {title:"研究情報 Briefing",desc:"AI 技術、研究與新發現。",to:"/research",icon:"book"},
   {title:"交流圈",desc:"分享、交換與社群交流。",to:"/circle",icon:"cards"}
  ]
 };
const englishCopy:PageCopy={
  eyebrow:"Koolo EXPLORE",title:"Explore",intro:"What are you curious about today? Choose something interesting to discover.",
  hero:{title:"Fortune exploration",desc:"Your charts, saved history, new readings and friend explanations in one place.",to:"/fortune",icon:"fortune",tag:"Your charts"},
  items:[
   {title:"Interactive games",desc:"Mystery stories, Taboo, numbers and more.",to:"/games",icon:"play"},
   {title:"Koolo Story",desc:"Write, read and explore interactive stories.",to:"/story",icon:"story"},
   {title:"Koolo Briefing",desc:"Explore AI technology and research briefings.",to:"/research",icon:"book"},
   {title:"Community circle",desc:"Browse local exchange and community posts.",to:"/circle",icon:"cards"}
  ]
 };

const exploreKinds:readonly ExploreKind[]=["fortune","games","story","research","circle"];
// Keep the Circle pilot configured but out of the public navigation.
const showCircleInExplore=false;
function recordExploreEntry(to:string){
 const root=to.split(/[?#]/,1)[0].split("/")[1];
 const category={fortune:"fortune",games:"play",story:"story",research:"briefing",circle:"circle",mate:"mate",teacher:"learn"} as const;
 const detail=category[root as keyof typeof category];
 if(detail)trackUsageEvent("explore_entry_click",detail);
}
export function ExploreSectionPage(){
 const {t,i18n}=useTranslation("home");
 const source=i18n.language!=="zh-TW"?englishCopy:copy;
 const kinds=["games","story","research","circle"] as const;
 const x={
  ...source,title:t("sectionExplore.title"),intro:t("sectionExplore.intro"),
  hero:{...source.hero,title:t("sectionExplore.fortune.title"),desc:t("sectionExplore.fortune.desc")},
  items:source.items.map((item,i)=>({...item,title:t("sectionExplore."+kinds[i]+".title"),desc:t("sectionExplore."+kinds[i]+".desc")}))
   .filter(item=>showCircleInExplore||item.to!=="/circle")
 };
 return <SectionFrame section="explore">
  <header className="crew-section-heading">
   <span className="kicker">{x.eyebrow}</span><h1>{x.title}</h1><p>{x.intro}</p>
  </header>
  <section className="crew-explore-grid" aria-label={t("sectionExplore.destinations")}>
   {[x.hero,...x.items].map((item,i)=>({item,kind:exploreKinds[i]})).filter(({kind})=>kind!=="story").map(({item,kind})=><Fragment key={item.to}>
    {kind==="research"&&
     <Link className="crew-explore-tile crew-explore-souls" data-kind="souls" to="/souls" onClick={()=>trackUsageEvent("explore_entry_click","souls")}>
      <div className="crew-explore-art"><ExploreArtwork kind="souls"/></div>
      <span className="crew-explore-text">
       <strong>{t("sectionExplore.souls.title")}</strong>
       <small>{t("sectionExplore.souls.desc")}</small>
      </span>
      <Arrow direction="right" className="crew-explore-arrow"/>
     </Link>
    }
    <Link className="crew-explore-tile" to={item.to} onClick={()=>recordExploreEntry(item.to)} data-kind={kind}>
     <div className="crew-explore-art"><ExploreArtwork kind={kind}/></div>
     <span className="crew-explore-text"><strong>{item.title}</strong>{kind==="research"?<LatestBriefingTitle fallback={item.desc}/>:<small>{item.desc}</small>}</span>
     <Arrow direction="right" className="crew-explore-arrow"/>
    </Link>
   </Fragment>)}
   <Link className="crew-explore-tile" data-kind="translation" to="/explore/translate">
    <div className="crew-explore-art crew-explore-translation-art" aria-hidden="true"><span>文</span><Icon name="audio-lines"/><span>A</span></div>
    <span className="crew-explore-text"><strong>{i18n.language==="zh-TW"?"即時翻譯":"Live translation"}</strong><small>{i18n.language==="zh-TW"?"雙向語音翻譯，選擇喜歡的朋友音色。":"Two-way voice translation with your favorite Friend’s voice."}</small></span>
    <Arrow direction="right" className="crew-explore-arrow"/>
   </Link>
  </section>
 </SectionFrame>;
}
export default ExploreSectionPage;
