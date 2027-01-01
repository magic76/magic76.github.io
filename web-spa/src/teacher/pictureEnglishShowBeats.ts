import type {DuckAction} from "../components/KooloDuckBuddy";
import type {PictureEnglishLesson} from "./pictureEnglishTypes";
import type {PictureStory} from "./pictureStoryData";
import type {ShowSceneBeat} from "./useDuckShowCanvas";
import {resolveDuckTheaterScene} from "./duckTheaterScenes";
import type {Story} from "./duckClassScripts";

export function storyBeats(row:PictureStory,zh:boolean,lines?:string[]):ShowSceneBeat[]{
 if(row.id==="get"){
  const [get,give,giveBack]=row.examples;
  const script:[
    id:string,speaker:"duck"|"cat",en:string,translation:string,card:string,cue?:ShowSceneBeat["cue"]
  ][]=[
   ["last-slice","cat",row.hook,row.hookZh,"The last slice"],
   ["get","duck",get[1],get[2],get[0]],
   ["ask","cat","Can I have it, please?","可以給我吃嗎？",""],
   ["give","duck",give[1],give[2],give[0]],
   ["eat","cat","Thanks! Mmm, delicious.","謝啦！嗯，好好吃。",""],
   ["offer-crust","cat","Here. You can have the crust.","來，餅皮給你。",""],
   ["return","duck",giveBack[1],giveBack[2],giveBack[0]],
   ["contrast","duck","Get means receive. Give means let someone else have it.","get 是拿到，give 是給別人。","get / give"],
   ["meaning","cat","And give back means return it to the owner!","而 give back 就是還給原本的主人！","give back"],
   ["quiz","duck",row.question,row.questionZh,"","answer"],
   ["repeat","duck","Give it back to me, please.","請把它還給我。","give back","repeat"],
   ["recap","duck",row.recap,row.recapZh,"get / give / give back","recap"],
  ];
  return script.map(([id,speaker,en,translation,cardText,cue="teach"],index)=>{
   const pauseMs=cue==="answer"?10000:cue==="repeat"?3500:700;
   return {id:"pizza-"+id,speaker,subtitleEn:en,subtitleZh:lines?.[index]??(zh?translation:""),
    actLabel:speaker==="cat"?(zh?"小貓":"Cat"):(zh?"小鴨老師":"Duck tutor"),speechText:en,speechLang:"en",cue,
    cardText,duckAction:cue==="answer"?"think":cue==="recap"?"celebrate":speaker==="cat"?"idle":"talk",
    pose:"card_focus",prop:"card",pauseMs,holdMs:Math.max(2200,en.split(/\s+/).length*440)+pauseMs,
    ...(cue==="answer"?{answerChoices:row.examples.map(([label],i)=>({label,correct:i===row.answer}))}:{})};
  });
 }
 if(row.id==="hard-vs-hardly"){
  // Keep the approved two-character performance intact; the six quick-quiz
  // translations are followed by these 15 authored dialogue subtitles.
  const script:[
   id:string,speaker:"duck"|"cat",en:string,translation:string,card:string,gap:number,cue?:ShowSceneBeat["cue"]
  ][]=[
   ["job","duck","Hey! How's your new job going?","嘿！新工作還順利嗎？","",190],
   ["guard","cat","Great! I'm a security guard.","太棒了！我現在是個警衛。","",200],
   ["other-guards","duck","The other guards work hard all night.","其他警衛整晚都賣力工作。","work hard",160],
   ["so-do-i","cat","So do I!","我也是啊！","",240],
   ["monitor","duck","You hardly work. You sleep on the monitor!","你幾乎沒在工作，還睡在螢幕上！","hardly work",190],
   ["caught-mouse","cat","Actually, I caught a mouse.","其實，我抓到了一隻老鼠。","actually",180],
   ["a-mouse","duck","A mouse?","一隻老鼠？","",280],
   ["usb","cat","Yep. It had a USB cable.","嗯。它還連著一條 USB 線。","",380],
   ["computer","duck","That's a computer mouse!","那是電腦滑鼠啦！","",250],
   ["sleeping","cat","Well, I work hard at sleeping.","嗯，我可是很努力在睡覺呢。","work hard",470],
   ["contrast","duck","Work hard means you put in effort. Hardly work means you do almost nothing.","work hard 是賣力工作；hardly work 是幾乎不工作。","work hard / hardly work",330],
   ["quiz","duck","Quick check. If I sleep all day at work, do I work hard or hardly work?","考考你：如果上班整天睡覺，是 work hard 還是 hardly work？","",10000,"answer"],
   ["answer","cat","Hardly work!","幾乎沒在工作，hardly work！","hardly work",180],
   ["actually","duck","Exactly! And actually helps you correct someone.","答對了！用 actually 可以澄清別人的說法。","actually",230],
   ["recap","cat","Actually, I'm very good at sleeping.","其實，我可擅長睡覺了。","work hard / hardly work / actually",220,"recap"]
  ];
  return script.map(([id,speaker,en,translation,cardText,pauseMs,cue="teach"],index)=>({
   id:"hardly-"+id,speaker,subtitleEn:en,subtitleZh:lines?.[index+6]??(zh?translation:""),
   actLabel:speaker==="cat"?(zh?"小貓":"Cat"):(zh?"小鴨老師":"Duck tutor"),speechText:en,speechLang:"en",cue,
   cardText,duckAction:cue==="answer"?"think":cue==="recap"?"celebrate":speaker==="cat"?"idle":"talk",
   pose:"card_focus",prop:"card",pauseMs,holdMs:Math.max(2200,en.split(/\s+/).length*440)+pauseMs,
   ...(cue==="answer"?{answerChoices:row.examples.slice(0,2).map(([label],i)=>({label,correct:i===row.answer}))}:{})
  }));
 }
 // Authored scenes keep the existing examples, quiz and recap slots. Extra
 // dialogue subtitles are appended to the locale tracks, leaving quick quizzes unchanged.
 type DialogueTurn=[id:string,speaker:"duck"|"cat",slot:number,en?:string,zh?:string];
 const sceneTurns:Partial<Record<string,DialogueTurn[]>>={
  "take":[
   ["offer","cat",6,"Is that cake for me?","那個蛋糕是給我的嗎？"],
   ["hold","duck",1],
   ["upstairs","cat",7,"Sure! I'll take it upstairs.","好呀！我把它拿上樓。"],
   ["take","duck",2],
   ["stay","cat",8,"Okay, I'll stay right here.","好啦，我就待在這裡。"],
   ["bite","duck",3],
   ["too-late","cat",9,"Too late. Just one tiny bite!","太晚了。只咬了一小口啦！"],
   ["lunch","duck",10,"Hey! That's my lunch!","欸！那是我的午餐！"],
  ],
  "put":[
   ["arrival","duck",6,"The new sofa is here!","新沙發到了！"],
   ["stuck","cat",7,"Great! Wait, I can't open the door.","太好了！等等，門打不開。"],
   ["put","duck",1],
   ["room","cat",8,"I did. I made room for my chair.","我放的。我想空個位置放椅子。"],
   ["move","duck",2],
   ["chair","cat",9,"Sure. I'll move your chair, too.","好。我也把你的椅子搬走。"],
   ["return","duck",3],
   ["best-spot","cat",10,"Fine. But the sofa gets the best spot.","好啦。不過沙發要放最好的位置。"],
  ],
  "keep":[
   ["birthday","duck",6,"Look at my birthday cake!","看看我的生日蛋糕！"],
   ["paws","cat",7,"Wait. Those are paw prints.","等等，那些是小腳印。"],
   ["keep","duck",1],
   ["door","cat",8,"I thought the door was closed.","我還以為門關著。"],
   ["let-in","duck",2],
   ["sister","cat",9,"Oops, my little sister followed me in.","糟糕，我妹妹跟著我進來了。"],
   ["let-out","duck",3],
   ["exit","cat",10,"All right. Come on, little sis!","好啦。來吧，妹妹！"],
  ],
  "want":[
   ["zip","cat",6,"Can you zip my backpack?","你可以幫我把背包拉鍊拉起來嗎？"],
   ["huge","duck",7,"What's inside? It's huge!","裡面裝了什麼？好大一包！"],
   ["want","cat",1],
   ["need","duck",2],
   ["show","cat",8,"But what about my favorite show?","可是我最愛的節目呢？"],
   ["without","duck",3],
   ["remote","cat",9,"Okay. I'll bring the remote instead!","好吧。那我帶遙控器就好！"],
   ["no-tv","duck",10,"That won't help without the TV!","沒電視，遙控器也沒用呀！"],
  ],
  "think":[
   ["missing","cat",6,"Who ate the cake?","誰把蛋糕吃掉了？"],
   ["think","duck",1],
   ["frosting","cat",7,"Maybe Dad just tasted the frosting.","也許爸爸只是嚐了一點奶油。"],
   ["know","duck",2],
   ["video","cat",8,"Show me! What is he doing?","給我看看！他在做什麼？"],
   ["wonder","duck",3],
   ["fork","cat",9,"Well, maybe he forgot a fork.","嗯，也許他忘了拿叉子。"],
   ["evidence","duck",10,"Or he wanted to eat the evidence!","或者他想把證據吃掉！"],
  ],
  "feel":[
   ["return","cat",6,"I'm back from the hike.","我爬山回來了。"],
   ["hike","duck",7,"How was it?","爬得怎麼樣？"],
   ["tired","cat",1],
   ["sit","duck",8,"Sit down. You look funny!","坐下吧。你看起來好逗趣！"],
   ["potato","cat",2],
   ["baked","duck",9,"A potato? A baked one?","馬鈴薯？烤馬鈴薯嗎？"],
   ["fries","cat",3],
   ["hungry","duck",10,"You just made yourself hungry!","你把自己說到肚子餓啦！"],
  ],
  "bring-vs-take":[
   ["ready","cat",6,"I've got the microphone. Ready?","麥克風在我這裡。準備好了嗎？"],
   ["bring","duck",1],
   ["next","cat",7,"Here you are. Who sings next?","給你。接下來誰要唱？"],
   ["take","duck",2],
   ["handoff","cat",8,"Okay. I'll take it to him.","好。我拿去給他。"],
   ["return","duck",3],
   ["turn","cat",9,"Of course. Save my turn, too!","當然。也幫我保留一個唱歌的機會！"],
   ["lose","duck",10,"You're next. Don't lose it!","下一個就是你。別弄丟啦！"],
  ],
  "turn":[
   ["left-command","cat",6,"Turn left at the curtain!","到布幕旁就左轉！"],
   ["left","duck",1],
   ["audience-command","cat",7,"Now turn around and face the audience.","現在轉身面向觀眾。"],
   ["around","duck",2],
   ["trick","cat",8,"And now, my final trick. Abracadabra!","然後，最後一個魔術。變！"],
   ["frog","duck",3],
   ["perfect","cat",9,"Excellent. A perfect frog!","太棒了。一隻完美的青蛙！"],
   ["back","duck",10,"Turn me back, please!","拜託把我變回來！"],
  ],
  "make-vs-do":[
   ["smell","duck",6,"Wow, something smells good!","哇，聞起來好香！"],
   ["dinner","cat",1,"I made dinner for two."],
   ["kitchen","duck",7,"Dinner looks great. What happened to the kitchen?","晚餐看起來好棒。廚房怎麼回事？"],
   ["mess","cat",2,"I made a mess with six pans."],
   ["pans","duck",8,"Six pans for one fried egg?","一顆荷包蛋要用六個鍋子？"],
   ["dishes","cat",3],
   ["egg","duck",9,"What? I only ate one egg!","什麼？我只吃了一顆蛋！"],
   ["sandwich","cat",10,"Next time, I'll make sandwiches.","下次我做三明治。"],
  ],
  "job-vs-work":[
   ["first-day","cat",6,"Guess what? It's my first day!","猜猜看？今天是我第一天上班！"],
   ["easy","duck",7,"Really? What kind of job?","真的嗎？是什麼工作？"],
   ["job","cat",1],
   ["ten-dogs","duck",8,"Wow. How many dogs are you walking?","哇。你要遛幾隻狗？"],
   ["workload","cat",2],
   ["help","duck",9,"Are they pulling you along?","牠們把你拖著走嗎？"],
   ["at-work","cat",3],
   ["snacks","duck",10,"Wait there. I'm bringing snacks for all eleven of you!","等一下。我帶零食給你們十一個！"],
  ],
  "by-with":[
   ["late","duck",6,"You're late! Did you walk here?","你遲到了！你走路來的嗎？"],
   ["by-bus","cat",1],
   ["lunch","duck",7,"And what did you do at lunch?","那你午餐做了什麼？"],
   ["with-spoon","cat",2],
   ["company","duck",8,"And did you eat with anyone?","那你有跟誰一起用餐嗎？"],
   ["with-friend","cat",3],
   ["real-friend","duck",9,"Oh! With a friend, not with a spoon!","喔！和朋友一起，不是用湯匙！"],
   ["clear","cat",10,"Okay. I'm glad we're clear!","好啦。這下說清楚了！"],
  ],
  "to-for":[
   ["birthday","cat",6,"Happy birthday! Whose cake is this?","生日快樂！這是誰的蛋糕？"],
   ["from","duck",1],
   ["handoff","cat",7,"And who did she give it to?","那她交給了誰？"],
   ["to","duck",2],
   ["dad-eat","cat",8,"So Dad gets to eat it, right?","所以爸爸可以吃，對吧？"],
   ["for","duck",3],
   ["distinction","cat",9,"Oh! Giving it to Dad isn't the same as for Dad.","喔！交給爸爸跟為爸爸準備是不一樣的。"],
   ["slice","duck",10,"Exactly. Please save me a slice!","沒錯。拜託幫我留一片！"],
  ],
  "pick-up":[
   ["favor","duck",6,"Hey, can you do me a favor?","嘿，可以幫我個忙嗎？"],
   ["sure","cat",7,"Sure. What's up?","當然。怎麼了？"],
   ["station","duck",1],
   ["on-way","cat",8,"I'm on my way.","我在路上了。"],
   ["milk","duck",2],
   ["got-it","cat",9,"Milk, got it. Anything else?","牛奶，了解了。還有嗎？"],
   ["ticket","duck",3],
   ["dropped","cat",10,"You dropped it again? Here you go!","你又掉了嗎？給你！"],
  ],
  "go-out":[
   ["rain","cat",6,"I'm outside! It's pouring.","我在外面！雨下得好大。"],
   ["go-out","duck",1],
   ["popcorn","cat",7,"I brought popcorn. What now?","我帶了爆米花。現在怎麼辦？"],
   ["come-in","duck",2],
   ["film","cat",8,"Can we watch a film here?","我們可以在這裡看電影嗎？"],
   ["hang-out","duck",3],
   ["warm-up","cat",9,"Great. I'll warm up the popcorn.","太好了。我把爆米花加熱一下。"],
   ["best-night","duck",10,"Best movie night ever!","最棒的電影之夜！"],
  ],
  "give-up":[
   ["farther","cat",6,"How much farther to the top?","離山頂還有多遠？"],
   ["give-up","duck",1],
   ["hungry","cat",7,"Just a bit. Are you hungry?","就快了。你餓了嗎？"],
   ["break","duck",2],
   ["banana","cat",8,"Here's one. Take your time.","給你一根。慢慢吃。"],
   ["keep-going","duck",3],
   ["view","cat",9,"Yes! The view is amazing.","到了！風景好棒。"],
   ["worth","duck",10,"Worth it. I'm glad we didn't stop.","值得。我很高興我們沒停下來放棄。"],
  ],
  "look-after":[
   ["doors","cat",6,"Why are all the bedroom doors open?","為什麼所有臥室的門都開著？"],
   ["look-after","duck",1],
   ["where","cat",7,"Where is he now?","牠現在在哪裡？"],
   ["look-for","duck",2],
   ["curtains","cat",8,"Wait, something's moving behind the curtains.","等等，窗簾後面有東西在動。"],
   ["take-care","duck",3],
   ["plant","cat",9,"Oh no. He knocked over a plant!","糟糕。牠弄倒了一盆植物！"],
   ["found","duck",10,"At least we found him.","至少我們找到牠了。"],
  ],
  "sit-down":[
   ["ready","cat",6,"Ready for musical chairs?","準備玩大風吹了嗎？"],
   ["stand-up","duck",1],
   ["stop","cat",7,"The music stopped!","音樂停了！"],
   ["sit-down","duck",2],
   ["next-round","cat",8,"Okay, new round! On your feet.","好了，新的一輪！站起來。"],
   ["stay-seated","duck",11,"Can I stay seated for this round?","這一輪我可以坐著不動嗎？"],
   ["cheating","cat",9,"Hey, that's cheating!","嘿，那樣是作弊！"],
   ["stand","duck",10,"Fine. I'll stand up.","好啦。我站起來。"],
  ],
  "run":[
   ["apron","cat",6,"Why are you running in an apron?","你怎麼穿著圍裙跑步？"],
   ["run-shop","duck",1],
   ["runner","cat",7,"I thought you were a runner!","我還以為你是跑者！"],
   ["run-out","duck",2],
   ["then","cat",8,"What do you do then?","那你怎麼辦？"],
   ["run-to","duck",3],
   ["noodles","cat",9,"Can I have some noodles when you get back?","你回來時我可以吃點麵嗎？"],
   ["bags","duck",10,"If you help carry the bags!","如果你幫我提袋子的話！"],
  ],
 };
 const turns=sceneTurns[row.id];
 if(turns){
  const quizTurns:DialogueTurn[]=[["quiz","duck",4],["repeat","duck",1+row.answer],["recap","duck",5]];
  return [...turns,...quizTurns].map(([id,speaker,slot,authoredEn,authoredZh])=>{
   const example=slot>=1&&slot<=3?row.examples[slot-1]:row.id==="sit-down"&&slot===11?row.examples[2]:undefined;
   const en=authoredEn??(slot===4?row.question:slot===5?row.recap:example?.[1]??"");
   const translation=authoredZh??(slot===4?row.questionZh:slot===5?row.recapZh:example?.[2]??"");
   const cue:ShowSceneBeat["cue"]=id==="quiz"?"answer":id==="repeat"?"repeat":id==="recap"?"recap":"teach";
   const pauseMs=cue==="answer"?10000:cue==="repeat"?3500:500;
   const cardText=cue==="recap"?row.examples.map(item=>item[0]).join(" / "):example?.[0]??"";
   const duckAction:DuckAction=cue==="answer"?"think":cue==="recap"?"celebrate":speaker==="cat"?"idle":example?"point":/[!?]$/.test(en)?"surprised":"talk";
   return {id:row.id+"-scene-"+id,speaker,subtitleEn:en,subtitleZh:lines?.[slot]??(zh?translation:""),
    actLabel:speaker==="cat"?(zh?"小貓":"Cat"):(zh?"小鴨老師":"Duck tutor"),speechText:en,speechLang:"en",cue,
    cardText,duckAction,pose:"card_focus",prop:"card",pauseMs,holdMs:Math.max(2200,en.split(/\s+/).length*440)+pauseMs,
    ...(cue==="answer"?{answerChoices:row.examples.map(([label],i)=>({label,correct:i===row.answer}))}:{})};
  });
 }
 const beats:ShowSceneBeat[]=[];
 function add(index:number,en:string,translation:string,cue:ShowSceneBeat["cue"]="teach",cardText=en){
  const pauseMs=cue==="answer"?10000:cue==="repeat"?3500:1200;
  beats.push({id:row.id+"-"+beats.length,subtitleEn:en,subtitleZh:lines?.[index]??(zh?translation:cardText===en?"":cardText),
   actLabel:zh?"小鴨老師":"Duck tutor",speechText:en,speechLang:"en",cue,cardText,
   duckAction:cue==="answer"?"think":cue==="recap"?"celebrate":"talk",
   pose:"card_focus",prop:"card",pauseMs,holdMs:Math.max(2500,en.split(/\s+/).length*480)+pauseMs});
 }
 add(0,row.hook,row.hookZh);
 if(row.id==="wake-up"){
  add(6,"My eyes just opened. What did I do?","眼睛剛睜開，發生了哪個動作？","answer");
  beats[beats.length-1].answerChoices=row.examples.map(([label],i)=>({label,correct:i===0}));
  add(7,"One more video under the blanket. What do I do next?","還窩在被子裡滑手機，我繼續做什麼？","answer");
  beats[beats.length-1].answerChoices=row.examples.map(([label],i)=>({label,correct:i===1}));
 }
 row.examples.forEach(([phrase,en,translation],i)=>add(1+i,en,translation,"teach",phrase));
 add(4,row.question,row.questionZh,"answer");
 beats[beats.length-1].answerChoices=row.examples.map(([label],i)=>({label,correct:i===row.answer}));
 const [phrase,en,translation]=row.examples[row.answer];
 add(1+row.answer,en,translation,"repeat",phrase);
 add(5,row.recap,row.recapZh,"recap");
 return beats;
}

