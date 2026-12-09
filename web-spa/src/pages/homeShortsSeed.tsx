import {createContext,useContext,type ReactNode} from "react";
import {normalizeShortFeed,type ShortFeed} from "../teacher/shortsFeed";

// Build-time public snapshot only. Never serialize a user's history or preferences.
const Context=createContext<ShortFeed|null>(null);
export function HomeShortsSeedProvider({seed,children}:{seed:ShortFeed|null;children:ReactNode}){
 return <Context.Provider value={seed}>{children}</Context.Provider>
}
export function useHomeShortsSeed(){return useContext(Context)}
export function readHomeShortsSeed():ShortFeed|null{
 if(typeof document==="undefined")return null;
 const path=window.location.pathname.replace(/\/+$/,"")||"/";
 if(document.getElementById("root")?.dataset.crewSsgPath!==path)return null;
 const element=document.getElementById("crew-home-shorts-seed");
 if(!element?.textContent)return null;
 try{
  const raw=JSON.parse(element.textContent) as ShortFeed;
  if(raw.source!=="daily"&&raw.source!=="seed")return null;
  const feed=normalizeShortFeed(raw);
  // The snapshot's order was chosen once at build time, before the first paint.
  // Keep the same order during hydration; do not reshuffle visible photos.
  const rank=new Map(raw.posts.map((post,index)=>[post.id,index]));
  return {...feed,posts:feed.posts.sort((a,b)=>rank.get(a.id)!-rank.get(b.id)!)};
 }catch{return null}
}
