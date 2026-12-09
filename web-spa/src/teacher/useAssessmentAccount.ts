import {useEffect,useState} from "react";
import {fetchAccountSession,type AccountSession} from "../lib/accountSession";

export function useAssessmentAccount(){
 const [state,setState]=useState<{loading:boolean;account:AccountSession|null;failed:boolean}>({loading:true,account:null,failed:false});
 useEffect(()=>{let active=true;
  void fetchAccountSession().then(account=>{if(active)setState({loading:false,account,failed:false})}).catch(()=>{if(active)setState({loading:false,account:null,failed:true})});
  return()=>{active=false};
 },[]);
 return state;
}
