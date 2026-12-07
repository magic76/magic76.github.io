import {verifyAccess} from "../usage/report";
import {adminPaidGrant} from "../../../server/koolo-paid-voice-grant.mjs";
export const onRequestGet=ctx=>adminPaidGrant({...ctx,verifyAdmin:verifyAccess});
export const onRequestPost=ctx=>adminPaidGrant({...ctx,verifyAdmin:verifyAccess});
