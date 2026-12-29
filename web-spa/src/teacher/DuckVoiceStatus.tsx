import {useEffect,useState} from "react";
import {getPiperVoiceSnapshot,PIPER_CAT_VOICE_ID,PIPER_VOICE_ID,subscribePiperVoiceStatus} from "./learningPiper";

export function DuckVoiceStatus({locale}:{locale:string}){
 const [,bump]=useState(0);
 useEffect(()=>subscribePiperVoiceStatus(()=>bump(n=>n+1)),[]);
 const duck=getPiperVoiceSnapshot(PIPER_VOICE_ID);
 const cat=getPiperVoiceSnapshot(PIPER_CAT_VOICE_ID);
 const zh=locale.startsWith("zh"),ja=locale.startsWith("ja"),ko=locale.startsWith("ko");
 const bothReady=duck.phase==="ready"&&cat.phase==="ready";
 const downloading=duck.phase==="downloading"||cat.phase==="downloading";
 let text:string;
 if(bothReady){
  text=zh?"🎙️ 語音：小鴨 LJSpeech ＋ 小貓 Bryce（已就緒）":ja?"🎙️ 音声：LJSpeech ＋ Bryce（準備完了）":ko?"🎙️ 음성: LJSpeech + Bryce (준비됨)":"🎙️ Voice: LJSpeech + Bryce (Ready)";
 }else if(downloading){
  const dStr=duck.phase==="ready"?"100%":`${duck.percent}%`;
  const cStr=cat.phase==="ready"?"100%":`${cat.percent}%`;
  text=zh?`⬇️ 語音模型載入中：小鴨 ${dStr} · 小貓 ${cStr}（目前先用裝置語音）`:ja?`⬇️ 音声読み込み中：${dStr} / ${cStr}`:ko?`⬇️ 음성 모델 로딩 중: ${dStr} / ${cStr}`:`⬇️ Loading voices: Duck ${dStr} · Cat ${cStr} (using device voice)`;
 }else if(duck.phase==="ready"){
  text=zh?"🎙️ 語音：小鴨 LJSpeech（已就緒）":ja?"🎙️ 音声：LJSpeech（準備完了）":ko?"🎙️ 음성: LJSpeech (준비됨)":"🎙️ Voice: LJSpeech (Ready)";
 }else{
  text=zh?"🔊 語音：裝置內建語音":ja?"🔊 音声：端末の音声":ko?"🔊 음성: 기기 기본 음성":"🔊 Voice: Device speech";
 }
 return <p className={"duck-voice-status"+(bothReady||duck.phase==="ready"?" is-ready":"")} role="status">{text}</p>;
}
