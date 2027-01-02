import type {WordAlignment} from '../../../tools/phoneme-lab/alignment.mjs';

export type WordLookup={word:string;ipa:string;phones:string[]};
export type WordPhoneTile={
 expected:string;
 heard:string;
 peak:number;
 gop:number;
 score:number;
 status:'good'|'weak'|'mismatch';
 isFinal:boolean;
 isMissing:boolean;
 isVowel:boolean;
};
export type WholeWordFeedback={
 tone:'match'|'partial'|'uncertain';
 headline:string;
 tip:string;
 tiles:WordPhoneTile[];
 focus:WordPhoneTile|null;
 goodCount:number;
 totalCount:number;
 score:number;
};

export function lookupWordPhones(word:string,dictionary?:Readonly<Record<string,string>>):WordLookup|null;
export function describeWholeWord(word:string,wordAlignment?:WordAlignment,locale?:string):WholeWordFeedback;