type Series=PictureEnglishLesson["group"];
type StoryPack=Readonly<Record<string,Story>>;
const loaders:Record<Series,()=>Promise<StoryPack>>={
  words:()=>import("./duckWordStories").then(m=>m.wordStories),
  prepositions:()=>import("./duckPlaceStories").then(m=>m.placeStories),
  phrasalVerbs:()=>import("./duckPhraseStories").then(m=>m.phraseStories),
  understanding:()=>import("./duckContrastStories").then(m=>m.contrastStories)
};
const packs:Partial<Record<Series,Promise<StoryPack>>>={};
export function loadSeries(group:Series){
  return packs[group]??=loaders[group]();
}

export function seedFor(text:string){
  let h=0;
  for(let i=0;i<text.length;i++)h=(h*31+text.charCodeAt(i))>>>0;
  return h;
}

const HOOK_INTROS=["Hey—picture this! ","Wait a second… ","Okay, imagine this: ","Listen to this one! "];
const TWIST_LEADS=["And then—plot twist! ","Wait for it… ","Here's the catch: ","And guess what? "];
const QUIZ_LEADS=["Alright, quick check! ","Your turn to guess— ","Okay, pop quiz! "];
const REPEAT_LEADS=["Nice! Now say it out loud: ","Good one! Try saying it: ","Your turn! Repeat after me: "];
const RECAP_LEADS=["So remember: ","Easy, right? ","Here's the takeaway: "];
export const RIGHT_PRAISE=["Spot on! Now say the full sentence.","Nailed it! Say it out loud.","Boom, you got it! Try the full line."];
export const WRONG_NUDGE=["Almost! Think back to the story.","Close one! Give it another shot."];
const CAT_HOOK_ASIDES=["Wait, really?","Haha, classic!","Oh no, what happened?","No way!"];
const CAT_RECAP_ASIDES=["Ooh, that makes sense!","Aha, got it now!","Easy peasy!","Nice, I'll remember that!"];

