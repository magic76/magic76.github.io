import{type Ref}from"react";
import{FriendAvatar}from"./FriendAvatar";
import type{FriendProfile}from"./friendProfiles";
export function FriendCallAvatar({friend,state,visualState,connected,muted,ref}:{friend:FriendProfile;state:string;visualState:string;connected:boolean;muted:boolean;ref:Ref<HTMLDivElement>}){
 return <div ref={ref} className={"friend-live-avatar "+(state==="speaking"?"speaking":"")} data-state={visualState} data-voice-connected={connected||undefined} data-output-muted={muted||undefined}><FriendAvatar friend={friend}/></div>;
}
