export const MEMORY_TOOL:string;
export const memoryTools:Array<{functionDeclarations:Array<Record<string,unknown>>}>;
export const memoryInstruction:string;
export function recallSessionNotes(rows:Array<{index:number;input?:string}>,query:unknown):Array<{turn:number;text:string}>;
