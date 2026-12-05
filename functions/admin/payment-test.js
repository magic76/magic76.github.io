import {verifyAccess} from "../api/usage/report";
import {newebpayTestPage,newebpayTestPost} from "../../server/koolo-newebpay-live-test.mjs";
const provider=context=>new URL(context.request.url).searchParams.get("provider");
const retired=()=>new Response("Payment provider retired",{status:410,headers:{"Cache-Control":"no-store","Content-Type":"text/plain; charset=utf-8","X-Robots-Tag":"noindex"}});
// Default GET is NewebPay. Reject old provider-less ECPay POST forms rather than
// accidentally reinterpreting their order IDs as NewebPay checkout requests.
export const onRequestGet=context=>provider(context)===null||provider(context)==="newebpay"?newebpayTestPage({...context,verifyAdmin:verifyAccess}):retired();
export const onRequestPost=context=>provider(context)==="newebpay"?newebpayTestPost({...context,verifyAdmin:verifyAccess}):retired();
