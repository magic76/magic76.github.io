// Retired subscription projection. Account login and one-time purchase orders are separate.
export const onRequest=()=>new Response(JSON.stringify({error:"SUBSCRIPTION_NOT_AVAILABLE"}),{status:410,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store","X-Robots-Tag":"noindex"}});
