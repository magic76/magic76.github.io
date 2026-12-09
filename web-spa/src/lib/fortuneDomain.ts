export const FORTUNE_ORIGIN="https://fortune.koolo.app";
export function isFortuneDomain(){return typeof window!=="undefined"&&window.location.origin===FORTUNE_ORIGIN}
// Only customer-facing fortune and account paths stay on this origin. All other
// products (including voice) remain on the original site.
export function fortuneDomainDestination(origin:string,pathname:string,search:string,hash:string,prefix=""):string|null{
 if(origin!==FORTUNE_ORIGIN)return null;
 const path=(prefix&&pathname.startsWith(prefix+"/")?pathname.slice(prefix.length):pathname===prefix?"/":pathname).replace(/\/+$/,"")||"/";
 if(path==="/")return FORTUNE_ORIGIN+prefix+"/fortune"+search+hash;
 if(/^\/fortune(?:\/(?:reading|history|premium|migrate|purchases(?:\/[^/]+)?))?$/.test(path)||["/account","/me/orders","/privacy","/purchase-info","/feedback"].includes(path))return null;
 return "https://koolo.app"+pathname+search+hash;
}
