import {verifyAccess} from "../usage/report";
import {adminPaidRelay} from "../../../server/koolo-paid-voice-grant.mjs";
export const onRequestGet=ctx=>adminPaidRelay({...ctx,verifyAdmin:verifyAccess,waitUntil:p=>ctx.waitUntil(p)});
