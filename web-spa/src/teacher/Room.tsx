import {lazy, Suspense} from "react";
import {pictureLessonFor} from "./pictureLessonData";
import {useSearchParams} from "react-router-dom";

export const roomOpening = "In this interactive bedroom, coach short English commands. First invite the learner to say Open the window. Then practice Turn off the lamp, Close the window and Turn on the lamp, one at a time. Ask them to name the book and pillow. Never claim to see the screen.";
const PictureLesson=lazy(()=>import("./PictureLesson").then(m=>({default:m.PictureLesson})));
const Bedroom = lazy(() => import("./Bedroom"));

export type RoomProps = {draft?:string; turns: readonly {input?: string}[]; compact: boolean};
export function Room(props: RoomProps) {
  const [params]=useSearchParams();
  return <Suspense fallback={null}>{pictureLessonFor(params.get("scene")||"")?<PictureLesson compact={props.compact} scene={params.get("scene")||"Picture"}/>:<Bedroom {...props}/>}</Suspense>;
}
