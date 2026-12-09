export type AssessmentTopic={id:string;opening:string;direction:string};
export const ASSESSMENT_TOPICS:ReadonlyArray<AssessmentTopic>;
export function selectAssessmentTopics(history?:string[][],random?:()=>number):AssessmentTopic[];
export function readAssessmentTopicHistory(storage:Storage|null,accountId:string,epoch:number):string[][];
export function rememberAssessmentTopics(storage:Storage|null,accountId:string,epoch:number,topics:AssessmentTopic[]):void;
export function assessmentTopicPrompts(topics:AssessmentTopic[]):{opening:string;policy:string};
