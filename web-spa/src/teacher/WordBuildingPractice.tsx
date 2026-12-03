import {useSearchParams} from "react-router-dom";
import {WORD_BUILDING_GROUPS} from "./wordBuilding";
import {SelfStudyQuiz} from "./SelfStudyQuiz";
import {StudyTeacherFollowUp} from "./StudyTeacherFollowUp";
import {SaveStudyItem} from "./LearningStudyNav";
import "./wordBuilding.css";

export function WordBuildingPractice({locale}:{locale:string}){
 const zh=locale.startsWith("zh"),ja=locale.startsWith("ja");
 const [params,setParams]=useSearchParams();
 const group=WORD_BUILDING_GROUPS.find(item=>item.id===params.get("group"))||WORD_BUILDING_GROUPS[0];
 const kinds=zh?{prefix:"字首",root:"字根",suffix:"字尾",family:"單字家族"}:ja?{prefix:"接頭辞",root:"語根",suffix:"接尾辞",family:"語族"}:{prefix:"Prefix",root:"Root",suffix:"Suffix",family:"Word family"};
 const topic="English word building: "+group.pattern+" — "+group.meaningEn;
 return <>
  <header className="hero crew-learning-page-heading"><h1>{zh?"單字拆解":ja?"単語の成り立ち":"Word building"}</h1><p>{zh?"記住單字的組成規律，而不是逐字死背。":ja?"単語の意味のある部分から、語彙を広げましょう。":"Learn meaningful word parts instead of memorizing isolated words."}</p></header>
  <section className="crew-learning-quiz crew-word-building">
   <label htmlFor="word-building-group">{zh?"選擇規律":ja?"パターンを選ぶ":"Choose a pattern"}</label>
   <select id="word-building-group" value={group.id} onChange={e=>{const next=new URLSearchParams(params);next.set("group",e.target.value);setParams(next,{replace:true})}}>{WORD_BUILDING_GROUPS.map(item=><option key={item.id} value={item.id}>{kinds[item.kind]} · {item.pattern} · {zh?item.meaningZh:item.meaningEn}</option>)}</select>
   <h2>{group.pattern} <small>{zh?group.meaningZh:group.meaningEn}</small></h2>
   <StudyTeacherFollowUp topic={topic} locale={locale} compact/>
   <div className="crew-word-building-list">{group.words.map(([first,second,word,meaningZh,meaningEn])=><article key={word}>
    <div><strong lang="en"><span className="crew-word-part-first">{first}</span><span className="crew-word-part-second">{second}</span></strong><small>{zh?meaningZh:meaningEn}</small></div>
    <SaveStudyItem key={word} text={word} translation={zh?meaningZh:meaningEn} notes={topic} language="en" category="vocab"/>
   </article>)}</div>
   <p className="meta">{zh?"拆解是理解線索，不是萬用翻譯規則。請用句子確認意思；有些字根是歷史來源，拼字也可能變化。":ja?"語の成り立ちは手がかりです。文脈で意味を確認しましょう。":"Word parts are clues, not universal translation rules. Check the context; some roots are historical and spelling can change."}</p>
   <SelfStudyQuiz key={group.id} questions={group.questions} locale={locale} teacherTopic={topic}/>
  </section>
 </>;
}
