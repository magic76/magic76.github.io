import {swipeFrames} from "./swipeMotion";

const effects=["spin","tiles","dust","plane","vortex","fire","glass","duck","arc",
 "crumple","tear","blinds","jelly","bounce","domino",
 "ice","water","leaf","bolt","petals","sand","glitch","laser","portal"] as const;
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
export function exitCard(layer:HTMLElement,card:HTMLElement,effect:Effect,d:number,x:number,y:number,speed:number,turns=0){
 if(!card.animate)return;
 while(layer.childElementCount>=2)layer.firstElementChild?.remove();
 const bounds=card.parentElement!.getBoundingClientRect();
 const {width:w,height:h}=bounds;
 const energy=Math.min(1,speed/1.8);
 const duration=560-180*energy;
 const slope=Math.max(-.75,Math.min(.75,y/(Math.abs(x)||1)));
 const palette=["#7457ed","#009fa3","#eb5988","#dd8a16"];
 const accent=palette[Math.floor(Math.random()*palette.length)];
 const group=part(layer,"swipe-flight");
 group.dataset.effect=effect;
 Object.assign(group.style,{left:bounds.left+"px",top:bounds.top+"px",width:w+"px",height:h+"px"});
 const start=`translate3d(${x}px,${y}px,0) rotate(${x*.045}deg)`;
 const travel=(dx:number,dy:number,rot:number,scale=1)=>{
  const lift=slope*Math.min(dx,w*.6)*.76;
  const extra=Math.min(turns,2)*120*Math.min(1,dx/w);
  return `${start} translate(${dx*d*(1+energy*.16)}px,${dy+lift}px) rotate(${(rot+extra)*d}deg) scale(${scale})`;
 };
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
 if(effect==="tear"||effect==="bolt"||effect==="blinds"||effect==="domino"||effect==="glitch"){
  const split=effect==="tear"||effect==="bolt",vertical=effect==="domino";
  const count=split?2:effect==="glitch"?6:8;
  const seam=Array.from({length:13},(_,i)=>`${50+(i%2?1:-1)*(effect==="bolt"?10:2+Math.random()*3)}% ${i*100/12}%`).join(",");
  for(let i=0;i<count;i++){
   const slice=part(group,"swipe-slice");
   const fragment=copy(slice),a=i*100/count,b=(count-i-1)*100/count;
   const sign=i%2?1:-1;
   if(split){
    const edge=i?100:0;
    slice.style.clipPath=`polygon(${edge}% 0,${seam},${edge}% 100%)`;
    fragment.style.background=effect==="bolt"?"linear-gradient(120deg,#b9b6ff,#f4ecff)":"linear-gradient(45deg,#f8dba8,#fff9e6)";
    slice.animate([{transform:"none"},{transform:`translate(${sign*w*.64}px,${sign*h*.24}px) rotate(${sign*42}deg)`,opacity:0}],{duration,fill:"both"});
   }else{
    slice.style.clipPath=vertical?`inset(0 ${b}% 0 ${a}%)`:`inset(${a}% 0 ${b}% 0)`;
    slice.style.transformOrigin=vertical?`${a+50/count}% 100%`:`50% ${a+50/count}%`;
    fragment.style.background=i%2?"#ebe9ff":"#d5eeff";
    const delay=(vertical&&d<0?count-1-i:i)*duration*.045;
    if(effect==="glitch"){
     fragment.style.background=i%2?"#8cfffa":"#ffafe5";
     slice.animate([0,38,-22,65,-18,w].map((v,j)=>({transform:`translateX(${v*sign}px)`,opacity:j===5?0:1})),{duration,easing:"steps(8)",fill:"both"});
    }else{
     const transform=vertical?`rotate(${d*87}deg) scaleY(.16)`:"perspective(550px) rotateX(90deg)";
     slice.animate([{transform:"none"},{transform,opacity:0}],{duration:duration*.66,delay,fill:"both"});
    }
   }
  }
  if(effect==="bolt"){
   const flash=part(group,"swipe-wing");
   flash.style.background="#fff785";
   flash.style.clipPath="polygon(60% 0,35% 54%,49% 50%,36% 100%,68% 39%,53% 44%)";
   flash.animate([{opacity:1},{opacity:0}],{duration:duration*.6,fill:"both"});
  }
  frames=[{transform:start,opacity:1},{transform:travel(w*.12,-15,0),opacity:1}];
 }else if(effect==="tiles"||effect==="glass"){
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
   case "crumple":
    face.style.background="repeating-conic-gradient(from 15deg,#fff 0deg,#b6c1d9 28deg,#eff4ff 45deg)";
    face.animate([{borderRadius:"30px"},{borderRadius:"42% 58% 70% 32%"}],{duration:duration*.4,fill:"both"});
    frames=[{transform:start},{transform:travel(10,-14,50,.32)+" scaleY(.55)",offset:.33,opacity:1},{transform:travel(w,-h*.49,310,.1),...end}];
    break;
   case "jelly":
    face.style.background="linear-gradient(145deg,#bef9de,#90e6e5)";
    frames=[{transform:start},{transform:travel(0,5,-4)+" scale(.7,1.14)",offset:.24},
     {transform:travel(w*.28,0,7)+" scale(1.36,.54)",opacity:1,offset:.53},{transform:travel(w*1.4,-50,0,.42),...end}];
    break;
   case "bounce":
    face.style.background="radial-gradient(circle at 32% 23%,white,#ffcf55 52%,#e57c47)";
    face.style.borderRadius="50%";
    frames=[{transform:start},{transform:travel(w*.12,h*.41,35,.22)+` scaleY(${w/h*.63})`,offset:.36,opacity:1},
     {transform:travel(w*.51,-h*.21,175,.22)+` scaleY(${w/h})`,offset:.69,opacity:1},
     {transform:travel(w*1.25,h*.31,298,.16),...end}];
    break;
   case "portal":{
    const ring=part(group,"swipe-slice");
    Object.assign(ring.style,{inset:"12% 32%",borderRadius:"50%",border:"6px solid "+accent,boxShadow:`0 0 25px ${accent},inset 0 0 20px ${accent}`,zIndex:"4"});
    ring.animate([{transform:"scale(.1)"},{transform:"scale(1)",offset:.45},{transform:"scaleX(.02)",opacity:0}],{duration,fill:"both"});
    face.style.background="linear-gradient(#e5deff,#c0f6ff)";
    face.animate([{transform:"none"},{transform:"perspective(450px) rotateY(86deg) scale(.08)",opacity:0}],{duration:duration*.78,fill:"both"});
    frames=[{transform:start},{transform:travel(w*.18,-22,-8)}];
    break;
   }
   case "laser":{
    const beam=part(group,"swipe-slice");
    Object.assign(beam.style,{bottom:"auto",height:"4px",background:"white",boxShadow:`0 0 5px 3px ${accent},0 0 20px 9px ${accent}`,zIndex:"4"});
    beam.animate([{transform:"translateY(0)"},{transform:`translateY(${h}px)`}],{duration});
    face.animate([{clipPath:"inset(0 0 0 0)"},{clipPath:"inset(100% 0 0 0)"}],{duration});
    frames=[{transform:start},{transform:travel(w*.15,-24,5)}];
    break;
   }
   case "ice":case "water":case "leaf":case "petals":case "sand":{
    const [color,symbol]=({ice:["#99e0ff","❄"],water:["#55bfff","●"],leaf:["#87c866","🍃"],petals:["#ff9fc7","🌸"],sand:["#eeb14d","▪"]})[effect];
    face.style.background=`linear-gradient(140deg,#fff,${color})`;
    const masks={
     ice:["circle(75% at 50% 50%)","circle(0% at 50% 50%)"],
     water:["ellipse(85% 85% at 50% 50%)","ellipse(50% 0% at 50% 92%)"],
     leaf:["inset(0 0 0 0 round 0%)","inset(40% 25% 40% 25% round 80% 0%)"],
     petals:["circle(75% at 50% 50%)","circle(0% at 50% 5%)"],
     sand:["inset(0 0 0 0)","inset(0 0 0 100%)"]
    };
    const [from,to]=masks[effect];
    face.animate([{clipPath:from,opacity:1},{clipPath:to,opacity:1,offset:.8},{clipPath:to,opacity:0}],{duration:duration*.78,fill:"both"});
    for(const child of Array.from(face.children))child.animate([{opacity:1},{opacity:0}],{duration:duration*.24,fill:"both"});
    const n=effect==="sand"?32:12+Math.round(energy*6);
    for(let i=0;i<n;i++){
     const dot=part(group,"swipe-star"),t=i/n;
     dot.textContent=symbol;
     const rising=effect==="water",wind=effect==="sand";
     const dx=(wind?d:effect==="petals"?Math.sin(t*6.28)*.45:Math.cos(t*6.28))*w*(.4+Math.random()*.48);
     const dy=effect==="petals"?h*(.3+Math.random()*.45):rising?-h*(.35+Math.random()*.52):wind?(Math.random()-.5)*95:Math.sin(t*6.28)*h*.63;
     Object.assign(dot.style,{color,left:wind?t*92+"%":(30+Math.random()*40)+"%",top:rising?"86%":(20+Math.random()*60)+"%",fontSize:(wind?6+Math.random()*9:14+Math.random()*17)+"px",textShadow:"none"});
     dot.animate([{opacity:0},{opacity:1,offset:.22},{transform:`translate(${dx}px,${dy}px) rotate(${d*250}deg) scale(.45)`,opacity:0}],{delay:duration*t*.32,duration:duration*.68,fill:"both"});
    }
    frames=[{transform:start},{transform:travel(w*.3,effect==="leaf"?-120:20,effect==="leaf"?95:8)}];
    break;
   }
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
