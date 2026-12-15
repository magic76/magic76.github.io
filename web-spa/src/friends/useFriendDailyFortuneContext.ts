import {useTranslation} from "react-i18next";
import {loadQuoteText} from "../pages/quoteCatalog";
import {useEffect,useState} from "react";

/** Loads the personal daily fortune context without blocking friend chat rendering. */
export function useFriendDailyFortuneContext({validDailyHash,personalChartHash,dailyLocale,dailyHandoff,dailyKind,language}:{
 validDailyHash:boolean;personalChartHash:string|null;dailyLocale:string;dailyHandoff:boolean;
 dailyKind:"bazi"|"numerology"|null;language:string;
}){
 const dailyLookupKey=validDailyHash?dailyLocale+":"+personalChartHash+":"+String(dailyKind)+":"+String(dailyHandoff):"";
 const [dailyLookup,setDailyLookup]=useState<{key:string;context:string;hash:string;handoff?:string}|null>(null);
 useEffect(()=>{
  if(!dailyLookupKey)return;
  let active=true;
  setDailyLookup(null);
  void Promise.all([import("../pages/personalDailyLine"),import("../pages/dailyFortuneReader")])
   .then(async ([{personalDailyLine},{buildDailyFortuneContext}])=>{
    const line=await personalDailyLine(dailyLocale,undefined,personalChartHash).catch(()=>null);
    const matching=!!line&&(!dailyHandoff||!dailyKind||line.card.kind===dailyKind);
    const handoff=dailyHandoff?(await import("../fortune/fortuneChatHandoff")).buildFortuneChatHandoff(matching?line!.card:null,personalChartHash!,dailyKind,dailyLocale,language):null;
    const handoffContext=handoff?await handoff:"";
    if(active)setDailyLookup({key:dailyLookupKey,hash:line?.hash||"",context:matching?buildDailyFortuneContext(line!.card):"",handoff:handoffContext});
   }).catch(()=>{if(active)setDailyLookup({key:dailyLookupKey,hash:"",context:""})});
  return()=>{active=false};
 },[dailyLookupKey,personalChartHash,dailyLocale,language,dailyHandoff,dailyKind]);
 const dailyFortune=dailyLookup?.key===dailyLookupKey&&dailyLookup.hash===personalChartHash&&dailyLookup.context?dailyLookup:null;
 const dailyLookupPending=Boolean(dailyLookupKey&&dailyLookup?.key!==dailyLookupKey);
 return {dailyLookup,dailyFortune,dailyLookupPending};
}

/** Quote loading is independent of the Live lifecycle. */
export function useDailyQuote(selectedQuote:{id:string}|undefined,language:string){
 const {t}=useTranslation(["friends","voice"]);
 const [quoteText,setQuoteText]=useState<{id:string;language:string;text:string}|null>(null);
 useEffect(()=>{
  let active=true;
  if(selectedQuote){
   void loadQuoteText(language,selectedQuote.id).then(text=>{
    if(active)setQuoteText({id:selectedQuote.id,language:language,text:text||""});
   });
  }
  return()=>{active=false};
 },[selectedQuote?.id,language]);
 const quotePending=Boolean(selectedQuote&&(quoteText?.id!==selectedQuote.id||quoteText?.language!==language));
 const dailyQuoteStarter=selectedQuote&&!quotePending&&quoteText?.text
  ?t("dailyQuoteStarter",{quote:quoteText.text}):undefined;
 return {quotePending,dailyQuoteStarter};
}
