export type MirrorTarget={age:number;year:number;direction:"past"|"future"};
export type MirrorEvidence={
 fourPillars:string;
 dayMaster:string;
 dayMasterElement:string;
 dayMasterStrength:string;
 cycle:string;
 annual:string;
 annualTenGod:string;
};
export type MirrorChart={
 fourPillars?:unknown;
 dayMaster?:unknown;
 dayMasterElement?:unknown;
 dayMasterStrength?:unknown;
 luckPillars?:ReadonlyArray<{startYear?:number|string;endYear?:number|string;ganZhi?:unknown}>;
 annualTimeline?:ReadonlyArray<{year?:number|string;ganZhi?:unknown;stemTenGod?:unknown}>;
};
export function mirrorAge(birthDate:string,today?:Date):number|null;
export function mirrorTarget(birthDate:string,age:number,today?:Date):MirrorTarget|null;
export function mirrorEvidence(result:MirrorChart|null|undefined,year:number):MirrorEvidence;
export function mirrorSystem(target:MirrorTarget,evidence:MirrorEvidence,en:boolean):string;
export type MirrorPresentTarget={age:number;year:number;direction:"present"};
export type MirrorTopic={id:string;zh:string;en:string};
export function mirrorPresent(birthDate:string,today?:Date):MirrorPresentTarget|null;
export const MIRROR_TOPICS:ReadonlyArray<MirrorTopic>;
export function mirrorDailyTopic(date?:Date):MirrorTopic;
export function mirrorTopic(id:string,date?:Date):MirrorTopic|null;
export function mirrorSelfSystem(target:Pick<MirrorPresentTarget,"age"|"year">|null,evidence:MirrorEvidence|null,en:boolean,topic:MirrorTopic|null):string;
