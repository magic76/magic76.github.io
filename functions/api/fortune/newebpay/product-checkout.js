import {verifyAccess} from "../../usage/report";
import {bookAcceptancePage,bookAcceptancePost} from "../../../../server/koolo-book-acceptance.mjs";
export const onRequestGet=context=>bookAcceptancePage({...context,verifyAdmin:verifyAccess});
export const onRequestPost=context=>bookAcceptancePost({...context,verifyAdmin:verifyAccess});
