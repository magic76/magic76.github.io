import{createPortal}from"react-dom";
import{Link}from"react-router-dom";
import{LiveControls}from"../live/LiveControls";
import{GuestLiveStarter}from"../live/GuestLiveStarter";
import{GuestTrialCountdown,GuestTrialFinish}from"../live/GuestTrialExperience";
import{geminiKey}from"../lib/runtime";
import{TARGET_LANGUAGES}from"./targetLanguages";
import{TeacherAvatar}from"./TeacherAvatar";
import{Arrow}from"../components/Arrow";
import{teacherCallStatusKey}from"./teacherCallStatus";
import{FriendCallControls}from"../friends/FriendCallControls";
import{FriendVoiceMute}from"../friends/FriendVoiceMute";
import{PronunciationFeedback}from"./PronunciationFeedbackCards";
import type{PronunciationCoachModel}from"./PronunciationPage";

export function PronunciationCoachView({model}:{model:PronunciationCoachModel}){
 const {t,label,profile,presenceState,voiceConnected,live,nextPending,waitingForPassage,preparingPassage,visualUnavailable,active,callScreen,endCall,debugPanel,selected,levelId,quote,text,readingParts,selectedWords,toggleReadingWord,canSend,missingPassage,targetInfo,visibleReading,wordsRemaining,wordLessonBusy,queueWordLesson,recognitionGap,feedback,diagnosticVoiceNote,vocabularyRows,uncertainTranscript,guestStarted,target,board,s,choose,automatic,custom,passages,levels,setLevelId,topic,setTopic,draft,setDraft,visiblePassages,valid,prepareNewReading,setGuestVisualGranted,setGuestStarted,navigate}=model;
 const identity=(
 <section className="hero pronunciation-coach-heading" data-testid="pronunciation-teacher-presence">
  <div className="friend-voice-avatar-anchor"><div className="teacher-presence-shell" data-state={presenceState} data-voice-connected={voiceConnected||undefined} data-output-muted={(voiceConnected&&live.volume===0)||undefined}><span className="teacher-presence-orbit" aria-hidden="true"/><div className={"teacher-live-avatar teacher-presence "+presenceState}><TeacherAvatar profile={profile}/></div></div>{voiceConnected&&<FriendVoiceMute volume={live.volume} onVolume={live.setVolume} compact/>}</div>
  <div className="pronunciation-coach-identity"><h1 id="pronunciation-call-title">{t("pronunciation.title")}</h1><span className="status connected" data-state={presenceState} role="status" aria-live="polite"><i className="status-dot"/><span>{nextPending?label("正在準備新文章","新しい文章を準備中","Preparing next passage"):waitingForPassage?(preparingPassage?label("老師正在出題","講師が出題中","Preparing passage"):visualUnavailable?label("無法顯示文章","文章を表示できません","Passage unavailable"):label("尚未出題，請重試","未出題・再試行","Passage missing · retry")):t(teacherCallStatusKey(live),{name:profile.name})}</span></span></div>
 </section>
 );
 if(active)return createPortal(
  <div ref={callScreen} className="pronunciation-call-screen friend-live-page" role="dialog" aria-modal="true" aria-labelledby="pronunciation-call-title" tabIndex={-1}>
   <section className="friend-phone-stage pronunciation-call-stage" data-state={live.state}>
    <div className="pronunciation-call-header">
     <button type="button" className="pronunciation-call-back" aria-label={t("voice:friendLive.backAria")} disabled={live.state==="ending"||live.state==="reporting"} onClick={()=>void endCall()}><Arrow direction="left" className="crew-arrow--plain"/></button>
     {identity}
    </div>
    <div className="pronunciation-call-scroll" data-testid="pronunciation-call-scroll" role="region" aria-label={label("朗讀與糾音","音読と発音指導","Reading and feedback")} tabIndex={0}>
     {debugPanel}
 <section className="section reading-board pronunciation-coach-target" aria-live="polite">
  <h2>{label("朗讀內容","音読する文章","Read aloud")}{selected.id==="auto"&&<span className="pill" title={label("初始難度","最初のレベル","Starting level")}>{label("初始","初期","Initial")} {levelId}</span>}</h2>
  <div className="reading-text" data-testid="pronunciation-reading-target">{preparingPassage?label("老師正在準備新的朗讀短文…","講師が新しい音読文章を準備しています…","Your teacher is preparing a new passage…"):(quote||text)?readingParts.map((part,i)=>{
   const content=part.marked?<mark className="pronunciation-reading-mark" data-assessment={part.assessment} title={part.assessment==="REFINE"?label("發音精修","発音の改善","Pronunciation refinement"):label("老師指出需修正的發音","発音の修正箇所","Pronunciation to practice")}>{part.text}</mark>:part.text;
   const word=part.word;
   return word?<button key={i} type="button" className="pronunciation-word-select" aria-pressed={selectedWords.includes(word.toLowerCase())} onClick={()=>toggleReadingWord(word)}>{content}</button>:<span key={i}>{content}</span>;
  }):label("老師尚未顯示短文","講師がまだ文章を表示していません","Your teacher has not displayed a passage yet")}</div>
  {selected.id==="auto"&&!quote&&canSend&&<div className="pronunciation-passage-retry"><p className="meta">{visualUnavailable?label("此連線無法顯示 AI 文章，請重新連線或選擇教材。","文章を表示できません。再接続するか教材を選んでください。","This connection cannot display AI passages. Reconnect or choose material."):label("老師還沒顯示文章，可以請老師再出一次。","文章の作成をもう一度依頼できます。","Ask your teacher to generate the passage again.")}</p>{!visualUnavailable&&<button type="button" className="btn secondary" onClick={()=>live.retryOpeningArticle()}>{label("請老師出題","文章を作成","Generate passage")}</button>}</div>}
  {live.passageRequest==="failed"&&!missingPassage&&<p className="meta" role="status">{label("新文章未成功產生，請再按下一段。","新しい文章を作成できませんでした。もう一度お試しください。","No new passage was received. Tap Next passage to retry.")}</p>}
  {targetInfo.code==="en"&&visibleReading&&<div className="pronunciation-word-legend"><p>{label("點選單字，朗讀糾音後一起講解。","単語を選ぶと、音読の指導後に解説します。","Select words to learn after reading feedback.")}</p>{wordsRemaining>0&&<button type="button" className="btn secondary pronunciation-word-teach" data-testid="pronunciation-teach-words" disabled={wordLessonBusy||nextPending} onClick={queueWordLesson}>{wordLessonBusy?label("等待講解","解説待ち","Waiting for explanation"):label("直接講解單字","単語をすぐ解説","Explain words now")} ({wordsRemaining})</button>}</div>}
  {readingParts.some(part=>part.marked)&&<p className="pronunciation-mark-legend">{label("紅色：需修正 · 黃色：發音精修","赤：要修正・黄：発音の改善","Red: correction · Yellow: refinement")}</p>}
  {(quote||text)&&<p className="meta">{label("老師說完後，想念多少就念多少，也可以直接提問或請老師換文章。","講師の話が終わったら、好きな箇所を音読したり質問したりできます。","Read any part aloud, ask a question, or request a new passage.")}</p>}
  {recognitionGap&&<div className="pronunciation-asr-warning" data-testid="pronunciation-recognition-gap" role="status"><strong>{label("建議局部重念","部分的な再音読がおすすめ","Suggested short repeat")}</strong><p>{recognitionGap}</p><span>{label("這段字幕與原文差異較大，需再確認；不代表你發音錯誤。","字幕と原文に大きな差があります。発音の誤りとは限りません。","The transcript differs from the passage here. This is not proof of a pronunciation error.")}</span></div>}
  {(feedback.length>0||diagnosticVoiceNote)&&<div className="pronunciation-coach-feedback" data-testid="pronunciation-feedback" data-board-state={feedback.length?"material":"voice-only"}>
   <h3>{label("老師的指導","講師からのアドバイス","Teacher guidance")}</h3>
   {feedback.length>0?<PronunciationFeedback blocks={feedback} label={label}/>:<p className="pronunciation-coach-note">{diagnosticVoiceNote}</p>}
  </div>}
  {vocabularyRows.length>0&&<div className="pronunciation-coach-feedback" data-testid="pronunciation-word-lessons"><h3>{label("單字講解","単語の解説","Word explanations")}</h3><PronunciationFeedback blocks={vocabularyRows} label={label}/></div>}
 </section>
 {live.input&&<section className="section live-transcript"><div className="live-line user show"><small>{uncertainTranscript?label("語音辨識不確定","音声認識が不確かです","Uncertain recognition"):t("pronunciation.youRead")}</small><span>{live.input}</span>{uncertainTranscript&&<p className="pronunciation-asr-warning">{label("字幕可能誤判語言，不代表你念錯。老師仍依原始語音指導。","字幕の言語が誤認識された可能性があります。発音の誤りとは限りません。","The transcript may have the wrong language; this does not establish a pronunciation error. Your teacher receives the original audio.")}</p>}</div></section>}
    </div>
    <footer className="pronunciation-call-dock" data-testid="pronunciation-call-dock">
  <div className="live-presets pronunciation-call-shortcuts">
   <button type="button" disabled={!canSend||!(quote||text)} onClick={()=>live.sendControl("Demonstrate the current visible reading passage slowly ONCE, without explanation or recap, then stop and wait for my reading.")}>{t("pronunciation.model")}</button>
   <button type="button" disabled={!canSend||!(quote||text)} onClick={()=>live.sendControl("Keep the current passage visible. Help me retry the part I just practiced, or suggest a short useful fragment. Let me decide when to continue.")}>{t("pronunciation.again")}</button>
   <button type="button" disabled={!canSend||missingPassage||visualUnavailable} onClick={()=>live.requestNextPassage()}>{nextPending?label("出題中…","出題中…","Preparing…"):label("下一段","次の段落","Next passage")}</button>
  </div>

     {guestStarted&&<GuestTrialCountdown secondsLeft={live.guestSecondsLeft}/>}
     <FriendCallControls live={live} onEnd={endCall} disableInterrupt={missingPassage||nextPending}/>
    </footer>
   </section>
  </div>,document.body);
 return <>
 {identity}
 {debugPanel}
 <section className="section pronunciation-coach-source">
  <label className="label">{t("textbook.targetLanguage")}<select className="field" value={target} disabled={selected.id!=="auto"&&selected.id!=="custom"} onChange={e=>{board.reset();s.setTargetLanguage(e.target.value)}}>{TARGET_LANGUAGES.map(item=><option key={item.code} value={item.value}>{t("friends:languages."+item.value,{defaultValue:item.spoken})}</option>)}</select></label>
  <div className="live-presets" role="group" aria-label={label("朗讀來源","音読教材","Reading source")}>
   <button type="button" aria-pressed={selected.id==="auto"} onClick={()=>choose(automatic)}>{label("老師出題","講師が出題","Teacher's choice")}</button>
   <button type="button" aria-pressed={selected.id!=="auto"&&selected.id!=="custom"} onClick={()=>choose(passages[0])}>{label("指定教材","教材を選ぶ","Choose material")}</button>
   <button type="button" aria-pressed={selected.id==="custom"} onClick={()=>choose(custom)}>{label("自訂朗讀","自由入力","Custom text")}</button>
  </div>
  {selected.id==="auto"?<><label className="label pronunciation-coach-level">{label("朗讀難度","音読レベル","Reading difficulty")}<select className="field" value={levelId} onChange={e=>{const next=levels.find(item=>item.id===e.target.value);if(next){board.reset();setLevelId(next.id)}}}>{levels.map(item=><option key={item.id} value={item.id}>{item.id} · {label(item.zh,item.ja,item.en)}</option>)}</select></label><label className="label pronunciation-coach-topic">{label("想讀的主題（選填）","希望のテーマ（任意）","Reading topic (optional)")}<input type="text" className="field" maxLength={160} value={topic} onChange={e=>setTopic(e.target.value)} placeholder={label("例如：旅遊、科技、職場","例：旅行、テクノロジー、仕事","e.g. travel, technology, work")}/></label><p className="meta">{label("不填也可以，老師會隨機選擇主題。","未入力の場合は講師がランダムにテーマを選びます。","Leave blank and your teacher will choose a random topic.")}</p></>:selected.id==="custom"?<label className="label">{label("想練習的文字","練習する文章","Text to practice")}<textarea className="field" rows={4} maxLength={1600} value={draft} onChange={e=>setDraft(e.target.value)}/></label>:<details><summary>{selected.title}</summary><Link className="inline-link" to="/teacher/reading-library">{t("pronunciation.openLibrary")}</Link><div className="reading-library">{visiblePassages.map(p=><button type="button" className={"reading-card "+(p.id===selected.id?"active":"")} key={p.id} aria-pressed={p.id===selected.id} onClick={()=>choose(p)}><strong>{p.title}</strong><small>{p.level} · {p.category}</small></button>)}</div></details>}
 </section>
 <section className="section live-stage pronunciation-coach-live" data-state={live.state}>
  {live.state==="error"&&<p className="meta" role="alert">{live.status}</p>}
  {!valid?<p role="status">{label("輸入內容後即可開始。","入力後に開始できます。","Enter text to start.")}</p>:!geminiKey()&&!guestStarted?<GuestLiveStarter role="teacher" teacherVisual={board.enabled?"reading":undefined} onGrant={async grant=>{if(live.state!=="error")prepareNewReading();board.reset();setGuestVisualGranted(grant.teacherVisual==="reading");setGuestStarted(true);await live.start(grant)}}/>:guestStarted?<GuestTrialFinish expired={live.guestExpired} failed={live.state==="error"} name={profile.name} onRetry={()=>{setGuestStarted(false);setGuestVisualGranted(false);board.reset()}}/>:live.state!=="error"?<button type="button" className="btn pronunciation-start-call" onClick={()=>{prepareNewReading();board.reset();void live.start()}}>{label("開始與老師通話","講師と通話を開始","Start call with teacher")}</button>:<LiveControls live={live} compact prominentInterrupt interruptLabel={t("live.interruptTeacher")} onEnd={async()=>{await live.stop(true);navigate("/learn")}}/>}
 </section>
 </>
}
