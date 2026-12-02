import type{FriendProfile}from"./friendProfiles";
export function FriendAvatar({friend,className="",decorative=false}:{friend:FriendProfile;className?:string;decorative?:boolean}){
 return <img className={"crew-friend-avatar "+className} src={friend.avatar} width="48" height="48" alt={decorative?"":friend.name} aria-hidden={decorative||undefined} loading="lazy"/>;
}
