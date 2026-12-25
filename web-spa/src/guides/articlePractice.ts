import type {GuideSlug} from "./catalog";

type Practice={kind:"voice"|"reading";phrase:string;language:"en"|"ja";scenario?:string}|{kind:"lesson";phrase:string;language:"en";lessonId:string};
// Editorial examples, not model-generated or URL-supplied instructions.
const practices:Record<GuideSlug,Practice>={
 "ai-english-speaking":{kind:"voice",phrase:"What did you do last weekend?",language:"en",scenario:"Have a casual weekend conversation."},
 "ai-conversation-partner":{kind:"voice",phrase:"I might see a movie this weekend, but I haven't decided which one yet. Do you have any favorites?",language:"en",scenario:"Talk casually about weekend movie plans."},
 "travel-english-dialogues":{kind:"voice",phrase:"My suitcase didn't arrive. Could you help me check where it is?",language:"en",scenario:"Role-play as an airport baggage desk attendant."},
 "english-pronunciation":{kind:"reading",phrase:"I need to change my reservation for tomorrow.",language:"en"},
 "gemini-key-for-ai-practice":{kind:"voice",phrase:"How can I use a Gemini API key for voice practice?",language:"en",scenario:"Discuss daily free voice time versus bringing a Gemini key; never promise unlimited free use or ask for the key."},
 "ai-reading-aloud":{kind:"reading",phrase:"I usually walk to the station.",language:"en"},
 "japanese-learning":{kind:"reading",phrase:"私は学生です。",language:"ja"},
 "english-prefix-re":{kind:"voice",phrase:"Could you explain the difference between rewrite and reread?",language:"en",scenario:"Discuss the meaning of the prefix re- in the guide's examples."},
 "employee-english-training":{kind:"voice",phrase:"Could we confirm the deadline?",language:"en",scenario:"Role-play a work status meeting using fictional details."},
 "english-phrasal-verbs":{kind:"lesson",phrase:"Could you pick me up at seven?",language:"en",lessonId:"pick-up"}
};

export function guidePractice(slug:GuideSlug){return practices[slug]}
export function guidePracticeFromTopic(topic:string|null){
 if(!topic?.startsWith("guide-"))return;
 const slug=topic.slice(6);
 return Object.hasOwn(practices,slug)?practices[slug as GuideSlug]:undefined;
}
export function guidePracticeHref(slug:GuideSlug){
 const practice=practices[slug];
 if(practice.kind==="lesson")return "/teacher/course/picture-english?lesson="+encodeURIComponent(practice.lessonId);
 const prefix=practice.kind==="reading"?"/teacher/pronunciation?topic=":"/friend/live?id=zoe&topic=";
 return prefix+"guide-"+slug;
}
export function guideReadingPractice(topic:string|null){
 const practice=guidePracticeFromTopic(topic);
 return practice?.kind==="reading"?{phrase:practice.phrase,language:practice.language}:null;
}

/** Public briefing records use a date and a 16-character hexadecimal article ID. */
export function parseResearchArticle(code:string|null){
 const match=code?.match(/^(\d{4}-\d{2}-\d{2})\.([a-f0-9]{16})$/);
 return match?{date:match[1],id:match[2]}:null;
}
export function researchPracticeHref(date:string,id:string){
 const code=date+"."+id;
 return "/friend/live?id=zoe&topic=research-article"+(parseResearchArticle(code)?"&article="+code:"");
}
