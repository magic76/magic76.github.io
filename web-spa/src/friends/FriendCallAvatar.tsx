import{useEffect,type Ref}from"react";
import{FriendAvatar}from"./FriendAvatar";
import{CallAvatarStage,type AvatarAudioRef}from"../live/CallAvatarStage";
import type{FriendProfile}from"./friendProfiles";
export function FriendCallAvatar({friend,active,state,visualState,connected,muted,audio,ref}:{friend:FriendProfile;active:boolean;state:string;visualState:string;connected:boolean;muted:boolean;audio:AvatarAudioRef;ref:Ref<HTMLDivElement>}){
 useEffect(()=>{audio.speaking=state==="speaking";return()=>{audio.speaking=false}},[audio,state]);
 return <div ref={ref} className={"friend-live-avatar "+(state==="speaking"?"speaking":"")} data-state={visualState} data-voice-connected={connected||undefined} data-output-muted={muted||undefined}>{friend.id==="zoe"&&active?<CallAvatarStage id={friend.id} name={friend.name} fallback={friend.avatar} audio={audio}><FriendAvatar friend={friend}/></CallAvatarStage>:<FriendAvatar friend={friend}/>}</div>;
}
