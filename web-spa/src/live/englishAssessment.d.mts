export type AssessmentLevel="A1"|"A2"|"B1"|"B2";
export type AssessmentResult={level:AssessmentLevel;grammar:AssessmentLevel;vocabulary:AssessmentLevel;interaction:AssessmentLevel;focus:string[];evidenceTurns:number};
export type AssessmentProposal=Omit<AssessmentResult,"evidenceTurns">&{quotes:string[];complete:boolean};
export const ASSESSMENT_SECONDS:number;
export const ASSESSMENT_TOOL_NAME:string;
export const ASSESSMENT_FOCUS:string[];
export const ASSESSMENT_TOOL:Record<string,unknown>;
export function validateAssessmentProposal(value:unknown):AssessmentProposal|null;
export function verifiedAssessment(proposals:AssessmentProposal[],turns:Array<{input?:string;output?:string}>):AssessmentResult|null;
export function assessmentSecondsLeft(deadline:number,now:number):number;

export function assessmentClosingAction(left:number,wrapSent:boolean,finalSent:boolean):"wrap"|"final"|null;

export const ASSESSMENT_REVIEW_SYSTEM:string;
export function assessmentEvidence(turns:Array<{input?:string;output?:string}>):{turns:number;words:number};
export function hasAssessmentEvidence(turns:Array<{input?:string;output?:string}>):boolean;
export function assessmentReviewTurns(turns:Array<{input?:string;output?:string}>):Array<{input:string;output:string}>;
export function parseAssessmentReview(raw:unknown):AssessmentProposal|null;
