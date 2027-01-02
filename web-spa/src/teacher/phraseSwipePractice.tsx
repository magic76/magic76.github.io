import {lazy,Suspense,useMemo} from "react";
import {useTranslation} from "react-i18next";
import type {LearningLanguageCode} from "./learningLanguages";
import type {DeckItem} from "./learningDeck";
import {dailyPhrases} from "./dailyPhrases";
import {dialogueLeads} from "./phraseSwipeDialogues";
import {vocabularyCatalog} from "./vocabularyCatalog";
import {localizedVocabulary,hasLocalizedGloss} from "./vocabularyContent";
import {useTeacherStore} from "../store/teacherStore";
import {SwipeVocabularyChallenge,type StudyCard} from "./SwipeVocabularyChallenge";
import {StudyMenu} from "./StudyMenu";

type Props={code:LearningLanguageCode;saved?:DeckItem[];dueOnly?:boolean;collocations?:boolean};

function deckCard(text:string,meaning:string,example:string,topic:string):StudyCard{
 return [text,meaning,example,"",topic,0];
}

function phraseCard(code:LearningLanguageCode,text:string,meaning:string):StudyCard{
 const lead=code==="en"?dialogueLeads[text]:undefined;
 const card=deckCard(text,meaning,lead?.[0]||"",lead?"dialogue":"phrase");
 card.exampleTranslation=lead?.[1]||"";
 return card;
}

// Keep the larger lookup bank out of the initial phrase and saved review routes.
const Collocations=lazy(async()=>{
 const {ENGLISH_LOOKUP_ITEMS}=await import("./englishLookupTools");
 const pool:StudyCard[]=[];
 const seen=new Set<string>();
 for(const row of ENGLISH_LOOKUP_ITEMS){
  if(row.group!=="collocations"&&row.group!=="spoken-patterns")continue;
  const key=row.expression.trim().toLowerCase();
  if(seen.has(key))continue;
  seen.add(key);
  const card=deckCard(row.expression,row.titleZh,row.exampleEn,row.group);
  card.exampleTranslation=row.exampleZh;
  pool.push(card);
 }
 return {default:function CollocationPractice(){
  return <SwipeVocabularyChallenge key="collocations" language="en" source="phrase" pool={pool}>
   <StudyMenu language="en"/>
  </SwipeVocabularyChallenge>;
 }};
});

export default function PhraseSwipePractice({code,saved,dueOnly=false,collocations}:Props){
 const {t}=useTranslation("teacher");
 const native=useTeacherStore(s=>s.nativeLanguage);
 const pool=useMemo(()=>{
  if(collocations)return [];
  if(saved){
   const byExample=new Map(vocabularyCatalog(code).filter(w=>w[2]).map(w=>[w[2].trim().toLowerCase(),w]));
   const byWord=new Map(localizedVocabulary(native,code).filter(w=>hasLocalizedGloss(native,w[0],code)).map(w=>[w[0].trim().toLowerCase(),w]));
   return saved.map(item=>{
    if(item.category==="vocab"){
     const match=byWord.get(item.originalText.trim().toLowerCase());
     const notes=item.notes||"",hasExample=notes.toLowerCase().includes(item.originalText.toLowerCase());
     const card=deckCard(item.originalText,item.translation||match?.[1]||"",hasExample?notes:match?.[2]||"","vocab");
     card.savedId=item.id;if(!hasExample)card.notes=notes;return card;
    }
    const match=!item.translation?byExample.get(item.originalText.trim().toLowerCase()):undefined;
    const card=phraseCard(code,item.originalText,item.translation||match?.[1]||"");
    card.savedId=item.id;
    card.notes=item.notes||"";
    return card;
   });
  }
  // Daily order starts with today's ten and continues through the other batches.
  return dailyPhrases(code,new Date(),100).map(item=>phraseCard(code,item.text,item.translation));
 },[code,saved,collocations,native]);
 if(collocations)return <Suspense fallback={<p role="status">{t("common:loading")}</p>}><Collocations/></Suspense>;
 const source=saved?"saved":"phrase";
 return <SwipeVocabularyChallenge key={code+":"+source+":"+dueOnly} language={code} source={source} pool={pool} dueOnly={dueOnly}>
  <StudyMenu language={code}/>
 </SwipeVocabularyChallenge>;
}
