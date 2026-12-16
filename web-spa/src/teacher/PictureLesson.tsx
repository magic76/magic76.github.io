import livingRoom from "./images/living-room.webp";
import cafe from "./images/cafe.webp";
import airport from "./images/airport.webp";
import market from "./images/market.webp";
import {pictureLessonFor} from "./pictureLessonData";
import "./pictureLesson.css";

const images:Record<string,string>={Picture:livingRoom,PictureCafe:cafe,PictureAirport:airport,PictureMarket:market};
export function PictureLesson({compact,scene}:{compact:boolean;scene:string}){
 const lesson=pictureLessonFor(scene);
 return <section className="picture-lesson" hidden={compact} aria-label="Picture speaking practice">
  {lesson&&<img src={images[scene]} alt={lesson.description}/>}
 </section>;
}
