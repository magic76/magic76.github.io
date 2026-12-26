import type {DuckAction} from "../components/KooloDuckBuddy";
import type {EnglishScenario} from "./englishScenarios";
import type {CourseLesson} from "./courseTypes";

export type SceneBackdrop="cafe"|"travel"|"daily"|"office";
export type ScenarioPropKey="box"|"coffee"|"book"|"key"|"chalkboard"|"pointer"|"apple"|"star"|"suitcase"|"passport"|"laptop"|"menu_board";

export interface ScenarioStageTheme{
  backdrop:SceneBackdrop;
  centerProp:ScenarioPropKey;
  accentProp?:ScenarioPropKey;
  wallTop:string;
  wallBottom:string;
  floorTop:string;
  floorBottom:string;
  accentColor:string;
  tagEn:string;
  tagZh:string;
}

export function resolveScenarioStageTheme(scenario:EnglishScenario):ScenarioStageTheme{
  const {slug,track}=scenario;
  if(slug==="cafe-order"||slug==="restaurant-booking"){
    return {
      backdrop:"cafe",
      centerProp:"coffee",
      accentProp:"menu_board",
      wallTop:"#fdf7ec",
      wallBottom:"#f2e2c8",
      floorTop:"#d9b487",
      floorBottom:"#c09665",
      accentColor:"#9c5236",
      tagEn:slug==="cafe-order"?"CAFÉ COUNTER":"DINING TABLE",
      tagZh:slug==="cafe-order"?"咖啡廳吧台":"餐廳座位"
    };
  }
  if(track==="travel"){
    const centerProp:ScenarioPropKey=
      slug==="airport-check-in"||slug==="train-tickets"?"passport":
      slug==="lost-suitcase"||slug==="hotel-check-in"||slug==="hotel-checkout"?"suitcase":
      slug==="shopping-clothes"?"box":
      slug==="asking-directions"?"pointer":"book";
    const accentProp:ScenarioPropKey=
      centerProp==="passport"?"suitcase":
      slug==="hotel-check-in"||slug==="hotel-checkout"?"key":
      centerProp==="suitcase"?"passport":"book";
    return {
      backdrop:"travel",
      centerProp,
      accentProp,
      wallTop:"#f4f9fc",
      wallBottom:"#e1eef5",
      floorTop:"#d6c5ad",
      floorBottom:"#bfa98e",
      accentColor:"#3a6f8f",
      tagEn:"TRAVEL SCENE",
      tagZh:"旅途實境"
    };
  }
  if(track==="business"){
    const centerProp:ScenarioPropKey=
      slug==="product-demo"||slug==="meeting-feedback"?"chalkboard":
      slug==="online-meeting"||slug==="project-update"||slug==="remote-onboarding"||slug==="support-followup"||slug==="deadline-discussion"||slug==="invoice-correction"?"laptop":
      "book";
    const accentProp:ScenarioPropKey=
      centerProp==="chalkboard"?"laptop":"coffee";
    return {
      backdrop:"office",
      centerProp,
      accentProp,
      wallTop:"#f6faf6",
      wallBottom:"#e5efe6",
      floorTop:"#d8c4a6",
      floorBottom:"#c1a886",
      accentColor:"#3e6b57",
      tagEn:"WORKPLACE",
      tagZh:"職場溝通"
    };
  }
  const dailyProp:ScenarioPropKey=
    slug==="parcel-delivery"?"box":
    slug==="grocery-shopping"?"apple":
    slug==="weekend-plans"||slug==="rescheduling"?"coffee":
    slug==="apartment-maintenance"?"key":
    slug==="fitness-class"?"star":"book";
  return {
    backdrop:"daily",
    centerProp:dailyProp,
    accentProp:dailyProp==="apple"?"book":"apple",
    wallTop:"#fdf9ef",
    wallBottom:"#f3e7d1",
    floorTop:"#e0c49a",
    floorBottom:"#cca778",
    accentColor:"#8e2a63",
    tagEn:"EVERYDAY LIFE",
    tagZh:"日常生活"
  };
}

