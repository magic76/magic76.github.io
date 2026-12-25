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
 kicker:"KOOLO · 拍一張，留一句",
 heroTitle:"看到眼前的東西，卻不知道英文怎麼說？",
 heroSub:"拍下來，老師看著照片陪你把那一句說出口。不是拍照認單字，是聊這個情境、怎麼開口、平常怎麼用。",
 ctaQuiz:"30 秒找到我的第一句",
 ctaPhoto:"拍一張試試",
 heroNote:"免費試第一句 · 不用下載 · 不用先登入",
 polaroidNote:"這時候怎麼說？",
 polaroidLine:"Could I get this without onions, please?",
 polaroidGloss:"我可以不要洋蔥嗎？",
 zoeName:"Zoe 老師",
 zoeLine:"先說這一句就好，我陪你。",
 awkwardTitle:"你是不是也這樣",
 awkwardSub:"點一個最像你的，我們就從那一刻開始。",
 awkward:[
  ["點餐時，腦袋只剩 “This one.”","想客製化，又不知道怎麼開口"],
  ["同事問 “How was your weekend?”","只會回 “Fine.”，然後句點"],
  ["看到眼前的東西，卻說不出口","明明看得到，就是講不出來"]
 ],
 stepsTitle:"怎麼開始",
 steps:[
  ["拍一張，留一句","拍下眼前的東西，留一句你想問的話；不知道拍什麼，就答四個小問題。"],
  ["拿到你的第一句","我們先給你一句真的用得上的，不用背一整課。"],
  ["老師陪你說出口","跟老師說這一句，聊聊這個情境；明天再帶下一句來找你。"]
 ],
 seenTitle:"被看準，才有動力繼續",
 seenSub:"做得好的地方會被看見，卡住的地方也會被指出來，兩邊都具體。",
 seenUser:"Could you recommend a local restaurant?",
 seenGood:"你用了 recommend，問法很自然。",
 seenFix:"把 a local restaurant 換成 a local place，會更像在地人說話。",
 seenTeacher:"Zoe 老師",
 tryTitle:"現在就試你的第一句",
 trySub:"四個小問題，老師就知道怎麼陪你。",
 faqTitle:"常見疑問",
 faq:[
  ["英文很差，可以嗎？","可以。我們不問程度，先從你卡住的那一刻給你一句，說得出口最重要。"],
  ["一定要拍照嗎？","不用。答四個小問題一樣能拿到第一句；拍照只是讓老師看著你的情境陪你聊。"],
  ["要下載或先登入嗎？","不用下載，瀏覽器打開就能試第一句。想保存進度、明天接著練，再登入就好。"],
  ["照片會被拿去做什麼？","照片會存進你的便利貼，通話時老師看著它陪你聊這個情境、練那一句話，之後也能回來複習。"]
 ],
 endTitle:"今天，就把那一句說出口。",
 endSub:"拍一張，或答四個小問題。第一句不用完美，開口就好。",
 footerHome:"進入 Koolo",
 footerPrivacy:"隱私權政策",
 footerContact:"聯絡我們"
};
const en:typeof tw={
 kicker:"KOOLO · SNAP IT, SAY IT",
 heroTitle:"You can see it right there. But how do you say it in English?",
 heroSub:"Snap a photo and your tutor looks at it with you, then helps you say that one sentence out loud. Not photo vocabulary drills — the situation, how to open, how people actually say it.",
 ctaQuiz:"Find my first line in 30 seconds",
 ctaPhoto:"Try snapping a photo",
 heroNote:"First line free · No download · No sign-in first",
 polaroidNote:"How do I say this?",
 polaroidLine:"Could I get this without onions, please?",
 polaroidGloss:"Asking for a change to your order",
 zoeName:"Zoe, your tutor",
 zoeLine:"Just say this one line first. I’ll be with you.",
 awkwardTitle:"Sound familiar?",
 awkwardSub:"Tap the moment that feels most like you. We start right there.",
 awkward:[
  ["At the counter, all I’ve got is “This one.”","I’d like to change my order, but how do I ask?"],
  ["A coworker asks “How was your weekend?”","I say “Fine.” And that’s the end of that."],
  ["It’s right there, but I can’t name it","I can see it. I just can’t say it."]
 ],
 stepsTitle:"How it starts",
 steps:[
  ["Snap it, leave a line","Take a photo of what’s in front of you and leave the question you want to ask. No photo? Answer four quick questions."],
  ["Get your first line","We give you one sentence you can actually use. No whole lesson to memorize."],
  ["Say it with your tutor","Say that line together and chat through the situation. Tomorrow, the next line finds you."]
 ],
 seenTitle:"Noticed accurately, motivated to continue",
 seenSub:"What you did well gets named. Where you got stuck gets named too. Both, specifically.",
 seenUser:"Could you recommend a local restaurant?",
 seenGood:"You used “recommend” — that’s a natural way to ask.",
 seenFix:"Swap “a local restaurant” for “a local place” and it sounds even more local.",
 seenTeacher:"Zoe, your tutor",
 tryTitle:"Try your first line now",
 trySub:"Four quick questions and your tutor knows how to coach you.",
 faqTitle:"Questions",
 faq:[
  ["My English is really weak. Is this for me?","Yes. We don’t ask your level. We start from the moment you freeze and give you one line you can say."],
  ["Do I have to take a photo?","No. Four quick questions get you a first line too. A photo just lets your tutor chat through your actual situation."],
  ["Do I need to download or sign in first?","No download — open it in your browser and try your first line. Sign in later if you want to save progress."],
  ["What happens to my photo?","It’s saved to your notes so your tutor can look at it during the call, chat through that situation, and you can revisit it later."]
 ],
 endTitle:"Say that one line out loud today.",
 endSub:"Snap a photo, or answer four quick questions. The first line doesn’t need to be perfect. Just open your mouth.",
 footerHome:"Enter Koolo",
 footerPrivacy:"Privacy",
 footerContact:"Contact us"
};
export function startCopy(zh:boolean){return zh?tw:en}
