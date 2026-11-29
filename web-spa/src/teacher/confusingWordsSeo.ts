import {CONFUSING_WORDS_TOPICS,type ConfusingWordsTopic} from "./confusingWords";
export const CONFUSING_WORDS_PATH="/teacher/confusing-words";
export function confusingWordsSeo(topic:ConfusingWordsTopic|undefined,locale:string){
 const zh=locale.startsWith("zh");
 if(!topic)return {title:zh?"英文易混淆單字：30 組用法比較與測驗｜Koolo":"30 commonly confused English word groups with quizzes | Koolo",description:zh?"免費學習 say/tell、borrow/lend 等 30 組英文易混淆詞，122 個雙語例句與 150 題互動測驗，逐題解析。":"Study 30 commonly confused English word groups with 122 examples, 150 interactive questions and explanations. Free self-study."};
 const words=topic.words.map(word=>word[0]).join(" / ");
 return {title:zh?words+" 差在哪？用法、例句與測驗｜Koolo":words+": differences, examples and quiz | Koolo",
  description:zh?words+"："+topic.summaryZh+"。免費比較常見用法、閱讀雙語例句並做 5 題互動測驗。":words+": "+topic.summaryEn+". Compare common usage, study examples and try five free questions with explanations."};
}
export function confusingWordsSeoPages(){
 return ["zh-TW","en"].flatMap(locale=>[undefined,...CONFUSING_WORDS_TOPICS].map(topic=>({locale,path:CONFUSING_WORDS_PATH+(topic?"/"+topic.slug:""),slug:topic?.slug,...confusingWordsSeo(topic,locale)})));
}
