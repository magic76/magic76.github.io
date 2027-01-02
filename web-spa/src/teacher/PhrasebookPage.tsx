import {learningLanguageCode} from "./learningLanguages";
import{lazy,Suspense,useEffect,useMemo,useState}from"react";
import{PhraseRecording}from"./PhraseRecording";
import{EnglishListeningPractice}from"./EnglishListeningPractice";
import{useTranslation}from"react-i18next";
import{Link,Navigate,useSearchParams}from"react-router-dom";
import {useCorrectAnswerAdvance} from "./useCorrectAnswerAdvance";
import{LearningStudyNav}from"./LearningStudyNav";
import{SelfStudyHistoryPanel}from"./SelfStudyHistoryPanel";
import{addDeckItem,dueDeckItems,readLearningDeck,removeDeckItem,reviewDeckItem,type DeckItem}from"./learningDeck";
import{dailyPhrases}from"./dailyPhrases";
import{normalizeLearningLanguage,speakLearningText}from"./learningSpeech";
import{useTeacherStore}from"../store/teacherStore";
import{localizedVocabulary,hasLocalizedGloss}from"./vocabularyContent";
import{vocabularyIpa}from"./vocabularyIpa";
import{wordCoachCopy}from"./wordPronunciationCopy";
import"./learningFlow.css";

function unique<T extends{text:string}>(items:T[]){const seen=new Set<string>();return items.filter(item=>{const key=item.text.trim().toLocaleLowerCase();if(seen.has(key))return false;seen.add(key);return true})}

