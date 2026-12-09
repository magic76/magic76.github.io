import {useEffect,useState,useSyncExternalStore} from "react";
import {fetchAccountSession,getAssessmentMemberId,subscribeAssessmentMember,type AccountSession} from "../lib/accountSession";

export function useAssessmentAccount(){
 const memberId=useSyncExternalStore(subscribeAssessmentMember,getAssessmentMemberId,()=>null);
 const [state,setState]=useState<{loading:boolean;account:AccountSession|null;failed:boolean}>({loading:true,account:null,failed:false});
 useEffect(()=>{let active=true;
  void fetchAccountSession().then(account=>{if(active)setState({loading:false,account,failed:false})}).catch(()=>{if(active)setState({loading:false,account:null,failed:true})});
  return()=>{active=false};
 },[memberId]);
 // Do not mount the previous member while a new identity is being resolved.
 return state.account?.user?.id!==undefined&&state.account.user.id!==memberId?{loading:true,account:null,failed:false}:state;
}