export function resolveLineReactions(lineText:string,speaker:0|1,lineIndex:number,totalLines:number):{
  duckAction:DuckAction;
  catFrame:0|1|2|3|4|5;
  sfx:"hop"|"aha"|"ding"|"hmm"|"dance"|"whoa"|null;
  fx:"none"|"question"|"aha"|"star";
}{
  const lower=lineText.toLowerCase();
  const isQuestion=lineText.includes("?");
  const isFinal=lineIndex===totalLines-1;
  const isGreeting=lineIndex===0&&/hello|excuse me|hi|good|are you free|what time/.test(lower);
  const isShock=/did not arrive|leaking|loud music|wrong company|blocker|missed the delivery/.test(lower);
  const isConcern=/sorry|can't|problem|reschedule|bother|more days/.test(lower);
  const isPositive=/great|perfect|thanks|thank you|wonderful|sounds good|of course|certainly|absolutely|welcome/.test(lower);

  if(speaker===0){
    // Duck speaks, Cat listens & reacts!
    const duckAction:DuckAction=isFinal?"dance":isShock?"surprised":isConcern?"shrug":isGreeting?"wave":isPositive?"aha":isQuestion?"point":"talk";
    const catFrame:0|1|2|3|4|5=isFinal?4:isShock||isConcern?2:isQuestion?2:isPositive?3:0;
    const sfx=isFinal?"dance":isShock?"whoa":isConcern?"hmm":isPositive?"aha":"hop";
    const fx=isFinal?"star":isShock||isConcern||isQuestion?"question":isPositive?"aha":"none";
    return {duckAction,catFrame,sfx,fx};
  }
  // Cat speaks, Duck listens & reacts!
  const duckAction:DuckAction=isFinal?"dance":isShock?"surprised":isConcern?"shrug":isPositive?"aha":isQuestion?"blink":"idle";
  const catFrame:0|1|2|3|4|5=isFinal?4:isShock||isConcern?2:isPositive?4:3;
  const sfx=isFinal?"dance":isShock?"whoa":isConcern?"hmm":isPositive?"aha":"hop";
  const fx=isFinal?"star":isShock||isConcern?"question":isPositive?"aha":"none";
  return {duckAction,catFrame,sfx,fx};
}

export type ScenarioActingStyle="counter"|"handoff_to_cat"|"problem"|"meeting"|"outing";

export interface LineChoreography{
  style:ScenarioActingStyle;
  duckX:number;
  catX:number;
  duckFacing:1|-1;
  duckActionOverride?:DuckAction;
  propX:number;
  propY:number;
  propScale:number;
  propVisible:boolean;
  camZoom:number;
  camFocusX:number;
  emotiveFx:"none"|"question"|"aha"|"star"|"sweat"|"music";
  stageCueZh:string;
  stageCueEn:string;
}

export function resolveScenarioActingStyle(scenario:EnglishScenario):ScenarioActingStyle{
  const {slug,track}=scenario;
  if(slug==="airport-check-in"||slug==="library-renewal"||slug==="hotel-checkout"||slug==="parcel-delivery")return "handoff_to_cat";
  if(slug==="lost-suitcase"||slug==="apartment-maintenance"||slug==="neighbor-noise"||slug==="rescheduling"||slug==="support-followup"||slug==="deadline-discussion"||slug==="invoice-correction"||slug==="project-update")return "problem";
  if(track==="business"||slug==="school-open-day")return "meeting";
  if(slug==="asking-directions"||slug==="weekend-plans"||slug==="grocery-shopping"||slug==="fitness-class")return "outing";
  return "counter";
}

