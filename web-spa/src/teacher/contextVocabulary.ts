import type {SelfStudyQuestion} from "./selfStudyQuiz";
export type ContextLevel="A1"|"A2"|"B1"|"B2";
type Row=[ContextLevel,string,string,string,string,string,string];
const rows:Row[]=[
 [
  "A1",
  "I use an ___ to stay dry when it rains.",
  "umbrella",
  "wallet",
  "pillow",
  "umbrella 是雨傘，用來遮雨。",
  "An umbrella keeps you dry in the rain."
 ],
 [
  "A1",
  "We eat ___ in the morning before school.",
  "breakfast",
  "dinner",
  "supper",
  "breakfast 指早餐。",
  "Breakfast is the morning meal."
 ],
 [
  "A1",
  "Please turn on the ___; the room is dark.",
  "light",
  "clock",
  "fan",
  "light 在此指照明燈。",
  "A light illuminates a dark room."
 ],
 [
  "A1",
  "Put the ice cream in the ___ so it stays frozen.",
  "freezer",
  "cupboard",
  "drawer",
  "freezer 是冷凍庫，能保持食物冷凍。",
  "A freezer keeps food frozen."
 ],
 [
  "A2",
  "Could I ___ your pen for a minute? I'll give it back.",
  "borrow",
  "lend",
  "sell",
  "borrow 是向別人借入；lend 是借出。",
  "Borrow means take temporarily; lend means give temporarily."
 ],
 [
  "A2",
  "Please keep the ___ as proof that you paid.",
  "receipt",
  "menu",
  "recipe",
  "receipt 是付款收據；recipe 是食譜。",
  "A receipt proves payment; a recipe gives cooking instructions."
 ],
 [
  "A2",
  "The train leaves at six. Don't ___ it.",
  "miss",
  "lose",
  "drop",
  "miss a train 指錯過火車。",
  "Miss a train means fail to catch it."
 ],
 [
  "A2",
  "I'd like to ___ a table for two at seven.",
  "reserve",
  "repair",
  "return",
  "reserve a table 指預訂餐桌。",
  "Reserve a table means book it in advance."
 ],
 [
  "B1",
  "The report is due tomorrow. We must meet the ___.",
  "deadline",
  "discount",
  "departure",
  "meet a deadline 指如期完成。",
  "Meet a deadline means finish by the required time."
 ],
 [
  "B1",
  "Could you ___ what you mean? Your instructions aren't clear.",
  "clarify",
  "classify",
  "celebrate",
  "clarify 指釐清、使內容清楚。",
  "Clarify means make something clearer."
 ],
 [
  "B1",
  "The timetable is ___, so we can change the meeting time.",
  "flexible",
  "fragile",
  "formal",
  "flexible 表示可以彈性調整。",
  "Flexible means able to change or adapt."
 ],
 [
  "B1",
  "We need to ___ the two designs to see how they differ.",
  "compare",
  "complain",
  "compete",
  "compare 指比較差異。",
  "Compare means examine similarities and differences."
 ],
 [
  "B2",
  "We must ___ the risk of data loss by creating backups.",
  "mitigate",
  "magnify",
  "imitate",
  "mitigate 指減輕風險或傷害。",
  "Mitigate means reduce the severity of a risk."
 ],
 [
  "B2",
  "The instructions are ___; they could mean two different things.",
  "ambiguous",
  "accurate",
  "explicit",
  "ambiguous 指有多種可能解讀。",
  "Ambiguous means open to more than one interpretation."
 ],
 [
  "B2",
  "We need to ___ more resources to the testing phase.",
  "allocate",
  "abolish",
  "alternate",
  "allocate resources 指分配資源。",
  "Allocate means assign resources for a particular purpose."
 ],
 [
  "B2",
  "The plan is technically possible, but is it financially ___?",
  "feasible",
  "fictitious",
  "fragile",
  "feasible 指在條件限制下可行。",
  "Feasible means practical or possible under the circumstances."
 ]
];
export function contextVocabularyQuestions(level:ContextLevel):SelfStudyQuestion[]{
 return rows.flatMap(([band,prompt,correct,wrong1,wrong2,explanationZh,explanationEn],index)=>{
  if(band!==level)return [];
  const choices=[correct,wrong1,wrong2],shift=index%3;
  const options=[...choices.slice(shift),...choices.slice(0,shift)];
  return [{id:"context-vocab-en-"+(index+1),prompt,options,correctIndex:options.indexOf(correct),explanationZh,explanationEn}];
 });
}
