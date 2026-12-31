import {useEffect,useRef,useState} from "react";
import {
  isGodotStageEnabled,
  isLoopbackHost,
  LEGACY_MORNING_BASE,
  LEGACY_MORNING_MARKER,
  parseStageGuestMessage,
  resolveGodotStageCoat,
  serializeStageDirective,
  stageCueKey,
  UNIVERSAL_STAGE_BASE,
  UNIVERSAL_STAGE_MARKER,
  type GodotStageCoat,
  type GodotStageDirective,
  type GodotStageMode,
} from "./godotStageProtocol";

type StageBridgeWindow=Window & {
  applyStageDirective?:(json:string)=>void;
  lessonCue?:(line:number,playing:boolean,restart:boolean)=>void;
};

type StageRuntimeKind="universal"|"legacy-morning";

export interface UseGodotStageOptions{
  mode:GodotStageMode;
  eligible?:boolean;
  directive:GodotStageDirective|null;
  replay:number;
  /** Optional fallback to the standalone wake-up morning preview when universal preview is not built yet. */
  legacyMorningFallback?:{
    eligible:boolean;
    line:number;
    playing:boolean;
  };
}

export interface UseGodotStageResult{
  frame:React.RefObject<HTMLIFrameElement|null>;
  ready:boolean;
  src:string|undefined;
  runtime:StageRuntimeKind|null;
  coat:GodotStageCoat;
  reducedMotion:boolean;
}

const STAGE_BOOT_TIMEOUT_MS=20000;

async function probeMarker(url:string,expected:string,signal:AbortSignal):Promise<boolean>{
  try{
    const res=await fetch(url,{signal,cache:"no-store"});
    if(!res.ok)return false;
    const text=(await res.text()).trim();
    return text===expected;
  }catch{
    return false;
  }
}

export function useGodotStage(options:UseGodotStageOptions):UseGodotStageResult{
  const {mode,eligible=true,directive,replay,legacyMorningFallback}=options;
  const search=typeof window!=="undefined"?window.location.search:"";
  const hash=typeof window!=="undefined"?window.location.hash:"";
  const hostname=typeof window!=="undefined"?window.location.hostname:"";
  const enabled=isGodotStageEnabled(search,hostname,eligible,hash);
  const coat=resolveGodotStageCoat(search,hash);
  const reducedMotion=typeof window!=="undefined"&&typeof window.matchMedia==="function"
    ?window.matchMedia("(prefers-reduced-motion: reduce)").matches
    :false;

  const frame=useRef<HTMLIFrameElement|null>(null);
  const previousKey=useRef("");
  const [phase,setPhase]=useState<"off"|"loading"|"ready">("off");
  const [runtime,setRuntime]=useState<StageRuntimeKind|null>(null);
  const allowLegacy=Boolean(legacyMorningFallback?.eligible)&&isLoopbackHost(hostname);

  useEffect(()=>{
    if(!enabled)return;
    const controller=new AbortController();
    const stop=()=>{
      controller.abort();
      setPhase("off");
      setRuntime(null);
    };
    const timer=window.setTimeout(stop,STAGE_BOOT_TIMEOUT_MS);

    function receive(event:MessageEvent){
      if(event.origin!==window.location.origin||!frame.current||event.source!==frame.current.contentWindow){
        return;
      }
      const msg=parseStageGuestMessage(event.data);
      if(!msg)return;
      if(msg.type==="failed"){
        stop();
        return;
      }
      if(msg.type==="ready"){
        window.clearTimeout(timer);
        previousKey.current="";
        setPhase("ready");
      }
    }

    window.addEventListener("message",receive);
    void (async()=>{
      const hasUniversal=await probeMarker(
        `${UNIVERSAL_STAGE_BASE}ready.txt`,
        UNIVERSAL_STAGE_MARKER,
        controller.signal,
      );
      if(controller.signal.aborted)return;
      if(hasUniversal){
        setRuntime("universal");
        setPhase("loading");
        return;
      }
      if(allowLegacy){
        const hasLegacy=await probeMarker(
          `${LEGACY_MORNING_BASE}ready.txt`,
          LEGACY_MORNING_MARKER,
          controller.signal,
        );
        if(controller.signal.aborted)return;
        if(hasLegacy){
          setRuntime("legacy-morning");
          setPhase("loading");
          return;
        }
      }
      window.clearTimeout(timer);
    })();

    return()=>{
      controller.abort();
      window.clearTimeout(timer);
      window.removeEventListener("message",receive);
      setPhase("off");
      setRuntime(null);
    };
  },[enabled,allowLegacy]);

  const ready=enabled&&phase==="ready"&&runtime!==null;
  const legacyLine=legacyMorningFallback?.line??0;
  const legacyPlaying=legacyMorningFallback?.playing??false;

  useEffect(()=>{
    if(!ready)return;
    const stage=frame.current?.contentWindow as StageBridgeWindow|null;
    try{
      if(runtime==="universal"){
        if(!directive)return;
        if(!stage?.applyStageDirective)throw new Error("Missing universal Godot stage bridge");
        const key=stageCueKey(directive,replay);
        const payload:GodotStageDirective={...directive,restart:key!==previousKey.current};
        stage.applyStageDirective(serializeStageDirective(payload));
        previousKey.current=key;
      }else if(runtime==="legacy-morning"){
        if(!stage?.lessonCue)throw new Error("Missing legacy Godot morning bridge");
        const key=`legacy:${legacyLine}:${replay}`;
        stage.lessonCue(legacyLine,legacyPlaying,key!==previousKey.current);
        previousKey.current=key;
      }
    }catch{
      const id=window.setTimeout(()=>{
        setPhase("off");
        setRuntime(null);
      },0);
      return()=>window.clearTimeout(id);
    }
  },[ready,runtime,directive,replay,legacyLine,legacyPlaying]);

  let src:string|undefined;
  if(enabled&&phase!=="off"){
    if(runtime==="universal"){
      const params=new URLSearchParams({stage:"1",mode,coat});
      src=`${UNIVERSAL_STAGE_BASE}index.html?${params.toString()}`;
    }else if(runtime==="legacy-morning"){
      const params=new URLSearchParams({stage:"1"});
      if(coat==="classic")params.set("coat","classic");
      src=`${LEGACY_MORNING_BASE}index.html?${params.toString()}`;
    }
  }

  return {frame,ready,src,runtime,coat,reducedMotion};
}
