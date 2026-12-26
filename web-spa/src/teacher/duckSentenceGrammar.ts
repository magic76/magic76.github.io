import type {TheaterPoseId} from "./duckTheaterScenes";

export const places=[
  ["in","in_box","裡面","の中","안"],
  ["on","on_box","上面","の上","위"],
  ["beside","at_box","旁邊","の横","옆"],
  ["behind","behind_box","後面","の後ろ","뒤"],
  ["in front of","in_front_box","前面","の前","앞"]
] as const satisfies readonly [string,TheaterPoseId,string,string,string][];

export const rounds=[
  [0,false],[1,true],[3,false],[4,true],[2,false],
  [1,false],[0,true],[2,true],[4,false],[3,true]
] as const;

export function sentence(place:number,sleep:boolean,describe:boolean){
  const start=describe?["The duck","is",sleep?"sleeping":"standing"]:[sleep?"Sleep":"Stand"];
  return [...start,places[place][0],"the","box"];
}

// Parse only the phrases the tile bank can express. Keep meaning separate from scoring.
export function interpret(words:string[],describe:boolean){
  const sleep=words.includes(describe?"sleeping":"Sleep");
  const place=places.findIndex(([word])=>words.includes(word));
  if(place<0)return null;
  const expected=sentence(place,sleep,describe);
  if(words.length!==expected.length||expected.some((word,i)=>words[i]!==word))return null;
  return {place,sleep};
}
