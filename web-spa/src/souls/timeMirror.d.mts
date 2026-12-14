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
