// Render each short foley cue once, on demand. One source per swipe, no asset fetch.
const banks=new WeakMap<AudioContext,Map<string,AudioBuffer>>();

function renderCue(ctx:AudioContext,effect:string){
 const rate=24000;
 const cue=ctx.createBuffer(1,rate*.3,rate),samples=cue.getChannelData(0);
 // A pitched transient or a band-limited rush of air, with a click-free envelope.
 function sweep(start:number,length:number,from:number,to:number,volume:number,noise=false){
  let phase=0,low=0;
  const offset=Math.round(start*rate),size=Math.round(length*rate);
  for(let i=0;i<size;i++){
   const t=i/size;
   phase+=2*Math.PI*(from+(to-from)*t)/rate;
   if(noise)low+=.3*(Math.random()*2-1-low);
   const wave=Math.sin(phase)*(noise?low:1);
   const envelope=Math.min(1,t*(noise?5:18))*(1-t)*(1-t);
   samples[offset+i]+=wave*envelope*volume;
  }
 }
 switch(effect){
  case "spin":
   for(let i=0;i<3;i++)sweep(i*.066,.11,1500,370,.18-i*.03,true);
   break;
  case "tiles":
   for(let i=0;i<5;i++)sweep(i*.032,.042,720+Math.random()*550,140,.053);
   break;
  case "dust":
   sweep(0,.29,4200,6500,.105,true);
   for(let i=0;i<4;i++)sweep(i*.046,.048,3200+Math.random()*1200,6100,.011);
   break;
  case "plane":
   sweep(0,.09,3200,1100,.17,true);
   sweep(.048,.24,530,2350,.115,true);
   break;
  case "vortex":
   sweep(0,.27,1220,75,.042);
   sweep(.025,.24,1600,200,.129,true);
   break;
  case "fire":
   sweep(0,.3,240,650,.155,true);
   for(let i=0;i<7;i++)sweep(Math.random()*.2,.021,4300,1550,.15,true);
   break;
  case "glass":
   sweep(0,.054,5800,2800,.17,true);
   for(let i=0;i<5;i++){
    const hz=1780+Math.random()*2700;
    sweep(i*.024,.15,hz,hz*.99,.018);
   }
   break;
  case "duck":
   for(let n=1;n<=4;n++)sweep(0,.19,660*n,250*n,.049/n);
   sweep(0,.12,1100,550,.106,true);
   break;
  default: sweep(0,.24,460,2100,.19,true);
 }
 return cue;
}

export function playSwipe(ctx:AudioContext,effect:string,speed:number):void{
 let bank=banks.get(ctx);
 if(!bank){bank=new Map();banks.set(ctx,bank)}
 let buffer=bank.get(effect);
 if(!buffer){buffer=renderCue(ctx,effect);bank.set(effect,buffer)}
 const source=ctx.createBufferSource();
 source.buffer=buffer;
 source.playbackRate.value=1+Math.min(.25,Math.abs(speed)*.12);
 source.connect(ctx.destination);
 source.start();
}
