import {pictureStory} from "./pictureStoryCourse";
import {useState} from "react";
import type {PictureEnglishLesson} from "./pictureEnglishTypes";

const recallLabels=(locale:string)=>locale.startsWith("ja")
 ?{hide:"文字を隠して、絵から3つ思い出す",show:"答えを見る"}
 :locale.startsWith("ko")
 ?{hide:"글자를 가리고 그림으로 세 문장 떠올리기",show:"답 보기"}
 :locale.startsWith("en")
 ?{hide:"Hide the words, recall from the picture",show:"Show answers"}
 :{hide:"遮住文字，看圖想三句",show:"看答案，回到語塊"};

export function PictureEnglishChunks({lesson,locale,en,title,onChunkInteract,externalActiveIndex}:{lesson:PictureEnglishLesson;locale:string;en:boolean;title:string;onChunkInteract?:(index:number,isQuiz:boolean)=>void;externalActiveIndex?:number}){
 const anchor=lesson.anchor;
 const [active,setActive]=useState(0);
 const [quiz,setQuiz]=useState(false);
 const [revealed,setRevealed]=useState<ReadonlySet<number>>(new Set());
 const currentActive=externalActiveIndex!==undefined?externalActiveIndex:active;
 const labels=recallLabels(locale);
 const story=pictureStory(lesson.id)?lesson.core:anchor?(locale.startsWith("ja")?anchor.storyJa:locale.startsWith("ko")?anchor.storyKo:en?anchor.storyEn:anchor.story)||anchor.story:"";
 const pick=(index:number)=>{setActive(index);if(quiz)setRevealed(current=>new Set(current).add(index));onChunkInteract?.(index,quiz);};
 const toggleQuiz=()=>{const nextQuiz=!quiz;setQuiz(nextQuiz);setRevealed(new Set());onChunkInteract?.(currentActive,nextQuiz);};
 return <section className="picture-english-card picture-english-secondary" aria-labelledby="picture-english-chunks">
  <div className="picture-english-step"><span>2</span><h2 id="picture-english-chunks">{title}</h2></div>
  {anchor&&<>
   <div className="picture-english-anchor">
    <img src={anchor.image} alt={story} loading="lazy"/>
    {anchor.markers.map((marker,index)=><button key={index} type="button" className={"picture-english-anchor-dot"+(currentActive===index?" is-on":"")} style={{left:marker.x+"%",top:marker.y+"%"}} aria-label={lesson.blocks[index].text} aria-pressed={currentActive===index} onClick={()=>pick(index)}><span>{index+1}</span></button>)}
   </div>
   <p className="picture-english-anchor-story">{story}</p>
  </>}
  <div className="picture-english-chunks">{lesson.blocks.map((block,index)=>{
   const hidden=quiz&&!revealed.has(index);
   return <article key={block.text} className={(anchor&&currentActive===index?"is-on ":"")+(hidden?"is-hidden":"")} onClick={anchor?()=>pick(index):undefined}>
    {anchor&&<span className="picture-english-chunk-num" aria-hidden="true">{index+1}</span>}
    <div className="picture-english-chunk-body">
     <strong lang="en">{block.text}</strong>
     <p>{block.cue}</p>
     <blockquote lang="en">{block.example}</blockquote>
     <small>{pictureStory(lesson.id)?(locale.startsWith("zh")?"對照看看 ":locale.startsWith("ja")?"比べてみよう ":locale.startsWith("ko")?"비교해 보세요 ":"Compare with "):en?"Swap: ":"換詞： "}<span lang="en">{block.swap}</span></small>
    </div>
   </article>;
  })}</div>
  {anchor&&<button type="button" className="picture-english-recall" aria-pressed={quiz} onClick={toggleQuiz}>{quiz?labels.show:labels.hide}</button>}
 </section>;
}
