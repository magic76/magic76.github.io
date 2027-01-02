export const MEMORY_TOOL:string;
export const memoryTools:Array<{functionDeclarations:Array<Record<string,unknown>>}>;
export const memoryInstruction:string;
export function recallSessionNotes(rows:Array<{index:number;input?:string}>,query:unknown):Array<{turn:number;text:string}>;
export function appendSessionRecallTool(tools?:Array<{functionDeclarations:Array<Record<string,unknown>>}|{googleSearch:Record<string,never>}>):Array<{functionDeclarations:Array<Record<string,unknown>>}|{googleSearch:Record<string,never>}>;
export function recallSessionQuery(args:unknown):unknown;
