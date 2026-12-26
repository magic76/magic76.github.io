import type {DuckAction} from "./PictureEnglishDuckBuddy";
import type {PictureEnglishLesson} from "./pictureEnglishTypes";

export type TheaterPropKind="box"|"coffee"|"book"|"key"|"card";
export type TheaterPoseId=
  |"in_box"|"on_box"|"at_box"|"behind_box"|"in_front_box"|"over_box"|"under_box"|"between_boxes"|"into_box"|"out_of_box"
  |"hold_prop"|"pick_prop"|"give_prop"|"bring_prop"|"take_prop"|"find_prop"|"drop_prop"
  |"card_focus"|"card_ok"|"card_warn";

export interface TheaterBeat{
  id:string;
  label:string;
  pose:TheaterPoseId;
  duckAction:DuckAction;
  fx?:"none"|"star"|"question"|"aha"|"steam";
  cardText?:string;
  caption?:string;
}

export interface TheaterScene{
  prop:TheaterPropKind;
  titleZh:string;
  titleEn:string;
  beats:TheaterBeat[];
}

const BOX_SCENES:Record<string,TheaterScene>={
  "in-on-at":{
    prop:"box",
    titleZh:"小鴨紙箱劇場：in / on / at",
    titleEn:"Duck Box Theater: in / on / at",
    beats:[
      {id:"in",label:"in the box",pose:"in_box",duckAction:"idle",fx:"aha",caption:"在箱子裡面（被包住）"},
      {id:"on",label:"on the box",pose:"on_box",duckAction:"celebrate",fx:"star",caption:"踩在箱子表面上"},
      {id:"at",label:"at the box",pose:"at_box",duckAction:"point",fx:"none",caption:"就在箱子這個定點旁"}
    ]
  },
  "into-vs-out-of":{
    prop:"box",
    titleZh:"小鴨紙箱劇場：into vs out of",
    titleEn:"Duck Box Theater: into vs out of",
    beats:[
      {id:"into",label:"into the box",pose:"into_box",duckAction:"walk",fx:"aha",caption:"由外往內跳進箱子"},
      {id:"out",label:"out of the box",pose:"out_of_box",duckAction:"celebrate",fx:"star",caption:"從箱子裡面出來"}
    ]
  },
  "over-vs-under":{
    prop:"box",
    titleZh:"小鴨紙箱劇場：over vs under",
    titleEn:"Duck Box Theater: over vs under",
    beats:[
      {id:"over",label:"over the box",pose:"over_box",duckAction:"celebrate",fx:"star",caption:"從上方越過箱子"},
      {id:"under",label:"under the box",pose:"under_box",duckAction:"think",fx:"question",caption:"躲在箱子下方"}
    ]
  },
  "behind-vs-in-front-of":{
    prop:"box",
    titleZh:"小鴨紙箱劇場：behind vs in front of",
    titleEn:"Duck Box Theater: behind vs in front of",
    beats:[
      {id:"behind",label:"behind the box",pose:"behind_box",duckAction:"blink",fx:"question",caption:"藏在箱子後面探頭"},
      {id:"front",label:"in front of the box",pose:"in_front_box",duckAction:"point",fx:"aha",caption:"站在箱子正前方"}
    ]
  },
  "between":{
    prop:"box",
    titleZh:"小鴨紙箱劇場：between",
    titleEn:"Duck Box Theater: between",
    beats:[
      {id:"between",label:"between two boxes",pose:"between_boxes",duckAction:"idle",fx:"aha",caption:"夾在兩個箱子正中間"},
      {id:"at",label:"beside a box",pose:"at_box",duckAction:"point",fx:"none",caption:"站在單一箱子旁邊"}
    ]
  },
  "through":{
    prop:"box",
    titleZh:"小鴨紙箱劇場：through",
    titleEn:"Duck Box Theater: through",
    beats:[
      {id:"in",label:"go through",pose:"into_box",duckAction:"walk",fx:"none",caption:"穿進空間內部"},
      {id:"out",label:"come out",pose:"out_of_box",duckAction:"celebrate",fx:"star",caption:"穿出來完成路徑"}
    ]
  },
  "come-in":{
    prop:"box",
    titleZh:"小鴨紙箱劇場：come in",
    titleEn:"Duck Box Theater: come in",
    beats:[
      {id:"at",label:"outside",pose:"at_box",duckAction:"blink",fx:"none",caption:"在外面觀望"},
      {id:"in",label:"come in!",pose:"in_box",duckAction:"celebrate",fx:"aha",caption:"進來裡面！"}
    ]
  },
  "get-out":{
    prop:"box",
    titleZh:"小鴨紙箱劇場：get out",
    titleEn:"Duck Box Theater: get out",
    beats:[
      {id:"in",label:"stuck inside",pose:"in_box",duckAction:"think",fx:"question",caption:"待在裡面"},
      {id:"out",label:"get out!",pose:"out_of_box",duckAction:"celebrate",fx:"star",caption:"跳出來！"}
    ]
  },
  "go-out":{
    prop:"box",
    titleZh:"小鴨紙箱劇場：go out",
    titleEn:"Duck Box Theater: go out",
    beats:[
      {id:"in",label:"stay in",pose:"in_box",duckAction:"sleep",fx:"none",caption:"窩在裡面不想動"},
      {id:"out",label:"go out",pose:"out_of_box",duckAction:"walk",fx:"star",caption:"出門透透氣"}
    ]
  },
  "get-over":{
    prop:"box",
    titleZh:"小鴨紙箱劇場：get over",
    titleEn:"Duck Box Theater: get over",
    beats:[
      {id:"stuck",label:"stuck behind",pose:"behind_box",duckAction:"think",fx:"question",caption:"卡在障礙前面"},
      {id:"over",label:"get over it!",pose:"over_box",duckAction:"celebrate",fx:"star",caption:"跨過去、走出來！"}
    ]
  }
};

