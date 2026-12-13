import {useState} from "react";
import {readPortalMode,portalState} from "../pages/portalJourney";
import {useLocation,useNavigate} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {CUSTOM_SCENARIO_MAX,CUSTOM_SCENARIO_PATH,normalizeCustomScenario} from "./customScenario";

export function CustomScenarioEntry(){
 const {t}=useTranslation("teacher"),navigate=useNavigate();
 const journey=portalState(readPortalMode(useLocation().state));
 const [script,setScript]=useState("");
 const valid=normalizeCustomScenario(script);
 return <section className="crew-course-map crew-custom-scenario" aria-labelledby="custom-scenario-title">
  <h2 id="custom-scenario-title">{t("customScenario.title")}</h2>
  <p>{t("customScenario.description")}</p>
  <form onSubmit={event=>{event.preventDefault();if(valid)navigate(CUSTOM_SCENARIO_PATH,{state:{customScenario:valid,...journey,startVoice:true}})}}>
   <label htmlFor="custom-scenario-script">{t("customScenario.label")}</label>
   <textarea id="custom-scenario-script" rows={3} maxLength={CUSTOM_SCENARIO_MAX} value={script} onChange={event=>setScript(event.target.value)} placeholder={t("customScenario.placeholder")} aria-describedby="custom-scenario-help"/>
   <small id="custom-scenario-help">{t("customScenario.privacy")}</small>
   <button className="btn primary crew-learning-full-cta" type="submit" disabled={!valid}>{t("customScenario.start")}</button>
  </form>
 </section>;
}
