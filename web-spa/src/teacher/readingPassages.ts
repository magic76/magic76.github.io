import {CLASSIC_READING_LIBRARY} from "./readingLibrary";

const quick=[
 {id:"london",title:"Getting around London",source:"Koolo Teacher",level:"B1",seconds:35,focus:"question rhythm · linking",category:"Travel",text:"Excuse me, could you tell me which platform I need for the train to Paddington? I just want to make sure I'm getting on the right train."},
 {id:"meeting",title:"A smaller rollout",source:"Koolo Teacher",level:"B2",seconds:35,focus:"contrast stress · linking",category:"Work",text:"I think a smaller rollout would reduce the risk. We can validate the main assumptions first, then expand once the results are stable."},
 {id:"hotel",title:"Late checkout",source:"Koolo Teacher",level:"B1",seconds:35,focus:"polite intonation · weak forms",category:"Travel",text:"Hi, I was wondering whether a late checkout would be possible tomorrow. If there is an extra fee, could you let me know how much it is?"}
];
export const readingPassages=[...quick,...CLASSIC_READING_LIBRARY];
