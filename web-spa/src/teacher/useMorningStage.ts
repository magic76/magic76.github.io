import {useEffect,useRef,useState} from "react";

type StageWindow=Window & {lessonCue?:(line:number,playing:boolean,restart:boolean)=>void};
const base="/godot-morning-preview/";

export function useMorningStage(eligible:boolean,line:number,playing:boolean,replay:number){
  const enabled=eligible&&typeof window!=="undefined"&&
    ["localhost","127.0.0.1","[::1]"].includes(window.location.hostname)&&
    new URLSearchParams(window.location.search).get("duckStage")==="godot";
  const frame=useRef<HTMLIFrameElement>(null);
  const previous=useRef("");
  const [phase,setPhase]=useState<"off"|"loading"|"ready">("off");
  useEffect(()=>{
    if(!enabled)return;
    const controller=new AbortController();
    const stop=()=>{
      controller.abort();
      setPhase("off");
    };
    const timer=window.setTimeout(stop,20000);
    function receive(event:MessageEvent){
      if(event.origin!==location.origin||!frame.current||event.source!==frame.current.contentWindow)return;
      if(event.data==="koolo-morning-failed")stop();
      if(event.data==="koolo-morning-ready"){
        window.clearTimeout(timer);
        previous.current="";
        setPhase("ready");
      }
    }
    window.addEventListener("message",receive);
    void fetch(base+"ready.txt",{signal:controller.signal,cache:"no-store"})
      .then(r=>r.ok?r.text():"")
      .then(marker=>{
        if(!controller.signal.aborted&&marker==="morning-v3")setPhase("loading");
      }).catch(()=>{/* Keep the original canvas when preview files are absent. */});
    return()=>{
      controller.abort();
      window.clearTimeout(timer);
      window.removeEventListener("message",receive);
      setPhase("off");
    };
  },[enabled]);

  const ready=enabled&&phase==="ready";
  useEffect(()=>{
    if(!ready)return;
    const stage=frame.current?.contentWindow as StageWindow|null;
    const key=line+":"+replay;
    try{
      if(!stage?.lessonCue)throw new Error("Missing Godot lesson bridge");
      stage.lessonCue(line,playing,key!==previous.current);
      previous.current=key;
    }catch{
      const id=window.setTimeout(()=>setPhase("off"),0);
      return()=>window.clearTimeout(id);
    }
  },[ready,line,playing,replay]);
  return {frame,ready,src:enabled&&phase!=="off"?base+"index.html?stage":undefined};
}
