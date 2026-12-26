import {lines,mouthAt,lidsAt} from './dialogue.mjs';
const $=s=>document.querySelector(s);
const figure=$('.mia'), screen=$('canvas').getContext('2d'), controls=$('#choices');
const motion=$('#motion'), replay=$('#again');
const voice=new Audio();
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let moving=!reduced.matches, clip=0, phase='idle', generation=0;
let blink=performance.now()+1550, since=performance.now(), last='', loaded=false;
const layers={};

// Feather each painted facial feature individually, preserving the base freckles and hair.
async function layer(name,url,pose,ellipses){
  const image=new Image();
  image.src=url;
  await image.decode();
  const surface=document.createElement('canvas');
  surface.width=384;surface.height=320;
  const c=surface.getContext('2d');
  c.translate(-192,-192);
  for(const [x,y,w,h] of ellipses){
    c.save();c.translate(x,y);c.rotate(-.32);c.scale(w,h);
    const fade=c.createRadialGradient(0,0,0,0,0,1);
    fade.addColorStop(0,'white');fade.addColorStop(.73,'white');fade.addColorStop(1,'transparent');
    c.fillStyle=fade;c.fillRect(-1,-1,2,2);c.restore();
  }
  c.globalCompositeOperation='source-in';
  c.drawImage(image,...pose);
  layers[name]=surface;
}
const eyes=[[319,344,77,46],[471,294,72,46]], lips=[[438,438,95,53]];
Promise.all([
  layer('blink','blink.webp',[206,210,397,322],eyes),
  layer('half','half.webp',[206,210,397,322],eyes),
  layer('a','ah.webp',[204,210,397,322],lips),
  layer('o','oh.webp',[204,210,397,322],lips),
  layer('e','../a-1.webp',[0,0,768,1024],lips)
]).then(()=>{loaded=true;last=''}).catch(()=>{
  moving=false;syncMotion();motion.disabled=true;
  motion.textContent='靜態預覽';
});
function syncMotion(){
  motion.textContent=moving?'暫停動作':'開啟動作';
  motion.setAttribute('aria-pressed',String(moving));
  if(!moving){figure.style.transform='';screen.clearRect(0,0,384,320);last=''}
}
motion.onclick=()=>{moving=!moving;syncMotion()};
reduced.addEventListener('change',()=>{moving=!reduced.matches;syncMotion()});
syncMotion();
function frame(now){
  if(!moving||!loaded||document.hidden)return;
  if(now-blink>180)blink=now+2400+Math.random()*2900;
  const age=now-since, time=voice.currentTime;
  const eyelid=lidsAt(now-blink);
  const mouth=phase==='talk'?mouthAt(clip,time):phase==='smile'?'e':'m';
  if(last!==eyelid+mouth){
    screen.clearRect(0,0,384,320);
    if(layers[eyelid])screen.drawImage(layers[eyelid],0,0);
    if(layers[mouth])screen.drawImage(layers[mouth],0,0);
    last=eyelid+mouth;
  }
  const breath=Math.sin(now*.00156);
  const beat=phase==='talk'?Math.sin(time*5)*Math.sin(Math.min(1,age/350)*1.57)*.45:0;
  const nod=phase==='smile'?Math.sin(Math.min(1,age/610)*Math.PI):0;
  leanAmount+=((phase==='listen'?1:0)-leanAmount)*.065;
  const lean=leanAmount;
  figure.style.transform='rotate('+(breath*.32+beat+lean*.85)+'deg) scale('+(1+lean*.008)+','+(1+.005*breath-.012*nod)+')';
}
let leanAmount=0;
let started=false;
function tick(now){
  started=false;
  if(!moving||document.hidden)return;
  frame(now);start();
}
function start(){if(!started&&moving&&!document.hidden){started=true;requestAnimationFrame(tick)}}
start();
motion.addEventListener('click',start);
reduced.addEventListener('change',start);
function state(next,text){
  phase=next;since=performance.now();$('#state').textContent=text;
}
function buttons(...pairs){
  controls.replaceChildren(...pairs.map(([label,action])=>{
    const el=document.createElement('button');
    el.textContent=label;el.onclick=action;return el;
  }));
}
function finish(){
  const current=generation;
  replay.hidden=false;
  state('smile','微笑');
  blink=performance.now()+170;
  if(clip===0)buttons(['My usual latte, please.',()=>play(1)],['Something different today.',()=>play(2)]);
  else buttons(['↻　再來一次',()=>play(0)],['試試另一個回答',()=>play(3-clip)]);
  setTimeout(()=>{
    if(current===generation&&phase==='smile')state('listen','聽你說');
  },1100);
}
function pause(){
  voice.pause();state('paused','已暫停');
  buttons(['▶　繼續聽',resume],['↻　重新播放',()=>play(clip)]);
}
function resume(){
  const current=generation;
  state('loading','準備中');
  buttons(['暫停播放',pause]);
  voice.play().then(()=>{
    if(current===generation&&!voice.paused)state('talk','說話中');
  }).catch(()=>{
    if(current!==generation||phase==='paused')return;
    state('error','無法播放語音');
    buttons(['再試一次',()=>play(clip)],['只看對話',finish]);
  });
}
function play(index){
  generation++;clip=index;
  voice.pause();voice.src=index+'.mp3';
  $('h1').textContent=lines[index].en;$('p').textContent=lines[index].zh;
  replay.hidden=true;resume();
}
voice.onended=finish;
replay.onclick=()=>play(clip);
$('#hello').onclick=()=>play(0);
figure.onclick=()=>{
  if(!['idle','listen'].includes(phase)||!moving)return;
  const previous=phase,current=generation;
  state('smile','微笑');blink=performance.now()+180;
  setTimeout(()=>{
    if(current===generation&&phase==='smile')state(previous,previous==='idle'?'等你打招呼':'聽你說');
  },1150);
};
document.addEventListener('visibilitychange',()=>{
  if(document.hidden&&!voice.paused)pause();
  start();
});