export function humanizeDuckSpeech(cur:ShowSceneBeat,beatIdx:number,lessonId:string,isStory:boolean):string{
  const base=cur.speechText?.trim();
  if(!base||!isStory||cur.speaker)return base||"";
  const s=seedFor(lessonId+":"+beatIdx);
  if(beatIdx===0)return HOOK_INTROS[s%HOOK_INTROS.length]+base;
  if(cur.cue==="answer")return QUIZ_LEADS[s%QUIZ_LEADS.length]+base;
  if(cur.cue==="repeat")return REPEAT_LEADS[s%REPEAT_LEADS.length]+base;
  if(cur.cue==="recap")return RECAP_LEADS[s%RECAP_LEADS.length]+base;
  if(beatIdx===3&&cur.cue==="teach")return TWIST_LEADS[s%TWIST_LEADS.length]+base;
  return base;
}

export function catBanterForBeat(cur:ShowSceneBeat,beatIdx:number,lessonId:string,isStory:boolean):string|null{
  if(!isStory||cur.speaker)return null;
  const s=seedFor(lessonId);
  if(beatIdx===0)return CAT_HOOK_ASIDES[s%CAT_HOOK_ASIDES.length];
  if(cur.cue==="recap")return CAT_RECAP_ASIDES[(s+1)%CAT_RECAP_ASIDES.length];
  return null;
}

