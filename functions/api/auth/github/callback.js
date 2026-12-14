import{callbackHandler,appExchange}from"../../../../server/crew-auth.mjs";
export const onRequestGet=context=>callbackHandler(context,"github");
export const onRequestPost=context=>appExchange(context,"github");
