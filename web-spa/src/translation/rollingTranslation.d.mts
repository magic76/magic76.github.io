export type RollingSnapshot={source:string;translation:string;pending:boolean;failed:boolean;error:"key"|"quota"|"model"|"network"|"response"|"service"|null};
export type RollingTranslation={update(text:string):void;confirm(text:string):void;retry():void;dispose():void};
export function rollingChunk(text:string):{text:string;freeze:boolean};
export function createRollingTranslation(options:{translate:(source:string,context:string)=>Promise<string>;publish:(snapshot:RollingSnapshot)=>void;intervalMs?:number}):RollingTranslation;
