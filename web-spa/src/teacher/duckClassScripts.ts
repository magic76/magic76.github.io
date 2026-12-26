import type {PictureEnglishLesson} from "./pictureEnglishTypes";
import type {TheaterPoseId,TheaterPropKind} from "./duckTheaterScenes";

type Cue="teach"|"cat"|"repeat"|"answer"|"recap";
type Shot="cup"|"keys"|"lift"|"in"|"on"|"at"|"into"|"out"|"behind"|"front"|"over"|"under"|"between";
type Line=[english:string,translation:string,board:string,cue?:Cue,shot?:Shot];
const shots:Record<Shot,[TheaterPropKind,TheaterPoseId]>={
 cup:["coffee","hold_prop"],keys:["key","drop_prop"],lift:["key","pick_prop"],
 in:["box","in_box"],on:["box","on_box"],at:["box","at_box"],
 into:["box","into_box"],out:["box","out_of_box"],behind:["box","behind_box"],
 front:["box","in_front_box"],over:["box","over_box"],under:["box","under_box"],between:["box","between_boxes"]
};

const get:Line[]=[
 ["Yesterday I got a coffee, a message, and a surprise.","昨天我買了杯咖啡，收到一則訊息，還遇到一個驚喜。","Yesterday","teach","cup"],
 ["What was the surprise?","什麼驚喜？","A surprise?","cat"],
 ["Listen for it. Can you spot three ways to use get?","仔細聽聽看。你能找出 get 的三種用法嗎？","get"],
 ["Let's start at the cafe. I get a coffee every morning.","先從咖啡店開始。我每天早上都會買杯咖啡。","get a coffee","teach","cup"],
 ["Does get mean buy?","get 是「買」的意思嗎？","get = buy?","cat"],
 ["Here it can. Buy tells us you pay for it.","這裡可以這樣理解。用 buy 就明確表示你付了錢。","buy a coffee"],
 ["Get just tells us you end up with a coffee.","用 get 只告訴我們，最後你有了杯咖啡。","get a coffee","teach","cup"],
 ["Say it with me. I get a coffee every morning.","跟我說一次。我每天早上都會買杯咖啡。","get a coffee","repeat"],
 ["Now try it with tea instead of coffee.","現在把咖啡換成茶，自己說說看。","I get … every morning.","answer"],
 ["I get a tea every morning.","我每天早上都會買杯茶。","a tea","cat"],
 ["At noon, my phone lit up. I got a message.","中午，手機亮了。我收到一則訊息。","got a message"],
 ["Did you buy a message, too?","你連訊息也用買的嗎？","Buy a message?","cat"],
 ["No! A friend sent it. Here, get means receive.","沒有啦！朋友傳給我的。這裡的 get 是「收到」。","get = receive"],
 ["Why did you say got?","為什麼你剛剛說 got？","get or got?","cat"],
 ["It happened yesterday. Got is the past tense of get.","因為是昨天發生的。got 是 get 的過去式。","get → got"],
 ["Your turn. I got a message from my friend.","換你說。我收到朋友傳來的訊息。","I got a message.","repeat"],
 ["The message said, What time do you get home?","訊息上寫著：「你幾點到家？」","get home"],
 ["Wait. Can you get a house, too?","等等，房子也能拿到嗎？","A house?","cat"],
 ["Get home means arrive home. It's about where you go.","get home 是「到家」，說的是你到了哪裡。","get home = arrive home"],
 ["I get to school at eight. I get home at seven.","我八點到學校，七點到家。","to school / home"],
 ["What happened to the word to?","那個 to 怎麼不見了？","to?","cat"],
 ["Home already tells us where. Say get home without to.","home 本身就能表示方向。說 get home，不用加 to。","get home"],
 ["Try it. I get home at seven.","試著說。我七點到家。","I get home at seven.","repeat"],
 ["What time do you get home? Use your own time.","你幾點到家？用自己的時間回答。","I get home at …","answer"],
 ["I get home at six. So what was the surprise?","我六點到家。所以那個驚喜是什麼？","at six","cat"],
 ["When I got home, my friend was waiting with a cake!","我到家時，朋友正拿著蛋糕等我！","I got home."],
 ["Let's review. At the cafe, what did I get?","複習一下。在咖啡店，我買了什麼？","I got …","answer"],
 ["You got a coffee. Then you got a message.","你買了杯咖啡，接著收到一則訊息。","a coffee / a message","cat"],
 ["And I got home. One word, three moments in my day.","然後我到家了。同一個字，串起我一天裡的三個時刻。","get → got","recap"]
];

