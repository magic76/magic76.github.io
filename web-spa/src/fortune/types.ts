export type FortuneMode="bazi"|"tarot"|"vedic";
export type TimePrecision="exact"|"shichen"|"unknown";
export type FortuneProfile={birthDate:string;birthTime:string;timePrecision?:TimePrecision;gender:string;city:string;latitude:string;longitude:string;utcOffset:string;timeZoneId:string;aiStyle:string};
export type FortuneReading={id:string;mode:FortuneMode;createdAt:string;profile:FortuneProfile;result:any;summary:string;ai?:string;followups?:{q:string;a:string;at:string;model?:string}[]};
export type ResultTabProps={result:any;ai:string};