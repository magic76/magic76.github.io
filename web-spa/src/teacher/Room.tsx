import {lazy, Suspense} from "react";

export const roomOpening = "In this interactive bedroom, coach short English commands. First invite the learner to say Open the window. Then practice Turn off the lamp, Close the window and Turn on the lamp, one at a time. Ask them to name the book and pillow. Never claim to see the screen.";
const Bedroom = lazy(() => import("./Bedroom"));

export type RoomProps = {draft?:string; turns: readonly {input?: string}[]; compact: boolean};
export function Room(props: RoomProps) {
  return <Suspense fallback={null}><Bedroom {...props}/></Suspense>;
}
