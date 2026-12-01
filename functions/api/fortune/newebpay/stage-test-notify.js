import {newebpayTestNotify} from "../../../../server/koolo-newebpay-live-test.mjs";
export const onRequestPost=context=>newebpayTestNotify(context,true);