export function buildShowBeats(lesson:PictureEnglishLesson,locale:string):ShowSceneBeat[]{
  const zh=locale.startsWith("zh"),ja=locale.startsWith("ja"),ko=locale.startsWith("ko");
  const theater=resolveDuckTheaterScene(lesson);
  const beats:ShowSceneBeat[]=[];

  // Act 1: Intro — ALWAYS English voice, bilingual subtitles!
  beats.push({
    id:"intro",
    actLabel:zh?"開場":ja?"導入":ko?"도입":"Intro",
    subtitleEn:lesson.word,
    subtitleZh:lesson.core,
    speechText:`Today's English tip: ${lesson.word}.`,
    speechLang:"en",
    duckAction:"talk",
    prop:theater.prop,
    pose:theater.beats[0]?.pose||"card_focus",
    cardText:lesson.word,
    fx:"aha",
    holdMs:2400
  });

  // Act 2: Prop / Box / Card live demonstration beats (English voice)
  theater.beats.forEach((b,idx)=>{
    beats.push({
      id:`demo-${idx}`,
      actLabel:zh?"演出":ja?"実演":ko?"시연":"Demo",
      subtitleEn:b.label,
      subtitleZh:b.caption||lesson.core,
      speechText:b.label.replace(/[✓✗←→]/g,"").trim(),
      speechLang:"en",
      duckAction:b.duckAction,
      prop:theater.prop,
      pose:b.pose,
      cardText:b.cardText||b.label,
      fx:b.fx||"none",
      holdMs:2100
    });
  });

  // Act 3: 3 core chunks on classroom easel chalkboard (English voice)
  lesson.blocks.forEach((blk,idx)=>{
    const chunkActions:DuckAction[]=["write","talk","point"];
    beats.push({
      id:`chunk-${idx}`,
      actLabel:zh?`語塊 ${idx+1}`:`Chunk ${idx+1}`,
      subtitleEn:blk.example,
      subtitleZh:`${blk.text} — ${blk.cue}`,
      speechText:`${blk.text}. ${blk.example}`,
      speechLang:"en",
      duckAction:chunkActions[idx%3],
      prop:"card",
      pose:"card_focus",
      cardText:blk.text,
      fx:idx===2?"star":"none",
      holdMs:2700
    });
  });

  // Act 4: Common snag -> natural phrasing (English voice)
  if(lesson.incorrect){
    beats.push({
      id:"snag",
      actLabel:zh?"避雷":ja?"注意":ko?"주의":"Snag",
      subtitleEn:`✗ ${lesson.incorrect}`,
      subtitleZh:lesson.tip,
      speechText:`Watch out. Don't say: ${lesson.incorrect}.`,
      speechLang:"en",
      duckAction:"write",
      prop:"card",
      pose:"card_warn",
      cardText:`✗ ${lesson.incorrect}`,
      fx:"question",
      holdMs:2500
    });
  }
  beats.push({
    id:"natural",
    actLabel:zh?"正解":ja?"正解":ko?"정답":"Natural",
    subtitleEn:`✓ ${lesson.correct}`,
    subtitleZh:zh?"這樣說最自然！":ja?"こう言うと自然！":ko?"이렇게 말하면 자연스러워요!":"Say it like this!",
    speechText:`Instead, say: ${lesson.correct}.`,
    speechLang:"en",
    duckAction:"celebrate",
    prop:"card",
    pose:"card_ok",
    cardText:`✓ ${lesson.correct}`,
    fx:"star",
    holdMs:2400
  });

  // Act 5: Next episode teaser (English voice)
  beats.push({
    id:"next",
    actLabel:zh?"下集":ja?"次回":ko?"다음":"Next",
    subtitleEn:`Next: ${lesson.nextWord}`,
    subtitleZh:lesson.nextHook,
    speechText:`Great job! Up next: ${lesson.nextWord}.`,
    speechLang:"en",
    duckAction:"walk",
    prop:theater.prop,
    pose:theater.prop==="box"?"out_of_box":"card_focus",
    cardText:lesson.nextWord,
    fx:"aha",
    holdMs:2400
  });

  return beats;
}
