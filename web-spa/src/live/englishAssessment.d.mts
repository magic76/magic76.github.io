export type AssessmentLevel="A1"|"A2"|"B1"|"B2";
export type AssessmentResult={level:AssessmentLevel;grammar:AssessmentLevel;vocabulary:AssessmentLevel;interaction:AssessmentLevel;pronunciation?:AssessmentLevel;listening?:AssessmentLevel;fluency?:AssessmentLevel;focus:string[];evidenceTurns:number};
export type AssessmentProposal=Omit<AssessmentResult,"evidenceTurns">&{quotes:string[];complete:boolean;audioObserved?:boolean;listeningChecks?:Array<{question:string;answer:string}>};
export const ASSESSMENT_SECONDS:number;
export const ASSESSMENT_TOOL_NAME:string;
export const ASSESSMENT_FOCUS:string[];
export const ASSESSMENT_TOOL:Record<string,unknown>;
export function validateAssessmentProposal(value:unknown):AssessmentProposal|null;
export function verifiedAssessment(proposals:AssessmentProposal[],turns:Array<{input?:string;output?:string}>):AssessmentResult|null;
export function assessmentSecondsLeft(deadline:number,now:number):number;


export function assessmentEvidence(turns:Array<{input?:string;output?:string}>):{turns:number;words:number};
export function hasAssessmentEvidence(turns:Array<{input?:string;output?:string}>):boolean;
export function assessmentQuoteOptions(turns:Array<{input?:string;output?:string}>):string[];
export function assessmentLiveInstruction(kind:"final",turns:Array<{input?:string;output?:string}>):string;
export function assessmentFinalRequestDue(left:number,now:number,sentAt:number,attempts:number,verified:boolean):boolean;

export const ASSESSMENT_AXES:ReadonlyArray<"grammar"|"vocabulary"|"interaction"|"pronunciation"|"listening"|"fluency">;
export function assessmentAxisValues(result:AssessmentResult):Array<number|null>;

export const ASSESSMENT_INTERVIEW_SECONDS:number;
export const ASSESSMENT_BUFFER_SECONDS:number;
export function assessmentInterviewSecondsLeft(hardDeadline:number,now:number):number;
export function assessmentShouldFinish(left:number,verified:boolean,turnComplete:boolean,busy:boolean):boolean;
export function assessmentComprehensionOptions(turns:Array<{input?:string;output?:string}>):Array<{question:string;answer:string}>;
