export interface DuckActionMeta{
  file:string;
  frames:number;
  cols:number;
  rows:number;
  cellW:number;
  cellH:number;
  fps:number;
  loop:boolean;
  anchorY?:number;
  webpSha256?:string;
}

export interface DuckCanvasParticle{
  x:number;
  y:number;
  vx:number;
  vy:number;
  life:number;
  maxLife:number;
  color:string;
  r:number;
}

export const SPRITE_BASE="/images/picture-english/duck-sprites";
export const PROP_BASE="/images/picture-english/duck-props";
export const DUCK_THEATER_ACTIONS=[
  "idle","blink","walk","talk","point","aha","celebrate","think","write","wave","dance","surprised","shrug"
] as const;

export function roundRect(ctx:CanvasRenderingContext2D,x:number,y:number,w:number,h:number,r:number){
  ctx.beginPath();
  ctx.moveTo(x+r,y);
  ctx.arcTo(x+w,y,x+w,y+h,r);
  ctx.arcTo(x+w,y+h,x,y+h,r);
  ctx.arcTo(x,y+h,x,y,r);
  ctx.arcTo(x,y,x+w,y,r);
  ctx.closePath();
}

const imageCache=new Map<string,HTMLImageElement>();
let manifestPromise:Promise<Record<string,DuckActionMeta>|null>|null=null;

export function loadCanvasImage(src:string):Promise<HTMLImageElement|null>{
  const cached=imageCache.get(src);
  if(cached)return Promise.resolve(cached);
  return new Promise<HTMLImageElement|null>(resolve=>{
    const img=new Image();
    img.decoding="async";
    img.onload=()=>{imageCache.set(src,img);resolve(img)};
    img.onerror=()=>resolve(null);
    img.src=src;
  });
}

function loadDuckManifest():Promise<Record<string,DuckActionMeta>|null>{
  if(manifestPromise)return manifestPromise;
  manifestPromise=(async()=>{
    try{
      const res=await fetch(`${SPRITE_BASE}/manifest.json`,{cache:"no-cache"});
      if(!res.ok){manifestPromise=null;return null}
      const json=(await res.json()) as {actions?:Record<string,DuckActionMeta>};
      return json.actions||{};
    }catch{
      manifestPromise=null;
      return null;
    }
  })();
  return manifestPromise;
}

export async function loadDuckTheaterAssets(options:{
  propFiles:Record<string,string>;
  allowedActions?:readonly string[];
  spriteCache:Map<string,{meta:DuckActionMeta;img:HTMLImageElement}>;
  propCache:Map<string,HTMLImageElement>;
  isActive:()=>boolean;
}):Promise<boolean>{
  const {propFiles,allowedActions,spriteCache,propCache,isActive}=options;
  const actions=await loadDuckManifest();
  if(!actions||!isActive())return false;
  const entries=allowedActions
    ?allowedActions.map(name=>[name,actions[name]] as const).filter((pair):pair is readonly [string,DuckActionMeta]=>Boolean(pair[1]))
    :Object.entries(actions);
  await Promise.all([
    ...entries.map(async([name,meta])=>{
      const ver=meta.webpSha256?`?v=${meta.webpSha256.slice(0,8)}`:"";
      const img=await loadCanvasImage(`${SPRITE_BASE}/${meta.file}${ver}`);
      if(img&&isActive())spriteCache.set(name,{meta,img});
    }),
    ...Object.entries(propFiles).map(async([k,file])=>{
      const img=await loadCanvasImage(`${PROP_BASE}/${file}`);
      if(img&&isActive())propCache.set(k,img);
    })
  ]);
  return isActive();
}

export function initTheaterCanvas(canvas:HTMLCanvasElement|null,width:number,height:number):CanvasRenderingContext2D|null{
  const ctx=canvas?.getContext("2d");
  if(!canvas||!ctx)return null;
  const dpr=Math.min(window.devicePixelRatio||1,2);
  canvas.width=Math.round(width*dpr);
  canvas.height=Math.round(height*dpr);
  ctx.setTransform(dpr,0,0,dpr,0,0);
  return ctx;
}
