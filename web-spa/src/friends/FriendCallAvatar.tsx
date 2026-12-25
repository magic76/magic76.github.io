import{useEffect,type Ref}from"react";
import{FriendAvatar}from"./FriendAvatar";
import{FRIEND_SCENE_PORTRAITS}from"./friendScenePortraits";
import type{FriendProfile}from"./friendProfiles";
export function FriendCallAvatar({friend,state,visualState,connected,muted,ref}:{friend:FriendProfile;state:string;visualState:string;connected:boolean;muted:boolean;ref:Ref<HTMLDivElement>}){
 const scenePortrait=FRIEND_SCENE_PORTRAITS[friend.id]||friend.avatar;
 useEffect(()=>{
  const root=document.documentElement;
  root.style.setProperty("--call-bg-image",`url("${scenePortrait}")`);
  return()=>{root.style.removeProperty("--call-bg-image")};
 },[scenePortrait]);
 return <div ref={ref} className={"friend-live-avatar "+(state==="speaking"?"speaking":"")} data-state={visualState} data-voice-connected={connected||undefined} data-output-muted={muted||undefined}><FriendAvatar friend={friend} image={scenePortrait}/><span className="call-ripple" aria-hidden="true"/></div>;
}
