export type CameraPointerPoint={x:number;y:number};

export const CAMERA_HAND_CONNECTIONS:readonly (readonly [number,number])[]=[
 [0,1],[1,2],[2,3],[3,4],
 [0,5],[5,6],[6,7],[7,8],
 [5,9],[9,10],[10,11],[11,12],
 [9,13],[13,14],[14,15],[15,16],
 [13,17],[0,17],[17,18],[18,19],[19,20]
];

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

/** Map all 21 hand landmarks onto the frame overlay coordinate space for skeleton visualization. */
export function mapCameraHandLandmarks(landmarks:Array<{x:number;y:number}>,sourceWidth:number,sourceHeight:number,viewWidth:number,viewHeight:number,zoom=1,offsetX=0,offsetY=0):(CameraPointerPoint|null)[]{
 return landmarks.map(landmark=>{
  const mapped=mapCameraHandPoint(landmark.x,landmark.y,sourceWidth,sourceHeight,viewWidth,viewHeight,zoom);
  return mapped?{x:mapped.x+offsetX,y:mapped.y+offsetY}:null;
 });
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

/** Check extension relative to each knuckle so either hand can point in any direction. */
export function isCameraHandPointing(hand:CameraPointerPoint[],aspect=1){
 if(hand.length<21||isCameraHandPinching(hand))return false;
 const distance=(a:number,b:number)=>Math.hypot((hand[a].x-hand[b].x)*aspect,hand[a].y-hand[b].y);
 const extended=(base:number)=>distance(base,base+3)>1.5*distance(base,base+1)
  &&distance(0,base+3)>distance(0,base+1);
 return extended(5)&&!extended(9)&&!extended(13)&&!extended(17);
}

/** Use a fixed anchor to reject slow sweeps. Tolerate brief detection loss after a capture. */
export function createCameraPointTracker(){
 let anchor:CameraPointerPoint|null=null,sent:CameraPointerPoint|null=null;
 let since=0,lastSample=0,lastPoint=0;
 return{
  update(tip:CameraPointerPoint|null,now:number){
   if(now-lastSample>450)anchor=null;
   lastSample=now;
   if(!tip){
    anchor=null;
    if(now-lastPoint>=400)sent=null;
    return false;
   }
   lastPoint=now;
   const distance=(p:CameraPointerPoint)=>Math.hypot(tip.x-p.x,tip.y-p.y);
   if(sent&&distance(sent)<16){anchor=null;return false}
   if(!anchor||distance(anchor)>8){anchor=tip;since=now;return false}
   if(now-since<1500)return false;
   sent=tip;anchor=null;
   return true;
  },
  reset(){anchor=null;sent=null}
 };
}
