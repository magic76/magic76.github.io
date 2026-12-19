import {lazy,Suspense,useState} from "react";
import {Link,useLocation} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {QuickDialog} from "../components/QuickDialog";
import {teacherVoiceSignInTo} from "../lib/teacherVoiceSignIn";

import "./teacherVoiceSignIn.css";

const AccountSignIn=lazy(()=>import("../pages/AccountPage").then(module=>({default:module.AccountPage})));

export function TeacherVoiceSignIn({inTeacherCall,linkTarget,onSignedIn}:{inTeacherCall:boolean;linkTarget:{target?:string;rel?:string};onSignedIn:()=>void}){
 const {t}=useTranslation(["voice","common"]);
 const {pathname,search}=useLocation();
 const [open,setOpen]=useState(false);
 const to=inTeacherCall?teacherVoiceSignInTo(pathname,search):"/account";
 if(to==="/account"||linkTarget.target)return <Link className="btn" to={to} {...linkTarget}>{t("guestTrial.signInAction")}</Link>;
 return <>
  <button className="btn" type="button" aria-haspopup="dialog" onClick={()=>setOpen(true)}>{t("guestTrial.signInAction")}</button>
  {open&&<QuickDialog title={t("common:auth.choose")} onClose={()=>setOpen(false)}>
   <div className="crew-teacher-signin-sheet">
    <p>{t("guestTrial.signInToTry")}</p>
    <Suspense fallback={<p role="status">{t("common:auth.loading")}</p>}>
     <AccountSignIn onTeacherVoiceSignIn={()=>{setOpen(false);onSignedIn()}}/>
    </Suspense>
   </div>
  </QuickDialog>}
 </>;
}
