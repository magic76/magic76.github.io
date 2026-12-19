import type {LearningFeedback,LearningFeedbackByTurn} from "../live/learningFeedback.mjs";

export type SavedVoiceTakeaway={owner:string;language:string;line:string;at:number};
type StorageAccess=Pick<Storage,"getItem"|"setItem"|"removeItem">;
export function selectVoiceTakeaway(evidence:ReadonlyMap<number,string>,turns:readonly {input?:string;output?:string}[],feedback:LearningFeedbackByTurn):LearningFeedback|null;
export function clearVoiceTakeaway(storage:StorageAccess):void;
export function saveVoiceTakeaway(storage:StorageAccess,owner:string,language:string,line:string,now?:number):void;
export function readVoiceTakeaway(storage:StorageAccess,owner:string|null,language:string,now?:number):SavedVoiceTakeaway|null;
export function consumeVoiceTakeaway(storage:StorageAccess,item:SavedVoiceTakeaway):void;
export function voiceTakeawayContext(line:string):string;
