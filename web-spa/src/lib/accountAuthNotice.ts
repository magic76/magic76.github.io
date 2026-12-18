/** Display-only OAuth result. Never infer an authenticated session from URL parameters. */
export function accountAuthNoticeKey(reason:string|null,signedIn:boolean){
 if(!reason)return null;
 if(signedIn)return "auth.verificationIncomplete";
 if(reason==="cancelled")return "auth.cancelled";
 if(reason==="unavailable")return "auth.unavailable";
 return "auth.failed";
}

/** Display only fixed LINE diagnostic codes, never text received from a callback URL. */
const lineAuthCodes=new Set(["L11","L12","L13","L14","L20","L30","L40","L50"]);
export function readLineAuthCode(query:URLSearchParams){
 const code=query.get("auth_diag");
 return query.get("auth_error")==="failed"&&code&&lineAuthCodes.has(code)?code:null;
}

/** Consume only OAuth failure diagnostics, preserving account-link and other parameters. */
export function consumeAccountAuthError(query:URLSearchParams){
 if(!query.has("auth_error"))return null;
 const next=new URLSearchParams(query);
 for(const key of ["auth_error","auth_stage","auth_reason","auth_diag"])next.delete(key);
 return next;
}
