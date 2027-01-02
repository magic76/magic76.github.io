export const pairs: string[][];
export const practicePairs: string[][];
export const pairEndings: Record<string,string[]>;
export function judge(result:{phones:string[];confidence:number[];reliable?:boolean}, word:string):'match'|'contrast'|'uncertain';
export function input(pcm:Int16Array):Float32Array;
export function decode(logits:Float32Array,vocab:string[]):{phones:string[];confidence:number[]};
export function onset(result:{phones:string[];confidence:number[]},target:string):'match'|'contrast'|'uncertain';