const SavedWordLookup=lazy(()=>import("./SavedWordLookup").then(m=>({default:m.SavedWordLookup})));
const PhraseSwipePractice=lazy(()=>import("./phraseSwipePractice"));
const WordBuildingPractice=lazy(()=>import("./WordBuildingPractice").then(m=>({default:m.WordBuildingPractice})));
export function PhrasebookPage(){
 const target=useTeacherStore(s=>s.targetLanguage),code=learningLanguageCode(target)||"en";
 const [params]=useSearchParams(),{t,i18n}=useTranslation("teacher");
 const view=params.get("view");
 // Keep saved listening-context URLs working, but retire the generic listening entry.
 if(view==="listening"&&!params.get("set"))return <Navigate to="/teacher/phrasebook?view=word-building" replace/>;
 if(view==="word-building")return <div className="crew-learning-focus crew-phrase-learning">
  <Suspense fallback={<p role="status" className="meta">{t("common:loading")}</p>}><WordBuildingPractice locale={i18n.resolvedLanguage||"en"}/></Suspense>
 </div>;
 const cards=params.get("list")!=="1"&&view!=="listening";
 if(cards&&view!=="review"){
  const collocations=code==="en"&&params.get("topic")==="collocations";
  return <Suspense fallback={<p role="status">{t("common:loading")}</p>}>
   <PhraseSwipePractice key={code+":"+collocations} code={code} collocations={collocations}/>
  </Suspense>;
 }
 return <PhrasebookSession key={code+":"+view+":"+cards+":"+params.get("due")} code={code} target={target}/>;
}
function PhrasebookSession({code,target}:{code:NonNullable<ReturnType<typeof learningLanguageCode>>;target:string}){
 const{t,i18n}=useTranslation("teacher");
 const [params]=useSearchParams();
 const view=params.get("view")==="review"?"review":params.get("view")==="listening"?"listening":"phrasebook";
 const dueOnly=params.get("due")==="1",zh=(i18n.resolvedLanguage||"en").startsWith("zh"),ja=(i18n.resolvedLanguage||"en").startsWith("ja");
 const[items,setItems]=useState<DeckItem[]>([]);
 const native=useTeacherStore(s=>s.nativeLanguage);
 const[activeLookup,setActiveLookup]=useState<string|null>(null);
 const glosses=useMemo(()=>view==="review"&&code==="en"?new Map(localizedVocabulary(native,code).filter(item=>hasLocalizedGloss(native,item[0],code)).map(item=>[item[0].toLowerCase(),item[1]])):new Map<string,string>(),[view,code,native]);
 const[deckState,setDeckState]=useState<"loading"|"ready"|"error">("loading");
 const[speechStatus,setSpeechStatus]=useState(""),[activePhrase,setActivePhrase]=useState<string|null>(null),[quizIndex,setQuizIndex]=useState(0),[quizAnswer,setQuizAnswer]=useState("");
 const due=dueDeckItems(items).length,visibleItems=dueOnly?dueDeckItems(items):[...items].sort((a,b)=>Number(dueDeckItems([b]).length)-Number(dueDeckItems([a]).length)),daily=useMemo(()=>dailyPhrases(code),[code]);
 const tag=(x:DeckItem)=>t("phrasebook.tags."+x.category,{defaultValue:t("phrasebook.tags.saved")});
 const stage=(x:DeckItem)=>t("phrasebook.stages."+(x.reviewCount>=5?"familiar":x.reviewCount>=2?"review":x.reviewCount>=1?"learning":"new"));
 function refresh(){
  try{setItems(readLearningDeck().filter(item=>(item.language?learningLanguageCode(item.language):"en")===code));setDeckState("ready")}
  catch{setItems([]);setDeckState("error")}
 }
 useEffect(refresh,[]);
 useEffect(()=>{setActivePhrase(null);setQuizAnswer("");setSpeechStatus("")},[view]);
 async function listen(text:string,language:string=code,slow=false){
  if(activePhrase)return;setSpeechStatus("");
  try{
   await speakLearningText(text,language,{speed:slow?"slow":"normal"});
  }catch(error){console.warn("[learning-speech]",error);setSpeechStatus(t("phrasebook.failed"))}
 }
 function togglePractice(id:string){setActivePhrase(value=>value===id?null:id)}
 function practiceButton(id:string){return <button type="button" className="btn secondary small" aria-expanded={activePhrase===id} onClick={()=>togglePractice(id)}>🎙 {t(activePhrase===id?"phrasebook.recordClose":"phrasebook.shadow")}</button>}
 function practicePanel(id:string,text:string,language:string){return activePhrase===id?<PhraseRecording key={id} text={text} language={language}/>:null}
 function saveDaily(text:string,translation:string){addDeckItem({category:"phrase",originalText:text,translation,notes:t("phrasebook.dailyNote"),language:code});refresh()}
 const legacyLanguage=(item:DeckItem)=>item.language?normalizeLearningLanguage(item.language):"en";
 const pool=useMemo(()=>unique([
  ...items.map(item=>({text:item.originalText,translation:item.translation,language:legacyLanguage(item)})),
  ...daily.map(item=>({...item,language:code}))
 ]),[items,daily,code]);
 const current=pool.length?pool[quizIndex%pool.length]:null;
 const correct=Boolean(view==="listening"&&current&&quizAnswer===current.text);
 function advanceListening(){setQuizAnswer("");setQuizIndex(value=>value+1)}
 useCorrectAnswerAdvance(correct,code+":"+view+":"+quizIndex,advanceListening);
 const choices=useMemo(()=>{
  if(!current)return[];
  const alternatives=pool.filter(item=>item.text!==current.text),selected=[current];
  for(let index=0;index<Math.min(2,alternatives.length);index++)selected.push(alternatives[(quizIndex+index)%alternatives.length]);
  const clean=unique(selected);
  if(clean.length<2)return clean;
  const shift=quizIndex%clean.length;
  return [...clean.slice(shift),...clean.slice(0,shift)];
 },[current,pool,quizIndex]);
 if(view==="review"&&params.get("list")!=="1"){
  if(deckState==="loading")return <p role="status">{t("common:loading")}</p>;
  if(deckState==="ready"&&visibleItems.length)return <Suspense fallback={<p role="status">{t("common:loading")}</p>}>
   <PhraseSwipePractice key={code+":review:"+dueOnly} code={code} saved={visibleItems} dueOnly={dueOnly}/>
  </Suspense>;
 }
 return <div className="crew-learning-focus crew-phrase-learning">
  <LearningStudyNav active={view}/>
  <section className="hero crew-learning-page-heading"><span className="kicker">{t("phrasebook.kicker")}</span><h1>{view==="review"?(zh?"學習收藏與複習":ja?"保存した教材と復習":"Saved learning & review"):view==="listening"?t("phrasebook.listeningTitle"):t("phrasebook.title")}</h1>{view==="phrasebook"&&<p>{t("phrasebook.intro")}</p>}</section>
  {speechStatus&&<p className="crew-learning-secondary-meta crew-phrase-speech-status" role="status">{speechStatus}</p>}

  {view==="phrasebook"&&<section className="crew-learning-quiz crew-phrase-daily">
   <div className="section-head"><div><span className="kicker">{t("phrasebook.todayKicker")}</span><h2>{t("phrasebook.todayTitle")}</h2></div><small>{target}</small></div>
   <div className="crew-phrase-daily-list">{daily.map((phrase,index)=><article key={phrase.text} className="crew-phrase-row">
    <span className="crew-phrase-number">{index+1}</span><div><strong>{phrase.text}</strong><small>{phrase.translation}</small></div>
    <div className="crew-phrase-inline-actions"><button className="btn secondary small" disabled={activePhrase!==null} onClick={()=>void listen(phrase.text)}>🔊 {t("phrasebook.listen")}</button><button className="btn secondary small" disabled={deckState!=="ready"} onClick={()=>saveDaily(phrase.text,phrase.translation)}>＋ {t("phrasebook.save")}</button>{practiceButton("daily:"+phrase.text)}</div>
    {practicePanel("daily:"+phrase.text,phrase.text,code)}
   </article>)}</div>
  </section>}

  {view==="listening"&&code==="en"&&<EnglishListeningPractice locale={i18n.resolvedLanguage||"en"}/>}
  {view==="listening"&&current&&choices.length>=3&&<section className="crew-learning-quiz crew-listening-game">
   <div className="section-head"><div><span className="kicker">{t("phrasebook.listeningKicker")}</span><h2>{t("phrasebook.listeningTitle")}</h2></div><small>{t("phrasebook.questionNumber",{count:quizIndex%pool.length+1})}</small></div>
   <p>{t("phrasebook.listeningPrompt")}</p>
   <button className="btn primary crew-learning-full-cta" disabled={activePhrase!==null} onClick={()=>void listen(current.text,current.language)}>▶ {t("phrasebook.playQuestion")}</button>
   <div className="crew-listening-choices">{choices.map(choice=><button key={choice.text} className={"quiz-choice "+(quizAnswer?(choice.text===current.text?"correct":choice.text===quizAnswer?"wrong":""):"")} disabled={Boolean(quizAnswer)} onClick={()=>setQuizAnswer(choice.text)}>{choice.text}</button>)}</div>
   {quizAnswer&&<div className="crew-learning-answer-feedback" role="status"><strong>{quizAnswer===current.text?t("phrasebook.correct"):t("phrasebook.tryAgain")}</strong><p>{current.text} · {current.translation}</p>{!correct&&<button className="btn secondary small" onClick={advanceListening}>{t("phrasebook.next")}</button>}</div>}
  </section>}

  {view==="review"&&code==="en"&&<SelfStudyHistoryPanel locale={i18n.resolvedLanguage||"en"}/>}
  {view==="review"&&<section className="section"><div className="section-head"><h2>{t("phrasebook.mySaved")}</h2>{deckState==="ready"&&<small>{t("phrasebook.savedCount",{count:items.length,due})}</small>}</div>
   <div className="actions">
   {visibleItems.length>0&&<Link className="btn primary small" to={dueOnly?"/teacher/phrasebook?view=review&due=1":"/teacher/phrasebook?view=review"}>{zh?"開始滑卡":ja?"カードで復習":"Review cards"}</Link>}
   <Link className={"btn small "+(dueOnly?"primary":"secondary")} to="/teacher/phrasebook?view=review&due=1&list=1">{zh?"待複習":ja?"復習対象":"Due"} ({due})</Link><Link className={"btn small "+(!dueOnly?"primary":"secondary")} to="/teacher/phrasebook?view=review&list=1">{zh?"全部收藏":ja?"すべての保存項目":"All saved"} ({items.length})</Link></div>
   <div className="learning-deck-list" aria-busy={deckState==="loading"}>
    {deckState==="loading"?<div className="learning-deck-card crew-learning-placeholder" role="status" aria-label={t("common:loading")}/>:
     deckState==="error"?<div className="notice" role="alert"><span>{t("phrasebook.readFailed")}</span><button className="btn secondary small" onClick={refresh}>{t("vocabulary.retry")}</button></div>:
     visibleItems.length?visibleItems.map(x=><article className="learning-deck-card" key={x.id}>
    <div className="row" style={{justifyContent:"space-between"}}><span className="pill">{tag(x)} · {stage(x)}</span><button className="text-button danger-text" onClick={()=>{if(activePhrase==="saved:"+x.id)setActivePhrase(null);removeDeckItem(x.id);refresh()}}>{t("phrasebook.delete")}</button></div>
    <h3>{x.originalText}</h3>{x.category==="vocab"&&code==="en"&&vocabularyIpa(x.originalText)&&<small lang="en">{vocabularyIpa(x.originalText)}</small>}{(x.translation||x.category==="vocab"&&glosses.get(x.originalText.toLowerCase()))&&<p className="translation">{x.translation||glosses.get(x.originalText.toLowerCase())}</p>}{x.notes&&<p className="meta">{x.notes}</p>}
    {x.category==="vocab"&&code==="en"&&!x.translation&&!glosses.has(x.originalText.toLowerCase())&&(activeLookup===x.id?<Suspense fallback={<p role="status">{t("common:loading")}</p>}><SavedWordLookup key={x.id} id={x.id} word={x.originalText} sentence={x.notes} native={native} onGloss={refresh}/></Suspense>:<button type="button" className="btn secondary small" onClick={()=>setActiveLookup(x.id)}>{wordCoachCopy(i18n.resolvedLanguage||i18n.language||"zh-TW").lookupSavedWord}</button>)}
    <div className="crew-phrase-card-actions"><button className="btn secondary small" disabled={activePhrase!==null} onClick={()=>void listen(x.originalText,legacyLanguage(x))}>🔊 {t("phrasebook.listen")}</button><button className="btn secondary small" disabled={activePhrase!==null} onClick={()=>void listen(x.originalText,legacyLanguage(x),true)}>🐢 {t("phrasebook.slow")}</button>{practiceButton("saved:"+x.id)}</div>
    {practicePanel("saved:"+x.id,x.originalText,legacyLanguage(x))}
    <div className="actions"><button className="btn secondary small" onClick={()=>{reviewDeckItem(x.id);refresh()}}>{t("phrasebook.reviewed")}</button>{x.nextReviewAt&&<small className="meta">{t("phrasebook.nextReview",{date:new Date(x.nextReviewAt).toLocaleDateString()})}</small>}</div>
   </article>):<div className="notice"><div><b>{dueOnly&&items.length?(zh?"今日已無待複習項目":ja?"今日の復習項目はありません":"No items due today"):t("phrasebook.emptyTitle")}</b><p>{dueOnly&&items.length?<Link to="/teacher/phrasebook?view=review">{zh?"複習全部收藏":ja?"すべて復習":"Review all saved cards"}</Link>:t("phrasebook.emptyDesc")}</p></div></div>}</div>
  </section>}
 </div>;
}
