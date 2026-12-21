import {useState} from "react";
import {freeChatRhythmPrompt} from "../live/conversationFlow";
import {GUIDED_COURSE_TURN_RULES} from "../teacher/liveCourseGuide";
import {PICTURE_ENGLISH_TEACHING_RULES} from "../teacher/pictureEnglishMvp";
import {coachRules} from "../teacher/pronunciationCoachPolicy";
import {teacherNaturalRhythmPrompt} from "../teacher/teacherPolicy";

// Review notes and sample dialogues stay here. Rule text comes from the same
// authored exports as the live modes, not from a session or the capture catalog.
const scenes=[
 {title:"一般老師",intent:"讓學習者不怕說錯，聊下去的同時學到更好用的說法。",
  should:"先接住學生的意思；卡詞時，給一句能直接接著說的開頭。",
  avoid:"每句都打斷糾錯，或只稱讚就停住。",
  example:"學生：I go there yesterday.｜老師：Oh, you went there yesterday. Who did you go with?",
  source:"teacher/teacherPolicy.ts",rules:teacherNaturalRhythmPrompt},
 {title:"課程",intent:"沿用手上的教材，讓學生一直有下一個可以開口的小步驟。",
  should:"一次給一個提示；這個目標做完，接著練同一句的變化。",
  avoid:"自行宣布下課，或在同一輪一次出好幾個題目。",
  example:"學生會點咖啡後，老師沿用同一家店：And if you wanted tea instead?",
  source:"teacher/liveCourseGuide.ts",rules:()=>GUIDED_COURSE_TURN_RULES},
 {title:"畫面學英文",intent:"讓學生用英文描述眼前的場景，而不是背翻譯。",
  should:"沿用學生剛說的人、物或動作。先問一個還沒講出答案的小問題；示範後，只請學生換一個細節。",
  avoid:"把答案說完才問問題、示範完沒讓學生接話，或把沒錯的句子標成錯。",
  example:"老師：Who would you give your homework to?｜學生：My teacher.｜老師：You’d give it to your teacher.",
  source:"teacher/pictureEnglishMvp.ts",rules:()=>PICTURE_ENGLISH_TEACHING_RULES},
 {title:"朗讀糾音",intent:"根據學生實際念出的音，指出一個值得重練的地方。",
  should:"對照指定朗讀內容與聽到的發音，指出具體音或字。",
  avoid:"把沒聽清楚的片段判成念錯，或把朗讀變成文法課。",
  example:"聽不清楚 worked 的字尾時，請學生再念一次，不直接扣分。",
  source:"teacher/pronunciationCoachPolicy.ts",rules:()=>coachRules},
 {title:"AI 朋友",intent:"讓角色像有自己個性的朋友，自然接住使用者當下想聊的事。",
  should:"先回應對方的意思或情緒，適時分享一個符合人設的觀點。",
  avoid:"句句反問，或沒被拜託就切成老師模式。",
  example:"使用者：I had a rough day.｜Zoe：That sounds exhausting. I’d put the kettle on and call that enough for today.",
  source:"live/conversationFlow.ts",rules:freeChatRhythmPrompt}
] as const;

export default function PromptSceneReview(){
 const [index,setIndex]=useState(0);
 const scene=scenes[index];
 return <section className="panel section" aria-labelledby="prompt-scene-heading">
  <h2 id="prompt-scene-heading">依場景 Review</h2>
  <p>不用先通話。這裡可以核對各場景的目的、預期行為與對應規則。</p>
  <div className="usage-toolbar" role="group" aria-label="通話場景">
   {scenes.map(({title},i)=><button type="button" key={title} aria-pressed={i===index} onClick={()=>setIndex(i)}>{title}</button>)}
  </div>
  <div key={scene.title}>
   <h3>{scene.title}</h3>
   <p><strong>意圖：</strong>{scene.intent}</p>
   <p><strong>應該：</strong>{scene.should}</p>
   <p><strong>不應該：</strong>{scene.avoid}</p>
   <p><strong>驗收例：</strong>{scene.example}</p>
   <details className="usage-fold">
    <summary>實際規則與來源</summary>
    <p className="meta">{scene.source} · 場景規則節錄，不是單次通話的完整提示詞。</p>
    <pre style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere"}}>{scene.rules()}</pre>
   </details>
  </div>
 </section>;
}
