import type {VocabularyWord} from "./vocabularyCatalog";

export type StudyCard=VocabularyWord & {savedId?:string;exampleTranslation?:string;notes?:string};
export type RoundQuestion={card:StudyCard;prompt:string;answer:string;options:string[]};

export function shuffle<T>(source:T[]){
 const items=[...source];
 for(let i=items.length-1;i>0;i--){
  const j=Math.floor(Math.random()*(i+1));
  [items[i],items[j]]=[items[j],items[i]];
 }
 return items;
}

// Only blank a complete word or phrase. Dialogue prompts are separate turns.
export function gap(card:StudyCard){
 const text=card[0].trim(),example=card[2]?.trim();
 if(!text||!example)return "";
 const escaped=text.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
 const prompt=example.replace(new RegExp("(?<![\\p{L}\\p{N}])"+escaped+"(?![\\p{L}\\p{N}])","giu"),"_____");
 return prompt!==example?prompt:"";
}
export function roundQuestions(cards:StudyCard[],context:boolean){
 const questions:RoundQuestion[]=[];
 for(const card of cards){
  const prompt=context?(card[4]==="dialogue"?card[2]:gap(card)):card[0];
  const answer=(context?card[0]:card[1]).trim();
  if(!prompt||!answer)continue;
  const seen=new Set([answer.toLowerCase()]);
  const others=shuffle(cards).filter(other=>other[0]!==card[0]&&other[1]!==card[1])
   .map(other=>(context?other[0]:other[1]).trim()).filter(value=>{
    const key=value.toLowerCase();
    if(!key||seen.has(key))return false;
    seen.add(key);return true;
   });
  if(others.length)questions.push({card,prompt,answer,options:shuffle([answer,...others.slice(0,3)])});
 }
 return shuffle(questions);
}
