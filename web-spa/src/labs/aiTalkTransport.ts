import {EXPERIMENTAL_LIVE_MODEL} from "../live/adminLiveModel";
import {isMeteredVoiceToken,openMeteredGuestSocket} from "../lib/meteredGuestVoice";
import type {GuestDiscussionGrant} from "../lib/guestTrial";
import type {TalkSession} from "./talkSession.mjs";

type Transport=Pick<ConstructorParameters<typeof TalkSession>[1],"socket"|"play"|"cutPlayback"|"playbackDelay">;

// One transport per discussion: preserve the same grant, audio clock and generation guard.
export function createAiTalkTransport(ctx:AudioContext,nextPlay:{current:number},isCurrent:()=>boolean,grant?:GuestDiscussionGrant):Transport{
 const scheduledSources=new Set<AudioBufferSourceNode>();
 return {
    socket:(keyValue,socketModel,index)=>{
     const credential=grant?(index===0?grant.token:grant.partnerToken):keyValue;
     const url=grant?"wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained?access_token=":"wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage."+(socketModel===EXPERIMENTAL_LIVE_MODEL?"v1beta":"v1alpha")+".GenerativeService.BidiGenerateContent?key=";
     const ws=grant&&isMeteredVoiceToken(credential)?openMeteredGuestSocket(credential):new WebSocket(url+encodeURIComponent(credential));
     ws.binaryType="arraybuffer";return ws;
    },
    play:samples=>{
     if(!isCurrent()||ctx.state!=="running")throw Error("Playback stopped");
     const buffer=ctx.createBuffer(1,samples.length,24000);
     const floats=buffer.getChannelData(0);
     for(let i=0;i<samples.length;i++)floats[i]=samples[i]/32768;
     const source=ctx.createBufferSource();source.buffer=buffer;source.connect(ctx.destination);
     const time=Math.max(ctx.currentTime+.025,nextPlay.current);
     if(time-ctx.currentTime>30)throw Error("Playback queue limit");
     scheduledSources.add(source);
     source.onended=()=>{scheduledSources.delete(source);source.disconnect()};
     source.start(time);nextPlay.current=time+buffer.duration;
    },
    cutPlayback:()=>{
     for(const source of scheduledSources){try{source.stop()}catch{/* already stopped */}source.disconnect()}
     scheduledSources.clear();nextPlay.current=ctx.currentTime;
    },
    playbackDelay:()=>Math.max(0,(nextPlay.current-ctx.currentTime)*1000)+100,
 };
}
