import{useEffect,useState}from"react";
import{Link}from"react-router-dom";
import{useTranslation}from"react-i18next";
import{GIFT_CREATURES,evidencePraise,getGiftState,openGiftBox,rollGiftCreature,STARS_BY_RARITY,type GiftBox,type GiftCreature,type GiftState}from"./giftCollection";
import"./giftCollection.css";

export function GiftCollectionJourney({initialState,autoBoxId,evidence="",relationshipDays=0,returning=false,onStateChange}:{initialState:GiftState;autoBoxId?:string;evidence?:string;relationshipDays?:number;returning?:boolean;onStateChange?:(state:GiftState)=>void}){
 const{t}=useTranslation("gifts");const[state,setState]=useState(initialState);const[active,setActive]=useState<GiftBox|null>(null);const[phase,setPhase]=useState<"milestone"|"shake"|"reveal">("shake");const[creature,setCreature]=useState<GiftCreature|null>(null);
 useEffect(()=>{if(!autoBoxId)return;const box=initialState.pending.find(item=>item.id===autoBoxId);if(box){setActive(box);setPhase(box.kind==="milestone"?"milestone":"shake")}},[autoBoxId,initialState]);
 const beginOpen=(box:GiftBox)=>{setActive(box);setCreature(null);if(box.kind==="milestone"){setPhase("milestone");return}startShake(box)};
 const startShake=(box:GiftBox)=>{if(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches){setCreature(rollGiftCreature(Math.random,box.kind));setPhase("reveal");return}setPhase("shake");window.setTimeout(()=>{setCreature(rollGiftCreature(Math.random,box.kind));setPhase("reveal")},850)};
 const updateState=(next:GiftState)=>{setState(next);onStateChange?.(next)};
 const reveal=()=>{if(!active)return;const result=creature||rollGiftCreature(Math.random,active.kind);setCreature(result);updateState(openGiftBox(state,active.id,result));setPhase("reveal")};
 const confirm=()=>{if(!active)return;if(phase!=="reveal"){reveal();return}if(creature)updateState(state.pending.some(item=>item.id===active.id)?openGiftBox(state,active.id,creature):state);setActive(null);setCreature(null)};
 const owned=Object.keys(state.collection).length,remaining=Math.max(0,GIFT_CREATURES.length-owned),affirmation=evidencePraise(evidence,relationshipDays),canFind=state.pending.length>0;
 const reward=creature||null,isDuplicate=Boolean(reward&&state.collection[reward.id]);
 return <section className="gift-collection-entry" aria-label={t("title")}>
  <div className="gift-collection-entry-copy"><span aria-hidden="true">🎁</span><div>{returning&&<small>{t("welcomeBack")}</small>}<strong>{t("entryTitle")}</strong><small>{canFind?t("pendingCount",{count:state.pending.length}):t("progressLine",{owned,total:GIFT_CREATURES.length,remaining})}</small></div></div>
  <div className="gift-collection-actions">{canFind&&<button className="gift-open-button" type="button" onClick={()=>beginOpen([...state.pending].sort((a,b)=>Number(b.kind==="milestone")-Number(a.kind==="milestone"))[0])}>{t("openGift")}</button>}<Link className="gift-album-link" to="/me/gifts">{t("albumLink")}</Link></div>
  {active&&<div className="gift-overlay" role="dialog" aria-modal="true" aria-labelledby="gift-modal-title"><div className="gift-modal">
   {phase==="milestone"?<><div className="gift-celebration" aria-hidden="true">✦　🎉　✦</div><h2 id="gift-modal-title">{t("milestoneTitle",{days:active.milestone})}</h2><p>{t("milestoneBody",{days:active.milestone})}</p><button type="button" className="gift-open-button" onClick={()=>startShake(active)}>{t("milestoneOpen")}</button></>:<>
    <h2 id="gift-modal-title">{phase==="reveal"?(isDuplicate?t("duplicateReveal"):t("revealTitle")):t("boxTitle")}</h2>
    {phase==="reveal"&&reward?<><div className={`gift-creature-card rarity-${reward.rarity}`}><div className="gift-creature-face" aria-hidden="true">{reward.face}</div><strong>{t(reward.nameKey)}</strong><span>{t("rarities."+reward.rarity)}{reward.limited?" · "+t("limited"):""}</span><p>{t("personalities."+reward.id)}</p></div>{isDuplicate&&<p className="gift-duplicate-stars" role="status">{t("duplicateStars",{count:STARS_BY_RARITY[reward.rarity]})}</p>}<p className="gift-evidence">{affirmation.kind==="quote"?t("quoteEvidence",{quote:affirmation.text}):t("dayEvidence",{days:affirmation.days})}</p><button type="button" className="gift-open-button" onClick={confirm}>{t("confirmReveal")}</button></>:<><div className={`gift-box-art${phase==="shake"?" is-shaking":""}`} aria-hidden="true"><span className="gift-box-present"></span><b className="gift-box-lid"></b><i>✦</i><em>✧</em><u>•</u></div><button type="button" className="gift-open-button" onClick={()=>startShake(active)}>{t("tapToOpen")}</button></>}
   </>}
   <button type="button" className="gift-close-button" onClick={()=>{if(phase==="reveal"&&creature){updateState(state.pending.some(item=>item.id===active.id)?openGiftBox(state,active.id,creature):state)}setActive(null)}} aria-label={t("close")}>×</button>
  </div></div>}
 </section>;
}

export function GiftCollectionPage(){
 const{t}=useTranslation("gifts");const[state,setState]=useState(()=>getGiftState());useEffect(()=>{const sync=()=>setState(getGiftState());window.addEventListener("storage",sync);return()=>window.removeEventListener("storage",sync)},[]);
 const owned=Object.keys(state.collection).length,remaining=Math.max(0,GIFT_CREATURES.length-owned);
 return <main className="gift-album-page"><header><Link to="/me" className="gift-back-link">‹ {t("back")}</Link><h1>{t("title")}</h1><p>{t("progressLine",{owned,total:GIFT_CREATURES.length,remaining})}</p><strong className="gift-star-total">✦ {t("stars",{count:state.stars})}</strong></header>
  {state.pending.length>0&&<GiftCollectionJourney initialState={state} onStateChange={setState}/>}
  <div className="gift-album-grid">{GIFT_CREATURES.map(creature=>{const date=state.collection[creature.id];return <article key={creature.id} className={`gift-album-creature${date?" is-owned":" is-silhouette"} rarity-${creature.rarity}`}><div className="gift-creature-face" aria-hidden="true">{date?creature.face:"?"}</div><strong>{date?t(creature.nameKey):t("unknown")}</strong>{date&&<><span>{t("rarities."+creature.rarity)}</span><time dateTime={date}>{date}</time></>}{creature.limited&&<small>{t("limited")}</small>}</article>})}</div>
  <p className="gift-local-note">{t("localNote")}</p>
 </main>;
}
