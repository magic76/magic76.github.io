/** Intent-based global navigation. Existing product deep links remain unchanged. */
export type CrewSection = "home" | "notes" | "learn" | "me";
export const CREW_SECTIONS:readonly CrewSection[]=["home","notes","learn","me"];

// Categorize local games separately from AI voice games. Keep old filter URLs as aliases.
export const aiRequiredGameIds:ReadonlySet<string>=new Set(["nonsense","crazy-court"]);
export const companionGameIds:ReadonlySet<string>=new Set(["friend-gomoku","gomoku","connect4","reversi","1a2b"]);
export function gameCatalogMode(search:string):"voice"|"friend"|null{
 const mode=new URLSearchParams(search).get("mode");
 return mode==="voice"||mode==="friend"?mode:null;
}
export function gameRequiresAI(id:string){return aiRequiredGameIds.has(id)}

export function sectionForRoute(pathname:string,search=""):CrewSection{
 const root=pathname.split("/")[1];
 if(!root)return "home";
 if(root==="explore"||root==="adventure")return pathname.startsWith("/explore/translate")?"me":"home";
 if(root==="notes")return "notes";
 if(["learn","me"].includes(root))return root as CrewSection;
 if(root==="chat"||root==="friend")return "learn";
 if(root==="games")return "home";
 if(root==="teacher"){
  if(pathname.startsWith("/teacher/fortune"))return "home";
  // Personal storage stays in Mine; reports, phrasebook and practice are learning tools.
  if(pathname.startsWith("/teacher/me")||pathname.startsWith("/teacher/memory"))return "me";
  return "learn";
 }
 // Personal collections reached from Mine stay on Mine, not Home.
 if(pathname==="/story/me"||pathname==="/fortune/history"||(pathname==="/fortune/premium"&&!new URLSearchParams(search).has("history"))||pathname.startsWith("/fortune/purchases"))return "me";
 if(pathname==="/purchase-info")return "me";
 if(["settings","account","privacy","usage","feedback"].includes(root))return "me";
 return "home";
}

const adventureLabels:Record<string,string>={"zh-TW":"遊戲","zh-CN":"游戏",en:"Games",ja:"ゲーム",ko:"게임",vi:"Trò chơi",th:"เกม",id:"Permainan",ms:"Permainan",fr:"Jeux",de:"Spiele",es:"Juegos",pt:"Jogos",it:"Giochi",ru:"Игры",ar:"ألعاب",hi:"खेल",tr:"Oyunlar",nl:"Spellen",pl:"Gry"};
export function adventureLabel(locale:string){return adventureLabels[locale]??adventureLabels[locale.split("-")[0]]??(locale.startsWith("zh")?"遊戲":"Games")}

/** Group the current public destinations by the four shared navigation intents. */
export function portalSectionForRoute(pathname:string,search=""):CrewSection{
 const active=sectionForRoute(pathname,search);
 if(active==="me")return active;
 if(/^\/(?:explore|adventure|games|fortune)(?:\/|$)/.test(pathname)||/^\/teacher\/(?:shorts|friends)(?:\/|$)/.test(pathname))return "home";
 if(/^\/(?:chat|friend)(?:\/|$)/.test(pathname))return "learn";
 return active;
}
