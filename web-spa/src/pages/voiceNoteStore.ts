export type VoiceNote={id:string;text:string;createdAt:number;spoken:string;target:string};

// Keep member notes out of the general, cross-account settings backup.
function storageKey(owner:string){
 if(!owner)throw Error("Missing note owner");
 return "koolo_voice_notes_v1:"+encodeURIComponent(owner);
}

export function readNotes(owner:string):VoiceNote[]{
 const raw=localStorage.getItem(storageKey(owner));
 const notes=raw===null?[]:JSON.parse(raw);
 if(!Array.isArray(notes)||!notes.every(n=>n&&typeof n.id==="string"&&typeof n.text==="string"&&
  Number.isSafeInteger(n.createdAt)&&typeof n.spoken==="string"&&typeof n.target==="string")){
  throw Error("Invalid notes");
 }
 return notes;
}

export function changeNote(owner:string,note:VoiceNote,remove=false){
 const notes=readNotes(owner);
 const index=notes.findIndex(n=>n.id===note.id);
 const text=note.text.trim();
 if(remove){
  if(index>=0)notes.splice(index,1);
 }else if(!text)throw Error("Empty note");
 else if(index>=0)notes[index]={...notes[index],text};
 else notes.unshift({...note,text});
 localStorage.setItem(storageKey(owner),JSON.stringify(notes));
 return notes;
}
