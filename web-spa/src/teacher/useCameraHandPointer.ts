import{useCallback,useEffect,useRef,useState}from"react";
import{classifyCameraHandGesture,createCameraGestureTracker,createCameraPointTracker,isCameraHandPointing,mapCameraHandLandmarks,type CameraHandGesture,type CameraPointerPoint}from"./cameraHandPointer";

const TASKS="https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.2.0/vision_bundle.mjs";
const WASM="https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.2.0/wasm";
const MODEL="https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task";
type Landmark={x:number;y:number};
type HandLandmarker={detectForVideo:(video:HTMLVideoElement,timestamp:number)=>{landmarks?:Landmark[][]};close:()=>void};
type TargetName=CameraHandGesture;
async function createHandLandmarker():Promise<HandLandmarker>{
 const api=await import(/* @vite-ignore */ TASKS) as unknown as {FilesetResolver:{forVisionTasks:(url:string)=>Promise<unknown>};HandLandmarker:{createFromOptions:(fileset:unknown,options:unknown)=>Promise<HandLandmarker>}};
 const fileset=await api.FilesetResolver.forVisionTasks(WASM);
 return api.HandLandmarker.createFromOptions(fileset,{baseOptions:{modelAssetPath:MODEL,delegate:"CPU"},runningMode:"VIDEO",numHands:1,minHandDetectionConfidence:.55,minHandPresenceConfidence:.5,minTrackingConfidence:.5});
}
type Options={enabled:boolean;videoRef:{current:HTMLVideoElement|null};frameRef:{current:HTMLElement|null};zoomRef:{current:number};targetRef?:(target:TargetName)=>HTMLButtonElement|null;onPoint?:()=>void;onAction:(target:TargetName)=>void};
export function useCameraHandPointer({enabled,videoRef,frameRef,zoomRef,onAction,onPoint}:Options){
 const[status,setStatus]=useState<"loading"|"ready"|"noHand"|"error"|null>(null),[point,setPoint]=useState<CameraPointerPoint|null>(null),[skeleton,setSkeleton]=useState<(CameraPointerPoint|null)[]|null>(null),[target,setTarget]=useState<TargetName|null>(null),[pinching,setPinching]=useState(false);
 const actionRef=useRef(onAction),tracker=useRef(createCameraGestureTracker()),gestureTracker=tracker.current;
 const pointRef=useRef(onPoint),dwell=useRef(createCameraPointTracker());
 actionRef.current=onAction;pointRef.current=onPoint;
 const clearHand=useCallback(()=>{setPoint(null);setSkeleton(null);setTarget(null);setPinching(false)},[]);
 const reset=useCallback(()=>{dwell.current.reset();tracker.current.reset();clearHand()},[clearHand]);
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
      const now=performance.now();
      if(!landmarks){dwell.current.update(null,now);gestureTracker.update(null,now);clearHand();setStatus("noHand");return}
      const videoRect=video.getBoundingClientRect(),frameRect=frameRef.current!.getBoundingClientRect();
      // Account for CSS transform: scale(zoom) centered on the video element so zoomed coordinates stay aligned.
      const offsetX=videoRect.left+videoRect.width/2-frameRect.left-video.clientWidth/2;
      const offsetY=videoRect.top+videoRect.height/2-frameRect.top-video.clientHeight/2;
      const fit=getComputedStyle(video).objectFit==="cover"?"cover":"contain";
      const mappedSkeleton=mapCameraHandLandmarks(landmarks,video.videoWidth,video.videoHeight,video.clientWidth,video.clientHeight,zoomRef.current,offsetX,offsetY,fit);
      const tip=mappedSkeleton[8]??null;
      const aspect=video.videoWidth/video.videoHeight;
      const gesture=classifyCameraHandGesture(landmarks,aspect);
      const activated=gestureTracker.update(gesture,now,landmarks[9]);
      setSkeleton(mappedSkeleton.some(Boolean)?mappedSkeleton:null);
      setPoint(tip);setTarget(gesture);setPinching(Boolean(gesture));setStatus("ready");
      const pointing=!gesture&&Boolean(tip)&&isCameraHandPointing(landmarks,aspect);
      if(dwell.current.update(pointing?tip:null,now))pointRef.current?.();
      if(activated)actionRef.current(activated);
     }catch{setStatus("error");reset()}
    };
    timer=window.setInterval(sample,110);
   }catch{if(!cancelled){setStatus("error");reset()}}
  };
  void start();
  return()=>{cancelled=true;if(timer!==undefined)window.clearInterval(timer);landmarker?.close();gestureTracker.reset()};
 },[enabled,videoRef,frameRef,zoomRef,reset,clearHand,gestureTracker]);
 return{status,point,skeleton,target,pinching,reset};
}
