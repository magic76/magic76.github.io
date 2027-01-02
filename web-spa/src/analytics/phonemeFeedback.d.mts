export function describePhonemeResult(row:{target:string;phones:string[];confidence?:number[];decision:string}):{
 tone:'match'|'contrast'|'uncertain';title:string;wordCheck:string;expected:string;heard:string;issue:string;practice:string;
};
