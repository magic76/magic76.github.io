import{useState}from"react";
import{TeachingCard}from"./TeachingCard";
import type{BoardCard}from"./boardProtocol";

export function ComposerMaterial({card,english,send,canSend}:{card:BoardCard;english:boolean;send:(text:string)=>boolean;canSend:boolean}){
 const [answers,setAnswers]=useState<Record<string,number>>({});
 return <div className="teacher-visual-reply" data-visual-source="composer"><TeachingCard card={card} answers={answers} english={english} disabled={!canSend} onAnswer={(c,i,selected)=>{const q=c.questions[i],key=c.id+":"+i;if(!canSend||!q||answers[key]!==undefined||!Number.isInteger(selected)||selected<0||selected>=q.options.length)return;if(send("[LEARNER QUIZ ANSWER] "+JSON.stringify({question:q.question,selected:q.options[selected]})+". Give brief feedback."))setAnswers(old=>({...old,[key]:selected}))}} onExplain={text=>{if(canSend)send("[LEARNER MATERIAL QUESTION] Please explain this item: "+JSON.stringify(text))}}/></div>
}
