// Copy for the standalone /start promotion page. One promise, one audience:
// people who can see the thing in front of them but cannot say it in English.
// Scene values are the public deep-link contract for start.koolo.app redirects:
// /start/<scene> or ?scene=<scene>: restaurant|smalltalk|directions|photo.
// Unknown values are ignored and the default page shows.
export const START_SCENES:Record<string,number>={restaurant:0,smalltalk:1,directions:2,photo:3};
export function sceneIndexFor(value:string|null|undefined):number|null{
 if(!value)return null;
 const index=START_SCENES[value.toLowerCase()];
 return index===undefined?null:index;
}

const tw={
 kicker:"拍一張，留一句",
 heroTitle:"看到眼前的東西，英文怎麼說？",
 heroTitleLines:["看到眼前的東西","英文怎麼說？"],
 demoLine:"Could you recommend a local place?",
 demoCaption:"老師陪你說這一句",
 scrollHint:"往下滑看怎麼運作",
 eyebrows:{awkward:"尷尬瞬間",steps:"怎麼運作",seen:"練習報告",try:"現在試試",faq:"常見問題"},
 awkwardLines:["Could I get this without onions, please?","It was quiet, but really nice.","How do you say this in English?"],
 heroSub:"拍下來，老師看著照片陪你把那一句說出口。",
 ctaQuiz:"30 秒找到我的第一句",
 ctaPhoto:"拍一張試試",
 photoCaption:"拍下你眼前的東西",
 heroNote:"你的第一句，從眼前開始",
 trust:["免費試第一句","不用下載","每天免費練 10 分鐘"],
 trustTeachers:"16 位 AI 老師與朋友陪你開口",
 polaroidNote:"不要洋蔥，怎麼說？",
 polaroidLine:"Could I get this without onions, please?",
 polaroidGloss:"我可以不要洋蔥嗎？",
 zoeName:"Zoe 老師",
 zoeLine:"先說這一句就好，我陪你。",
 awkwardTitle:"你是不是也這樣",
 awkwardSub:"聊的是這個情境：怎麼開口、平常怎麼用。點一個最像你的，我們就從那一刻開始。",
 awkward:[
  ["點餐時，腦袋只剩 “This one.”","想客製化，又不知道怎麼開口"],
  ["同事問 “How was your weekend?”","只會回 “Fine.”，然後句點"],
  ["看到眼前的東西，卻說不出口","明明看得到，就是講不出來"]
 ],
 stepsTitle:"拍一張・說一句・明天再一句",
 steps:[
  ["拍一張","拍下眼前的東西，留一句你想問的話；不知道拍什麼，就答四個小問題。"],
  ["說一句","老師看著照片陪你把這一句說出口，聊聊這個情境、怎麼開口。"],
  ["明天再一句","不用背一整課，明天再帶下一句來找你，一句一句累積。"]
 ],
 seenTitle:"練完有報告，知道好在哪、修哪裡",
 seenSub:"跟老師練完會有一份練習報告：做得好的地方、道地修正、下次重點，都幫你寫下來。",
 seenDemoLabel:"練習報告示範",
 seenUser:"Could you recommend a local restaurant?",
 seenGood:"你用了 recommend，問法很自然。",
 seenFix:"把 a local restaurant 換成 a local place，會更像在地人說話。",
 seenTeacher:"Emma 老師",
 tryTitle:"現在就試你的第一句",
 trySub:"四個小問題，老師就知道怎麼陪你。",
 faqTitle:"常見疑問",
 faq:[
  ["英文很差，可以嗎？","可以。我們不問程度，先從你卡住的那一刻給你一句，說得出口最重要。"],
  ["一定要拍照嗎？","不用。答四個小問題一樣能拿到第一句；拍照只是讓老師看著你的情境陪你聊。"],
  ["要下載嗎？","不用下載，瀏覽器打開就能免費試第一句。Android 可以到 Google Play 下載 App，iPhone 可以把 Koolo 加入主畫面，下次直接開啟。"],
  ["照片會被拿去做什麼？","照片會存進你的便利貼，通話時老師看著它陪你聊這個情境、練那一句話，之後也能回來複習。"],
  ["免費到什麼程度？之後要付錢嗎？","登入後每天有免費語音 10 分鐘，台灣午夜重置；額度用完可以購買，不買也能每天練。"],
  ["一定要開口說話嗎？我很害羞。","可以先打字。第一句成功不打分，跟朋友聊天永遠不打分，講錯老師會陪你改。"]
 ],
 installTitle:"把 Koolo 放到主畫面",
 installDesc:"明天直接打開接著練，不用再找網址。第一句不用等裝好，現在就能試。",
 endTitle:"今天，就把那一句說出口。",
 endSub:"拍一張，或答四個小問題。第一句不用完美，開口就好。",
 footerHome:"進入 Koolo",
 footerPrivacy:"隱私權政策",
 footerContact:"聯絡我們"
};
const en:typeof tw={
 kicker:"Snap it, leave a line",
 heroTitle:"You can see it right there. But how do you say it in English?",
 heroTitleLines:["You can see it right there.","But how do you say it in English?"],
 demoLine:"Could you recommend a local place?",
 demoCaption:"Say this line with your tutor",
 scrollHint:"Scroll to see how it works",
 eyebrows:{awkward:"Awkward moments",steps:"How it works",seen:"Practice report",try:"Try it now",faq:"FAQ"},
 awkwardLines:["Could I get this without onions, please?","It was quiet, but really nice.","How do you say this in English?"],
 heroSub:"Snap a photo and your tutor looks at it with you to say that line out loud.",
 ctaQuiz:"Find my first line in 30 seconds",
 ctaPhoto:"Try snapping a photo",
 photoCaption:"Snap what is right in front of you",
 heroNote:"Start with the words you need today",
 trust:["First line free","No download","10 free minutes of speaking every day"],
 trustTeachers:"16 AI tutors and friends to talk with",
 polaroidNote:"No onions — how do I say that?",
 polaroidLine:"Could I get this without onions, please?",
 polaroidGloss:"Asking for a change to your order",
 zoeName:"Zoe, your tutor",
 zoeLine:"Just say this one line first. I’ll be with you.",
 awkwardTitle:"Sound familiar?",
 awkwardSub:"It’s about the situation: how to start, and how people use the line day to day. Tap the moment that feels most like you.",
 awkward:[
  ["At the counter, all I’ve got is “This one.”","I’d like to change my order, but how do I ask?"],
  ["A coworker asks “How was your weekend?”","I say “Fine.” And that’s the end of that."],
  ["It’s right there, but I can’t name it","I can see it. I just can’t say it."]
 ],
 stepsTitle:"Snap it. Say it. Tomorrow, one more.",
 steps:[
  ["Snap it","Take a photo of what’s in front of you and leave the question you want to ask. No photo? Answer four quick questions."],
  ["Say it","Your tutor looks at the photo with you and helps you say that line out loud, in context."],
  ["Tomorrow, one more","No whole lesson to memorize. Tomorrow the next line finds you, one sentence at a time."]
 ],
 seenTitle:"See what worked and what to fix",
 seenSub:"After practicing with a teacher, you get a practice report: what you did well, natural corrections, and what to focus on next — all written down for you.",
 seenDemoLabel:"Practice report example",
 seenUser:"Could you recommend a local restaurant?",
 seenGood:"You used “recommend” — that’s a natural way to ask.",
 seenFix:"Swap “a local restaurant” for “a local place” and it sounds even more local.",
 seenTeacher:"Emma, your tutor",
 tryTitle:"Try your first line now",
 trySub:"Four quick questions and your tutor knows how to coach you.",
 faqTitle:"Questions",
 faq:[
  ["My English is really weak. Is this for me?","Yes. We don’t ask your level. We start from the moment you freeze and give you one line you can say."],
  ["Do I have to take a photo?","No. Four quick questions get you a first line too. A photo just lets your tutor chat through your actual situation."],
  ["Do I need to download?","No download — open it in your browser and try your first line free. Android can get the app on Google Play; iPhone can add Koolo to the home screen to open it directly next time."],
  ["What happens to my photo?","It’s saved to your notes so your tutor can look at it during the call, chat through that situation, and you can revisit it later."],
  ["How much is free? Will I have to pay later?","After signing in, you get 10 free minutes of voice practice every day, reset at Taiwan midnight. You can buy more after using them, or practice again the next day without buying."],
  ["Do I have to speak out loud? I’m shy.","You can start by typing. Your first line is not graded, chats with friends are never graded, and your teacher will help you fix mistakes."]
 ],
 installTitle:"Keep Koolo on your home screen",
 installDesc:"Open it tomorrow and pick up right where you left off — no hunting for the link. Your first line doesn’t wait for this.",
 endTitle:"Say that one line out loud today.",
 endSub:"Snap a photo, or answer four quick questions. The first line doesn’t need to be perfect. Just open your mouth.",
 footerHome:"Enter Koolo",
 footerPrivacy:"Privacy",
 footerContact:"Contact us"
};
export function startCopy(zh:boolean){return zh?tw:en}
