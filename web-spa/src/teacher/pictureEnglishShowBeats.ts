import type {DuckAction} from "../components/KooloDuckBuddy";
import type {PictureEnglishLesson} from "./pictureEnglishTypes";
import type {PictureStory} from "./pictureStoryData";
import type {ShowSceneBeat} from "./useDuckShowCanvas";
import {resolveDuckTheaterScene} from "./duckTheaterScenes";
import {takeChoiceLesson} from "./takeChoiceLesson";
import type {Story} from "./duckClassScripts";

export function storyBeats(row:PictureStory,zh:boolean,lines?:string[],locale=zh?"zh-TW":"en"):ShowSceneBeat[]{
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
 type DialogueTurn=[id:string,speaker:"duck"|"cat",slot:number,en?:string,zh?:string,exampleSlot?:number];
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
   ["stay-seated","duck",11,"Can I stay seated for this round?","這一輪我可以坐著不動嗎？",3],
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
  "ask":[
   ["cookies","cat",6,"What smells so good?","什麼東西這麼香？"],
   ["ask-help","duck",7,"I came to ask for help.","我來找人幫個忙。",1],
   ["offer","cat",8,"Sure! What do you need?","當然！要我做什麼？"],
   ["help-me","duck",2],
   ["request","cat",9,"Done! Can I have one?","烤好啦！我能吃一個嗎？"],
   ["help-yourself","duck",10,"Of course. Help yourself!","當然，自己拿喔！",3],
   ["empty-plate","cat",11,"Thanks! Want me to wash the empty plate?","謝啦！要我洗這個空盤子嗎？"],
   ["all-gone","duck",12,"Wait—empty already?","等等，已經吃光了？"],
  ],
  "try":[
   ["dinner","cat",6,"Is dinner ready yet?","晚餐好了沒？"],
   ["try-to","duck",7,"I'm trying to open the can, but it's stuck.","我正在努力打開罐頭，可是卡住了。",1],
   ["try-using","cat",8,"Try using a spoon.","試試用湯匙。",2],
   ["bent","duck",9,"No luck. Now the spoon is bent!","沒用。現在連湯匙都彎了！"],
   ["opener","cat",10,"Look! There's a can opener right here.","你看！開罐器就在這。"],
   ["use","duck",11,"Let's use the can opener. Dinner!","那就用開罐器吧。開飯！",3],
   ["new-spoon","cat",12,"Great! Can we get a new spoon tomorrow?","太棒了！明天能買支新湯匙嗎？"],
   ["warning","duck",13,"Only if you don't use it as a tool!","只要你別再把它拿來當工具！"],
  ],
  "find":[
   ["late","cat",6,"Ready? We're going to be late.","準備好了嗎？我們要遲到了。"],
   ["looking","duck",7,"I'm looking for my keys everywhere.","我到處找我的鑰匙。",1],
   ["shoes","cat",8,"Try your shoes.","找找你的鞋子。"],
   ["found","duck",9,"I found them in my shoe!","我在鞋子裡找到啦！",2],
   ["safe-place","cat",10,"Well, that's a very safe place.","呃，那地方的確很安全。"],
   ["find-out","duck",11,"Let's check the camera to find out who hid them.","我們來看監視器，查出是誰藏的。",3],
   ["nap","cat",12,"Maybe the camera needs a nap too.","也許監視器也需要睡個午覺。"],
   ["caught","duck",13,"Hey, that's you on the screen!","喂，畫面裡的就是你！"],
  ],
  "play":[
   ["guitar-question","cat",6,"Why did Ben bring a guitar to the court?","Ben 為什麼把吉他帶到球場？"],
   ["basketball","duck",1],
   ["guitar","cat",7,"Maybe he wants to play the guitar while we practise.","也許他想在我們練球時彈吉他。",2],
   ["sounds-good","duck",8,"Well, it sounds pretty good!","嗯，聽起來還真不錯！"],
   ["dog","cat",9,"Uh-oh. Look at his dog.","糟了，看看他的狗。"],
   ["play-with","duck",10,"It just wants to play with the ball.","牠只是想玩那顆球。",3],
   ["ball-back","cat",11,"Then how do we get the ball back?","那我們怎麼把球拿回來？"],
   ["song","duck",12,"Ben, can you play a song for your dog?","Ben，你能為你的狗彈首歌嗎？"],
  ],
  "put-on":[
   ["two-jackets","cat",6,"Why are you wearing two jackets?","你為什麼穿了兩件外套？"],
   ["put-on","duck",7,"I put on my coat before I left home.","我出門前穿了自己的大衣。",1],
   ["want-jacket","cat",8,"And now you want a new jacket?","所以你現在想買件新外套？"],
   ["try-on","duck",9,"Yes! Can I try on this jacket?","對！我可以試穿這件外套嗎？",2],
   ["double-size","cat",10,"Sure, but you look twice your size!","當然，不過你看起來胖了一倍！"],
   ["take-off","duck",3],
   ["mirror","cat",11,"Much better! Now look in the mirror.","好多了！現在照照鏡子。"],
   ["fits","duck",12,"Perfect. One jacket is enough!","完美。一件外套就夠了！"],
  ],
  "pay-for":[
   ["bill","cat",6,"Eight dollars? Is that the right bill?","八美元？這帳單正確嗎？"],
   ["price","duck",1],
   ["extra","cat",7,"Did you add something extra?","你有加什麼料嗎？"],
   ["cost","duck",2],
   ["awake","cat",8,"Five?! Are you planning to stay awake all week?","五份？！你打算整個禮拜都不睡嗎？"],
   ["wallet","duck",9,"Wait, I left my wallet at home.","等等，我把錢包忘在家裡了。"],
   ["pay-for","cat",3],
   ["thanks","duck",10,"Thanks! Next time, just one extra shot.","謝啦！下次加一份就好。"],
  ],
  "put-off":[
   ["sandwich","cat",6,"Quick! Catch that sandwich!","快！接住那個三明治！"],
   ["put-off","duck",1],
   ["weather","cat",7,"Sunday sounds good. Let me check the weather.","星期天不錯。我來查查天氣。"],
   ["call-off","duck",2],
   ["movie","cat",8,"But tonight's movie is still on, right?","不過今晚的電影還是照常吧？"],
   ["go-ahead","duck",3],
   ["living-room","cat",9,"Great. No rain in the living room!","太好了，客廳不會下雨！"],
   ["drinks","duck",10,"Unless you spill the drinks again.","除非你又把飲料打翻。"],
  ],
  "turn-on":[
   ["midnight","cat",6,"It's midnight! Why is the TV so loud?","都半夜了！電視怎麼這麼大聲？"],
   ["wrong-remote","duck",7,"I turned on the TV by mistake.","我不小心打開了電視。",1],
   ["neighbors","cat",8,"Quick, the neighbors can hear it!","快點，鄰居都聽得到了！"],
   ["quiet","duck",9,"I'll turn down the volume.","我把音量調小。",2],
   ["good-song","cat",10,"It's a good song, though.","不過這首歌真好聽。"],
   ["one-song","duck",11,"One song. Then I'll turn off the TV.","聽一首就好，然後我就關掉電視。",3],
   ["sleep","cat",12,"Can we go back to sleep now?","現在可以回去睡覺了嗎？"],
   ["hide-remote","duck",13,"Sure. And hide the remote.","當然。還有，把遙控器藏好。"],
  ],
  "come-back":[
   ["phone-call","cat",6,"The café just called.","咖啡店剛打電話來。"],
   ["wallet","duck",7,"Did they find your wallet?","他們找到你的錢包了嗎？"],
   ["return-here","cat",8,"Yes! The barista said, 'Can you come back to the café?'","對！店員說：「可以回咖啡店一趟嗎？」",1],
   ["what-now","duck",9,"Lucky you. What now?","真幸運。那現在呢？"],
   ["return-there","cat",10,"I need to go back to the café.","我得回去咖啡店一趟。",2],
   ["brownie","duck",11,"Bring back a brownie!","順便帶個布朗尼回來！",3],
   ["pay","cat",12,"I'll pay with my wallet this time.","這次我會用錢包付錢。"],
   ["dont-forget","duck",13,"Don't forget it again!","別又忘了！"],
  ],
  "get-out":[
   ["where-bag","cat",6,"Where's your suitcase?","你的行李箱呢？"],
   ["taxi-in","duck",7,"I got in a taxi with my suitcase.","我帶著行李箱坐進了計程車。",1],
   ["then","cat",8,"And then?","然後呢？"],
   ["taxi-out","duck",9,"I got out of the taxi without it.","我下了計程車，卻沒帶它下來。",2],
   ["where-now","cat",10,"Oh no. Where are you now?","糟了。你現在在哪裡？"],
   ["bus-on","duck",11,"I got on a bus.","我上了公車。",3],
   ["call-driver","cat",12,"Call the taxi driver!","快打電話給計程車司機！"],
   ["suitcase-ride","duck",13,"I hope my suitcase likes the ride.","希望我的行李箱搭車搭得開心。"],
  ],
  "get-over":[
   ["missed-goal","duck",6,"I can't believe I missed that goal.","真不敢相信那球居然沒踢進。"],
   ["breathe","cat",7,"Take a breath. You're shaking.","先深呼吸。你在發抖。"],
   ["calm-down","duck",1],
   ["victory-dance","cat",8,"Watch our victory dance. Even when we lose.","看我們的勝利舞吧。輸了也照跳。"],
   ["cheer-up","duck",9,"You always cheer me up with that silly dance.","你們那支蠢舞總能把我逗開心。",2],
   ["better","cat",10,"Feel any better?","感覺好一點了嗎？"],
   ["get-over","duck",11,"A little. It takes time to get over a loss.","好一點了。走出輸球的陰影需要時間。",3],
   ["next-week","cat",12,"We'll be here next week, too.","下週我們也會陪著你。"],
  ],
  "run-out-of":[
   ["address","cat",6,"Have you sent the address yet?","你傳地址了嗎？"],
   ["low-power","duck",1],
   ["one-word","cat",7,"You've got time for one more word.","你應該還來得及打一個字。"],
   ["no-power","duck",8,"Oh no! I've run out of power.","糟了！電量用光了。",2],
   ["outlet","cat",9,"Here, there's an outlet behind the chair.","這邊，椅子後面有插座。"],
   ["charge-up","duck",10,"Thanks! I'll charge up my phone.","謝啦！我來幫手機充電。",3],
   ["last-word","cat",11,"What was that last word?","最後那個字是什麼？"],
   ["pizza","duck",12,"Pizza. We're meeting for pizza!","披薩。我們約好去吃披薩啦！"],
  ],
  "work-out":[
   ["desk","cat",6,"Why are you behind the desk?","你怎麼在櫃檯後面？"],
   ["work","duck",1],
   ["gym-shoes","cat",7,"Then why are you carrying gym shoes?","那你怎麼還帶著運動鞋？"],
   ["work-out","duck",2],
   ["charge","cat",8,"Do they still charge you?","他們還跟你收費嗎？"],
   ["discount","duck",9,"Yes. I wish they had a staff discount.","對啊。真希望能有員工折扣。"],
   ["work-it-out","cat",3],
   ["protein-shake","duck",10,"Great. Maybe I can afford those protein shakes.","太好了。說不定這樣就買得起那些蛋白飲了。"],
  ],
  "in-on-at":[
   ["heard-it","duck",6,"Did you hear something?","你有聽到什麼聲音嗎？"],
   ["at-door","cat",1],
   ["bag","duck",7,"What about this bag?","那這個包包呢？"],
   ["on-bag","cat",2],
   ["one-paw","duck",8,"Only one paw? Where's the rest?","只有一隻腳掌？其他部分呢？"],
   ["in-bag","cat",3],
   ["my-bag","duck",9,"Wait. That's MY bag!","等一下。那是我的包包！"],
   ["cat-home","cat",10,"Then I guess you're taking the cat home.","那看來你要帶貓咪回家了。"],
  ],
  "into-vs-out-of":[
   ["snack","cat",6,"What happened to our movie snack?","我們看電影的零食怎麼了？"],
   ["pour","duck",1],
   ["remaining","cat",7,"Great! So how much is left?","太好了！那還剩多少？"],
   ["one","duck",2],
   ["others","cat",8,"One? Where are the others?","一顆？其他的呢？"],
   ["escape","duck",3],
   ["floor","cat",9,"Well, the floor has a snack too.","好吧，地板也有零食吃了。"],
   ["lid","duck",10,"Next time, I'm using a lid!","下次我要用蓋子！"],
  ],
  "over-vs-under":[
   ["home","cat",6,"The dog is home already. Where were you?","狗狗早就到家了。你去哪了？"],
   ["climb","duck",1],
   ["dog-climb","cat",7,"Did he climb up there with you?","牠也跟你爬上去了嗎？"],
   ["crawl","duck",2],
   ["route","cat",8,"Ah, clever dog! What did you do instead?","啊，好聰明的狗！那你後來怎麼走？"],
   ["around","duck",3],
   ["reward","cat",9,"He wins! Maybe he deserves a treat.","牠贏了！也許該給牠點心。"],
   ["one-too","duck",10,"Fine, but I want one too.","好啦，不過我也要一份。"],
  ],
  "behind-vs-in-front-of":[
   ["photo","cat",6,"I love this photo! Wait... where's your face?","我好喜歡這張照片！等等……你的臉呢？"],
   ["behind","duck",1],
   ["moving","cat",7,"Behind you? Then he moved?","在你背後？然後牠動了？"],
   ["beside","duck",2],
   ["pose","cat",8,"That sounds like a perfect pose for both of you.","聽起來是你們兩個的完美合照姿勢。"],
   ["front","duck",3],
   ["close-up","cat",9,"So the dog got the close-up!","結果狗狗拍到特寫啦！"],
   ["profile","duck",10,"Yep. It's his profile picture now.","沒錯，現在是牠的大頭貼了。"],
  ],
  "between":[
   ["missing","cat",6,"Have you seen my little duck friend?","你有看到我的小鴨朋友嗎？"],
   ["among","duck",1],
   ["how-many","cat",7,"Wait, how many cats were right beside him?","等等，牠身邊有幾隻貓？"],
   ["between","duck",2],
   ["pillows","cat",8,"Two fluffy pillows! Did he get out?","兩個毛茸茸的枕頭！牠有出來嗎？"],
   ["next-to","duck",3],
   ["pillow","cat",9,"One more fluffy pillow, then.","那就又多了一個毛茸茸的枕頭。"],
   ["nap","duck",10,"Lucky duck. I wish I could nap like that!","真幸福的小鴨，我也想那樣睡午覺！"],
  ],
  "through":[
   ["delivery","cat",6,"Your lunch is late. Can you see the rider on the map?","你的午餐遲到了。地圖上看得到外送員嗎？"],
   ["tunnel","duck",1],
   ["next","cat",7,"Good, he's out of the tunnel. Where did he go next?","好，出隧道了。接著去哪？"],
   ["across","duck",2],
   ["door","cat",8,"He's almost there! Did he stop at your door?","快到了！他有在你家門口停下嗎？"],
   ["past","duck",3],
   ["call","cat",9,"Oh no. Call him before he reaches the next town!","糟了，快打給他，別讓他跑到下個城鎮！"],
   ["tour","duck",10,"My sandwich is getting a better tour than I am!","我的三明治比我還會觀光！"],
  ],
  "about":[
   ["phone","cat",6,"Why have you been on the phone for so long?","你怎麼講電話講這麼久？"],
   ["estimate","duck",1],
   ["topic-question","cat",7,"Five? What were you talking about?","五分鐘？你們聊什麼啊？"],
   ["topic","duck",2],
   ["hungry","cat",8,"An hour? You must be hungry.","一小時？你一定餓了。"],
   ["break","duck",3],
   ["duration","cat",9,"Great idea. How long this time?","好主意！這次多久？"],
   ["no-stories","duck",10,"Five minutes. And no cat stories!","五分鐘。不准再講貓的故事！"],
  ],
  "before-vs-after":[
   ["frosting","cat",6,"Nice hat! Wait, is that frosting?","好漂亮的帽子！等等，那是奶油嗎？"],
   ["before","duck",1],
   ["cake","cat",7,"And when did the cake come out?","那蛋糕是什麼時候端出來的？"],
   ["after","duck",2],
   ["hat","cat",8,"Oh, so your hat wasn't quite secure.","喔，所以你的帽子沒戴穩。"],
   ["off","duck",3],
   ["slice","cat",9,"Did anyone get a piece without a hat on it?","有沒有人分到沒沾帽子的蛋糕？"],
   ["hat-flavor","duck",10,"Everyone else did. I got the hat-flavored slice!","其他人都有，我拿到的是帽子口味！"],
  ],
  "a-vs-the":[
   ["apron","cat",6,"Why are you wearing an apron?","你怎麼穿著圍裙？"],
   ["make","duck",1],
   ["where","cat",7,"Where did you put it?","你把它放哪了？"],
   ["table","duck",2],
   ["dog","cat",8,"Uh-oh. The dog's licking his nose.","糟糕，狗狗在舔鼻子。"],
   ["left","duck",3],
   ["candle","cat",9,"I see one candle under his paw.","我看到牠腳掌下有根蠟燭。"],
   ["birthday","duck",10,"Happy birthday, Dad. We have candles!","爸，生日快樂。我們還有蠟燭！"],
  ],
  "ed-vs-ing":[
   ["waiting","cat",6,"We've been waiting for ages.","我們等超久了。"],
   ["bored","duck",1],
   ["story","cat",7,"You could tell a story instead.","不然你可以講個故事。"],
   ["boring","duck",2],
   ["sound","cat",8,"Wait. Did he just make that sound?","等等，那聲音是牠發出的嗎？"],
   ["funny","duck",3],
   ["break","cat",9,"Even the parrot wants a break!","連鸚鵡都想休息了！"],
   ["microphone","duck",10,"Let's give him the microphone.","把麥克風交給牠吧。"],
  ],
  "say-vs-tell":[
   ["fed","cat",6,"I fed the fish. Look!","我餵過魚了，你看！"],
   ["say","duck",1],
   ["pizza","cat",7,"But I had pizza for lunch.","可是我午餐吃的是披薩。"],
   ["tell","duck",2],
   ["food","cat",8,"Oh! You meant its own food.","喔！你是說牠自己的食物。"],
   ["mean","duck",3],
   ["bag","cat",9,"I'll get the right bag.","我去拿正確的那包。"],
   ["slice","duck",10,"And I'll order myself another slice.","那我再幫自己點一片披薩。"],
  ],
  "borrow-vs-lend":[
   ["forgot","cat",6,"You forgot your umbrella?","你忘記帶傘了？"],
   ["borrow","duck",1],
   ["lend","cat",2],
   ["share","duck",7,"I'll bring it back tomorrow.","我明天拿回來還你。"],
   ["tomorrow","cat",8,"Morning! Back so soon?","早安！這麼快就回來啦？"],
   ["return","duck",3],
   ["own","cat",9,"Yes. But bring your own umbrella!","好啊，但記得帶自己的傘！"],
   ["deal","duck",10,"Deal. Rain or shine.","說定了，風雨無阻。"],
  ],
  "house-vs-home":[
   ["finish","cat",6,"Did you finish the dog's new place?","狗狗的新家蓋好了嗎？"],
   ["house","duck",1],
   ["walk","cat",7,"What happened after your walk?","散步完發生什麼事？"],
   ["go","duck",2],
   ["sleep","cat",8,"Where does he actually sleep?","那牠到底睡在哪裡？"],
   ["come","duck",3],
   ["mansion","cat",9,"So the mansion is for you?","所以那間豪宅是給你的嗎？"],
   ["door","duck",10,"Apparently. I'd better fit through the door.","看來是喔，但我最好能鑽進門。"],
  ],
  "see-watch-look":[
   ["gone","cat",6,"Another sock is gone!","又少了一隻襪子！"],
   ["look","duck",1],
   ["see","cat",2],
   ["running","duck",7,"Wait, he's running toward Dad.","等等，牠正朝爸爸跑去。"],
   ["pause","cat",8,"Pause it! What's Dad holding?","暫停！爸爸手上拿什麼？"],
   ["watch","duck",3],
   ["paid","cat",9,"He's getting paid for stealing?","牠偷東西還有工錢？"],
   ["treats","duck",10,"I demand half the treats.","我要分一半零食。"],
  ],
  "listen-vs-hear":[
   ["pipes","cat",6,"Do you think the pipes are broken?","你覺得水管壞掉了嗎？"],
   ["hear","duck",1],
   ["whale","cat",7,"Sounds like a whale.","聽起來像一頭鯨魚。"],
   ["listen","duck",2],
   ["text","cat",8,"Should we text the neighbors?","要不要傳訊息給鄰居？"],
   ["hear-from","duck",3],
   ["liked","cat",9,"They liked it?","他們竟然喜歡？"],
   ["fans","duck",10,"Apparently Dad has fans.","看來爸爸有粉絲了。"],
  ],
  "will-vs-going-to":[
   ["ring","cat",6,"Why is there a ring in that sandwich?","那個三明治裡怎麼有戒指？"],
   ["plan","duck",1],
   ["incoming","cat",7,"Wait, something's flying straight at us.","等等，有東西直直朝我們飛來。"],
   ["prediction","duck",2],
   ["stolen","cat",8,"Oh no, there goes the sandwich!","糟糕，三明治被叼走了！"],
   ["offer","duck",3],
   ["safe","cat",9,"It's safe! The ring fell onto the picnic blanket.","沒事了！戒指掉在野餐墊上。"],
   ["ring-box","duck",10,"Next time I'll use a ring box.","下次我還是用戒指盒好了。"],
  ],
  "win-vs-beat":[
   ["match-recap","cat",6,"How was ping-pong with Grandpa?","和阿公打桌球打得怎麼樣？"],
   ["score","duck",1],
   ["go-easy","cat",7,"So you let him score a few points?","所以你有讓他幾球嗎？"],
   ["win","duck",2],
   ["paddle","cat",8,"Eleven to one?! What kind of paddle did he use?","十一比一？！他用什麼球拍啊？"],
   ["beat","duck",3],
   ["magic-pan","cat",9,"Can I borrow that magic pan?","那我可以借那個魔法平底鍋嗎？"],
   ["pancakes","duck",10,"Only if you promise to use it for pancakes.","只要你保證拿來煎鬆餅就好。"],
  ],
  "miss":[
   ["cafe","cat",6,"I waited for you at the café. Did you forget?","我在咖啡廳等了你很久。你忘了嗎？"],
   ["date","duck",1],
   ["calendar","cat",7,"My calendar says last month. Did you save the wrong date?","我的行事曆顯示是上個月。你是不是記錯日期了？"],
   ["miss-date","duck",2],
   ["fix-it","cat",8,"Oh, I was there last month. We can still fix this.","喔，我上個月有去。我們還是可以補救。"],
   ["miss-you","duck",3],
   ["link","cat",9,"Deal. I'll send you the link.","好啊。我傳連結給你。"],
   ["check-month","duck",10,"And this time I'll check the month!","這次我一定會確認月份！"],
  ],
  "right":[
   ["turn","cat",1],
   ["wrong-barn","duck",6,"Yes—wait! That's the wrong barn!","對——等等！是另一間穀倉啦！"],
   ["cornfield","cat",7,"We're stuck in a cornfield. Remember what you said?","我們卡在玉米田了。還記得你剛說什麼嗎？"],
   ["correct","duck",2],
   ["cow","cat",8,"Well, at least the cow knows where we are.","嗯，至少那頭牛知道我們在哪。"],
   ["immediate","duck",3],
   ["way-home","cat",9,"Do you think she knows the way home?","你覺得牠認得回家的路嗎？"],
   ["map","duck",10,"Only if she has a map.","除非牠有地圖。"],
  ],
  "fine":[
   ["ticket","cat",6,"Why is there a piece of paper on your windshield?","你擋風玻璃上怎麼有張單子？"],
   ["free","duck",1],
   ["receipt","cat",7,"So that's not a parking receipt?","所以那不是停車收據喔？"],
   ["fine","duck",2],
   ["okay","cat",8,"Oh no. Are you okay?","天啊，你還好嗎？"],
   ["im-fine","duck",3],
   ["coffee","cat",9,"I'll buy you a coffee.","我請你喝杯咖啡。"],
   ["free-coffee","duck",10,"Make it a free one, please.","拜託，讓我免費喝一杯吧。"],
  ],
  "light":[
   ["gift","cat",6,"Here's your birthday present. Guess what's inside!","這是你的生日禮物。猜猜裡面有什麼！"],
   ["weight","duck",1],
   ["dark-room","cat",7,"Open it and turn off the room lights.","打開它，再把房間的燈關掉。"],
   ["lamp","duck",2],
   ["button","cat",8,"Now press the button.","現在按下按鈕。"],
   ["cool","duck",3],
   ["night-sky","cat",9,"You can have a night sky even when it's cloudy.","這樣就算陰天，你也有一片星空。"],
   ["keep-it","duck",10,"I'm keeping this up after my birthday!","生日過了我也要繼續用它！"],
  ],
  "wake-up":[
   ["late","cat",8,"Why are you still in your pajamas? You're late!","你怎麼還穿著睡衣？你遲到了！"],
   ["wake-up","duck",1],
   ["stand-up","cat",9,"Then why didn't you stand up?","那你為什麼不爬起來？"],
   ["stay-in-bed","duck",2],
   ["long-video","cat",10,"That's one very long video.","那支影片還真長。"],
   ["get-up","duck",3],
   ["bus","cat",11,"And your bus left at six fifty!","而且你的公車六點五十就開走了！"],
   ["phone","duck",12,"Tomorrow my phone sleeps outside the bedroom.","明天我的手機要睡在房間外。"],
  ],
 };
 const turns=sceneTurns[row.id];
 if(turns){
  const quizTurns:DialogueTurn[]=[["quiz","duck",4],["repeat","duck",1+row.answer],["recap","duck",5]];
  const takeQuiz=row.id==="take"?takeChoiceLesson(locale):null;
  const earlyQuizTurns:DialogueTurn[]=row.id==="wake-up"?[
   ["quiz-wake","duck",6,"My eyes just opened. What did I do?","眼睛剛睜開，發生了哪個動作？"],
   ["quiz-bed","duck",7,"One more video under the blanket. What do I do next?","還窩在被子裡滑手機，我繼續做什麼？"]
  ]:[];
  return [...turns,...earlyQuizTurns,...quizTurns].map(([id,speaker,slot,authoredEn,authoredZh,exampleSlot])=>{
   const example=slot>=1&&slot<=3?row.examples[slot-1]:exampleSlot?row.examples[exampleSlot-1]:undefined;
   const en=takeQuiz&&id==="quiz"?takeQuiz.question:authoredEn??(slot===4?row.question:slot===5?row.recap:example?.[1]??"");
   const translation=authoredZh??(slot===4?row.questionZh:slot===5?row.recapZh:example?.[2]??"");
   const cue:ShowSceneBeat["cue"]=id.startsWith("quiz")?"answer":id==="repeat"?"repeat":id==="recap"?"recap":"teach";
   const pauseMs=cue==="answer"?10000:cue==="repeat"?3500:500;
   const cardText=cue==="recap"?row.examples.map(item=>item[0]).join(" / "):example?.[0]??"";
   const duckAction:DuckAction=cue==="answer"?"think":cue==="recap"?"celebrate":speaker==="cat"?"idle":example?"point":/[!?]$/.test(en)?"surprised":"talk";
   return {id:row.id+"-scene-"+id,speaker,subtitleEn:en,subtitleZh:takeQuiz&&id==="quiz"?takeQuiz.translation:lines?.[slot]??(zh?translation:""),
    actLabel:speaker==="cat"?(zh?"小貓":"Cat"):(zh?"小鴨老師":"Duck tutor"),speechText:en,speechLang:"en",cue,
    cardText,duckAction,pose:"card_focus",prop:"card",pauseMs,holdMs:Math.max(2200,en.split(/\s+/).length*440)+pauseMs,
    ...(cue==="answer"?{answerChoices:takeQuiz&&id==="quiz"?takeQuiz.choices:row.examples.map(([label],i)=>({label,correct:i===(id==="quiz-wake"?0:id==="quiz-bed"?1:row.answer)}))}:{})};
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
