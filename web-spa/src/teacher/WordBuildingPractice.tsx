import {useState} from "react";
import {useSearchParams} from "react-router-dom";
import {WORD_BUILDING_GROUPS} from "./wordBuilding";
import {SelfStudyQuiz} from "./SelfStudyQuiz";
import {StudyTeacherFollowUp} from "./StudyTeacherFollowUp";
import {SaveStudyItem} from "./LearningStudyNav";
import {PracticeRoom} from "./PracticeRoom";
import "./wordBuilding.css";

export function WordBuildingPractice({locale}:{locale:string}){
 const zh=locale.startsWith("zh"),ja=locale.startsWith("ja");
 const [params,setParams]=useSearchParams();
 const group=WORD_BUILDING_GROUPS.find(item=>item.id===params.get("group"))||WORD_BUILDING_GROUPS[0];
 const kinds=zh?{prefix:"字首",root:"字根",suffix:"字尾",family:"單字家族"}:ja?{prefix:"接頭辞",root:"語根",suffix:"接尾辞",family:"語族"}:{prefix:"Prefix",root:"Root",suffix:"Suffix",family:"Word family"};
 return <PracticeRoom language="en" title={zh?"單字拆解":ja?"単語の成り立ち":"Word building"} back="/teacher/phrasebook">
  <select className="practice-pattern" aria-label={zh?"選擇規律":ja?"パターンを選ぶ":"Choose a pattern"} value={group.id} onChange={e=>{const next=new URLSearchParams(params);next.set("group",e.target.value);setParams(next,{replace:true})}}>
   {WORD_BUILDING_GROUPS.map(item=><option key={item.id} value={item.id}>{kinds[item.kind]} · {item.pattern} · {zh?item.meaningZh:item.meaningEn}</option>)}
  </select>
  <PatternCards key={group.id} group={group} locale={locale}/>
 </PracticeRoom>;
}

function PatternCards({group,locale}:{group:typeof WORD_BUILDING_GROUPS[number];locale:string}){
 const zh=locale.startsWith("zh"),ja=locale.startsWith("ja");
 const [index,setIndex]=useState(0),[open,setOpen]=useState(false);
 const topic="English word building: "+group.pattern+" — "+group.meaningEn;
 const entry=group.words[index];
 function move(next:number){setIndex(next);setOpen(false)}
 return <section className="crew-learning-quiz crew-word-building">
  {entry?<article className="practice-example">
   <p className="meta">{group.pattern} · {zh?group.meaningZh:group.meaningEn} · {index+1} / {group.words.length}</p>
   <button className="practice-parts" type="button" aria-expanded={open} onClick={()=>setOpen(!open)}>
    {open?<><strong lang="en"><span className="crew-word-part-first">{entry[0]}</span> + <span className="crew-word-part-second">{entry[1]}</span></strong>
     <small>{zh?entry[3]:entry[4]}</small></>:<><strong lang="en">{entry[2]}</strong><small>{zh?"點一下拆開單字":ja?"タップして分解":"Tap to see the parts"}</small></>}
   </button>
   <SaveStudyItem key={entry[2]} text={entry[2]} translation={zh?entry[3]:entry[4]} notes={topic} language="en" category="vocab"/>
  </article>:<SelfStudyQuiz key={group.id} questions={group.questions} locale={locale} teacherTopic={topic}/>}
  <div className="practice-actions">
   <button type="button" className="btn secondary" disabled={index===0} onClick={()=>move(index-1)}>{zh?"上一張":ja?"前へ":"Previous"}</button>
   {entry&&index+1<group.words.length&&<button type="button" className="btn secondary" onClick={()=>move(index+1)}>{zh?"下一張":ja?"次へ":"Next"}</button>}
   {entry&&<button type="button" className="btn primary" onClick={()=>move(group.words.length)}>{zh?"測驗":ja?"クイズ":"Quiz"}</button>}
  </div>
  <StudyTeacherFollowUp topic={topic} locale={locale} compact/>
  <p className="meta">{zh?"字根與詞綴能提供線索，實際意思要看上下文，拼字也可能改變。":ja?"語の成り立ちは手がかりです。文脈で意味を確認しましょう。":"Word parts give clues. Check the context for the meaning and watch for spelling changes."}</p>
 </section>;
}
