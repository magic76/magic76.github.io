import {learningLanguageCode} from "./learningLanguages";

export type DailyPhrase={text:string;translation:string};

const CATALOG:Record<string,DailyPhrase[]>={
 en:[
  {text:"Sounds good to me.",translation:"我覺得可以。"},
  {text:"Give me a second.",translation:"等我一下。"},
  {text:"I'm not sure yet.",translation:"我還不確定。"},
  {text:"That makes sense.",translation:"這樣很有道理。"},
  {text:"Let me think about it.",translation:"讓我想一下。"},
  {text:"I'm looking forward to it.",translation:"我很期待。"},
  {text:"It depends on the situation.",translation:"要看情況。"},
  {text:"I'll get back to you later.",translation:"我晚點再回覆你。"},
  {text:"How's it going?",translation:"最近怎麼樣？"},
  {text:"What's new with you?",translation:"你最近有什麼新鮮事？"},
  {text:"I've been pretty busy lately.",translation:"我最近滿忙的。"},
  {text:"It's been a while.",translation:"好久不見。"},
  {text:"Not much, really.",translation:"其實沒什麼特別的。"},
  {text:"I can't complain.",translation:"日子過得還不錯。"},
  {text:"I'm just taking it easy.",translation:"我只是放輕鬆。"},
  {text:"I could use a break.",translation:"我需要休息一下。"},
  {text:"I'm in a bit of a hurry.",translation:"我有點趕時間。"},
  {text:"It's no big deal.",translation:"沒什麼大不了的。"},
  {text:"Good to know.",translation:"知道了，這很有幫助。"},
  {text:"I'll keep that in mind.",translation:"我會記住這件事。"},
  {text:"Could you say that again?",translation:"你可以再說一次嗎？"},
  {text:"Could you speak a little slower?",translation:"你可以說慢一點嗎？"},
  {text:"What do you mean by that?",translation:"你那樣說是什麼意思？"},
  {text:"How do you spell that?",translation:"那個字怎麼拼？"},
  {text:"I'm not following you.",translation:"我沒聽懂你的意思。"},
  {text:"Let me make sure I got that right.",translation:"讓我確認一下我有沒有理解正確。"},
  {text:"Could you give me an example?",translation:"你可以舉個例子嗎？"},
  {text:"What does that word mean?",translation:"那個字是什麼意思？"},
  {text:"How would you say that in English?",translation:"那句話用英文怎麼說？"},
  {text:"Sorry, I missed the last part.",translation:"抱歉，我沒聽清楚最後一段。"},
  {text:"Is this seat taken?",translation:"這個位子有人坐嗎？"},
  {text:"How do I get to the station?",translation:"我要怎麼去車站？"},
  {text:"Is it within walking distance?",translation:"走路就能到嗎？"},
  {text:"Which platform should I go to?",translation:"我該去哪個月台？"},
  {text:"I'd like to check in.",translation:"我想辦理入住或報到。"},
  {text:"Can I leave my luggage here?",translation:"我可以把行李寄放在這裡嗎？"},
  {text:"How long does it take to get there?",translation:"到那裡需要多久？"},
  {text:"I think I'm lost.",translation:"我好像迷路了。"},
  {text:"Does this bus stop at the airport?",translation:"這班公車有停靠機場嗎？"},
  {text:"Could you call a taxi for me?",translation:"你可以幫我叫計程車嗎？"},
  {text:"Could I have the menu, please?",translation:"可以給我菜單嗎？"},
  {text:"What would you recommend?",translation:"你會推薦什麼？"},
  {text:"I'll have what she's having.",translation:"我要跟她點一樣的。"},
  {text:"Could I get this without onions?",translation:"這道可以不加洋蔥嗎？"},
  {text:"Is this dish spicy?",translation:"這道菜會辣嗎？"},
  {text:"Could we get the bill, please?",translation:"可以幫我們結帳嗎？"},
  {text:"Can I get this to go?",translation:"這個可以外帶嗎？"},
  {text:"Do you take credit cards?",translation:"你們收信用卡嗎？"},
  {text:"Do you have this in a different size?",translation:"這個有其他尺寸嗎？"},
  {text:"I'm just looking, thanks.",translation:"我只是看看，謝謝。"},
  {text:"Could you walk me through it?",translation:"你可以帶我一步步了解嗎？"},
  {text:"Let's get started.",translation:"我們開始吧。"},
  {text:"Let's get straight to the point.",translation:"我們直接進入重點吧。"},
  {text:"We're running a little behind schedule.",translation:"我們的進度有點落後。"},
  {text:"I'll take care of it.",translation:"我會處理這件事。"},
  {text:"Could you send me the details?",translation:"你可以把詳細資訊傳給我嗎？"},
  {text:"Let's touch base tomorrow.",translation:"我們明天再簡短確認一下進度吧。"},
  {text:"I'll keep you posted.",translation:"有新進展我會通知你。"},
  {text:"Can we move the meeting to Friday?",translation:"我們可以把會議改到星期五嗎？"},
  {text:"Let's make sure we're on the same page.",translation:"我們確認一下彼此的理解是否一致。"},
  {text:"I see your point.",translation:"我理解你的觀點。"},
  {text:"I couldn't agree more.",translation:"我完全同意。"},
  {text:"I'm not so sure about that.",translation:"我對那件事不太確定。"},
  {text:"That's a fair point.",translation:"這個觀點滿合理的。"},
  {text:"I see it a little differently.",translation:"我的看法有點不同。"},
  {text:"As far as I know, it's free.",translation:"據我所知，這是免費的。"},
  {text:"To be honest, I prefer the first option.",translation:"說實話，我比較喜歡第一個選項。"},
  {text:"It's worth a try.",translation:"值得試試看。"},
  {text:"That's not necessarily true.",translation:"那不一定是真的。"},
  {text:"What do you think about it?",translation:"你對這件事有什麼看法？"},
  {text:"I'll figure it out.",translation:"我會想辦法弄懂或解決的。"},
  {text:"Don't give up just yet.",translation:"先別急著放棄。"},
  {text:"I ran into an old friend.",translation:"我碰巧遇到一位老朋友。"},
  {text:"We ran out of milk.",translation:"我們的牛奶用完了。"},
  {text:"I need to catch up on some work.",translation:"我得補一下落後的工作進度。"},
  {text:"Could you turn down the volume?",translation:"你可以把音量調小一點嗎？"},
  {text:"I'll look into it.",translation:"我會去了解一下這件事。"},
  {text:"Something came up.",translation:"臨時出了點事。"},
  {text:"Let's put it off until next week.",translation:"我們把這件事延到下週吧。"},
  {text:"I'm getting used to it.",translation:"我正在慢慢習慣。"},
  {text:"Are you free this weekend?",translation:"你這週末有空嗎？"},
  {text:"What time works for you?",translation:"什麼時間對你方便？"},
  {text:"I'm up for it.",translation:"我有興趣，也願意參加。"},
  {text:"Count me in.",translation:"算我一份。"},
  {text:"I'll have to pass this time.",translation:"這次我恐怕沒辦法參加。"},
  {text:"Can I get back to you on that?",translation:"那件事我晚點再答覆你可以嗎？"},
  {text:"Let's play it by ear.",translation:"我們到時候再看情況決定吧。"},
  {text:"I'm on my way.",translation:"我已經在路上了。"},
  {text:"I'll be there in ten minutes.",translation:"我十分鐘後會到。"},
  {text:"Let's call it a day.",translation:"今天就到這裡吧。"},
  {text:"I really appreciate it.",translation:"我真的很感謝。"},
  {text:"Thanks for the heads-up.",translation:"謝謝你事先提醒我。"},
  {text:"Don't worry about it.",translation:"別為這件事擔心。"},
  {text:"Sorry to hear that.",translation:"聽到這件事我很遺憾。"},
  {text:"That must have been tough.",translation:"那一定很不好受。"},
  {text:"Take your time.",translation:"慢慢來，不用急。"},
  {text:"I'm happy for you.",translation:"我替你感到高興。"},
  {text:"That's very kind of you.",translation:"你真貼心。"},
  {text:"Let me know if you need anything.",translation:"有任何需要就跟我說。"},
  {text:"It was nice talking to you.",translation:"很高興跟你聊天。"}
 ],
 es:[
  {text:"Me parece bien.",translation:"我覺得可以。"},
  {text:"Dame un segundo.",translation:"等我一下。"},
  {text:"Todavía no estoy seguro.",translation:"我還不確定。"},
  {text:"Tiene sentido.",translation:"這樣很有道理。"},
  {text:"Déjame pensarlo.",translation:"讓我想一下。"},
  {text:"Tengo muchas ganas.",translation:"我很期待。"},
  {text:"Depende de la situación.",translation:"要看情況。"},
  {text:"Te respondo más tarde.",translation:"我晚點再回覆你。"}
 ],
 fr:[
  {text:"Ça me va.",translation:"我覺得可以。"},
  {text:"Donne-moi une seconde.",translation:"等我一下。"},
  {text:"Je ne suis pas encore sûr.",translation:"我還不確定。"},
  {text:"Ça a du sens.",translation:"這樣很有道理。"},
  {text:"Laisse-moi réfléchir.",translation:"讓我想一下。"},
  {text:"J'ai hâte.",translation:"我很期待。"},
  {text:"Ça dépend de la situation.",translation:"要看情況。"},
  {text:"Je te répondrai plus tard.",translation:"我晚點再回覆你。"}
 ],
 de:[
  {text:"Klingt gut für mich.",translation:"我覺得可以。"},
  {text:"Gib mir eine Sekunde.",translation:"等我一下。"},
  {text:"Ich bin mir noch nicht sicher.",translation:"我還不確定。"},
  {text:"Das ergibt Sinn.",translation:"這樣很有道理。"},
  {text:"Lass mich kurz überlegen.",translation:"讓我想一下。"},
  {text:"Ich freue mich darauf.",translation:"我很期待。"},
  {text:"Es kommt auf die Situation an.",translation:"要看情況。"},
  {text:"Ich melde mich später.",translation:"我晚點再回覆你。"}
 ],
 it:[
  {text:"Per me va bene.",translation:"我覺得可以。"},
  {text:"Dammi un secondo.",translation:"等我一下。"},
  {text:"Non ne sono ancora sicuro.",translation:"我還不確定。"},
  {text:"Ha senso.",translation:"這樣很有道理。"},
  {text:"Fammi pensare.",translation:"讓我想一下。"},
  {text:"Non vedo l'ora.",translation:"我很期待。"},
  {text:"Dipende dalla situazione.",translation:"要看情況。"},
  {text:"Ti rispondo più tardi.",translation:"我晚點再回覆你。"}
 ],
 pt:[
  {text:"Por mim, tudo bem.",translation:"我覺得可以。"},
  {text:"Me dá um segundo.",translation:"等我一下。"},
  {text:"Ainda não tenho certeza.",translation:"我還不確定。"},
  {text:"Faz sentido.",translation:"這樣很有道理。"},
  {text:"Deixa eu pensar.",translation:"讓我想一下。"},
  {text:"Estou ansioso por isso.",translation:"我很期待。"},
  {text:"Depende da situação.",translation:"要看情況。"},
  {text:"Eu te respondo mais tarde.",translation:"我晚點再回覆你。"}
 ],
 ja:[
  {text:"いいと思うよ。",translation:"我覺得可以。"},
  {text:"ちょっと待って。",translation:"等我一下。"},
  {text:"まだよく分からない。",translation:"我還不確定。"},
  {text:"なるほど。",translation:"這樣很有道理。"},
  {text:"ちょっと考えさせて。",translation:"讓我想一下。"},
  {text:"楽しみにしてる。",translation:"我很期待。"},
  {text:"状況によるね。",translation:"要看情況。"},
  {text:"あとで返事するね。",translation:"我晚點再回覆你。"}
 ],
 ko:[
  {text:"좋은 것 같아.",translation:"我覺得可以。"},
  {text:"잠깐만.",translation:"等我一下。"},
  {text:"아직 잘 모르겠어.",translation:"我還不確定。"},
  {text:"말이 되네.",translation:"這樣很有道理。"},
  {text:"생각 좀 해볼게.",translation:"讓我想一下。"},
  {text:"기대하고 있어.",translation:"我很期待。"},
  {text:"상황에 따라 달라.",translation:"要看情況。"},
  {text:"나중에 답할게.",translation:"我晚點再回覆你。"}
 ],
 zh:[
  {text:"聽起來不錯。",translation:"Sounds good to me."},
  {text:"等我一下。",translation:"Give me a second."},
  {text:"我還不確定。",translation:"I'm not sure yet."},
  {text:"這樣很有道理。",translation:"That makes sense."},
  {text:"讓我想一下。",translation:"Let me think about it."},
  {text:"我很期待。",translation:"I'm looking forward to it."},
  {text:"要看情況。",translation:"It depends on the situation."},
  {text:"我晚點再回覆你。",translation:"I'll get back to you later."}
 ],
 vi:[
  {text:"Nghe hay đấy.",translation:"我覺得可以。"},
  {text:"Cho tôi một giây.",translation:"等我一下。"},
  {text:"Tôi vẫn chưa chắc.",translation:"我還不確定。"},
  {text:"Nghe hợp lý đấy.",translation:"這樣很有道理。"},
  {text:"Để tôi nghĩ một chút.",translation:"讓我想一下。"},
  {text:"Tôi rất mong chờ.",translation:"我很期待。"},
  {text:"Còn tùy tình huống.",translation:"要看情況。"},
  {text:"Tôi sẽ trả lời sau.",translation:"我晚點再回覆你。"}
 ],
 th:[
  {text:"ฟังดูดีนะ",translation:"我覺得可以。"},
  {text:"ขอเวลาสักครู่",translation:"等我一下。"},
  {text:"ฉันยังไม่แน่ใจ",translation:"我還不確定。"},
  {text:"ฟังดูสมเหตุสมผลนะ",translation:"這樣很有道理。"},
  {text:"ขอคิดดูก่อนนะ",translation:"讓我想一下。"},
  {text:"ฉันตั้งตารอเลย",translation:"我很期待。"},
  {text:"ขึ้นอยู่กับสถานการณ์",translation:"要看情況。"},
  {text:"เดี๋ยวฉันตอบทีหลัง",translation:"我晚點再回覆你。"}
 ],
 id:[
  {text:"Kedengarannya bagus.",translation:"我覺得可以。"},
  {text:"Tunggu sebentar.",translation:"等我一下。"},
  {text:"Saya masih belum yakin.",translation:"我還不確定。"},
  {text:"Masuk akal.",translation:"這樣很有道理。"},
  {text:"Biar saya pikir dulu.",translation:"讓我想一下。"},
  {text:"Saya menantikannya.",translation:"我很期待。"},
  {text:"Tergantung situasinya.",translation:"要看情況。"},
  {text:"Saya akan membalas nanti.",translation:"我晚點再回覆你。"}
 ]
};

function daySeed(date=new Date()){
 const local=new Date(date.getFullYear(),date.getMonth(),date.getDate());
 return Math.floor(local.getTime()/86400000);
}
export function dailyPhrases(languageValue:string,date=new Date(),count?:number):DailyPhrase[]{
 const code=learningLanguageCode(languageValue),items=code?CATALOG[code]||[]:[];
 if(!items.length)return [];
 // English advances a full daily batch on each local calendar day, independent of DST.
 const englishBatch=10;
 const day=code==="en"?Math.floor(Date.UTC(date.getFullYear(),date.getMonth(),date.getDate())/86400000):daySeed(date);
 const start=Math.abs(day*(code==="en"?englishBatch:1))%items.length;
 const size=count??(code==="en"?englishBatch:5);
 return Array.from({length:Math.min(size,items.length)},(_,index)=>items[(start+index)%items.length]);
}
