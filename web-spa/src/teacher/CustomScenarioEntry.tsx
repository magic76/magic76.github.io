import {useEffect,useState} from "react";
import {readPortalMode,portalState} from "../pages/portalJourney";
import {useLocation,useNavigate} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {CUSTOM_SCENARIO_MAX,CUSTOM_SCENARIO_PATH,normalizeCustomScenario} from "./customScenario";
import {loadScenarioEntryCopy} from "../i18n/scenarioEntryCatalog";

const SCENARIOS=["coffee","boss","directions","doctor","reservation","bargain"] as const;
type Scenario=typeof SCENARIOS[number];

export function CustomScenarioEntry({targetName}:{targetName:string}){
 const {t,i18n}=useTranslation("teacher"),navigate=useNavigate();
 const journey=portalState(readPortalMode(useLocation().state));
 const [script,setScript]=useState(""),[loadedLocale,setLoadedLocale]=useState<string|null>(null);
 const locale=i18n.resolvedLanguage||i18n.language;
 useEffect(()=>{let active=true;void loadScenarioEntryCopy(locale).then(()=>{if(active)setLoadedLocale(locale)});return()=>{active=false}},[locale]);
 const valid=normalizeCustomScenario(script);
 function start(value:string){
  const customScenario=normalizeCustomScenario(value);
  if(customScenario)navigate(CUSTOM_SCENARIO_PATH,{state:{customScenario,...journey,startVoice:true}});
 }
 if(loadedLocale!==locale)return null;
 return <section className="learn-scenario-entry" aria-labelledby="learn-scenario-title">
  <h2 id="learn-scenario-title">{t("scenarioEntry.title",{language:targetName})}</h2>
  <form onSubmit={event=>{event.preventDefault();if(valid)start(valid)}}>
   <label htmlFor="learn-scenario-script">{t("scenarioEntry.label")}</label>
   <div className="learn-scenario-input-row"><input id="learn-scenario-script" type="text" maxLength={CUSTOM_SCENARIO_MAX} value={script} onChange={event=>setScript(event.target.value)} placeholder={t("scenarioEntry.placeholder")} autoComplete="off"/>
    <button className="btn primary" type="submit" disabled={!valid}>{t("scenarioEntry.start")}</button></div>
  </form>
  <div className="learn-scenario-tags" aria-label={t("scenarioEntry.choices")}>
   {SCENARIOS.map((scenario:Scenario)=><button key={scenario} type="button" className="learn-scenario-tag" onClick={()=>start(t(`scenarioEntry.intents.${scenario}`,{language:targetName}))}>{t(`scenarioEntry.tags.${scenario}`)}</button>)}
  </div>
 </section>;
}
