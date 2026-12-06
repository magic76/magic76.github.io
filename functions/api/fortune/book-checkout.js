import {publicBookConfig,publicBookCheckout} from "../../../server/koolo-fortune-book-checkout.mjs";
import {verifyAccess} from "../usage/report";
export const onRequestGet=context=>publicBookConfig({...context,verifyAdmin:verifyAccess});
export const onRequestPost=publicBookCheckout;
