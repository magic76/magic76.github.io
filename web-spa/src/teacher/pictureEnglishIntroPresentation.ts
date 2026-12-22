export type PictureEnglishIntroPart={kind:"narration"|"bubble";text:string;side?:"left"|"right"};
export function splitPictureEnglishIntro(text:string,english:boolean):PictureEnglishIntroPart[]{
 const parts:PictureEnglishIntroPart[]=[];let turn=0;
 const narration=(value:string)=>{if(!value)return;const previous=parts[parts.length-1];if(previous?.kind==="narration")previous.text+=value;else parts.push({kind:"narration",text:value})};
 const bubble=(value:string)=>{const side=value.trim().replace(/[”"]$/,"").endsWith("?")||turn%2===0?"left":"right";parts.push({kind:"bubble",text:value,side});turn++};
 if(english){
  const quotePattern=/“([^”]+)”|"([^"]+)"/g;let cursor=0;
  for(const match of text.matchAll(quotePattern)){const spoken=match[1]||match[2];if(!spoken.includes(" ")&&!/[.!?]/.test(spoken))continue;const start=match.index??0;narration(text.slice(cursor,start));bubble(match[0]);cursor=start+match[0].length}
  narration(text.slice(cursor));
 }else{
  const phrasePattern=new RegExp("([A-Za-z][A-Za-z’']*(?:\\s+[A-Za-z][A-Za-z’']*)*[.!?]?)","g");let cursor=0;
  for(const match of text.matchAll(phrasePattern)){const phrase=match[0],start=match.index??0;narration(text.slice(cursor,start));if(phrase.includes(" ")||/^[A-Z]/.test(phrase))bubble(phrase);else narration(phrase);cursor=start+phrase.length}
  narration(text.slice(cursor));
 }
 return parts;
}
