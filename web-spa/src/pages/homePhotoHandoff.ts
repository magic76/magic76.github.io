// The File never enters history state, browser storage or a backend.
export const HOME_PHOTO_ROUTE="/teacher/live?intent=continue&from=home-photo";
let pending:{id:string;file:File}|null=null;
export function stageHomePhoto(file:File){
 const id=crypto.randomUUID();
 pending={id,file};
 return id;
}
export function readHomePhoto(id:unknown,enabled:boolean){
 return enabled&&typeof id==="string"&&pending?.id===id?pending.file:null;
}
export function clearHomePhoto(id:unknown){
 if(pending?.id===id)pending=null;
}
export function homePhotoMission(date=new Date()){
 const taipeiDay=Math.floor((date.getTime()+8*60*60*1000)/86400000);
 return ((taipeiDay%7)+7)%7;
}
export function canSendHomePhoto(live:{state:string;openingProtected:boolean;voicePhase:string;visionSending:boolean;pendingImage:unknown;captionMedia:{recognizingPending:boolean};hasPendingPlayback():boolean}){
 return live.state==="listening"&&!live.openingProtected&&live.voicePhase==="idle"&&!live.visionSending&&!live.pendingImage&&!live.captionMedia.recognizingPending&&!live.hasPendingPlayback();
}
