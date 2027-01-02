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
type StagePhase="probing"|"loading"|"preparing"|"ready"|"failed";

export interface UseGodotStageOptions{
  mode:GodotStageMode;
  eligible?:boolean;
  directive:GodotStageDirective|null;
  replay:number;
  onOutcomeSupport?:(supported:boolean)=>void;
  /** Optional fallback to the standalone wake-up morning preview when universal preview is not built yet. */
  legacyMorningFallback?:{
    eligible:boolean;
    line:number;
    playing:boolean;
  };
}

export interface UseGodotStageResult{
  frame:React.RefObject<HTMLIFrameElement|null>;
  /** True while Godot owns the stage (probing/loading/ready); suppresses old Canvas 2D to prevent flicker. */
  active:boolean;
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
  const {mode,eligible=true,directive,replay,legacyMorningFallback,onOutcomeSupport}=options;
  const outcomeSupportRef=useRef(onOutcomeSupport);
  outcomeSupportRef.current=onOutcomeSupport;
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
  const allowLegacy=Boolean(legacyMorningFallback?.eligible)&&isLoopbackHost(hostname);
  const allowLegacyRef=useRef(allowLegacy);
  useEffect(()=>{
    allowLegacyRef.current=allowLegacy;
  },[allowLegacy]);
  const [phase,setPhase]=useState<StagePhase>("probing");
  const [runtime,setRuntime]=useState<StageRuntimeKind|null>(null);

  useEffect(()=>{
    if(!enabled){outcomeSupportRef.current?.(false);return;}
    const controller=new AbortController();
    const fail=()=>{
      controller.abort();
      setPhase("failed");
      setRuntime(null);
      outcomeSupportRef.current?.(false);
    };
    const timer=window.setTimeout(fail,STAGE_BOOT_TIMEOUT_MS);

    function receive(event:MessageEvent){
      if(event.origin!==window.location.origin||!frame.current||event.source!==frame.current.contentWindow){
        return;
      }
      const msg=parseStageGuestMessage(event.data);
      if(!msg)return;
      if(msg.type==="failed"){
        fail();
        return;
      }
      if(msg.type==="ready"){
        previousKey.current="";
        outcomeSupportRef.current?.(!msg.legacy&&msg.protocolVersion>=3);
        // v1 release assets can briefly coexist with a newly deployed SPA.
        if(msg.legacy||msg.protocolVersion<2){window.clearTimeout(timer);setPhase("ready")}
        else setPhase("preparing");
      }else if(msg.type==="prepared"){
        window.clearTimeout(timer);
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
      if(allowLegacyRef.current){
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
      setPhase("failed");
      setRuntime(null);
    })();

    return()=>{
      controller.abort();
      window.clearTimeout(timer);
      window.removeEventListener("message",receive);
    };
  },[enabled]);

  const active=enabled&&phase!=="failed";
  const ready=active&&phase==="ready"&&runtime!==null;
  const bridgeReady=active&&(phase==="preparing"||phase==="ready")&&runtime!==null;
  const legacyLine=legacyMorningFallback?.line??0;
  const legacyPlaying=legacyMorningFallback?.playing??false;

  useEffect(()=>{
    if(!bridgeReady)return;
    const stage=frame.current?.contentWindow as StageBridgeWindow|null;
    try{
      if(runtime==="universal"){
        if(!directive)return;
        if(!stage?.applyStageDirective)throw new Error("Missing universal Godot stage bridge");
        const key=stageCueKey(directive,replay);
        const payload:GodotStageDirective={...directive,playing:ready&&directive.playing,speaking:ready&&directive.speaking,restart:key!==previousKey.current};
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
        setPhase("failed");
        setRuntime(null);
      },0);
      return()=>window.clearTimeout(id);
    }
  },[bridgeReady,ready,runtime,directive,replay,legacyLine,legacyPlaying]);

  let src:string|undefined;
  if(active&&(phase==="loading"||phase==="preparing"||phase==="ready")){
    if(runtime==="universal"){
      const params=new URLSearchParams({stage:"1",mode,coat,v:"25"});
      src=`${UNIVERSAL_STAGE_BASE}?${params.toString()}`;
    }else if(runtime==="legacy-morning"){
      const params=new URLSearchParams({stage:"1"});
      if(coat==="classic")params.set("coat","classic");
      src=`${LEGACY_MORNING_BASE}?${params.toString()}`;
    }
  }

  return {frame,active,ready,src,runtime,coat,reducedMotion};
}
