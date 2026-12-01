/** Reading assignments have their own single-field tool, independent of feedback layout. */
export const READING_PASSAGE_TOOL={name:"show_reading_passage",description:"Display one complete fresh reading passage before inviting the learner to read. Only use for a new reading assignment, never for corrections. Do not read it aloud.",parameters:{type:"OBJECT",properties:{text:{type:"STRING",description:"Complete reading text, maximum 1200 characters."}},required:["text"]}};
export function parseReadingPassage(args:unknown):string|null{
 if(!args||typeof args!=="object"||Array.isArray(args))return null;
 const text=(args as {text?:unknown}).text;
 if(typeof text!=="string"||text.length>1200)return null;
 const value=text.trim();
 return value||null;
}
