import copy from "./voicePortalLocales.json";
type PortalCopy=typeof copy.en;
export function portalCopy(locale:string):PortalCopy{
 return copy[locale as keyof typeof copy]??copy[locale.split("-")[0] as keyof typeof copy]??copy.en;
}
