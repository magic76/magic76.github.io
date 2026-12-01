import {verifyAccess} from "../api/usage/report";
import {liveTestPage,liveTestPost} from "../../server/koolo-ecpay-live-test.mjs";
import {newebpayTestPage,newebpayTestPost} from "../../server/koolo-newebpay-live-test.mjs";
const isNewebpay=context=>new URL(context.request.url).searchParams.get("provider")==="newebpay";
export const onRequestGet=context=>isNewebpay(context)?newebpayTestPage({...context,verifyAdmin:verifyAccess}):liveTestPage({...context,verifyAdmin:verifyAccess});
export const onRequestPost=context=>isNewebpay(context)?newebpayTestPost({...context,verifyAdmin:verifyAccess}):liveTestPost({...context,verifyAdmin:verifyAccess});
