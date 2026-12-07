type OrderRow=[string,string,string,string[],string,string];
const rows:OrderRow[]=[
 [
  "grammar_a1_be",
  "I am ready for class.",
  "我準備好上課了。",
  [
   "I",
   "am",
   "ready for class."
  ],
  "主詞 I 後接 am。",
  "Use am after I."
 ],
 [
  "grammar_a1_questions",
  "Does she work here?",
  "她在這裡工作嗎？",
  [
   "Does",
   "she",
   "work here?"
  ],
  "Does + 主詞 + 原形動詞。",
  "Use does + subject + base verb."
 ],
 [
  "grammar_a1_there-be",
  "There are two chairs in the room.",
  "房間裡有兩張椅子。",
  [
   "There",
   "are",
   "two chairs",
   "in the room."
  ],
  "There are 後接複數名詞。",
  "Use there are with plural nouns."
 ],
 [
  "grammar_a2_past",
  "We visited the museum yesterday.",
  "我們昨天參觀了博物館。",
  [
   "We",
   "visited",
   "the museum",
   "yesterday."
  ],
  "一般過去式以過去式動詞描述已完成事件。",
  "Use the past simple for a completed event."
 ],
 [
  "grammar_a2_perfect",
  "She has already finished her homework.",
  "她已經完成作業了。",
  [
   "She",
   "has already",
   "finished",
   "her homework."
  ],
  "現在完成式用 has + 過去分詞。",
  "Use has + past participle."
 ],
 [
  "grammar_a2_compare",
  "This bag is heavier than mine.",
  "這個包包比我的重。",
  [
   "This bag",
   "is",
   "heavier than",
   "mine."
  ],
  "比較級 heavier 後接 than。",
  "Use heavier than for the comparison."
 ],
 [
  "grammar_b1_passive",
  "The window was repaired yesterday.",
  "窗戶昨天被修好了。",
  [
   "The window",
   "was",
   "repaired",
   "yesterday."
  ],
  "過去式被動語態用 was + 過去分詞。",
  "Use was + past participle for the past passive."
 ],
 [
  "grammar_b1_indirect-questions",
  "Could you tell me where the station is?",
  "你能告訴我車站在哪裡嗎？",
  [
   "Could you tell me",
   "where",
   "the station",
   "is?"
  ],
  "間接問句使用直述句語序。",
  "Use statement word order in an indirect question."
 ],
 [
  "grammar_b1_used-to",
  "I used to walk to school.",
  "我以前常走路上學。",
  [
   "I",
   "used to",
   "walk",
   "to school."
  ],
  "used to 後接原形動詞。",
  "Use the base verb after used to."
 ],
 [
  "grammar_b2_inversion",
  "Never have I seen such a beautiful view.",
  "我從未看過如此美麗的景色。",
  [
   "Never",
   "have I",
   "seen",
   "such a beautiful view."
  ],
  "否定副詞置首時，助動詞與主詞倒裝。",
  "After initial never, invert the auxiliary and subject."
 ],
 [
  "grammar_b2_wish",
  "I wish I had more time.",
  "我希望自己有更多時間。",
  [
   "I wish",
   "I",
   "had",
   "more time."
  ],
  "wish 描述與現在事實不同的願望時可用過去式。",
  "Use the past form for an unreal present wish."
 ],
 [
  "grammar_b2_causative",
  "She had her car repaired.",
  "她請人修好了車。",
  [
   "She",
   "had",
   "her car",
   "repaired."
  ],
  "have + 受詞 + 過去分詞表示請人完成某事。",
  "Use have + object + past participle for an arranged service."
 ]
];
export function grammarOrderItem(lessonId:string){
 const row=rows.find(item=>item[0]===lessonId);
 if(!row)return null;
 const [id,answer,hintZh,chunks,explanationZh,explanationEn]=row;
 return {id:"grammar_order_"+id,answer,hintZh,chunks,explanationZh,explanationEn};
}
export function shuffledGrammarChunks(chunks:readonly string[]){
 return chunks.map((_,index)=>(index+1)%chunks.length);
}
