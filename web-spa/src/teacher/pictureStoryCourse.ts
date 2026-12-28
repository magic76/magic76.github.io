import * as original from "./pictureEnglishMvp";
import type {PictureEnglishLesson,PictureEnglishProgress} from "./pictureEnglishMvp";
import {pictureStories,type PictureStory} from "./pictureStoryData";

const stories=new Map<string,PictureStory>();
for(const row of pictureStories){
 for(const key of [row.id,...row.aliases])stories.set(key,row);
}
export function pictureStory(id:string){
 return stories.get(id);
}
export function storyIntro(row:PictureStory,zh:boolean){
 return [zh?row.hookZh:row.hook,...row.examples.map(([,en,translation])=>zh?translation+" “"+en+"”":en)].join(" ");
}
// Use device calendar days, including on 23- and 25-hour days.
function storyDay(now:Date,offset:number){
 const date=new Date(now.getFullYear(),now.getMonth(),now.getDate()+offset,12);
 return [date.getFullYear(),date.getMonth()+1,date.getDate()].join("-");
}
type StoryProgress=PictureEnglishProgress&{daily?:Record<string,string>};
export function dailyStories(prior:StoryProgress["daily"],completedId?:string,now=new Date()){
 const daily:Record<string,string>={};
 for(const offset of [-1,0]){
  const day=storyDay(now,offset);
  const id=offset===0&&completedId?completedId:prior?.[day];
  const story=id&&pictureStory(id);
  if(story)daily[day]=story.id;
 }
 return daily;
}
export function recallStory(progress:StoryProgress,now=new Date()){
 const {completed,daily}=progress;
 const yesterday=daily?.[storyDay(now,-1)];
 if(yesterday&&completed.includes(yesterday))return {id:yesterday,yesterday:true};
 const today=daily?.[storyDay(now,0)];
 return {id:today&&completed.includes(today)?today:completed[completed.length-1],yesterday:false};
}

function buildCourse(zh:boolean){
 const PICTURE_ENGLISH_LESSONS=pictureStories.map((row,i):PictureEnglishLesson=>{
  const next=pictureStories[(i+1)%pictureStories.length];
  const anchor=original.PICTURE_ENGLISH_LESSONS.find(l=>l.id===row.id)?.anchor;
  const blocks=row.examples.map(([text,example,cue],index)=>({
   text,example,cue:zh?cue:text,swap:row.examples[(index+1)%3][0]
  }));
  const tip=zh?row.recapZh:row.recap;
  const correct=blocks[row.answer].example;
  return {
   id:row.id,group:row.group,word:zh?row.titleZh:row.titleEn,
   core:zh?row.hookZh:row.hook,tip,firstQuestion:row.question,starter:correct,
   blocks,correct,incorrect:null,
   dialogue:[{speaker:"A",text:row.hook},{speaker:"B",text:blocks.map(b=>b.example).join(" ")},
    {speaker:"A",text:row.question},{speaker:"B",text:correct}],
   nextWord:zh?next.titleZh:next.titleEn,nextHook:zh?next.hookZh:next.hook,
   teacherPoint:tip,anchor:anchor&&{...anchor,story:row.hookZh,storyEn:row.hook}
  };
 });
 function readPictureEnglishProgress():StoryProgress{
  try{
   const data=JSON.parse(localStorage.getItem(original.PICTURE_ENGLISH_PROGRESS_KEY)||"{}");
   const ids=new Set<string>();
   if(Array.isArray(data.completed))for(const key of data.completed){
    const row=stories.get(key);
    if(row)ids.add(row.id);
   }
   return {daily:dailyStories(data.daily),completed:Array.from(ids),last:stories.get(data.last)?.id||pictureStories[0].id};
  }catch{return {completed:[],last:pictureStories[0].id}}
 }
 function getNextPictureEnglishLesson(progress:PictureEnglishProgress){
  const remaining=PICTURE_ENGLISH_LESSONS.filter(item=>!progress.completed.includes(item.id));
  return remaining.find(item=>item.id===progress.last)||remaining[0]||PICTURE_ENGLISH_LESSONS[0];
 }
 return {PICTURE_ENGLISH_LESSONS,readPictureEnglishProgress,getNextPictureEnglishLesson,
  PICTURE_ENGLISH_WORD_LESSONS:PICTURE_ENGLISH_LESSONS.filter(l=>l.group==="words"),
  PICTURE_ENGLISH_PREPOSITION_LESSONS:PICTURE_ENGLISH_LESSONS.filter(l=>l.group==="prepositions"),
  PICTURE_ENGLISH_PHRASAL_VERB_LESSONS:PICTURE_ENGLISH_LESSONS.filter(l=>l.group==="phrasalVerbs"),
  PICTURE_ENGLISH_UNDERSTANDING_LESSONS:PICTURE_ENGLISH_LESSONS.filter(l=>l.group==="understanding")};
}
const courses=new Map<boolean,ReturnType<typeof buildCourse>>();
export function pictureCourse(locale:string){
 const zh=locale.startsWith("zh");
 const cached=courses.get(zh);
 if(cached)return cached;
 const course=buildCourse(zh);
 courses.set(zh,course);
 return course;
}
export function pictureEnglishMaterial(id:string,_locale="zh-TW"){
 const row=pictureStory(id);
 if(!row)return null;
 return {picture:true,titleEn:"English tips: "+row.titleEn,titleZh:"英文小技巧："+row.titleZh,
  returnHref:"/teacher/course/picture-english?lesson="+row.id,
  opening:"[PICTURE ENGLISH OPENING] The learner just studied this contrast. Ask only this question in English and wait for their answer: "+row.question,
  policy:original.PICTURE_ENGLISH_TEACHING_RULES+" Use the same scene. If they need a hint, give the situation without supplying the phrase. After their answer, change one detail and invite one short personal reply using a contrasting phrase. Do not restart the lesson. Private notes: "+JSON.stringify(row)};
}
