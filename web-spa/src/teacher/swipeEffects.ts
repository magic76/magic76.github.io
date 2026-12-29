import {swipeFrames} from "./swipeMotion";

const effects=["spin","tiles","dust","plane","vortex","fire","glass","duck","arc"] as const;
type Effect=typeof effects[number];

export function choose(speed:number,previous?:Effect,bag:Effect[]=[]):Effect{
 if(!bag.length)bag.push(...effects);
 const fast=Math.min(1,Math.abs(speed)/1.5);
 const candidates=bag.filter(name=>name!==previous);
 const weight=(name:Effect)=>name==="spin"||name==="glass"?1+fast:name==="dust"||name==="plane"?2-fast:1;
 let roll=Math.random()*candidates.reduce((sum,name)=>sum+weight(name),0);
 const effect=candidates.find(name=>(roll-=weight(name))<0)??candidates[0];
 bag.splice(bag.indexOf(effect),1);
 return effect;
}

function part(parent:HTMLElement,className:string){
 const el=document.createElement("div");
 el.className=className;
 parent.append(el);
 return el;
}

// The outgoing layer owns only inert copies. React can promote the next card immediately.
export function exitCard(layer:HTMLElement,card:HTMLElement,effect:Effect,d:number,x:number,y:number,speed:number){
 if(!card.animate)return;
 while(layer.childElementCount>=2)layer.firstElementChild?.remove();
 const bounds=card.parentElement!.getBoundingClientRect();
 const {width:w,height:h}=bounds;
 const duration=Math.max(370,540-90*speed);
 const group=part(layer,"swipe-flight");
 group.dataset.effect=effect;
 Object.assign(group.style,{left:bounds.left+"px",top:bounds.top+"px",width:w+"px",height:h+"px"});
 const start=`translate3d(${x}px,${y}px,0) rotate(${x*.045}deg)`;
 const travel=(dx:number,dy:number,rot:number,scale=1)=>`${start} translate(${dx*d}px,${dy}px) rotate(${rot*d}deg) scale(${scale})`;
 function copy(parent:HTMLElement){
  const face=card.cloneNode(true) as HTMLElement;
  face.style.transform="none";
  face.dataset.side=d>0?"right":"left";
  parent.append(face);
  face.scrollTop=card.scrollTop;
  return face;
 }
 const end={opacity:0};
 let frames:Keyframe[]=[{transform:start},{transform:travel(w*.42,-42,12),opacity:.85},{transform:travel(w,-120,32),...end}];
 if(effect==="tiles"||effect==="glass"){
  const glass=effect==="glass";
  // Clip the actual word and any revealed example into a grid or radial shards.
  const edge=(i:number)=>{
   const a=(i-.5)*Math.PI/6;
   return `${50+50*Math.cos(a)/Math.max(Math.abs(Math.cos(a)),Math.abs(Math.sin(a)))}% ${50+50*Math.sin(a)/Math.max(Math.abs(Math.cos(a)),Math.abs(Math.sin(a)))}%`;
  };
  frames=[{transform:start},{transform:travel(w*.16,-32,6),opacity:1,offset:.5},{transform:travel(w*.65,36,18),...end}];
  for(let i=0;i<12;i++){
   const col=i%3,row=Math.floor(i/3),a=i*Math.PI/6;
   const slice=part(group,"swipe-slice");
   slice.style.clipPath=glass?`polygon(43% 46%,${edge(i)},${edge(i+1)})`:
    `inset(${row*25}% ${(2-col)*100/3}% ${(3-row)*25}% ${col*100/3}%)`;
   slice.style.transformOrigin=glass?"43% 46%":`${(col+.5)*100/3}% ${(row+.5)*25}%`;
   const fragment=copy(slice);
   fragment.style.background=glass?
    `linear-gradient(${a}rad,#a7daff,#f4fcff 48%,#9ca4fa 51%,#c4f9fb)`:
    ["#dfd4ff","#b8f1df","#ffe4a8","#ffccde"][i%4];
   const dx=glass?Math.cos(a)*w*.6:(col-1)*w*.43;
   const dy=glass?Math.sin(a)*h*.52:(row-1.5)*h*.25;
   slice.animate([{transform:"none",opacity:1},{opacity:1,offset:.46},{transform:`translate(${dx}px,${dy}px) rotate(${(i%2?1:-1)*(glass?38:95)}deg) scale(${glass ? .8 : .25})`,opacity:0}],{duration,easing:"ease-out",fill:"both"});
  }
 }else{
  const face=copy(group);
  switch(effect){
   case "arc":
    frames=swipeFrames(x,y,d,w,Math.max(-.6,Math.min(.6,y/(Math.abs(x)||1))));
    break;
   case "spin":
    frames=[{transform:start},{transform:travel(w*.41,-100,115,.68)},{transform:travel(w*1.3,-40,335,.32),...end}];
    break;
   case "vortex":
    frames=[{transform:start},{transform:travel(48,32,100,.55)},{transform:travel(8,-10,500,.01),...end}];
    group.style.transformOrigin=d>0?"72% 45%":"28% 45%";
    break;
   case "plane":{
    const tip=d>0?100:0,tail=100-tip;
    const fold=`polygon(${tail}% 15%,${tip}% 50%,${tip}% 50%,${tail}% 85%,50% 50%)`;
    face.animate([{clipPath:`polygon(${tail}% 0%,${tip}% 0%,${tip}% 100%,${tail}% 100%,${tail}% 50%)`},{clipPath:fold}],{duration:duration*.42,fill:"forwards"});
    face.style.background="#8c7ddd";
    const wing=part(group,"swipe-wing");
    wing.style.clipPath=`polygon(${tail}% 15%,${tip}% 50%,50% 50%)`;
    wing.animate([{opacity:0},{opacity:1}],{duration:duration*.4,fill:"forwards"});
    frames=[{transform:start},{transform:travel(14,-12,-12,.5),opacity:1,offset:.44},{transform:travel(w*1.3,-h*.66,-32,.18),...end}];
    break;
   }
   case "duck":{
    const duck=part(group,"swipe-duck");
    duck.textContent="🐥";
    duck.style.left=d>0?"0%":"100%";
    duck.animate([{transform:`translateX(${-d*170}px) scale(.6)`},{transform:"translateX(-50%) scale(1.2)",offset:.23},{transform:"translate(-50%,-85%) rotate(25deg)"}],{duration});
    frames=[{transform:start},{transform:travel(15,5,-6),opacity:1,offset:.23},{transform:travel(w*1.35,-h*.46,95,.58),...end}];
    break;
   }
   case "dust":
   case "fire":{
    const fire=effect==="fire";
    const mask=(t:number)=>"polygon(0 0,100% 0,"+Array.from({length:19},(_,i)=>`${100-i*100/18}% ${100-t*125+(i%2?5+i%7:0)}%`).join(",")+")";
    face.animate([{clipPath:mask(0)},{clipPath:mask(1)}],{duration,fill:"forwards"});
    face.style.background=fire?"linear-gradient(#fff6dc,#ffad44,#f24512)":"linear-gradient(#fbf4ff,#d9d1ff,#a080ff)";
    for(let i=0;i<26;i++){
     const spark=part(group,fire?"swipe-ember":"swipe-star");
     const t=i/26;
     spark.textContent=fire?"●":"✦";
     spark.style.left=Math.random()*96+"%";
     spark.style.top=100-t*110+"%";
     spark.animate([{opacity:0},{opacity:1,offset:.18},{transform:`translate(${(Math.random()-.5)*150}px,${fire?-150:80}px) scale(.2)`,opacity:0}],{duration:duration*.46,delay:duration*t*.67,fill:"both"});
    }
    frames=[{transform:start},{transform:travel(w*.26,fire?-45:-86,fire?8:-14,.86)}];
    break;
   }
  }
 }
 const animation=group.animate(frames,{duration,fill:"forwards"});
 const clear=()=>group.remove();
 void animation.finished.then(clear,clear);
}
