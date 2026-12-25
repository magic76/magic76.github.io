import type{TeacherProfile}from"./teacherProfiles";
/** All 16 teachers use one 384x384 photographic portrait via profile.avatar. */
export function TeacherAvatar({profile,className="",decorative=false,portrait=false,image}:{profile:TeacherProfile;className?:string;decorative?:boolean;portrait?:boolean;image?:string}){
 return <span className={"teacher-avatar-image "+className}
  role={decorative?undefined:"img"} aria-hidden={decorative||undefined}
  aria-label={decorative?undefined:profile.name}
  style={{backgroundImage:"url("+(image||profile.avatar)+")",
   backgroundPosition:"center 30%",
   // Square portraits in a tall frame: scale by height so the browser crops
   // the sides without stretching the face.
   backgroundSize:portrait?"auto 100%":"cover",backgroundRepeat:"no-repeat"}}
 />;
}
