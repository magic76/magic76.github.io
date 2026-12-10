export type FortuneMode="bazi"|"tarot"|"vedic";
export type TimePrecision="exact"|"shichen"|"unknown";
export type FortuneProfile={birthDate:string;birthTime:string;timePrecision?:TimePrecision;gender:string;city:string;latitude:string;longitude:string;utcOffset:string;timeZoneId:string;aiStyle:string};
export type FortuneReading={id:string;mode:FortuneMode;createdAt:string;profile:FortuneProfile;result:any;summary:string;ai?:string;followups?:{q:string;a:string;at:string;model?:string}[]};
export type ResultTabProps={result:any;ai:string};
/** Representative local times; the calculator still decides the day boundary. */
export const SHICHEN_HOURS=["00:00","02:00","04:00","06:00","08:00","10:00","12:00","14:00","16:00","18:00","20:00","22:00"] as const;
export function getTimePrecision(profile:Partial<FortuneProfile>):TimePrecision{
 return profile.timePrecision==="unknown"||profile.timePrecision==="shichen"?profile.timePrecision:"exact";
}
export function setBirthTimePrecision(profile:FortuneProfile,timePrecision:TimePrecision):FortuneProfile{
 return {...profile,timePrecision,birthTime:timePrecision==="unknown"?"12:00":""};
}
export function hasFortuneGender(value:string):boolean{return value==="0"||value==="1"}
