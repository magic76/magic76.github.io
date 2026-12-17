import {Link} from "react-router-dom";
import livingRoom from "./images/living-room.webp";
import cafe from "./images/cafe.webp";
import airport from "./images/airport.webp";
import market from "./images/market.webp";
import "./pictureTeachingPicker.css";

const scenes=[
 {id:"Picture",image:livingRoom,en:"Living room",tw:"客廳",cn:"客厅"},
 {id:"PictureCafe",image:cafe,en:"Café",tw:"咖啡廳",cn:"咖啡厅"},
 {id:"PictureAirport",image:airport,en:"Airport",tw:"機場",cn:"机场"},
 {id:"PictureMarket",image:market,en:"Grocery store",tw:"雜貨店",cn:"杂货店"}
] as const;

export function PictureTeachingPicker({locale}:{locale:string}){
 const language=locale==="zh-CN"?"cn":locale.startsWith("zh")?"tw":"en";
 return <div className="picture-teaching-picker">{scenes.map(scene=>
  <Link key={scene.id} to={"/teacher/live?scene="+scene.id} className="picture-teaching-choice">
   <img src={scene.image} alt="" loading="lazy"/><strong>{scene[language]}</strong>
  </Link>
 )}</div>;
}
