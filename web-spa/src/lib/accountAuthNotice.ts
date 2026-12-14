/** Display-only OAuth result. Never infer an authenticated session from URL parameters. */
export function accountAuthNoticeKey(reason:string|null,signedIn:boolean){
 if(!reason)return null;
 if(signedIn)return "auth.verificationIncomplete";
 if(reason==="cancelled")return "auth.cancelled";
 if(reason==="unavailable")return "auth.unavailable";
 return "auth.failed";
}

/** Consume only OAuth failure diagnostics, preserving account-link and other parameters. */
export function consumeAccountAuthError(query:URLSearchParams){
 if(!query.has("auth_error"))return null;
 const next=new URLSearchParams(query);
 for(const key of ["auth_error","auth_stage","auth_reason"])next.delete(key);
 return next;
}
