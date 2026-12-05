// Regional pronunciation only; never switch the requested spoken language or script.
const accents={
 en:["General American","standard southern British","Australian English","Indian English"],
 zh:["Taiwan Mandarin","Beijing Mandarin","Sichuan-accented Mandarin","Singapore Mandarin"],
 ja:["Tokyo Japanese","Kansai-accented Japanese","Tohoku-accented Japanese"],
 ko:["Seoul Korean","Busan-accented Korean","Jeju-accented Korean"],
 es:["central Mexican Spanish","Castilian Spanish","Rioplatense Spanish"],
 fr:["metropolitan French","Quebec French","Belgian French"],
 de:["standard German from Germany","Austrian Standard German","Swiss Standard German"],
 it:["Rome-accented Italian","Milan-accented Italian","Naples-accented Italian"],
 vi:["Hanoi Vietnamese","Ho Chi Minh City Vietnamese","Hue Vietnamese"],
 th:["Bangkok Thai","northern-accented Thai","northeastern-accented Thai"],
 pt:["Brazilian Portuguese","European Portuguese","Angolan Portuguese"],
 id:["Jakarta Indonesian","Javanese-accented Indonesian","Sundanese-accented Indonesian"]
};

// Sample without replacement for the entire cast, once per new scene.
export function drawSceneAccents(languageCode,count,random=Math.random){
 const pool=[...(accents[languageCode]||[])];
 return Array.from({length:count},()=>{
  if(!pool.length)return "";
  const [accent]=pool.splice(Math.floor(random()*pool.length),1);
  return "Use a natural "+accent+" accent consistently in every spoken turn of this scene. This is pronunciation only: keep the requested language and transcript writing conventions, do not switch dialect or language, exaggerate, or mention the accent.";
 });
}
