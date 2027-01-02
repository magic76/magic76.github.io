export type AlignedPhone={expected:string;heard:string;peak:number;meanPosterior:number;gop:number;startMs:number;endMs:number};
export type PairAlignment={
 decision:'match'|'contrast'|'uncertain'|'unsupported';reason:'evidence'|'close'|'poorFit'|'otherWord'|'weakPhone'|'carrierMissing'|'noSpeech'|'invalid'|'unsupported';
 alternate?:string;targetLogLikelihood?:number;alternateLogLikelihood?:number;margin?:number;fitGap?:number;winningOnsetPeak?:number;aligned?:AlignedPhone[];carrier?:'say-again';contextAligned?:AlignedPhone[];frames?:number;trimmedStart?:number;trimmedEnd?:number;
};
export type WordAlignment={
 status:'ok'|'noSpeech'|'invalid'|'unsupported';
 aligned:AlignedPhone[];
 frames?:number;trimmedStart?:number;trimmedEnd?:number;
};
export const alignmentThresholds:Readonly<{margin:number;fitGap:number;onsetPeak:number;phonePeak:number}>;
export function compareAlignedPair(logits:Float32Array,vocab:string[],target:string,pcm?:Int16Array,carrier?:boolean):PairAlignment;
export function parseIpaPhones(ipa:string):string[];
export function alignWord(logits:Float32Array,vocab:string[],expectedPhones:string[],pcm?:Int16Array):WordAlignment;
export function quietFrameWindow(pcm:Int16Array|undefined,frames:number):{start:number;end:number};
export function ctcAlign(logs:Float64Array,width:number,tokens:number[],blank:number,trace?:boolean):{logLikelihood:number;spans:{start:number;end:number}[]};
