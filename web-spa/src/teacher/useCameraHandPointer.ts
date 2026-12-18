import{useCallback,useEffect,useRef,useState}from"react";
import{createCameraPointTracker,isCameraHandPointing,createCameraHandPressTracker,isCameraHandPinching,mapCameraHandLandmarks,type CameraPointerPoint}from"./cameraHandPointer";

const TASKS="https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.2.0/vision_bundle.mjs";
const WASM="https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.2.0/wasm";
const MODEL="https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task";
type Landmark={x:number;y:number};
type HandLandmarker={detectForVideo:(video:HTMLVideoElement,timestamp:number)=>{landmarks?:Landmark[][]};close:()=>void};
type TargetName="look"|"speak";
async function createHandLandmarker():Promise<HandLandmarker>{
 const api=await import(/* @vite-ignore */ TASKS) as unknown as {FilesetResolver:{forVisionTasks:(url:string)=>Promise<unknown>};HandLandmarker:{createFromOptions:(fileset:unknown,options:unknown)=>Promise<HandLandmarker>}};
 const fileset=await api.FilesetResolver.forVisionTasks(WASM);
 return api.HandLandmarker.createFromOptions(fileset,{baseOptions:{modelAssetPath:MODEL,delegate:"CPU"},runningMode:"VIDEO",numHands:1,minHandDetectionConfidence:.55,minHandPresenceConfidence:.5,minTrackingConfidence:.5});
}
type Options={enabled:boolean;videoRef:{current:HTMLVideoElement|null};frameRef:{current:HTMLElement|null};zoomRef:{current:number};targetRef:(target:TargetName)=>HTMLButtonElement|null;onPoint?:()=>void;onAction:(target:TargetName)=>void};
export function useCameraHandPointer({enabled,videoRef,frameRef,zoomRef,targetRef,onAction,onPoint}:Options){
 const[status,setStatus]=useState<"loading"|"ready"|"noHand"|"error"|null>(null),[point,setPoint]=useState<CameraPointerPoint|null>(null),[skeleton,setSkeleton]=useState<(CameraPointerPoint|null)[]|null>(null),[target,setTarget]=useState<TargetName|null>(null),[pinching,setPinching]=useState(false);
 const actionRef=useRef(onAction),tracker=useRef(createCameraHandPressTracker()),pressTracker=tracker.current;
 const pointRef=useRef(onPoint),dwell=useRef(createCameraPointTracker());
 actionRef.current=onAction;pointRef.current=onPoint;
 const clearHand=useCallback(()=>{tracker.current.reset();setPoint(null);setSkeleton(null);setTarget(null);setPinching(false)},[]);
 const reset=useCallback(()=>{dwell.current.reset();clearHand()},[clearHand]);
 useEffect(()=>{
  if(!enabled){reset();setStatus(null);return}
  let cancelled=false,landmarker:HandLandmarker|undefined,lastVideoTime=-1,timer:number|undefined;
  setStatus("loading");
  const start=async()=>{
   try{
    landmarker=await createHandLandmarker();
    if(cancelled){landmarker.close();return}
    setStatus("noHand");
    const sample=()=>{
     const video=videoRef.current,frame=frameRef.current;
     if(cancelled||document.hidden||!video||!frame||!video.videoWidth||!video.videoHeight||video.currentTime===lastVideoTime)return;
     lastVideoTime=video.currentTime;
     try{
      const landmarks=landmarker!.detectForVideo(video,performance.now()).landmarks?.[0];
      if(!landmarks){dwell.current.update(null,performance.now());clearHand();setStatus("noHand");return}
      const videoRect=video.getBoundingClientRect(),frameRect=frame.getBoundingClientRect();
      // Account for CSS transform: scale(zoom) centered on the video element so zoomed coordinates stay aligned.
      const offsetX=videoRect.left+videoRect.width/2-frameRect.left-video.clientWidth/2;
      const offsetY=videoRect.top+videoRect.height/2-frameRect.top-video.clientHeight/2;
      const mappedSkeleton=mapCameraHandLandmarks(landmarks,video.videoWidth,video.videoHeight,video.clientWidth,video.clientHeight,zoomRef.current,offsetX,offsetY);
      const tip=mappedSkeleton[8]??null;
      setSkeleton(mappedSkeleton.some(Boolean)?mappedSkeleton:null);
      if(!tip){dwell.current.update(null,performance.now());tracker.current.reset();setPoint(null);setTarget(null);setPinching(false);setStatus("ready");pressTracker.update(null,false,performance.now());return}
      const x=tip.x,y=tip.y;
      let hit:TargetName|null=null;
      for(const name of ["look","speak"] as const){const button=targetRef(name),rect=button?.getBoundingClientRect();if(rect&&x>=rect.left-frameRect.left-28&&x<=rect.right-frameRect.left+28&&y>=rect.top-frameRect.top-28&&y<=rect.bottom-frameRect.top+28){hit=name;break}}
      const isPinching=isCameraHandPinching(landmarks),activated=pressTracker.update(hit,isPinching,performance.now());
      setPoint({x,y});setTarget(hit);setPinching(isPinching);setStatus("ready");
      const pointing=!hit&&isCameraHandPointing(landmarks,video.videoWidth/video.videoHeight);
      if(dwell.current.update(pointing?tip:null,performance.now()))pointRef.current?.();
      if(activated)actionRef.current(activated as TargetName);
     }catch{setStatus("error");reset()}
    };
    timer=window.setInterval(sample,110);
   }catch{if(!cancelled){setStatus("error");reset()}}
  };
  void start();
  return()=>{cancelled=true;if(timer!==undefined)window.clearInterval(timer);landmarker?.close();pressTracker.reset()};
 },[enabled,videoRef,frameRef,zoomRef,targetRef,reset,clearHand,pressTracker]);
 return{status,point,skeleton,target,pinching,reset};
}
