export type CameraPointerPoint={x:number;y:number};

export const CAMERA_HAND_CONNECTIONS:readonly (readonly [number,number])[]=[
 [0,1],[1,2],[2,3],[3,4],
 [0,5],[5,6],[6,7],[7,8],
 [5,9],[9,10],[10,11],[11,12],
 [9,13],[13,14],[14,15],[15,16],
 [13,17],[0,17],[17,18],[18,19],[19,20]
];

/** Map a normalized camera point onto an object-fit contain/cover preview with centered digital zoom. */
export function mapCameraHandPoint(x:number,y:number,sourceWidth:number,sourceHeight:number,viewWidth:number,viewHeight:number,zoom=1,fit:"contain"|"cover"="contain"):CameraPointerPoint|null{
 if(!sourceWidth||!sourceHeight||!viewWidth||!viewHeight||x<0||x>1||y<0||y>1)return null;
 const sourceRatio=sourceWidth/sourceHeight,viewRatio=viewWidth/viewHeight;
 const fitByWidth=fit==="cover"?sourceRatio<viewRatio:sourceRatio>viewRatio;
 const displayWidth=fitByWidth?viewWidth:viewHeight*sourceRatio;
 const displayHeight=fitByWidth?viewWidth/sourceRatio:viewHeight;
 const scale=Math.max(1,zoom),visibleX=(x-.5)*scale+.5,visibleY=(y-.5)*scale+.5;
 if(visibleX<0||visibleX>1||visibleY<0||visibleY>1)return null;
 return{x:(viewWidth-displayWidth)/2+visibleX*displayWidth,y:(viewHeight-displayHeight)/2+visibleY*displayHeight};
}

/** Map all 21 hand landmarks onto the frame overlay coordinate space for skeleton visualization. */
export function mapCameraHandLandmarks(landmarks:Array<{x:number;y:number}>,sourceWidth:number,sourceHeight:number,viewWidth:number,viewHeight:number,zoom=1,offsetX=0,offsetY=0,fit:"contain"|"cover"="contain"):(CameraPointerPoint|null)[]{
 return landmarks.map(landmark=>{
  const mapped=mapCameraHandPoint(landmark.x,landmark.y,sourceWidth,sourceHeight,viewWidth,viewHeight,zoom,fit);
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

export type CameraHandGesture="look"|"speak";

/** Classify orientation-independent gestures: V-sign ("look") and deliberate spread five-finger palm ("speak"). */
export function classifyCameraHandGesture(hand:CameraPointerPoint[],aspect=1):CameraHandGesture|null{
 if(hand.length<21)return null;
 const distance=(a:number,b:number)=>Math.hypot((hand[a].x-hand[b].x)*aspect,hand[a].y-hand[b].y);
 const palm=distance(5,17);
 if(palm<=0)return null;
 const extended=(base:number,ratio=1.5)=>distance(base,base+3)>ratio*distance(base,base+1)
  &&distance(0,base+3)>distance(0,base+1);
 const idx=extended(5),mid=extended(9),ring=extended(13),pinky=extended(17);
 const thumbOpen=distance(5,4)>.85*palm&&distance(2,4)>1.25*distance(2,3);
 const spreadOpen=distance(8,20)>1.3*palm
  &&distance(8,12)>.34*palm
  &&distance(12,16)>.3*palm
  &&distance(16,20)>.34*palm;
 if(extended(5,1.65)&&extended(9,1.65)&&extended(13,1.65)&&extended(17,1.65)&&thumbOpen&&spreadOpen)return "speak";
 if(idx&&mid&&!ring&&!pinky&&distance(8,12)>.25*palm)return "look";
 return null;
}

/** Require a steady hold before firing once, then release + cooldown. Raise-hand ("speak") requires a still palm and longer hold to avoid page-turn false triggers. */
export function createCameraGestureTracker(holdMs=500,cooldownMs=1500,speakHoldMs=850){
 let active:CameraHandGesture|null=null,since=0,lastSeen=0,locked:CameraHandGesture|null=null,lastFiredAt=-Infinity;
 let holdAnchor:CameraPointerPoint|null=null;
 return{
  update(gesture:CameraHandGesture|null,now:number,anchor?:CameraPointerPoint|null):CameraHandGesture|null{
   if(!gesture){
    if(active&&now-lastSeen>220){active=null;since=0;holdAnchor=null}
    if(locked&&now-lastSeen>260)locked=null;
    return null;
   }
   lastSeen=now;
   if(locked){
    if(gesture!==locked)locked=null;
    else return null;
   }
   if(gesture!==active){active=gesture;since=now;holdAnchor=anchor??null;return null}
   if(gesture==="speak"&&anchor){
    if(!holdAnchor||Math.hypot(anchor.x-holdAnchor.x,anchor.y-holdAnchor.y)>.045){
     holdAnchor=anchor;since=now;return null;
    }
   }
   const required=gesture==="speak"?speakHoldMs:holdMs;
   if(now-since<required||now-lastFiredAt<cooldownMs)return null;
   locked=gesture;active=null;since=0;holdAnchor=null;lastFiredAt=now;
   return gesture;
  },
  reset(){active=null;since=0;lastSeen=0;locked=null;holdAnchor=null}
 };
}

/** Use a fixed anchor to reject slow sweeps. Tolerate brief detection loss after a capture. */
export function createCameraPointTracker(dwellMs=500){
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
   if(now-since<dwellMs)return false;
   sent=tip;anchor=null;
   return true;
  },
  reset(){anchor=null;sent=null}
 };
}
