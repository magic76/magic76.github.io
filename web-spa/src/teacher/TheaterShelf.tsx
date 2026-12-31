import {Link} from "react-router-dom";
import {ENGLISH_SCENARIOS as scenes} from "./englishScenarios";
import {resolveScenarioStageTheme} from "./scenarioTheaterScenes";
import {theaterPosition} from "./theaterPosition";
import {loadDiscoveredEndings} from "./duckTheaterV2/storage";
import "./theaterShelf.css";

const V2_EPISODE_ID="whos-paying-v1";
const V2_ENDINGS=["A1_bankrupt_friendship","A2_vanishing_cake","B1_suspicious_wallet","B2_wash_dishes"] as const;

export default function TheaterShelf({title,locale}:{title:string;locale:string}){
 const zh=locale.startsWith("zh"),ja=locale.startsWith("ja"),ko=locale.startsWith("ko");
 const position=theaterPosition(scenes);
 const start=position?.index??0;
 const foundCount=loadDiscoveredEndings(V2_EPISODE_ID,V2_ENDINGS).length;
 const resume=zh?"接著看":ja?"続きから":ko?"이어 보기":"Continue";
 const all=zh?"全部":ja?"すべて":ko?"전체":"All";
 const v2Badge=zh?"互動 4 結局":ja?"分岐4エンディング":ko?"4가지 엔딩":"4 Endings";
 const v2Title=zh?"今天誰買單？":ja?"今日は誰がおごる？":ko?"오늘 누가 계산해?":"Who's Paying?";
 const v2Sub=zh?`選英文決定結局 · ${foundCount}/4`:ja?`英語を選んで分岐 · ${foundCount}/4`:ko?`영어로 결말 선택 · ${foundCount}/4`:`Choose in English · ${foundCount}/4`;
 return <section className="theater-shelf" aria-label={title}>
  <header><strong>{title}</strong><Link to="/teacher/scenarios">{all} ({scenes.length}) ›</Link></header>
  <div className="theater-strip">
   <Link className="theater-v2-card" to="/demo/duck-theater">
    <span className="theater-still" data-pose="0" aria-hidden="true">
     <img loading="lazy" alt="" src="/images/picture-english/duck-props/bg_cafe.webp"/>
     <span className="theater-v2-badge">{v2Badge}</span>
    </span>
    <strong>{v2Title}</strong>
    <small>{v2Sub}</small>
   </Link>
   {scenes.slice(0,5).map((_,offset)=>{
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