const places:Line[]=[
 ["I'm here for the picnic. Where are you?","我來野餐了。你在哪裡？","Where are you?","cat"],
 ["I'm at the box. Can you see me?","我在箱子這邊。你看到我了嗎？","at","teach","at"],
 ["I thought you were hiding inside it!","我還以為你躲在箱子裡呢！","Inside?","cat","at"],
 ["Watch me move. Listen for in, on, and at.","看我換位置，注意聽 in、on 和 at。","in / on / at"],
 ["Now I'm in the box. The sides are all around me.","現在我在箱子裡。箱子的邊圍著我。","in","teach","in"],
 ["Use in when you picture the space inside something.","想像某個東西裡面的空間時，就用 in。","in = inside"],
 ["Say it with me. I'm in the box.","跟我說。我在箱子裡。","in","repeat","in"],
 ["I packed my keys inside my bag. Where are they?","我把鑰匙放進包包裡了。它們在哪裡？","My keys are …","answer"],
 ["My keys are in my bag.","我的鑰匙在包包裡。","in my bag","cat"],
 ["Now look at my feet. I'm on the box.","現在看我的腳。我站在箱子上。","on","teach","on"],
 ["You're touching the top. You're not inside anymore.","你踩著頂面，已經不在裡面了。","on top","cat","on"],
 ["Exactly. For on, think of a surface.","沒錯。想到 on，就想像一個表面。","on = surface"],
 ["Even a picture on a wall touches a surface.","就連牆上的畫，也是接觸著一個表面。","on the wall"],
 ["Repeat after me. The cup is on the table.","跟我念。杯子在桌上。","on the table","repeat"],
 ["Look at me now. Am I in the box or on it?","看看現在的我。我在箱子裡，還是在上面？","Where?","answer","in"],
 ["You're in the box!","你在箱子裡！","in","cat","in"],
 ["And now? Tell me in a full sentence.","現在呢？試著用完整句子回答。","Where?","answer","on"],
 ["You're on the box.","你在箱子上。","on","cat","on"],
 ["Time for our picnic. Meet me at the box.","該野餐了。我們在箱子那裡碰面吧。","at","teach","at"],
 ["Do I have to climb on top?","我得爬上去嗎？","On top?","cat","at"],
 ["No. At gives us a meeting point, like a pin on a map.","不用。at 指出碰面地點，就像地圖上的定位點。","at = meeting point"],
 ["It doesn't tell us exactly where your feet are.","它沒有說你的腳確切踩在哪裡。","at the box","teach","at"],
 ["Try this invitation. Meet me at the door.","試著邀請朋友。在門口跟我碰面吧。","at the door","repeat"],
 ["Our food is inside the box. How would you say that?","我們的食物在箱子裡。你會怎麼說？","The food is …","answer"],
 ["The food is in the box.","食物在箱子裡。","in the box","cat"],
 ["The lid is closed. Put the cup on top. Where is it?","蓋子蓋好了。把杯子放上去。它在哪裡？","The cup is …","answer"],
 ["The cup is on the box.","杯子在箱子上。","on the box","cat"],
 ["Where should our friends meet us?","朋友們要在哪裡跟我們碰面？","Meet us …","answer","at"],
 ["Meet us at the box. Let's eat!","在箱子那裡跟我們碰面。開動吧！","at the box","cat"],
 ["Inside, on a surface, at a meeting point. In, on, at.","在裡面、在表面上、在碰面地點。分別用 in、on、at。","in / on / at","recap"]
];

