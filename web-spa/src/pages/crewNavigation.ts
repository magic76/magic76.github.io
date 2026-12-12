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
 if(root==="games")return "adventure";
 if(root==="teacher"){
  if(pathname.startsWith("/teacher/shorts")||pathname.startsWith("/teacher/friends"))return "learn";
  if(pathname.startsWith("/teacher/fortune"))return "home";
  // Personal storage stays in Mine; reports, phrasebook and practice are learning tools.
  if(pathname.startsWith("/teacher/me")||pathname.startsWith("/teacher/memory"))return "me";
  return "learn";
 }
 // Personal collections reached from Mine stay on Mine, not Home.
 if(pathname==="/story/me"||pathname==="/fortune/history"||(pathname==="/fortune/premium"&&!new URLSearchParams(search).has("history"))||pathname.startsWith("/fortune/purchases"))return "me";
 if(root==="lab"||root==="town"||root==="magic"||root==="discover"||root==="orb"||root==="guides")return "home";
 if(["fortune","timeline","story","research","briefing","circle","books","mate","souls"].includes(root))return "home";
 if(["settings","account","privacy","usage","feedback"].includes(root))return "me";
 return "home";
}

const adventureLabels:Record<string,string>={"zh-TW":"遊戲","zh-CN":"游戏",en:"Games",ja:"ゲーム",ko:"게임",vi:"Trò chơi",th:"เกม",id:"Permainan",ms:"Permainan",fr:"Jeux",de:"Spiele",es:"Juegos",pt:"Jogos",it:"Giochi",ru:"Игры",ar:"ألعاب",hi:"खेल",tr:"Oyunlar",nl:"Spellen",pl:"Gry"};
export function adventureLabel(locale:string){return adventureLabels[locale]??adventureLabels[locale.split("-")[0]]??(locale.startsWith("zh")?"遊戲":"Games")}

/** Preview navigation is explicit and confined to this SPA visit.
 * The public root always exits the experiment; primary tab URLs support reload. */
export function portalNavVisit(pathname:string,search:string,previous=false){
 const path=pathname.replace(/\/+$/,"")||"/";
 if(path==="/")return false;
 if(path==="/portal")return true;
 if(["/learn","/explore","/me"].includes(path)&&new URLSearchParams(search).get("from")==="portal")return true;
 return previous;
}
export function portalSectionForRoute(pathname:string,search=""):CrewSection{
 const active=sectionForRoute(pathname,search);
 if(pathname.startsWith("/explore/translate")||active==="me")return active;
 if(/^\/(?:explore|adventure|games|chat|friend|fortune)(?:\/|$)/.test(pathname)||/^\/teacher\/(?:shorts|friends)(?:\/|$)/.test(pathname))return "adventure";
 return active;
}
