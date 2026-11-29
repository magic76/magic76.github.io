export type Debate={id:string;title:string;topic:string;sides:string[]};
export const DEBATES:Debate[];
export const DEBATE_HINTS:string[];
export const DEBATE_HINT_TRANSLATIONS:string[];
export function debateFor(id:string):Debate;
export function invitationHeard(text:string):boolean;
export function debateInstruction(input:{debate:Debate;index:number;history:Array<{name:string;text:string}>;count:number;afterLearner?:boolean;skipped?:boolean}):string;