const pickup:Line[]=[
 ["I'll pick you up at seven.","我七點去接你。","pick you up"],
 ["Pick me up? Am I on the floor?","把我撿起來？我有掉在地上嗎？","Pick me up?","cat"],
 ["No, I'm driving! But let's start with the floor.","不是啦，我會開車去！不過先從地板說起吧。","pick up"],
 ["Look. I dropped my keys.","你看，我的鑰匙掉了。","keys","teach","keys"],
 ["I reach down and pick them up.","我伸手往下，把它們撿起來。","pick them up","teach","lift"],
 ["So pick up can mean lift something.","所以 pick up 可以表示把東西拿起來。","lift","cat"],
 ["Yes. Say it with me. Pick up the keys.","對。跟我念。把鑰匙撿起來。","pick up the keys","repeat"],
 ["You can also say, Pick the keys up.","你也可以說 Pick the keys up。","pick the keys up"],
 ["What if I say them instead of the keys?","如果我把 the keys 換成 them 呢？","them","cat"],
 ["Put them in the middle. Pick them up.","把 them 放中間。把它們撿起來。","pick THEM up"],
 ["Your pen fell. Ask me to pick it up. Use it.","你的筆掉了。用 it 請我幫你撿起來。","Can you …?","answer"],
 ["Can you pick it up?","你能幫我撿起來嗎？","pick IT up","cat"],
 ["Now imagine you're waiting outside the station.","現在想像你正在車站外等我。","at the station"],
 ["I drive over, you get in, and we leave together.","我開車過去，你上車，然後我們一起離開。","pick someone up"],
 ["Oh! That's what you meant by pick me up.","喔！原來你說的 pick me up 是來接我。","pick ME up","cat"],
 ["Exactly. Here it means come and get someone.","沒錯。這裡的意思是過來接某人。","come and get me"],
 ["Repeat after me. I'll pick you up at seven.","跟我念。我七點去接你。","pick YOU up","repeat"],
 ["Can I say, Can you pick up me?","那我可以把 me 放在最後面嗎？","Where does me go?","cat"],
 ["Remember the keys? Me goes in the middle, just like them.","還記得鑰匙嗎？me 跟 them 一樣，要放在中間。","pick ME up"],
 ["Ask me to come and get you at eight.","請我八點去接你。","Can you … at eight?","answer"],
 ["Can you pick me up at eight?","你能八點來接我嗎？","pick me up at eight","cat"],
 ["Sure. Can you pick up some milk on the way?","可以呀。路上你能順便買點牛奶嗎？","pick up some milk"],
 ["Did someone drop the milk?","有人把牛奶掉在地上了嗎？","More trouble?","cat"],
 ["No. On the way is a clue. Stop and buy some milk.","沒有。on the way 是線索。途中停下來買點牛奶。","stop and buy"],
 ["Try it. Can you pick up some milk?","換你說。你能順便買點牛奶嗎？","pick up some milk","repeat"],
 ["We're out of bread, too. Ask me to buy some.","麵包也吃完了。請我順便買一些。","Can you …?","answer"],
 ["Can you pick up some bread?","你能順便買些麵包嗎？","pick up some bread","cat"],
 ["Let's put it together. Can you pick me up at seven?","把它們串起來。你可以七點來接我嗎？","at seven","cat"],
 ["Sure. I'll pick up some milk first.","好啊。我先順路買點牛奶。","some milk"],
 ["Wait! Your keys fell again. What should I say?","等一下！你的鑰匙又掉了。我該怎麼說？","Your turn","answer","keys"],
 ["Pick them up!","把它們撿起來！","pick them up","cat","lift"],
 ["Pick up your keys, pick up a friend, pick up some milk.","撿起鑰匙、去接朋友、順路買牛奶。","pick up","recap"]
];

