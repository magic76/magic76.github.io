import {Link} from "react-router-dom";
import {useTranslation} from "react-i18next";
import livingRoom from "./images/living-room.webp";
import cafe from "./images/cafe.webp";
import airport from "./images/airport.webp";
import market from "./images/market.webp";
import "./pictureTeachingPicker.css";

const scenes=[
 {id:"Picture",image:livingRoom,key:"livingRoom"},
 {id:"PictureCafe",image:cafe,key:"cafe"},
 {id:"PictureAirport",image:airport,key:"airport"},
 {id:"PictureMarket",image:market,key:"market"}
] as const;

export function PictureTeachingPicker({locale}:{locale:string}){
 const {t}=useTranslation("teacher");
 return <div className="picture-teaching-picker">{scenes.map(scene=>
  <Link key={scene.id} to={"/teacher/live?scene="+scene.id} className="picture-teaching-choice">
   <img src={scene.image} alt="" loading="lazy"/><strong>{t("learnHub."+scene.key,{lng:locale})}</strong>
  </Link>
 )}</div>;
}
