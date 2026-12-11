/** Intent-based global navigation. Existing product deep links remain unchanged. */
export type CrewSection = "home" | "chat" | "learn" | "me";
export const CREW_SECTIONS:readonly CrewSection[]=["home","learn","chat","me"];

// Categorize by whether Live voice is necessary to play, not by socket count.
export const voiceRequiredGameIds:ReadonlySet<string>=new Set(["twenty-questions","mystery","nonsense","crazy-court"]);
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
 if(["chat","learn","me"].includes(root))return root as CrewSection;
 if(root==="friend")return "chat";
 if(root==="games"){
  const id=pathname.split("/")[2];
  if(gameRequiresVoice(id))return "learn";
  if(companionGameIds.has(id))return "chat";
  if(!id){const mode=gameCatalogMode(search);if(mode)return mode==="voice"?"learn":"chat";}
 }
 if(root==="teacher"){
  if(pathname.startsWith("/teacher/shorts")||pathname.startsWith("/teacher/friends"))return "chat";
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
