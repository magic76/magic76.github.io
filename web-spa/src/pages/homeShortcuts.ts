import type {IconName} from "../components/Icon";

export type HomeShortcut={id:string;zh:string;en:string;icon:IconName;to:string;event:"friend"|"learn"|"play"|"story"|"fortune"|"shorts"|"timeline"};
export const HOME_SHORTCUTS:readonly HomeShortcut[]=[
 {id:"friends",zh:"AI 朋友",en:"AI Friends",icon:"chat",to:"/chat",event:"friend"},
 {id:"teacher",zh:"學語言",en:"Learn",icon:"teacher",to:"/learn",event:"learn"},
 {id:"games",zh:"玩遊戲",en:"Games",icon:"play",to:"/games?mode=friend",event:"play"},
 {id:"fortune",zh:"命理",en:"Fortune",icon:"fortune",to:"/fortune",event:"fortune"},
 {id:"shorts",zh:"朋友動態",en:"Moments",icon:"image",to:"/teacher/shorts",event:"shorts"},
 {id:"scenarios",zh:"情境課程",en:"Scenarios",icon:"scene",to:"/teacher/course",event:"learn"}
];
// Desktop emphasizes learning; mobile emphasizes friends. Every destination is shared.
export const DESKTOP_HOME_SHORTCUTS:readonly HomeShortcut[]=[HOME_SHORTCUTS[1],HOME_SHORTCUTS[0],...HOME_SHORTCUTS.slice(2)];
