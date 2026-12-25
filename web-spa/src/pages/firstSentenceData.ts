import {indices,summary,type Prescription} from "./prescription";

const tw={
 questions:[["你最常卡在哪一刻？", "選最像你的就好。"],
  ["你是哪一種？", "這決定我怎麼陪你，不打分數。"],
  ["你想先聊什麼？", "第一通對話就聊這個，不用自己想話題。"],
  ["你想老師怎麼陪你？", "等一下就照這個方式開始。"]],
 options:[[["點餐時，腦袋只剩 “This one.”", "想客製化，又不知道怎麼開口"],
  ["同事問 “How was your weekend?”", "我只會回 “Fine.”，然後句點"],
  ["想問路，開口前先翻譯三次", "翻譯完，人家已經走過去了"],
  ["看到眼前的東西，卻說不出口", "明明看得到，就是講不出來"]],
  [["聽得懂，就是說不出來", "腦袋有句子，嘴巴跟不上"],
  ["單字都忘光光了", "以前學的，現在想不起來"],
  ["能聊，但一直卡卡的", "講得出來，就是不順"],
  ["考試還行，開口就不行", "看得懂題目，講不出來"]],
  [["吃的", "每天都用得到"],
  ["旅遊", "出國不要只會比手畫腳"],
  ["工作", "會議和寒暄不要裝忙"],
  ["日常廢話", "課本不教的那種"]],
  [["直接帶我說一句", "不要解釋太多，先開口"],
  ["先聽我亂講，再幫我修", "講錯沒關係，修好就好"],
  ["像朋友聊天，順便糾正我", "不要像上課，輕鬆一點"]]],
 replies:[["哈哈，這個我懂。指著菜單說 This one，其實只差半句。", "Fine 不是錯，是它把天聊死了。我們給它加一點真實的你。", "問路不用先在腦袋寫作文，一句開場就夠了。", "這句先學起來，以後卡住都有救生圈。"],
  ["那你缺的不是英文，是把句子推出口的練習。我們就練這個，我講慢一點，關鍵字先給你。", "忘光很正常，沒用到的本來就會還回去。我們一句一句撿回來，中文輔助多一點。", "能聊已經很厲害了。我們不重學，就把卡住的地方磨順，換成自然的說法。", "考試和開口是兩種肌肉，你練錯塊而已。放心，我這裡不考試。"],
  ["聊吃的最好了，今天晚餐就能用上。", "好，那我們把出國會用到的先練起來。", "工作場合最怕空氣突然安靜，我們先備好幾句。", "廢話最難，因為課本不教。沒關係，我教。"],
  ["好，我懂你了。我先念一次，你跟著說就好。", "好，我懂你了。你先照自己的方式講，我聽完幫你修成自然的說法。", "好，我懂你了。我們就聊天，我順便幫你把句子補好。"]],
 topics:["吃的", "旅遊", "工作", "日常廢話"],
 styles:["帶著你說", "先聽再修", "朋友式陪聊"],
 translations:["我可以不要洋蔥嗎？", "滿放鬆的，我大多待在家。", "不好意思，車站怎麼走？", "我看得到，但不知道怎麼說。"],
 back:"上一題",
 close:"關閉",
 title:"你的開口處方",
 first:"你的第一句",
 listen:"聽老師說",
 call:"跟老師說這一句",
 again:"重新回答",
};
const en:typeof tw={
 questions:[
  ["When do you freeze up?","Pick the one that sounds most like you."],
  ["Which feels familiar?","This helps me coach you. No grades here."],
  ["What should we chat about first?","We’ll start there on the call. No need to think up a topic."],
  ["How would you like to practice?","That’s how we’ll start our call."]
 ],
 options:[
  [["At the counter, all I’ve got is “This one.”","I’d like to change my order, but how do I ask?"],
   ["A coworker asks “How was your weekend?”","I say “Fine.” And that’s the end of that."],
   ["I translate three times before asking the way","By then, the person’s already walked past."],
   ["It’s right there, but I can’t name it","I can see it. I just can’t say it."]],
  [["I understand, but I freeze","My mouth can’t keep up with my thoughts."],
   ["Where did all my words go?","I know I learned them once."],
   ["I can chat, but I keep pausing","The words come out in fits and starts."],
   ["Tests are fine. Speaking is tough.","I can read the questions but can’t say the answers."]],
  [["Food","Something I can use every day."],["Travel","I’m tired of miming my way around."],
   ["Work","No more looking busy to dodge small talk."],["Random everyday stuff","The stuff textbooks skip."]],
  [["Say it first and I’ll follow","Less explaining, more talking."],
   ["Let me try, then help me fix it","I’m okay making mistakes if we can work on them."],
   ["Chat like friends and correct me as we go","Keep it casual, like we’re hanging out."]]
 ],
 replies:[
  ["I get it! Pointing and saying “This one” gets you halfway there already.",
   "“Fine” works, but it ends the chat. Let’s add a little bit of you.",
   "You don’t need a whole speech to ask the way. One opener will do.",
   "Learn this one and you’ll have a lifeline whenever you get stuck."],
  ["You’ve got the English. Let’s practice getting it out. I’ll slow down and give you the key words first.",
   "We all lose words we don’t use. Let’s bring them back a sentence at a time, with extra hints.",
   "You’re already chatting! Let’s smooth out the pauses with phrases that feel natural.",
   "Tests and talking use different muscles. No exams here, I promise."],
  ["Food! You can try this at dinner tonight.","Let’s start with something you’ll use on your next trip.",
   "Awkward silence at work? Let’s have a couple of lines ready.","That’s the hard stuff textbooks skip. I’ve got you."],
  ["Got it. I’ll say it once, then you can follow along.","Got it. Say it your way first. I’ll help it sound natural.",
   "Got it. Let’s just chat. I’ll fill in the gaps as we go."]
 ],
 topics:["food","travel","work","everyday life"],styles:["Repeat after me","Listen, then fix","Chat as friends"],
 translations:["Asking for a change to your order","Sharing a little about your weekend","Asking for directions","Finding words for what you see"],
 back:"Previous question",close:"Close",title:"Your speaking plan",first:"Your first sentence",
 listen:"Hear it",call:"Say it with your teacher",again:"Start over"
};
export function copyFor(zh:boolean){
 const copy=zh?tw:en;
 return {...copy,chips:[...summary(zh),copy.topics.map(t=>zh?"先聊"+t:"Talk about "+t),copy.styles]};
}
export function scenario(p:Prescription,zh:boolean){
 const copy=copyFor(zh);
 const [a,b,c,d]=indices(p);
 const [scene,state]=[copy.chips[0][a],copy.chips[1][b]];
 const topic=copy.topics[c],style=copy.options[3][d][0];
 return zh?
  `剛做完開口問卷的學員在「${scene}」容易卡住，狀態是「${state}」，想聊${topic}，偏好「${style}」。老師先用一句中文接住這份尷尬，配合學員狀態調整語速與中文提示，陪他說出 “${p.firstSentence}”，再自然聊到${topic}。這是輕鬆練習，沒有考試、評分或程度詢問。`:
  `The learner gets stuck in this setting: ${scene}. They say “${state}” and prefer “${style}”. The teacher acknowledges the awkward moment in one friendly line, adapts the pace and hints, helps them say “${p.firstSentence}” and moves into a chat about ${topic}. No tests, scores or level questions.`;
}
