import {newebpayTestReturn} from "../../../../server/koolo-newebpay-live-test.mjs";
export const onRequestPost=context=>newebpayTestReturn(context,true);
