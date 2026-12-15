// The File never enters history state, browser storage or a backend.
export const HOME_PHOTO_ROUTE="/friend/live?id=zoe&from=home-photo";
type PhotoSource="home"|"study";
let pending:{id:string;file:File;source:PhotoSource}|null=null;
export function stageHomePhoto(file:File,source:PhotoSource="home"){
 const id=crypto.randomUUID();
 pending={id,file,source};
 return id;
}
export function readHomePhoto(id:unknown,enabled:boolean,source:PhotoSource="home"){
 return enabled&&typeof id==="string"&&pending?.id===id&&pending.source===source?pending.file:null;
}
export function clearHomePhoto(id:unknown,source:PhotoSource="home"){
 if(pending?.id===id&&pending.source===source)pending=null;
}
export function homePhotoMission(date=new Date()){
 const taipeiDay=Math.floor((date.getTime()+8*60*60*1000)/86400000);
 return ((taipeiDay%7)+7)%7;
}
export function canSendHomePhoto(live:{state:string;openingProtected:boolean;voicePhase:string;visionSending:boolean;pendingImage:unknown;captionMedia:{recognizingPending:boolean};hasPendingPlayback():boolean}){
 return live.state==="listening"&&!live.openingProtected&&live.voicePhase==="idle"&&!live.visionSending&&!live.pendingImage&&!live.captionMedia.recognizingPending&&!live.hasPendingPlayback();
}
