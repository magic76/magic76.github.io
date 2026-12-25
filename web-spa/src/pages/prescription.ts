import {personalMemoryEnabled} from "../teacher/studentMemory";

const key="koolo_prescription_v1";
export const choices=[
 ["order","weekend","directions","object"],
 ["blocked","forgot","hesitant","exams"],
 ["food","travel","work","smalltalk"],
 ["repeat","repair","chat"]
] as const;
export const lifeChoices=["student","worker","parent","retired"] as const;
export const remindChoices=["morning","noon","night","none"] as const;
export type Life=typeof lifeChoices[number];
export type Remind=typeof remindChoices[number];
export const sentences=[
 "Could I get this without onions, please?",
 "It was pretty relaxing. I mostly stayed home.",
 "Excuse me, how do I get to the station?",
 "I can see it, but I don't know how to say it."
];
export type Prescription={
 v:1;scene:typeof choices[0][number];state:typeof choices[1][number];
 topic:typeof choices[2][number];style:typeof choices[3][number];
 life?:Life;remind?:Remind;firstSentence:string;source:"questionnaire";updatedAt:number;
};
export function indices(p:Prescription){
 return [choices[0].indexOf(p.scene),choices[1].indexOf(p.state),choices[2].indexOf(p.topic),choices[3].indexOf(p.style)];
}
function valid(p:Prescription){
 return p?.v===1&&p.source==="questionnaire"&&Number.isSafeInteger(p.updatedAt)&&p.updatedAt>0
  &&indices(p).every(i=>i>=0)&&p.firstSentence===sentences[choices[0].indexOf(p.scene)]
  &&(p.life===undefined||lifeChoices.includes(p.life))
  &&(p.remind===undefined||remindChoices.includes(p.remind));
}
export function prescriptionPersistent(){
 try{return personalMemoryEnabled()}catch{return false}
}
export function clearPrescription(){
 for(const area of ["sessionStorage","localStorage"] as const){
  try{window[area].removeItem(key)}catch{/* Storage may be restricted. */}
 }
}
export function readPrescription():Prescription|null{
 try{
  const raw=(prescriptionPersistent()?localStorage:sessionStorage).getItem(key);
  const p=raw&&JSON.parse(raw);
  return valid(p)?p:null;
 }catch{return null}
}
export function savePrescription(p:Prescription){
 if(!valid(p))return;
 const keep=prescriptionPersistent();
 try{(keep?sessionStorage:localStorage).removeItem(key)}catch{/* Separate storage permissions. */}
 try{(keep?localStorage:sessionStorage).setItem(key,JSON.stringify(p))}catch{/* The current result still works. */}
}
export const summary=(zh:boolean)=>zh?
 [["點餐情境","同事寒暄","問路時刻","眼前東西"],["聽得懂說不出","單字忘光光","能聊但卡卡","考試行開口不行"]]:
 [["Ordering food","Office small talk","Directions","Things nearby"],["I understand but freeze","Rusty vocabulary","I keep pausing","Tests are easier"]];

export const nextSentences=[
 "Can I get a large iced tea, please?",
 "Not much, just catching up on sleep.",
 "Is it far from here?",
 "How do you say this in English?"
];
