import {TABOO_CARDS,tabooViolation,parseTabooLiveGuess,matchTabooGuess,type TabooCard,type TabooLevel} from "./tabooEngine";
export const QUICK_TABOO_SECONDS=120;
export type QuickTabooOutcome="correct"|"violation"|"skip";
export type QuickTabooResult={word:string;meaning:string;outcome:QuickTabooOutcome;forbidden?:string};
export function quickTabooDeck(level:TabooLevel,random:()=>number=Math.random){
 const deck=TABOO_CARDS.filter(c=>c.level===level).slice();
 for(let i=deck.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[deck[i],deck[j]]=[deck[j],deck[i]];}
 return deck;
}
export function judgeQuickTaboo(card:TabooCard,input:string,reply:string):{outcome:"correct"|"violation"|"retry";guess:string;forbidden?:string}{
 const guess=parseTabooLiveGuess(reply,"en");
 const forbidden=tabooViolation(card,input);
 if(forbidden)return {outcome:"violation",guess,forbidden};
 if(input.trim()&&guess&&matchTabooGuess(card,guess))return {outcome:"correct",guess};
 return {outcome:"retry",guess};
}
export function quickTabooSecondsLeft(deadline:number,now:number){return Math.max(0,Math.ceil((deadline-now)/1000))}
