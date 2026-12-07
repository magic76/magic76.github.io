import {verifyAccess} from "../usage/report";
import {adminPaidSocket} from "../../../server/koolo-admin-metered-voice.mjs";
export const onRequestGet=ctx=>adminPaidSocket({...ctx,waitUntil:p=>ctx.waitUntil(p),verifyAdmin:verifyAccess});
