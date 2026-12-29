import {useMemo} from "react";
import {CONFUSING_WORDS_TOPICS} from "./confusingWords";
import {WORKPLACE_WORDS} from "./workplaceWords";
import {SwipeVocabularyChallenge,type StudyCard} from "./SwipeVocabularyChallenge";
import {StudyMenu} from "./StudyMenu";

// Imported only for an explicit topic so the default deck need not load both catalogs.
export function TopicPractice({topic,zh}:{topic:"workplace"|"confusing";zh:boolean}){
 const pool=useMemo<StudyCard[]>(()=>{
  if(topic==="workplace")return WORKPLACE_WORDS.map(({term,meaningZh,exampleEn,exampleZh})=>{
   const item:StudyCard=[term,meaningZh,exampleEn,"","workplace",50];
   item.exampleTranslation=exampleZh;
   return item;
  });
  return CONFUSING_WORDS_TOPICS.map(({words,level,summaryZh,summaryEn})=>{
   const item:StudyCard=[
    words.map(([word])=>word).join(" / "),
    words.map(([word,ruleZh,ruleEn])=>word+" · "+(zh?ruleZh:ruleEn)).join("\n"),
    words.map(row=>row[3][0][0]).join(" "),level,"confusing",50
   ];
   item.exampleTranslation=zh?words.map(row=>row[3][0][1]).join(" "):undefined;
   item.notes=zh?summaryZh:summaryEn;
   return item;
  });
 },[topic,zh]);
 return <SwipeVocabularyChallenge key={topic} language="en" source="topic" pool={pool}><StudyMenu language="en"/></SwipeVocabularyChallenge>;
}
