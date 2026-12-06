import {verifyAccess} from "../usage/report";
import {adminMeterStatus} from "../../../server/koolo-admin-metered-voice.mjs";
export const onRequestGet=ctx=>adminMeterStatus({...ctx,verifyAdmin:verifyAccess});
export const onRequestPost=ctx=>adminMeterStatus({...ctx,verifyAdmin:verifyAccess});