const ITEM_SCENES:Record<string,TheaterScene>={
  "get":{
    prop:"coffee",
    titleZh:"小鴨道具劇場：get a coffee",
    titleEn:"Duck Prop Theater: get a coffee",
    beats:[
      {id:"want",label:"get a coffee",pose:"pick_prop",duckAction:"walk",fx:"steam",caption:"伸手把咖啡拿到手"},
      {id:"got",label:"got it!",pose:"hold_prop",duckAction:"celebrate",fx:"star",caption:"順利到手！"}
    ]
  },
  "calm-down":{
    prop:"coffee",
    titleZh:"小鴨道具劇場：calm down",
    titleEn:"Duck Prop Theater: calm down",
    beats:[
      {id:"tense",label:"stressed!",pose:"drop_prop",duckAction:"aha",fx:"question",caption:"慌張緊張的時候…"},
      {id:"calm",label:"calm down",pose:"hold_prop",duckAction:"idle",fx:"steam",caption:"捧杯熱咖啡冷靜一下"}
    ]
  },
  "take":{
    prop:"book",
    titleZh:"小鴨道具劇場：take the book",
    titleEn:"Duck Prop Theater: take the book",
    beats:[
      {id:"pick",label:"take it",pose:"pick_prop",duckAction:"point",fx:"aha",caption:"主動拿起這本書"},
      {id:"carry",label:"take away →",pose:"take_prop",duckAction:"walk",fx:"star",caption:"帶離現場"}
    ]
  },
  "bring":{
    prop:"book",
    titleZh:"小鴨道具劇場：bring it here",
    titleEn:"Duck Prop Theater: bring it here",
    beats:[
      {id:"bring",label:"bring here ←",pose:"bring_prop",duckAction:"walk",fx:"star",caption:"朝說話者方向帶過來"},
      {id:"hold",label:"here you go",pose:"give_prop",duckAction:"celebrate",fx:"aha",caption:"送到眼前！"}
    ]
  },
  "bring-vs-take":{
    prop:"book",
    titleZh:"小鴨道具劇場：bring vs take",
    titleEn:"Duck Prop Theater: bring vs take",
    beats:[
      {id:"bring",label:"bring here ←",pose:"bring_prop",duckAction:"walk",fx:"aha",caption:"往『這裡』帶過來"},
      {id:"take",label:"take there →",pose:"take_prop",duckAction:"walk",fx:"star",caption:"往『那裡』帶過去"}
    ]
  },
  "give":{
    prop:"book",
    titleZh:"小鴨道具劇場：give",
    titleEn:"Duck Prop Theater: give",
    beats:[
      {id:"hold",label:"have it",pose:"hold_prop",duckAction:"idle",fx:"none",caption:"拿在自己手上"},
      {id:"give",label:"give it to you",pose:"give_prop",duckAction:"point",fx:"star",caption:"遞給對方！"}
    ]
  },
  "pick-up":{
    prop:"key",
    titleZh:"小鴨道具劇場：pick up",
    titleEn:"Duck Prop Theater: pick up",
    beats:[
      {id:"ground",label:"keys on desk",pose:"drop_prop",duckAction:"point",fx:"none",caption:"鑰匙掉在桌上"},
      {id:"up",label:"pick them up ✓",pose:"pick_prop",duckAction:"celebrate",fx:"star",caption:"撿起來！（代名詞夾中間）"}
    ]
  },
  "find":{
    prop:"key",
    titleZh:"小鴨道具劇場：find",
    titleEn:"Duck Prop Theater: find",
    beats:[
      {id:"search",label:"where is it?",pose:"drop_prop",duckAction:"think",fx:"question",caption:"找鑰匙找半天…"},
      {id:"found",label:"found it!",pose:"find_prop",duckAction:"aha",fx:"star",caption:"找到了！"}
    ]
  },
  "look-for":{
    prop:"key",
    titleZh:"小鴨道具劇場：look for",
    titleEn:"Duck Prop Theater: look for",
    beats:[
      {id:"look",label:"look for keys",pose:"drop_prop",duckAction:"think",fx:"question",caption:"正在尋找的過程"},
      {id:"found",label:"found them!",pose:"find_prop",duckAction:"celebrate",fx:"star",caption:"終於找到結果"}
    ]
  },
  "find-out":{
    prop:"key",
    titleZh:"小鴨道具劇場：find out",
    titleEn:"Duck Prop Theater: find out",
    beats:[
      {id:"clue",label:"investigate…",pose:"drop_prop",duckAction:"think",fx:"question",caption:"一步步查線索"},
      {id:"aha",label:"find out!",pose:"find_prop",duckAction:"aha",fx:"aha",caption:"真相大白！"}
    ]
  },
  "hold":{
    prop:"coffee",
    titleZh:"小鴨道具劇場：hold",
    titleEn:"Duck Prop Theater: hold",
    beats:[
      {id:"hold",label:"hold my coffee",pose:"hold_prop",duckAction:"idle",fx:"steam",caption:"穩穩拿著不放"},
      {id:"give",label:"pass it back",pose:"give_prop",duckAction:"point",fx:"none",caption:"交還給對方"}
    ]
  }
};

