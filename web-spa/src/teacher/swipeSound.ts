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
  case "crumple":
   for(let i=0;i<12;i++)sweep(i*.016+Math.random()*.012,.038,800+Math.random()*3200,190,.14,true);
   break;
  case "tear":
   sweep(0,.24,1200,4900,.125,true);
   for(let i=0;i<14;i++)sweep(i*.013,.012,2850,700,.124,true);
   break;
  case "blinds":
   for(let i=0;i<6;i++)sweep(i*.034,.026,3500,2800,.18,true);
   sweep(.209,.066,380,88,.057);
   break;
  case "jelly":
   sweep(0,.09,184,690,.059);
   sweep(.078,.103,690,177,.045);
   sweep(.17,.098,177,420,.026);
   break;
  case "bounce":
   sweep(0,.096,470,78,.078);
   sweep(.134,.064,530,111,.053);
   sweep(.22,.052,610,152,.028);
   break;
  case "domino":
   for(const hit of [0,.062,.115,.16,.197,.226]){
    sweep(hit,.043,337,254,.058);
    sweep(hit,.015,1900,920,.115,true);
   }
   break;
  case "ice":
   sweep(0,.042,560,110,.059);
   sweep(.012,.26,3550,3020,.021);
   sweep(.034,.2,3950,3000,.017);
   break;
  case "water":
   sweep(0,.133,330,1400,.048);
   sweep(.035,.205,1440,220,.113,true);
   sweep(.133,.094,713,2480,.024);
   break;
  case "leaf":
   sweep(0,.145,820,3270,.145,true);
   sweep(.119,.175,2080,350,.122,true);
   break;
  case "bolt":
   for(const hit of [0,.022,.047,.111])sweep(hit,.034,7400,370,.17,true);
   sweep(.061,.165,270,70,.065);
   break;
  case "petals":
   for(let i=0;i<5;i++)sweep(i*.043,.122,2500+Math.random()*1200,4900,.078,true);
   break;
  case "sand":
   sweep(0,.3,5400,2000,.104,true);
   for(let i=0;i<22;i++)sweep(i*.011,.009,1400+Math.random()*4300,940,.087,true);
   break;
  case "glitch":
   for(const hit of [0,.018,.067,.087,.114,.205])sweep(hit,.017,390+Math.random()*1800,940,.049);
   break;
  case "laser":
   sweep(0,.148,3200,128,.034);
   sweep(.036,.152,2610,92,.016);
   break;
  case "portal":
   sweep(0,.266,128,1340,.041);
   sweep(0,.266,139,1410,.033);
   sweep(.156,.123,3900,215,.115,true);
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
