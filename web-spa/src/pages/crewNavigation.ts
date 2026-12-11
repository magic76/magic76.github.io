/** Intent-based global navigation. Existing product deep links remain unchanged. */
export type CrewSection = "home" | "adventure" | "learn" | "me";
export const CREW_SECTIONS:readonly CrewSection[]=["home","learn","adventure","me"];

// Categorize by whether Live voice is necessary to play, not by socket count.
export const voiceRequiredGameIds:ReadonlySet<string>=new Set(["nonsense","crazy-court"]);
export const companionGameIds:ReadonlySet<string>=new Set(["friend-gomoku","gomoku","connect4","reversi","1a2b","number-bomb","memory","taboo"]);
export function gameCatalogMode(search:string):"voice"|"friend"|null{
 const mode=new URLSearchParams(search).get("mode");
 return mode==="voice"||mode==="friend"?mode:null;
}
export function gameRequiresVoice(id:string){return voiceRequiredGameIds.has(id)}

export function sectionForRoute(pathname:string,search=""):CrewSection{
 const root=pathname.split("/")[1];
 if(!root)return "home";
 if(root==="explore")return pathname.startsWith("/explore/translate")?"me":"home";
 if(["adventure","learn","me"].includes(root))return root as CrewSection;
 if(root==="chat"||root==="friend")return "learn";
 if(root==="games"){
  const id=pathname.split("/")[2];
  if(gameRequiresVoice(id))return "adventure";
  if(companionGameIds.has(id))return "learn";
  if(!id){const mode=gameCatalogMode(search);if(mode)return mode==="voice"?"adventure":"learn";}
 }
 if(root==="teacher"){
  if(pathname.startsWith("/teacher/shorts")||pathname.startsWith("/teacher/friends"))return "learn";
  if(pathname.startsWith("/teacher/scenarios")&&new URLSearchParams(search).get("story")==="emperor")return "adventure";
  if(pathname.startsWith("/teacher/fortune"))return "home";
  // Personal storage stays in Mine; reports, phrasebook and practice are learning tools.
  if(pathname.startsWith("/teacher/me")||pathname.startsWith("/teacher/memory"))return "me";
  return "learn";
 }
 // Personal collections reached from Mine stay on Mine, not Home.
 if(pathname==="/story/me"||pathname==="/fortune/history"||(pathname==="/fortune/premium"&&!new URLSearchParams(search).has("history"))||pathname.startsWith("/fortune/purchases"))return "me";
 if(root==="lab"||root==="town"||root==="magic"||root==="discover"||root==="orb"||root==="guides")return "home";
 if(["fortune","timeline","games","story","research","briefing","circle","books","mate","souls"].includes(root))return "home";
 if(["settings","account","privacy","usage","feedback"].includes(root))return "me";
 return "home";
}

const adventureLabels:Record<string,string>={"zh-TW":"冒險","zh-CN":"冒险",en:"Adventure",ja:"冒険",ko:"모험",vi:"Phiêu lưu",th:"ผจญภัย",id:"Petualangan",ms:"Pengembaraan",fr:"Aventure",de:"Abenteuer",es:"Aventura",pt:"Aventura",it:"Avventura",ru:"Приключения",ar:"مغامرة",hi:"साहसिक यात्रा",tr:"Macera",nl:"Avontuur",pl:"Przygoda"};
export function adventureLabel(locale:string){return adventureLabels[locale]??adventureLabels[locale.split("-")[0]]??(locale.startsWith("zh")?"冒險":"Adventure")}
