import {verifyAccess} from "../usage/report";
import {voiceAcceptancePage,voiceAcceptancePost} from "../../../server/koolo-voice-payment-acceptance.mjs";
export const onRequestGet=ctx=>voiceAcceptancePage({...ctx,verifyAdmin:verifyAccess});
export const onRequestPost=ctx=>voiceAcceptancePost({...ctx,verifyAdmin:verifyAccess});
