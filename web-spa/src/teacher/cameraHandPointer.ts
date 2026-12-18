export type CameraPointerPoint={x:number;y:number};

/** Map a normalized camera point onto an object-fit:contain preview with centered digital zoom. */
export function mapCameraHandPoint(x:number,y:number,sourceWidth:number,sourceHeight:number,viewWidth:number,viewHeight:number,zoom=1):CameraPointerPoint|null{
 if(!sourceWidth||!sourceHeight||!viewWidth||!viewHeight||x<0||x>1||y<0||y>1)return null;
 const sourceRatio=sourceWidth/sourceHeight,viewRatio=viewWidth/viewHeight;
 const displayWidth=sourceRatio>viewRatio?viewWidth:viewHeight*sourceRatio;
 const displayHeight=sourceRatio>viewRatio?viewWidth/sourceRatio:viewHeight;
 const scale=Math.max(1,zoom),visibleX=(x-.5)*scale+.5,visibleY=(y-.5)*scale+.5;
 if(visibleX<0||visibleX>1||visibleY<0||visibleY>1)return null;
 return{x:(viewWidth-displayWidth)/2+visibleX*displayWidth,y:(viewHeight-displayHeight)/2+visibleY*displayHeight};
}

/** Thumb/index distance normalized by palm width keeps the pinch threshold scale-independent. */
export function isCameraHandPinching(landmarks:Array<{x:number;y:number}>):boolean{
 if(landmarks.length<18)return false;
 const distance=(a:number,b:number)=>Math.hypot(landmarks[a].x-landmarks[b].x,landmarks[a].y-landmarks[b].y);
 const palm=distance(5,17);
 return palm>0&&distance(4,8)/palm<.34;
}

/** A target must be held before a new pinch edge can activate it. */
export function createCameraHandPressTracker(dwellMs=350){
 let target:string|null=null,since=0,wasPinching=false;
 return{
  update(nextTarget:string|null,pinching:boolean,now:number):string|null{
   if(nextTarget!==target){target=nextTarget;since=now}
   const pressed=pinching&&!wasPinching;
   wasPinching=pinching;
   return pressed&&target&&now-since>=dwellMs?target:null;
  },
  reset(){target=null;since=0;wasPinching=false}
 };
}
