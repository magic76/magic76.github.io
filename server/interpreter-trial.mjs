// The interpreter reuses the existing server-owned voice window and its bounded reissues.
// This proof is not a provider credential: it authorizes replacement tokens only
// for this browser, this already charged window, and the fixed interpreter models.
const MODES=new Set(["speak","en","ja","ko","es","fr","de","it","vi","th","zh-Hant","pt-BR","id"]);
const encoder=new TextEncoder();
const encode=bytes=>btoa(String.fromCharCode(...bytes)).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
const decode=value=>Uint8Array.from(atob(value.replace(/-/g,"+").replace(/_/g,"/").padEnd(Math.ceil(value.length/4)*4,"=")),c=>c.charCodeAt(0));
export const validInterpreterMode=value=>MODES.has(value);
export const interpreterModel=mode=>mode==="speak"?"gemini-4-live":"gemini-4-live-translate";
async function signingKey(secret){
 if(typeof secret!=="string"||secret.length<32)throw Error("Interpreter signer unavailable");
 return crypto.subtle.importKey("raw",encoder.encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign","verify"]);
}
export async function signInterpreterProof({identity,visitor,windowId,deadline},secret){
 const payload=encode(encoder.encode(JSON.stringify({v:1,scope:"interpreter",identity,visitor,windowId,deadline})));
 const signature=await crypto.subtle.sign("HMAC",await signingKey(secret),encoder.encode("koolo-interpreter-v1."+payload));
 return payload+"."+encode(new Uint8Array(signature));
}
export async function verifyInterpreterProof(proof,visitor,secret,now=Date.now()){
 if(typeof proof!=="string"||proof.length>1024)return null;
 const parts=proof.split(".");
 if(parts.length!==2||parts.some(p=>!/^[A-Za-z0-9_-]+$/.test(p)))return null;
 try{
  if(!await crypto.subtle.verify("HMAC",await signingKey(secret),decode(parts[1]),encoder.encode("koolo-interpreter-v1."+parts[0])))return null;
  const body=JSON.parse(new TextDecoder().decode(decode(parts[0])));
  if(body.v!==1||body.scope!=="interpreter"||body.visitor!==visitor||
    typeof body.identity!=="string"||!(/^(guest:[a-f0-9]{64}|member:[a-f0-9-]{36})$/i.test(body.identity))||
    typeof body.windowId!=="string"||!(/^[a-f0-9-]{36}$/i.test(body.windowId))||
    !Number.isSafeInteger(body.deadline)||body.deadline<=now+1000||body.deadline>now+300000)return null;
  return body;
 }catch{return null}
}