export function resolveLineChoreography(scenario:EnglishScenario,lineIndex:number):LineChoreography{
  const style=resolveScenarioActingStyle(scenario);
  const idx=Math.max(0,Math.min(5,lineIndex));

  if(style==="counter"){
    // Classic shop/café/hotel counter: Duck walks up & waves -> asks -> Cat prepares prop -> slides across counter -> Duck receives -> happy dance/wave send-off!
    const beats:Omit<LineChoreography,"style">[]=[
      {duckX:0.24,catX:0.76,duckFacing:1,duckActionOverride:"wave",propX:0.66,propY:0.78,propScale:0.72,propVisible:false,camZoom:1.0,camFocusX:0.46,emotiveFx:"none",stageCueZh:"招手走近櫃檯",stageCueEn:"Waving at counter"},
      {duckX:0.32,catX:0.72,duckFacing:1,propX:0.64,propY:0.78,propScale:0.86,propVisible:true,camZoom:1.03,camFocusX:0.56,emotiveFx:"question",stageCueZh:"親切詢問",stageCueEn:"Taking the request"},
      {duckX:0.36,catX:0.72,duckFacing:1,duckActionOverride:"point",propX:0.60,propY:0.78,propScale:0.94,propVisible:true,camZoom:1.05,camFocusX:0.48,emotiveFx:"none",stageCueZh:"挑選細節",stageCueEn:"Picking preferences"},
      {duckX:0.36,catX:0.66,duckFacing:1,propX:0.50,propY:0.78,propScale:1.04,propVisible:true,camZoom:1.07,camFocusX:0.52,emotiveFx:"aha",stageCueZh:"遞出物品",stageCueEn:"Sliding across counter"},
      {duckX:0.40,catX:0.70,duckFacing:1,duckActionOverride:"aha",propX:0.42,propY:0.79,propScale:1.0,propVisible:true,camZoom:1.05,camFocusX:0.44,emotiveFx:"music",stageCueZh:"開心收下",stageCueEn:"Receiving happily"},
      {duckX:0.32,catX:0.74,duckFacing:1,duckActionOverride:"dance",propX:0.44,propY:0.81,propScale:0.96,propVisible:true,camZoom:1.03,camFocusX:0.50,emotiveFx:"star",stageCueZh:"開心跳謝幕舞",stageCueEn:"Victory dance!"}
    ];
    return {style,...beats[idx]};
  }

  if(style==="handoff_to_cat"){
    // Duck brings passport/book/key -> hands to Cat -> Cat checks -> hands back -> Duck waves/dances happy!
    const beats:Omit<LineChoreography,"style">[]=[
      {duckX:0.24,catX:0.76,duckFacing:1,duckActionOverride:"wave",propX:0.34,propY:0.80,propScale:0.9,propVisible:true,camZoom:1.0,camFocusX:0.42,emotiveFx:"none",stageCueZh:"招手前來辦理",stageCueEn:"Arriving with item"},
      {duckX:0.30,catX:0.70,duckFacing:1,propX:0.38,propY:0.80,propScale:0.94,propVisible:true,camZoom:1.04,camFocusX:0.54,emotiveFx:"question",stageCueZh:"請出示確認",stageCueEn:"Requesting check"},
      {duckX:0.38,catX:0.68,duckFacing:1,duckActionOverride:"point",propX:0.54,propY:0.78,propScale:1.04,propVisible:true,camZoom:1.07,camFocusX:0.52,emotiveFx:"aha",stageCueZh:"遞交給對方",stageCueEn:"Handing over"},
      {duckX:0.34,catX:0.66,duckFacing:1,propX:0.60,propY:0.78,propScale:0.98,propVisible:true,camZoom:1.05,camFocusX:0.56,emotiveFx:"none",stageCueZh:"核對辦理中",stageCueEn:"Checking details"},
      {duckX:0.38,catX:0.70,duckFacing:1,duckActionOverride:"aha",propX:0.44,propY:0.79,propScale:1.0,propVisible:true,camZoom:1.04,camFocusX:0.46,emotiveFx:"music",stageCueZh:"領回確認",stageCueEn:"All confirmed"},
      {duckX:0.30,catX:0.74,duckFacing:1,duckActionOverride:"dance",propX:0.42,propY:0.81,propScale:0.94,propVisible:true,camZoom:1.02,camFocusX:0.50,emotiveFx:"star",stageCueZh:"順利完成跳舞",stageCueEn:"Ready to go!"}
    ];
    return {style,...beats[idx]};
  }

  if(style==="problem"){
    // Surprised entrance -> explain issue with shrug -> close-up tension -> Cat solves it -> Duck relieved -> victory dance!
    const beats:Omit<LineChoreography,"style">[]=[
      {duckX:0.22,catX:0.76,duckFacing:1,duckActionOverride:"surprised",propX:0.48,propY:0.83,propScale:0.92,propVisible:true,camZoom:1.02,camFocusX:0.40,emotiveFx:"sweat",stageCueZh:"驚訝求助",stageCueEn:"Startled & explaining"},
      {duckX:0.28,catX:0.68,duckFacing:1,propX:0.50,propY:0.83,propScale:0.96,propVisible:true,camZoom:1.05,camFocusX:0.56,emotiveFx:"question",stageCueZh:"傾聽關心",stageCueEn:"Listening closely"},
      {duckX:0.36,catX:0.68,duckFacing:1,duckActionOverride:"shrug",propX:0.46,propY:0.82,propScale:1.04,propVisible:true,camZoom:1.08,camFocusX:0.46,emotiveFx:"sweat",stageCueZh:"攤手說明狀況",stageCueEn:"Shrugging at the issue"},
      {duckX:0.34,catX:0.64,duckFacing:1,propX:0.54,propY:0.81,propScale:1.02,propVisible:true,camZoom:1.07,camFocusX:0.54,emotiveFx:"aha",stageCueZh:"提出解法！",stageCueEn:"Offering a solution!"},
      {duckX:0.38,catX:0.68,duckFacing:1,duckActionOverride:"aha",propX:0.48,propY:0.82,propScale:0.98,propVisible:true,camZoom:1.04,camFocusX:0.48,emotiveFx:"music",stageCueZh:"鬆了一口氣",stageCueEn:"Relieved & grateful"},
      {duckX:0.34,catX:0.68,duckFacing:1,duckActionOverride:"dance",propX:0.50,propY:0.83,propScale:0.96,propVisible:true,camZoom:1.02,camFocusX:0.50,emotiveFx:"star",stageCueZh:"圓滿解決跳舞",stageCueEn:"Solved — dance!"}
    ];
    return {style,...beats[idx]};
  }

  if(style==="meeting"){
    // Workplace / demo / interview: Duck waves -> Q&A -> writes/presents -> agreement -> dance/wave!
    const beats:Omit<LineChoreography,"style">[]=[
      {duckX:0.26,catX:0.74,duckFacing:1,duckActionOverride:"wave",propX:0.50,propY:0.82,propScale:0.94,propVisible:true,camZoom:1.0,camFocusX:0.46,emotiveFx:"none",stageCueZh:"揮手開場",stageCueEn:"Opening the topic"},
      {duckX:0.28,catX:0.70,duckFacing:1,propX:0.52,propY:0.82,propScale:0.96,propVisible:true,camZoom:1.04,camFocusX:0.56,emotiveFx:"question",stageCueZh:"互動提問",stageCueEn:"Checking in"},
      {duckX:0.36,catX:0.72,duckFacing:1,duckActionOverride:"write",propX:0.50,propY:0.81,propScale:1.04,propVisible:true,camZoom:1.07,camFocusX:0.48,emotiveFx:"aha",stageCueZh:"重點說明",stageCueEn:"Presenting key points"},
      {duckX:0.34,catX:0.66,duckFacing:1,propX:0.54,propY:0.81,propScale:1.0,propVisible:true,camZoom:1.06,camFocusX:0.54,emotiveFx:"none",stageCueZh:"討論共識",stageCueEn:"Aligning together"},
      {duckX:0.38,catX:0.70,duckFacing:1,duckActionOverride:"point",propX:0.48,propY:0.82,propScale:0.98,propVisible:true,camZoom:1.04,camFocusX:0.48,emotiveFx:"music",stageCueZh:"確認下一步",stageCueEn:"Confirming next step"},
      {duckX:0.32,catX:0.70,duckFacing:1,duckActionOverride:"dance",propX:0.50,propY:0.82,propScale:0.96,propVisible:true,camZoom:1.02,camFocusX:0.50,emotiveFx:"star",stageCueZh:"達成共識慶祝",stageCueEn:"Great teamwork!"}
    ];
    return {style,...beats[idx]};
  }

  // Outing / Directions / Daily chat
  const beats:Omit<LineChoreography,"style">[]=[
    {duckX:0.22,catX:0.76,duckFacing:1,duckActionOverride:"wave",propX:0.52,propY:0.84,propScale:0.86,propVisible:false,camZoom:1.0,camFocusX:0.44,emotiveFx:"question",stageCueZh:"揮手上前搭話",stageCueEn:"Waving hello"},
    {duckX:0.30,catX:0.70,duckFacing:1,propX:0.56,propY:0.83,propScale:0.96,propVisible:true,camZoom:1.04,camFocusX:0.56,emotiveFx:"aha",stageCueZh:"熱情回應",stageCueEn:"Pointing the way"},
    {duckX:0.36,catX:0.70,duckFacing:1,duckActionOverride:"shrug",propX:0.50,propY:0.82,propScale:1.02,propVisible:true,camZoom:1.06,camFocusX:0.48,emotiveFx:"music",stageCueZh:"熱烈討論",stageCueEn:"Excited chat"},
    {duckX:0.34,catX:0.66,duckFacing:1,propX:0.48,propY:0.82,propScale:1.04,propVisible:true,camZoom:1.06,camFocusX:0.52,emotiveFx:"aha",stageCueZh:"拍板決定",stageCueEn:"Making a plan"},
    {duckX:0.40,catX:0.68,duckFacing:1,duckActionOverride:"aha",propX:0.44,propY:0.83,propScale:1.0,propVisible:true,camZoom:1.04,camFocusX:0.48,emotiveFx:"music",stageCueZh:"開心約定",stageCueEn:"Sounds great!"},
    {duckX:0.34,catX:0.72,duckFacing:1,duckActionOverride:"dance",propX:0.50,propY:0.83,propScale:0.96,propVisible:true,camZoom:1.02,camFocusX:0.50,emotiveFx:"star",stageCueZh:"開心跳舞道別",stageCueEn:"See you there!"}
  ];
  return {style,...beats[idx]};
}

