import {Link} from "react-router-dom";
import {ENGLISH_SCENARIOS as scenes} from "./englishScenarios";
import {resolveScenarioStageTheme} from "./scenarioTheaterScenes";
import {theaterPosition} from "./theaterPosition";
import "./theaterShelf.css";

export default function TheaterShelf({title,locale}:{title:string;locale:string}){
 const zh=locale.startsWith("zh"),ja=locale.startsWith("ja"),ko=locale.startsWith("ko");
 const position=theaterPosition(scenes);
 const start=position?.index??0;
 const resume=zh?"接著看":ja?"続きから":ko?"이어 보기":"Continue";
 const all=zh?"全部":ja?"すべて":ko?"전체":"All";
 return <section className="theater-shelf" aria-label={title}>
  <header><strong>{title}</strong><Link to="/teacher/scenarios">{all} ({scenes.length}) ›</Link></header>
  <div className="theater-strip">
   {scenes.slice(0,6).map((_,offset)=>{
    const scene=scenes[(start+offset)%scenes.length];
    const theme=resolveScenarioStageTheme(scene);
    const current=position&&offset===0;
    const line=scene.lines[current?position.line:0];
    return <Link key={scene.slug} to={"/teacher/scenarios/"+scene.slug+"?mode=show"}>
     <span className="theater-still" data-pose={(start+offset)%6} aria-hidden="true">
      <img loading="lazy" alt="" src={"/images/picture-english/duck-props/bg_"+theme.backdrop+".webp"}/>
     </span>
     <strong>{zh?scene.titleZh:scene.titleEn}</strong>
     <small>{current?resume+" · "+(position.line+1)+"/"+scene.lines.length:line[zh?2:1]}</small>
    </Link>;
   })}
  </div>
 </section>;
}
