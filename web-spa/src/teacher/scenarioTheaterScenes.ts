import type {DuckAction} from "../components/KooloDuckBuddy";
import type {EnglishScenario} from "./englishScenarios";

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
  sfx:"hop"|"aha"|"ding"|"hmm"|null;
  fx:"none"|"question"|"aha"|"star";
}{
  const lower=lineText.toLowerCase();
  const isQuestion=lineText.includes("?");
  const isFinal=lineIndex===totalLines-1;
  const isConcern=/sorry|blocker|leak|wrong|can't|did not|missed|bother|loud|problem/.test(lower);
  const isPositive=/great|perfect|thanks|thank you|wonderful|sounds good|of course|certainly|absolutely|welcome/.test(lower);

  if(speaker===0){
    // Duck speaks, Cat listens & reacts!
    const duckAction:DuckAction=isFinal?"celebrate":isConcern?"think":isPositive?"aha":isQuestion?"point":"talk";
    const catFrame:0|1|2|3|4|5=isFinal?4:isConcern?2:isQuestion?2:isPositive?3:0;
    const sfx=isFinal?"ding":isConcern?"hmm":isPositive?"aha":"hop";
    const fx=isFinal?"star":isConcern||isQuestion?"question":isPositive?"aha":"none";
    return {duckAction,catFrame,sfx,fx};
  }
  // Cat speaks, Duck listens & reacts!
  const duckAction:DuckAction=isFinal?"celebrate":isConcern?"think":isPositive?"aha":isQuestion?"blink":"idle";
  const catFrame:0|1|2|3|4|5=isFinal?4:isConcern?2:isPositive?4:3;
  const sfx=isFinal?"ding":isConcern?"hmm":isPositive?"aha":"hop";
  const fx=isFinal?"star":isConcern?"question":isPositive?"aha":"none";
  return {duckAction,catFrame,sfx,fx};
}
