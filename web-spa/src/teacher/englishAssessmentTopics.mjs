// Fixed topic families diversify the interview without changing its scoring rubric.
export const ASSESSMENT_TOPICS=Object.freeze([
 {id:"travel",opening:"How do you like to spend a day in a new place?",direction:"travel and transport choices"},
 {id:"food",opening:"What kind of meal do you enjoy most?",direction:"food habits, cooking and restaurant choices"},
 {id:"technology",opening:"What device or app do you find useful?",direction:"everyday technology and its advantages or disadvantages"},
 {id:"work",opening:"What kind of task do you enjoy doing?",direction:"work, study or everyday responsibilities and problem solving"},
 {id:"entertainment",opening:"What do you enjoy watching, reading or playing?",direction:"entertainment preferences and recommendations"},
 {id:"shopping",opening:"What do you look for when you buy something?",direction:"shopping decisions and comparisons"},
 {id:"daily-life",opening:"What part of your day do you enjoy most?",direction:"daily routines and time management"},
 {id:"education",opening:"What is something you would like to learn?",direction:"learning experiences and methods"},
 {id:"sport",opening:"What activities do you like doing to stay active?",direction:"sports, movement and everyday wellbeing"},
 {id:"culture",opening:"What celebration or tradition do you enjoy?",direction:"celebrations, traditions and cultural comparisons"},
 {id:"relationships",opening:"What do you enjoy doing with other people?",direction:"social activities and communication"},
 {id:"imagined",opening:"Where would you like to spend a free afternoon?",direction:"accessible imaginary situations and choices"}
]);
const validIds=new Set(ASSESSMENT_TOPICS.map(t=>t.id));
const validRound=round=>Array.isArray(round)&&round.length===3&&new Set(round).size===3&&round.every(id=>validIds.has(id));
const cleanHistory=history=>Array.isArray(history)?history.filter(validRound).slice(-3):[];
export function selectAssessmentTopics(history=[],random=Math.random){
 const recent=cleanHistory(history);
 const excluded=new Set(recent.flat());
 const pool=ASSESSMENT_TOPICS.filter(t=>!excluded.has(t.id));
 const selected=[];
 while(selected.length<3){
  const i=Math.min(pool.length-1,Math.max(0,Math.floor(random()*pool.length)));
  selected.push(pool.splice(i,1)[0]);
 }
 return selected;
}
const historyKey=accountId=>"crew_assessment_topic_history_v1:"+encodeURIComponent(accountId);
export function readAssessmentTopicHistory(storage,accountId,epoch){
 if(!storage||!accountId)return [];
 try{
  const value=JSON.parse(storage.getItem(historyKey(accountId))||"null");
  return value?.epoch===epoch?cleanHistory(value.rounds):[];
 }catch{return []}
}
export function rememberAssessmentTopics(storage,accountId,epoch,topics){
 if(!storage||!accountId)return;
 const ids=topics.map(t=>t.id);
 if(!validRound(ids))return;
 try{
  const rounds=[...readAssessmentTopicHistory(storage,accountId,epoch),ids].slice(-3);
  storage.setItem(historyKey(accountId),JSON.stringify({epoch,rounds}));
 }catch{/* Storage may be unavailable. Random selection remains usable. */}
}
export function assessmentTopicPrompts(topics){
 const [first,...others]=topics;
 return {
  opening:"Begin the English assessment now. Give one brief English introduction and ask exactly this opening question: "+first.opening+" Then wait silently until the learner answers. Never supply a sample answer.",
  policy:"[INTERVIEW TOPICS] Begin with "+first.direction+". For follow-up questions, draw from "+others.map(t=>t.direction).join("; ")+", moving naturally between topics as time permits. Ask one concise question per actual learner answer; adapt difficulty and wording to the demonstrated level. Do not repeat a question or ask a paraphrase testing the same information again. Use accessible alternatives if a topic is unfamiliar; no specialist knowledge or personal disclosures are required. Across topics, keep the same assessment criteria and difficulty progression. Topic guidance never overrides final-question or final-assessment controls. Do not restart the opening on reconnect."
 };
}
