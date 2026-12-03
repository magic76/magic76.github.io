export type RoleVoiceProfile={key:string;name:string;legacy:string;gender:string;pitch:string;keywords:string;context:string};
export type CatalogVoice={id:string;name:string;language:string;accent:string;gender:string;pitch:string;persona:string;context:string;description:string};
export type RoleVoiceMap=Record<string,string>;
export const ROLE_VOICE_PROFILES:RoleVoiceProfile[];
export function voiceProfile(key:string):RoleVoiceProfile|undefined;
export function validVoiceId(id:unknown):id is string;
export function normalizeVoiceCatalog(raw:unknown):CatalogVoice[];
export function recommendRoleVoices(catalog:CatalogVoice[],language?:string):RoleVoiceMap;
export function validateRoleVoiceMap(input:unknown):RoleVoiceMap|null;