const lessons:Record<string,Line[]>={get,"in-on-at":places,"pick-up":pickup};
export type Story=readonly (readonly [string,string])[];
const visuals:Record<string,Record<number,Shot>>={
 "into-vs-out-of":{1:"at",2:"into",3:"out",6:"in",7:"at",8:"into",9:"in",10:"out"},
 "behind-vs-in-front-of":{0:"behind",1:"behind",7:"behind",8:"behind",9:"front",10:"front"},
 "over-vs-under":{2:"over",3:"under",8:"over",10:"under"},
 between:{1:"between",7:"between",8:"between",11:"between"}
};

// Story order: hook, explanation, three examples, misconception and repair,
// two prompt/model pairs, recap, then four lines of dialogue.
function expand(lesson:PictureEnglishLesson,story:Story){
 const lines:Line[]=[];
 function say(index:number,cue:Cue="teach",board=lesson.word){
  const [en,zh]=story[index];
  lines.push([en,zh,board,cue,visuals[lesson.id]?.[index]]);
 }
 say(0,"cat");
 say(1);
 const focus:Record<PictureEnglishLesson["group"],[string,string]>={
  words:["Listen for the words that go together.","聽聽看，哪些字常常一起出現？"],
  prepositions:["Picture each scene as you listen.","邊聽邊想像每個場景。"],
  phrasalVerbs:["Listen to the whole phrase. What does it mean here?","聽完整個片語。它在這裡是什麼意思？"],
  understanding:["Listen for clues. How does the meaning change?","仔細聽線索，意思有什麼變化？"]
 };
 lines.push([...focus[lesson.group],lesson.word]);
 const prompts=[["Say it with me.","跟我念。"],["Your turn.","換你念。"],["One more.","再來一句。"]];
 lesson.blocks.forEach(({text},i)=>{
  say(i+2,"teach",text);
  const [en,zh]=story[i+2];
  lines.push([prompts[i][0]+" "+en,prompts[i][1]+zh,text,"repeat",visuals[lesson.id]?.[i+2]]);
 });
 say(5,"cat");
 say(6);
 lines.push(["Try two on your own. I'll give you time.","自己試兩題，我會等你說完。","Your turn"]);
 for(const i of [7,9]){
  say(i,"answer","Your turn");
  say(i+1,"cat");
 }
 lines.push(["Listen to us first. You'll get to play the cat.","先聽我們示範，等一下換你演小貓。","Listen"]);
 for(const i of [12,14]){
  say(i);
  say(i+1,"cat");
 }
 lines.push(["Now you're the cat. Say your lines before you hear them.","現在你是小貓。聽到示範前，先試著自己接話。","Your turn"]);
 for(const i of [12,14]){
  say(i,"answer","Your turn");
  say(i+1,"cat");
 }
 say(11,"recap");
 return lines;
}

export function duckClass(id:string,locale:string,story?:Story,lesson?:PictureEnglishLesson){
 if(!/^zh(?:-|$)/i.test(locale))return null;
 const lines=Object.hasOwn(lessons,id)?lessons[id]:story&&lesson?expand(lesson,story):null;
 if(!lines)return null;
 return lines.map(([en,zh,cardText,cue="teach",shot],index)=>{
  const [prop,pose]=shot?shots[shot]:["card","card_focus"] as const;
  const pauseMs=cue==="answer"?7000:cue==="repeat"?5000:cue==="recap"?3000:1600;
  const holdMs=Math.max(2500,en.split(/\s+/).length*480,zh.length*145)+pauseMs;
  return {
   id:"class-"+index,subtitleEn:en,subtitleZh:zh,speechText:en,speechLang:"en",cardText,prop,pose,
   actLabel:({teach:"小鴨老師",cat:"小貓",repeat:"跟著念",answer:"換你說",recap:"本課重點"})[cue],
   duckAction:cue==="cat"?"idle" as const:cue==="recap"?"celebrate" as const:cue==="answer"?"think" as const:"talk" as const,
   cue,pauseMs,holdMs
  };
 });
}
