import {CONFUSING_WORDS_TOPICS} from "./confusingWords";
import {ENGLISH_SCENARIOS} from "./englishScenarios";
export type SpellingChallenge={id:string;word:string;hintZh:string;exampleZh:string};
export type SentenceChallenge={id:string;english:string;chinese:string;tokens:string[]};
export const SPELLING_CHALLENGES:readonly SpellingChallenge[]=CONFUSING_WORDS_TOPICS.flatMap(topic=>topic.words.map(w=>({id:"spell-"+topic.slug+"-"+w[0],word:w[0].toLowerCase(),hintZh:topic.summaryZh,exampleZh:w[3][0][1]}))).filter(x=>/^[a-z]+$/.test(x.word));
export const SENTENCE_CHALLENGES:readonly SentenceChallenge[]=ENGLISH_SCENARIOS.flatMap(s=>s.lines.map(([speaker,english,chinese],index)=>({id:"order-"+s.slug+"-"+index,english,chinese,tokens:english.trim().split(/\s+/)}))).filter(x=>x.tokens.length>=4&&x.tokens.length<=14).slice(0,30);
export function scrambleWord(word:string,round=0):string{
 const chars=word.split("").reverse();
 const offset=(round%Math.max(1,chars.length));
 const mixed=chars.slice(offset).concat(chars.slice(0,offset)).join("");
 return mixed===word?word.slice(1)+word[0]:mixed;
}
export function scrambledSentenceTiles(sentence:SentenceChallenge,round=0){
 const indices=sentence.tokens.map((_,i)=>i).reverse(),offset=(round%indices.length);
 return indices.slice(offset).concat(indices.slice(0,offset)).map(index=>({index,token:sentence.tokens[index]}));
}
export function checkSpelling(input:string,challenge:SpellingChallenge){return input.trim().toLowerCase()===challenge.word}
export function checkSentenceOrder(selected:readonly number[],challenge:SentenceChallenge){return selected.length===challenge.tokens.length&&selected.every((index,i)=>index===i)}
