import {normalizeGuess,type MysteryCase} from "./playPuzzles";

export type MysteryAction={kind:"question";text:string;answer:"yes"|"no"|"unknown"}|{kind:"solved";text:string};
export type MysteryActionHandler=(action:MysteryAction)=>Record<string,unknown>;

// Semantic classification belongs to the existing Live model. The game owns
// round identity, real input, exact known clue answers and attempt accounting.
export function validateMysteryAction(caseFile:MysteryCase,round:number,transcript:string,args:unknown):MysteryAction|null{
 if(!args||typeof args!=="object"||Array.isArray(args))return null;
 const row=args as Record<string,unknown>;
 if(row.round!==round||typeof row.text!=="string")return null;
 const text=row.text.trim();
 const heard=normalizeGuess(transcript),submitted=normalizeGuess(text);
 if(!heard||!submitted||text.length>300||heard!==submitted)return null;
 if(row.kind==="solved")return {kind:"solved",text};
 if(row.kind!=="question")return null;
 const exact=caseFile.clues.find(c=>[c.question.en,c.question.zh].some(q=>normalizeGuess(q)===submitted));
 const clue=exact||caseFile.clues.find(c=>c.id===row.clueId);
 return {kind:"question",text,answer:clue?(clue.answer?"yes":"no"):"unknown"};
}