function mapCourseSceneSlug(lesson:CourseLesson):string{
  const hint=`${lesson.scene} ${lesson.titleEn}`.toLowerCase();
  if(/cafe|coffee|drink|restaurant|food|menu|order/.test(hint))return "cafe-order";
  if(/airport|flight|boarding|passport|customs/.test(hint))return "airport-check-in";
  if(/hotel|check.?in|room|stay/.test(hint))return "hotel-check-in";
  if(/luggage|suitcase|lost|bag/.test(hint))return "lost-suitcase";
  if(/direction|map|train|transit|subway|taxi/.test(hint))return "asking-directions";
  if(/shop|cloth|size|buy|return|refund/.test(hint))return "shopping-clothes";
  if(/meeting|standup|zoom|call|presentation|demo/.test(hint))return "online-meeting";
  if(/interview|job|career/.test(hint))return "job-interview";
  if(/project|deadline|status|update|blocker/.test(hint))return "project-update";
  if(/grocery|market|supermarket/.test(hint))return "grocery-shopping";
  if(lesson.trackId==="business")return "online-meeting";
  if(lesson.trackId==="travel")return "airport-check-in";
  return "weekend-plans";
}

/** Adapt a roleplay CourseLesson's warmup phrases into a Duck & Cat warmup theater script (NT$0, zero duplication). */
export function courseLessonToWarmupScenario(lesson:CourseLesson):EnglishScenario{
  const track:EnglishScenario["track"]=lesson.trackId==="travel"||lesson.trackId==="business"?lesson.trackId:"daily";
  const slug=mapCourseSceneSlug(lesson);
  const warmups=lesson.warmupPhrases||[];
  const lines:EnglishScenario["lines"]=[];
  warmups.slice(0,5).forEach((phrase,index)=>{
    const speaker:(0|1)=(index%2===0?0:1);
    lines.push([speaker,phrase.en,phrase.zh||phrase.note||lesson.titleZh]);
  });
  if(!lines.length){
    lines.push([0,lesson.titleEn,lesson.titleZh]);
  }
  lines.push([
    lines.length%2===0?0:1,
    "Nice warmup! Now you're ready to practice with your AI teacher!",
    "暖身完成！現在就能跟 AI 老師實戰開口練囉！"
  ]);
  return {
    slug,
    track,
    level:lesson.level==="A1"||lesson.level==="A2"||lesson.level==="B1"?lesson.level:"A2",
    titleZh:lesson.titleZh,
    titleEn:lesson.titleEn,
    roles:["Koolo Duck","Tabby Cat"],
    rolesZh:["示範","搭檔"],
    lines,
    phrases:warmups.slice(0,5).map(p=>[p.en,p.zh]),
    questions:[]
  };
}
