import {getAssessmentMemberId} from "../lib/accountSession";
import {ensureLive,loadScript} from "../lib/runtime";

export type Shot={owner:string;file:File;time:number;token:string};
export type PagePhoto={id:string;preview:string};
// Existing text and media records use the same note ID when paired.
const photoPrefix=(owner:string)=>"learn-photo:"+encodeURIComponent(owner)+":";
export function isPhotoNoteId(owner:string,id:string){return id.startsWith(photoPrefix(owner))}
// A router hint is never proof of identity or consent to expose a note.
export function canPreviewPhoto(owner:string,id:unknown){
 if(getAssessmentMemberId()!==owner||!owner||typeof id!=="string"||!isPhotoNoteId(owner,id))return false;
 try{return localStorage.getItem("crew_home_hide_message_preview_v1")!=="1"}catch{return false}
}
function scope(owner:string){
 if(!owner||owner!==getAssessmentMemberId())throw Error("Account changed");
 return photoPrefix(owner);
}
async function media(){
 if(!window.CrewDB)await loadScript("/features/shared/db.js");
 return window.CrewDB;
}

// Reuse the existing media store and JPEG preparation. Never retain the original file or its EXIF.
export async function saveShot({owner,file,time,token}:Shot){
 scope(owner);
 const [db]=await Promise.all([media(),ensureLive()]);
 const image=await window.CrewLiveUI?.prepareImage(file,{maxSide:1600,quality:.84});
 if(!image)throw Error("Invalid image");
 const id=scope(owner)+time+":"+token;
 await db.put("media",{id,preview:image.preview});
 return id;
}
export async function readPhoto(owner:string,id:string):Promise<PagePhoto|null>{
 if(!id.startsWith(scope(owner)))return null;
 const row=await (await media()).get("media",id) as PagePhoto|undefined;
 return getAssessmentMemberId()===owner&&row?.id===id?row:null;
}
export async function readPhotos(owner:string,page:number,limit:1|5=5){
 const db:IDBDatabase=await (await media()).open();
 const prefix=scope(owner);
 const range=IDBKeyRange.bound(prefix,prefix+"\uffff");
 return new Promise<PagePhoto[]>((resolve,reject)=>{
  const result:PagePhoto[]=[];
  const request=db.transaction("media").objectStore("media").openCursor(range,"prev");
  request.onerror=()=>reject(request.error);
  let skip=page*4;
  request.onsuccess=()=>{
   const cursor=request.result;
   if(!cursor)return resolve(result);
   if(skip){cursor.advance(skip);skip=0;return}
   result.push(cursor.value);
   if(result.length===limit)resolve(result);
   else cursor.continue();
  };
 });
}
// Capture only the verified key so an undo timeout can finish after sign-out.
export function preparePhotoRemoval(owner:string,id:string){
 if(!id.startsWith(scope(owner)))throw Error("Wrong account");
 return async()=>{const db=await media();await db.remove("media",id)};
}
export async function deletePhoto(owner:string,id:string){
 const db=await media();
 if(!id.startsWith(scope(owner)))throw Error("Wrong account");
 await db.remove("media",id);
}
export function photoFile(owner:string,{id,preview}:PagePhoto){
 if(!id.startsWith(scope(owner))||!preview.startsWith("data:image/jpeg;base64,"))throw Error("Invalid photo");
 const bytes=Uint8Array.from(atob(preview.split(",")[1]),c=>c.charCodeAt(0));
 return new File([bytes],"page.jpg",{type:"image/jpeg"});
}
