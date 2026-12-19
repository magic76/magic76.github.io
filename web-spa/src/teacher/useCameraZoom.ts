import {useCallback,useRef,useState,type RefObject,type TouchEvent as ReactTouchEvent} from "react";
import {applyCameraZoom,readCameraZoomCapability,type CameraZoomCapability} from "./cameraFocus";

export function useCameraZoom(active:boolean,streamRef:RefObject<MediaStream|null>){
 const [zoom,setZoom]=useState(1);
 const zoomRef=useRef(1);
 const hardwareZoomCapRef=useRef<CameraZoomCapability|null>(null);
 const displayZoomRef=useRef(1);
 const zoomPendingRef=useRef<number|null>(null);
 const zoomApplyingRef=useRef(false);
 const pinchStart=useRef<{distance:number;zoom:number}|null>(null);
 const resetZoom=useCallback((track?:MediaStreamTrack)=>{
  const cap=track&&readCameraZoomCapability(track);
  hardwareZoomCapRef.current=cap?.supported?cap:null;
  displayZoomRef.current=cap?.supported?cap.current:1;
  pinchStart.current=null;
  zoomPendingRef.current=null;
  zoomRef.current=1;
  setZoom(1);
 },[]);
 const flushHardwareZoom=useCallback(async()=>{
  if(zoomApplyingRef.current)return;
  zoomApplyingRef.current=true;
  try{
   while(zoomPendingRef.current!==null){
    const next=zoomPendingRef.current;zoomPendingRef.current=null;
    const track=streamRef.current?.getVideoTracks()[0];
    if(!track)break;
    const res=await applyCameraZoom(track,next);
    if(res.applied&&track===streamRef.current?.getVideoTracks()[0]){
     displayZoomRef.current=res.zoom;
     if(zoomRef.current!==1){zoomRef.current=1;setZoom(1)}
    }
   }
  }finally{zoomApplyingRef.current=false}
 },[streamRef]);
 const setZoomLevel=(value:number)=>{
  const hw=hardwareZoomCapRef.current;
  if(hw?.supported){
   const step=Math.max(.05,hw.step);
   const next=Number(Math.max(hw.min,Math.min(hw.max,Math.round(value/step)*step)).toFixed(2));
   displayZoomRef.current=next;
   zoomPendingRef.current=next;
   void flushHardwareZoom();
   return;
  }
  const next=Number(Math.max(1,Math.min(3,Math.round(value*20)/20)).toFixed(2));
  zoomRef.current=next;displayZoomRef.current=next;setZoom(next);
 };
 const onCameraTouchStart=(event:ReactTouchEvent<HTMLDivElement>)=>{if(!active||event.touches.length!==2)return;const[a,b]=Array.from(event.touches);pinchStart.current={distance:Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY),zoom:displayZoomRef.current}};
 const onCameraTouchMove=(event:ReactTouchEvent<HTMLDivElement>)=>{const start=pinchStart.current;if(!active||event.touches.length!==2||!start)return;event.preventDefault();const[a,b]=Array.from(event.touches),distance=Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);if(start.distance>0)setZoomLevel(start.zoom*distance/start.distance)};
 const onCameraTouchEnd=(event:ReactTouchEvent<HTMLDivElement>)=>{if(event.touches.length<2)pinchStart.current=null};
 return {zoom,zoomRef,resetZoom,pinchStart,onCameraTouchStart,onCameraTouchMove,onCameraTouchEnd};
}
