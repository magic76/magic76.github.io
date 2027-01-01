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