export function resolveDuckTheaterScene(lesson:PictureEnglishLesson):TheaterScene{
  if(BOX_SCENES[lesson.id])return BOX_SCENES[lesson.id];
  if(ITEM_SCENES[lesson.id])return ITEM_SCENES[lesson.id];

  // Fallback for all remaining lessons: Dynamic Word-Order / Contrast Card Stage (0 KiB extra images!)
  const beats:TheaterBeat[]=lesson.blocks.slice(0,2).map((blk,i)=>({
    id:`blk-${i}`,
    label:blk.text,
    pose:"card_focus" as const,
    duckAction:(i===0?"point":"aha") as DuckAction,
    fx:i===0?"aha":"star",
    cardText:blk.text,
    caption:blk.cue
  }));

  if(lesson.incorrect){
    beats.push({
      id:"contrast-ok",
      label:`✓ ${lesson.correct.slice(0,22)}${lesson.correct.length>22?"…":""}`,
      pose:"card_ok",
      duckAction:"celebrate",
      fx:"star",
      cardText:`✓ ${lesson.correct}`,
      caption:lesson.tip
    });
  }

  return {
    prop:"card",
    titleZh:`小鴨單字卡劇場：${lesson.word}`,
    titleEn:`Duck Card Theater: ${lesson.word}`,
    beats
  };
}
