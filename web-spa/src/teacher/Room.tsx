import {lazy, Suspense} from "react";
import {pictureLessonFor} from "./pictureLessonData";
import {useSearchParams} from "react-router-dom";

export const roomOpening = "In this interactive bedroom, coach short English commands. First invite the learner to say Open the window. Then practice Turn off the lamp, Close the window and Turn on the lamp, one at a time. Ask them to name the book and pillow. Never claim to see the screen.";
const PictureLesson=lazy(()=>import("./PictureLesson").then(m=>({default:m.PictureLesson})));
const Bedroom = lazy(() => import("./Bedroom"));

export type RoomProps = {draft?:string; turns: readonly {input?: string}[]; compact: boolean; show?:boolean};
export function Room(props: RoomProps) {
  const [params]=useSearchParams();
  const scene=params.get("scene")||"";
  const lesson=params.get("lesson");
  const courseScene=lesson==="travel_u1_l1"?"PictureCafe":lesson==="travel_u2_l1"?"PictureAirport":null;
  if(courseScene)return <Suspense fallback={null}><PictureLesson compact={props.compact} scene={courseScene}/></Suspense>;
  if(!props.show)return null;
  return <Suspense fallback={null}>{pictureLessonFor(scene)?<PictureLesson compact={props.compact} scene={scene}/>:<Bedroom {...props}/>}</Suspense>;
}
