import type {CourseLesson,CourseTrack,CourseUnit} from "./courseTypes";
// Original English-only curriculum. CEFR labels are approximate learning bands.
type Entry=[string,string,string,string,string,string,string];
type Unit=["grammar"|"writing","A1"|"A2"|"B1"|"B2",string,string,Entry[]];
const curriculum:Unit[]=[
 [
  "grammar",
  "A1",
  "基礎句型",
  "Basic sentences",
  [
   [
    "be",
    "Be verbs",
    "Be 動詞",
    "Use am, is and are with the right subject",
    "依主詞正確使用 am、is、are",
    "I am ready. She is busy. They are here.",
    "Describe yourself and two other people."
   ],
   [
    "present",
    "Present simple",
    "一般現在式",
    "Use present simple and third-person -s for routines",
    "用一般現在式及第三人稱單數描述習慣",
    "I work here. She works at home.",
    "Describe your routine and someone else's."
   ],
   [
    "questions",
    "Questions and negatives",
    "否定句與疑問句",
    "Form do/does questions and negatives without double marking",
    "正確使用 do/does 組成疑問與否定句",
    "Does he drive? He doesn't drive.",
    "Ask about new habits and answer negatively."
   ],
   [
    "articles",
    "Articles",
    "冠詞 a、an、the",
    "Distinguish first mention, known reference and zero article",
    "區分首次提及、特定事物與零冠詞",
    "I saw a dog. The dog was friendly.",
    "Describe new objects and refer back to one."
   ],
   [
    "nouns",
    "Countable and uncountable nouns",
    "可數與不可數名詞",
    "Use singular/plural and suitable quantity expressions",
    "正確使用單複數及數量表達",
    "Two apples, some water, a little rice.",
    "Make a new shopping list using both types."
   ],
   [
    "prepositions",
    "Basic prepositions",
    "基本介系詞",
    "Use in/on/at for common times and places",
    "用 in/on/at 描述地點與時間",
    "At 8, on Monday, in July.",
    "Explain a new meeting time and location."
   ]
  ]
 ],
 [
  "grammar",
  "A2",
  "生活文法",
  "Everyday grammar",
  [
   [
    "past",
    "Past simple",
    "一般過去式",
    "Use regular and irregular past forms for finished events",
    "用規則及不規則過去式描述已完成事件",
    "I went to work and cooked dinner.",
    "Describe a different past day with two correct past verbs."
   ],
   [
    "continuous",
    "Present continuous",
    "現在進行式",
    "Distinguish current actions from habits",
    "區分進行中的動作與平常習慣",
    "I usually walk, but I'm taking the bus today.",
    "Describe a new person's habits and current actions."
   ],
   [
    "future",
    "Future plans",
    "未來式與計畫",
    "Choose going to, will or present continuous for future meanings",
    "依計畫、即時決定或安排選擇未來表達",
    "I'm going to study. I'll help you.",
    "Respond to a new plan and spontaneous decision."
   ],
   [
    "compare",
    "Comparatives and superlatives",
    "比較級與最高級",
    "Form comparative and superlative adjectives accurately",
    "正確使用比較級與最高級",
    "This is cheaper. That is the most convenient.",
    "Compare three new options and choose one."
   ],
   [
    "modals",
    "Modal verbs",
    "情態動詞",
    "Distinguish ability, advice, permission and obligation",
    "區分能力、建議、許可及義務",
    "You can ask. You should rest. You must show ID.",
    "Give advice and explain a rule in a new situation."
   ],
   [
    "perfect",
    "Present perfect basics",
    "現在完成式入門",
    "Use have/has plus past participle for experience or current relevance",
    "用 have/has 加過去分詞表達經驗或現在關聯",
    "I've tried sushi. She has finished her work.",
    "Describe a different experience and current result."
   ]
  ]
 ],
 [
  "grammar",
  "B1",
  "進階文法",
  "Connected grammar",
  [
   [
    "perfect-past",
    "Past simple vs present perfect",
    "過去式與現在完成式",
    "Choose tense according to finished time or current relevance",
    "依已結束時間或現在關聯選擇時態",
    "I visited Kyoto in 2024. I've visited Kyoto twice.",
    "Answer about a new experience and specific finished event."
   ],
   [
    "passive",
    "Passive voice",
    "被動語態",
    "Use be plus past participle with appropriate tense",
    "依時態使用 be 加過去分詞",
    "The bridge was built in 1990.",
    "Describe a new process and a completed creation."
   ],
   [
    "conditionals",
    "First and second conditionals",
    "第一與第二條件句",
    "Distinguish realistic and hypothetical conditions",
    "區分真實可能條件與假設條件",
    "If it rains, I'll stay home. If I had time, I'd travel.",
    "Respond to one new realistic and hypothetical situation."
   ],
   [
    "relative",
    "Relative clauses",
    "關係子句",
    "Use who, which or that to identify people and things",
    "用 who、which、that 補充辨識資訊",
    "A mechanic is someone who repairs cars.",
    "Define a different job and object."
   ],
   [
    "gerunds",
    "Gerunds and infinitives",
    "動名詞與不定詞",
    "Choose -ing or to-infinitive after common verb patterns",
    "依動詞搭配選擇動名詞或不定詞",
    "I enjoy reading. I decided to study.",
    "Explain new interests and plans."
   ],
   [
    "reported",
    "Reported speech",
    "間接引述",
    "Report statements and questions with suitable pronoun and tense changes",
    "適當調整人稱、時態及間接問句語序",
    "She said she was tired. He asked where I lived.",
    "Report a different statement and question."
   ]
  ]
 ],
 [
  "grammar",
  "B2",
  "精準表達",
  "Precise expression",
  [
   [
    "mixed",
    "Third and mixed conditionals",
    "第三與混合條件句",
    "Distinguish unreal past and present consequences",
    "區分過去反事實與現在結果",
    "If I'd left earlier, I'd be there now.",
    "Explain a new past decision and present consequence."
   ],
   [
    "perfect-continuous",
    "Perfect continuous forms",
    "完成進行式",
    "Distinguish duration, ongoing activity and completed results",
    "區分持續時間、進行活動與完成結果",
    "I've been studying for two hours. I've finished the chapter.",
    "Explain a new ongoing activity and completed result."
   ],
   [
    "participle",
    "Participle clauses",
    "分詞構句",
    "Use participle clauses with a clear shared subject",
    "使用主詞一致的分詞構句",
    "Walking home, I saw a fox.",
    "Combine new clauses without a dangling modifier."
   ],
   [
    "deduction",
    "Modal deduction",
    "情態動詞推測",
    "Express degrees of certainty about present and past events",
    "依證據表達現在與過去的不同確定程度",
    "She must be busy. He might have missed the train.",
    "Infer explanations from new evidence."
   ],
   [
    "complex",
    "Complex sentences",
    "複合句型",
    "Link contrast, cause and concession with clauses",
    "用子句表達對比、因果與讓步",
    "Although it was expensive, I bought it because it was reliable.",
    "Explain a new decision with contrast and reason."
   ],
   [
    "hedging",
    "Hedging and emphasis",
    "語氣修飾與強調",
    "Use cautious or emphatic wording appropriate to evidence and audience",
    "依證據及對象調整語氣與強調方式",
    "It seems likely that costs will rise. What matters is reliability.",
    "Rephrase a new overly strong claim and emphasize its key point."
   ]
  ]
 ],
 [
  "writing",
  "A1",
  "短句與留言",
  "Short messages",
  [
   [
    "intro",
    "Personal introduction",
    "英文自我介紹",
    "Write a short introduction with clear personal details",
    "寫出包含個人基本資訊的短文",
    "Hi, I'm Sam. I live in Taipei. I like music.",
    "Write a new three-sentence introduction for a classmate."
   ],
   [
    "comment",
    "Social media comments",
    "社群留言",
    "Write a relevant friendly comment and follow-up",
    "寫出切題友善且能延續互動的留言",
    "That looks fun! Where did you go?",
    "Write a new response to an imaginary friend's post."
   ],
   [
    "message",
    "Everyday messages",
    "生活短訊",
    "Write a clear invitation, reply or change of plan",
    "寫出清楚的邀約、回覆或改期短訊",
    "Can we meet at 3? Sorry, I can't come today.",
    "Write a new rescheduling message with a reason."
   ]
  ]
 ],
 [
  "writing",
  "A2",
  "社群發文與日常寫作",
  "Social posts and daily writing",
  [
   [
    "weekend",
    "Weekend social post",
    "週末生活發文",
    "Write a coherent post about a past event with accurate tense",
    "用正確過去式寫出連貫生活貼文",
    "Yesterday we visited a market. The food was delicious.",
    "Write a new 4–6 sentence post with event, detail and feeling."
   ],
   [
    "diary",
    "Diary and reflections",
    "英文日記",
    "Organize a day with time markers and reflection",
    "用時間標記整理事件並加入心得",
    "First I went to work. Later I cooked. I felt relaxed.",
    "Write a new chronological diary paragraph with reflection."
   ],
   [
    "review",
    "Product or place review",
    "商品與地點心得",
    "Write a balanced short review with specific reasons",
    "寫出有具體理由的簡短心得",
    "The cafe was cozy, but the coffee was expensive.",
    "Write a new review with a benefit, drawback and recommendation."
   ]
  ]
 ],
 [
  "writing",
  "B1",
  "實用信件與觀點",
  "Practical correspondence",
  [
   [
    "email",
    "Professional email",
    "職場 Email",
    "Write a purposeful email with greeting, request and closing",
    "寫出有稱呼、明確請求及結尾的信件",
    "Hi Alex, could you send the report by Friday? Thanks.",
    "Write a new email requesting information with deadline and polite tone."
   ],
   [
    "opinion",
    "Opinion post",
    "觀點型社群發文",
    "State a position supported by reasons and examples",
    "提出明確立場並以理由和例子支持",
    "I think remote work helps because it saves commuting time.",
    "Write a new opinion post with a claim, two reasons and conclusion."
   ],
   [
    "summary",
    "Article summary",
    "文章摘要",
    "Summarize key points accurately in your own words",
    "用自己的話準確摘要重點",
    "The article argues that shorter meetings save time.",
    "Summarize a new teacher-provided passage without copying sentences."
   ]
  ]
 ],
 [
  "writing",
  "B2",
  "進階寫作與編修",
  "Advanced writing and editing",
  [
   [
    "argument",
    "Argumentative article",
    "論說文",
    "Develop a claim, evidence, counterpoint and conclusion",
    "建立論點、論據、反方觀點及結論",
    "Although there are drawbacks, the main benefit is flexibility.",
    "Write a new argument with a reasoned counterpoint and response."
   ],
   [
    "proposal",
    "Business proposal",
    "商務提案",
    "Structure a proposal with problem, solution, benefit and next step",
    "用問題、方案、效益及下一步組織提案",
    "We propose a pilot to reduce response time.",
    "Write a new proposal for a realistic workplace problem."
   ],
   [
    "editing",
    "Tone and revision",
    "語氣與文章編修",
    "Revise a draft for clarity, audience, cohesion and concise style",
    "依讀者、連貫性及精簡度修改文章",
    "Could you send the file by Friday? replaces Send it ASAP.",
    "Revise a new draft and explain two meaningful edits."
   ]
  ]
 ]
];
export const TOPIC_TRACKS:CourseTrack[]=[
 {id:"grammar",emoji:"📘",titleEn:"English Grammar",titleZh:"英文文法專題",descEn:"24 guided grammar lessons · A1–B2",descZh:"24 堂老師帶領的文法課 · A1–B2",englishOnly:true},
 {id:"writing",emoji:"✍️",titleEn:"English Writing & Social Posts",titleZh:"英文寫作與發文專題",descEn:"12 guided writing lessons · A1–B2",descZh:"12 堂寫作、發文與編修課 · A1–B2",englishOnly:true}
];
export const TOPIC_UNITS:CourseUnit[]=curriculum.map(([kind,level,titleZh,titleEn])=>({
 id:kind+"_"+level.toLowerCase(),trackId:kind,titleEn:level+" · "+titleEn,titleZh:level+" · "+titleZh,
 descEn:kind==="grammar"?"Learn, correct and apply":"Draft, revise and apply",
 descZh:kind==="grammar"?"講解、糾錯與應用":"初稿、批改與獨立練習"
}));
export const TOPIC_LESSONS:CourseLesson[]=curriculum.flatMap(([kind,level,_zh,_en,entries])=>entries.map(([id,titleEn,titleZh,goalEn,goalZh,example,transfer])=>({
 id:kind+"_"+level.toLowerCase()+"_"+id,trackId:kind,unitId:kind+"_"+level.toLowerCase(),specialty:kind,level,
 titleEn,titleZh,descEn:goalEn,descZh:goalZh,scene:goalEn+"; model: "+example+"; independent task: "+transfer,
 rolePrompt:"Teach as a tutor, never as an immersive character.",
 missions:[
  {titleEn:(kind==="grammar"?"Guided practice: ":"Draft and revise: ")+goalEn,titleZh:(kind==="grammar"?"引導練習：":"初稿與修改：")+goalZh,keywords:[]},
  {titleEn:"Independently apply the skill: "+transfer,titleZh:"不看答案，獨立完成新題並正確應用本課技巧",keywords:[]}
 ]
})));
