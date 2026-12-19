import{callbackHandler,appExchange}from"../../../../server/crew-auth.mjs";
export const onRequestGet=context=>callbackHandler(context,"line");
export const onRequestPost=context=>appExchange(context,"line");
