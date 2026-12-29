import {Link,useLocation} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {useTeacherStore} from "../store/teacherStore";
import {reviewVocabularyPool} from "./vocabularyQueue";
import {type LearningLanguageCode,learningLanguageCode} from "./learningLanguages";
import {dueDeckItems} from "./learningDeck";
import "./studyMenu.css";

export function StudyMenu({language}:{language:LearningLanguageCode}){
 const {i18n}=useTranslation("teacher");
 const native=useTeacherStore(s=>s.nativeLanguage);
 const locale=i18n.resolvedLanguage||"en";
 const name=(zh:string,ja:string,en:string)=>locale.startsWith("zh")?zh:locale.startsWith("ja")?ja:en;
 const location=useLocation();
 const vocab="/teacher/vocabulary",phrase="/teacher/phrasebook",saved=phrase+"?view=review";
 const due=reviewVocabularyPool("due",native,language).length;
 const weak=reviewVocabularyPool("weak",native,language).length;
 const pending=dueDeckItems().filter(item=>(learningLanguageCode(item.language||"en")||"en")===language).length;
 function entry(to:string,text:string,count?:number){
  return <Link to={to} aria-current={location.pathname+location.search===to?"page":undefined}>{text}{count!==undefined&&<small>{count}</small>}</Link>;
 }
 return <nav className="study-menu" aria-label={name("練習選單","練習メニュー","Practice menu")}>
  <h3>{name("學習內容","学習内容","Study")}</h3>
  {entry(vocab,name("單字","英単語","Words"))}
  {entry(phrase,name("片語","フレーズ","Phrases"))}
  {entry(saved,name("收藏複習","保存・復習","Saved cards"))}
  {entry(phrase+"?view=word-building",name("單字拆解","単語の成り立ち","Word building"))}
  <h3>{name("複習與管理","復習と管理","Review & manage")}</h3>
  {entry(vocab+"?review=due",name("到期單字","復習単語","Due words"),due)}
  {entry(vocab+"?review=weak",name("易錯單字","苦手な単語","Weak words"),weak)}
  {entry(saved+"&due=1",name("到期收藏","復習する保存項目","Due saves"),pending)}
  {entry(saved+"&list=1",name("管理收藏","保存一覧","Manage saves"))}
  {entry(phrase+"?list=1",name("片語清單","フレーズ一覧","Phrase list"))}
  <h3>{name("測驗","テスト","Test yourself")}</h3>
  {entry(vocab+"?mode=choice",language==="en"?name("選擇題 · 可限時","選択問題・時間制限あり","Quiz · optional timer"):name("選擇題","選択問題","Quiz"))}
  {language==="en"&&<>
   {entry(vocab+"?mode=context",name("情境填空","文脈問題","Fill the gap"))}
   <h3>{name("主題題庫","テーマ","Topics")}</h3>
   {entry(vocab+"?topic=confusing",name("易混淆單字","紛らわしい単語","Confusing words"))}
   {entry(phrase+"?topic=collocations",name("搭配詞與句型","連語","Collocations"))}
   {entry(vocab+"?topic=workplace",name("職場單字","仕事の英語","Workplace"))}
  </>}
 </nav>;
}
