import {addDeckItem,readLearningDeck} from "./learningDeck";
/** A deliberate caption save never overwrites an existing card or evicts old work. */
export function saveCaptionWord(word:string,sentence:string,language:string):"saved"|"full"{
 const originalText=word.trim().replace(/’/g,"'"),key=originalText.toLowerCase();
 if(!key||!sentence.trim())throw Error("Missing caption word");
 const list=readLearningDeck();
 if(list.some(item=>(item.language||"en")===language&&item.originalText.trim().replace(/’/g,"'").toLowerCase()===key))return "saved";
 if(list.length>=200)return "full";
 addDeckItem({category:"vocab",originalText,translation:"",notes:sentence.trim(),language});
 return "saved";
}
/** Fill an empty gloss during an explicit review, preserving the original example and schedule. */
export function fillSavedWordGloss(id:string,gloss:string){
 const list=readLearningDeck(),item=list.find(x=>x.id===id);
 if(!item||item.category!=="vocab"||!gloss.trim())return false;
 if(item.translation)return item.translation===gloss.trim();
 addDeckItem({category:item.category,originalText:item.originalText,translation:gloss.trim(),notes:item.notes,language:item.language});return true;
}
