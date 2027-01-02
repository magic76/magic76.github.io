export function describePhonemeResult(row:{target:string;phones:string[];confidence?:number[];decision:string}):{
 tone:'match'|'contrast'|'uncertain';title:string;wordCheck:string;expected:string;heard:string;issue:string;practice:string;
};
import type {PairAlignment} from '../../../tools/phoneme-lab/alignment.mjs';
export type PracticeTone='match'|'contrast'|'uncertain';
export type PracticeAttempt={sampleId:string;model:'compact'|'large';tone:PracticeTone;error?:string};
export type PracticeRound={queue:string[];index:number;review:string[];attempts:PracticeAttempt[]};
export function describeCarrierPractice(row:{target:string;phones:string[];alignment?:PairAlignment}):{
 tone:PracticeTone;title:string;message:string;tip:string;heard:string;phones:{expected:string;heard:string;tone:PracticeTone}[];
};
export function practiceTarget(word:string):{phone:string;label:string;tip:string};
export function describeTargetPractice(row:{target:string;phones:string[];confidence:number[];alignment?:PairAlignment}):ReturnType<typeof describeCarrierPractice>&{otherSounds:{expected:string;heard:string}[]};
export function practiceCoachCopy(word:string,feedback?:ReturnType<typeof describeTargetPractice>):{part:string;cue:string;heading:string};
export function createPronunciationRound(queue?:string[],review?:string[]):PracticeRound;
export function addPronunciationAttempt(state:PracticeRound,attempt:PracticeAttempt):PracticeRound;
export function advancePronunciationRound(state:PracticeRound):PracticeRound;
