import{callbackHandler,appExchange}from"../../../../server/crew-auth.mjs";
export const onRequestGet=context=>callbackHandler(context,"google");
export const onRequestPost=context=>appExchange(context,"google");
