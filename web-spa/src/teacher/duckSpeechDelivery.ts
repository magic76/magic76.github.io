import type {ShowSceneBeat} from "./useDuckShowCanvas";

// The B audition's direction (tempo, semitones) is authored per turn.
const hardHardlyDirection:Record<string,readonly [number,number]>={
 "hardly-job":[1.05,.3],"hardly-guard":[1.08,.6],"hardly-other-guards":[.99,0],
 "hardly-so-do-i":[1.1,.5],"hardly-monitor":[1.03,.55],"hardly-caught-mouse":[1,-.35],
 "hardly-a-mouse":[1.04,.9],"hardly-usb":[1,-.2],"hardly-computer":[1.06,.8],
 "hardly-sleeping":[1.03,-.2],"hardly-contrast":[.95,0],"hardly-quiz":[.98,.25],
 "hardly-answer":[1.03,.45],"hardly-actually":[1.01,.25],"hardly-recap":[1,-.35]
};

export function duckSpeechDelivery(beat:Pick<ShowSceneBeat,"id"|"cue"|"speaker">,text:string){
 const emphasis=/[!?]/.test(text),cat=beat.speaker==="cat";
 const direction=hardHardlyDirection[beat.id]??(
  beat.cue==="repeat"||beat.cue==="recap"?[.95,0]:
  beat.cue==="answer"?[.98,.25]:
  emphasis?[cat?1.07:1.04,cat ? .55 : .35]:[cat?1.03:1,.1]
 );
 const rateScale=direction[0],piperPitchScale=2**(direction[1]/12);
 return {rateScale,piperPitchScale,pitch:(cat ? .72 : 1)*piperPitchScale,expressive:true as const};
}

export function duckSpeechGap(beat:Pick<ShowSceneBeat,"id"|"cue"|"speaker"|"pauseMs">,next?:Pick<ShowSceneBeat,"speaker">){
 if(beat.cue==="answer"||beat.cue==="repeat"||beat.cue==="recap")return beat.pauseMs??480;
 // Preserve the hand-directed B audition pauses, not a generic fixed gap.
 if(hardHardlyDirection[beat.id]&&beat.pauseMs!=null)return beat.pauseMs;
 return next&&next.speaker!==beat.speaker?220:340;
}
