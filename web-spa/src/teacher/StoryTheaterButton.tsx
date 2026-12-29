import {useNavigate} from "react-router-dom";
import {englishScenario} from "./englishScenarios";
import {stopLearningSpeech} from "./learningSpeech";

// Match by canonical story ID so translations and course reordering share the same scene.
const scenes:Readonly<Record<string,string>>={
 get:"cafe-order",take:"cafe-order",put:"apartment-maintenance",keep:"school-open-day",
 want:"train-tickets",think:"lost-suitcase",feel:"fitness-class",ask:"project-update",
 try:"product-demo",find:"grocery-shopping","bring-vs-take":"fitness-class",turn:"asking-directions",
 run:"meeting-feedback",play:"weekend-plans","make-vs-do":"grocery-shopping","job-vs-work":"job-interview",
 "by-with":"asking-directions","to-for":"parcel-delivery","in-on-at":"airport-check-in",
 "into-vs-out-of":"hotel-checkout","over-vs-under":"restaurant-booking",
 "behind-vs-in-front-of":"shopping-clothes",between:"grocery-shopping",through:"asking-directions",
 about:"weekend-plans","before-vs-after":"online-meeting","wake-up":"hotel-check-in",
 "put-on":"shopping-clothes","pay-for":"museum-visit","pick-up":"grocery-shopping",
 "put-off":"rescheduling","turn-on":"neighbor-noise","look-after":"pharmacy-sunscreen",
 "come-back":"train-tickets","go-out":"weekend-plans","sit-down":"restaurant-booking",
 "get-out":"train-tickets","get-over":"rescheduling","give-up":"fitness-class",
 "run-out-of":"meeting-feedback","work-out":"fitness-class","a-vs-the":"cafe-order",
 "ed-vs-ing":"weekend-plans","hard-vs-hardly":"job-interview","say-vs-tell":"job-interview",
 "borrow-vs-lend":"library-renewal","house-vs-home":"apartment-maintenance",
 "see-watch-look":"online-meeting","listen-vs-hear":"neighbor-noise",
 "will-vs-going-to":"weekend-plans","win-vs-beat":"fitness-class",miss:"parcel-delivery",
 right:"hotel-check-in",fine:"fitness-class",light:"lost-suitcase"
};

export default function StoryTheaterButton({id,zh,label}:{id:string;zh:boolean;label:string}){
 const navigate=useNavigate();
 const scene=englishScenario(scenes[id]);
 if(!scene)return null;
 return <button type="button" className="duck-show-teacher-cta" onClick={()=>{
  stopLearningSpeech();
  navigate("/teacher/scenarios/"+scene.slug+"?mode=show");
 }}>{label} · {zh?scene.titleZh:scene.titleEn} →</button>;
}
