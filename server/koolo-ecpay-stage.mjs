/** Shared ECPay CheckMacValue helper. Sandbox handlers retired with #1353.
 * Public stage credentials are defaults only; live callers supply production keys.
 */
const TEST_KEY="pwFHCqoQZGmho4w6";
const TEST_IV="EkRm7iFT261dpevs";
const sha=async s=>[...new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s)))]
 .map(x=>x.toString(16).padStart(2,"0")).join("");
function encodeEcpay(s){
 // ECPay uses application/x-www-form-urlencoded with .NET special-char mapping
 // and lowercases the entire encoded source before SHA-256.
 return encodeURIComponent(s).replace(/[!'()*~]/g,c=>"%"+c.charCodeAt(0).toString(16).toUpperCase())
  .replace(/%20/g,"+").replace(/%21/g,"!").replace(/%2A/g,"*")
  .replace(/%28/g,"(").replace(/%29/g,")").replace(/%2D/g,"-")
  .replace(/%5F/g,"_").replace(/%2E/g,".");
}
export async function ecpayCheckMac(fields,key=TEST_KEY,iv=TEST_IV){
 const pairs=Object.entries(fields).filter(([name])=>name!=="CheckMacValue")
  .sort(([a],[b])=>a.toLowerCase().localeCompare(b.toLowerCase(),"en"))
  .map(([name,value])=>name+"="+String(value)).join("&");
 const raw="HashKey="+key+"&"+pairs+"&HashIV="+iv;
 return (await sha(encodeEcpay(raw).toLowerCase())).toUpperCase();
}
