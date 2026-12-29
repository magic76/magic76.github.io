import {useEffect,useState} from "react";
import {getPiperVoiceSnapshot,PIPER_VOICE_ID,subscribePiperVoiceStatus} from "./learningPiper";

export function DuckVoiceStatus({locale}:{locale:string}){
 const [,bump]=useState(0);
 useEffect(()=>subscribePiperVoiceStatus(()=>bump(n=>n+1)),[]);
 const state=getPiperVoiceSnapshot(PIPER_VOICE_ID);
 const zh=locale.startsWith("zh"),ja=locale.startsWith("ja"),ko=locale.startsWith("ko");
 const ready=state.phase==="ready";
 let text:string;
 if(ready){
  text=zh?"🎙️ 語音：小鴨 Eleanor ＋ 小貓 Frank（Kitten 2 Pico 已就緒）":ja?"🎙️ 音声：Eleanor ＋ Frank（Kitten 2 Pico 準備完了）":ko?"🎙️ 음성: Eleanor + Frank (Kitten 2 Pico 준비됨)":"🎙️ Voice: Eleanor + Frank (Kitten 2 Pico Ready)";
 }else if(state.phase==="downloading"){
  text=zh?`⬇️ 語音模型載入中：${state.percent}%（13 MB，目前先用裝置語音）`:ja?`⬇️ 音声モデル読み込み中：${state.percent}%`:ko?`⬇️ 음성 모델 로딩 중: ${state.percent}%`:`⬇️ Loading Kitten 2 Pico voice: ${state.percent}% (using device voice)`;
 }else{
  text=zh?"🔊 語音：裝置內建語音":ja?"🔊 音声：端末の音声":ko?"🔊 음성: 기기 기본 음성":"🔊 Voice: Device speech";
 }
 return <p className={"duck-voice-status"+(ready?" is-ready":"")} role="status">{text}</p>;
}
