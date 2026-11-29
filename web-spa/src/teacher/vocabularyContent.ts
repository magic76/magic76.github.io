import {learningStorageKey,type LearningLanguageCode} from "./learningLanguages";
import{vocabularyCatalog,type VocabularyWord}from"./vocabularyCatalog";
import type{NativeLanguage}from"./teacherLocale";
// Read legacy per-language caches without generating new material or calling an API.
const PREFIX="crew_teacher_vocab_content_v2_";
type Content={translations:Record<string,string>;examples:Record<string,string>;generated:VocabularyWord[];updatedAt:number};
const empty=():Content=>({translations:{},examples:{},generated:[],updatedAt:0});
function read(native:NativeLanguage,language:LearningLanguageCode="en"):Content{
 try{const v=JSON.parse(localStorage.getItem(learningStorageKey(PREFIX+native,language))||"null");
 return v&&typeof v==="object"?{...empty(),...v}:empty()}catch{return empty()}
}
const wordId=(s:string)=>s.trim().toLocaleLowerCase();
export function localizedVocabulary(native:NativeLanguage,language:LearningLanguageCode="en"):VocabularyWord[]{
 const data=read(native,language),unique=new Map<string,VocabularyWord>();
 for(const w of [...vocabularyCatalog(language),...data.generated]){
  const id=wordId(w[0]);if(!id||unique.has(id))continue;
  const gloss=native==="zh-TW"?w[1]:data.translations[id]||w[1];
  unique.set(id,[w[0],gloss,data.examples[id]||w[2],w[3],w[4],w[5]]);
 }
 return[...unique.values()];
}
export function hasLocalizedGloss(native:NativeLanguage,word:string,language:LearningLanguageCode="en"){return native==="zh-TW"||Boolean(read(native,language).translations[wordId(word)])}
