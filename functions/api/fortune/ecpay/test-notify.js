// Retired ECPay sandbox. No auth, database, provider call or entitlement mutation.
export const onRequest=()=>new Response(JSON.stringify({error:"PAYMENT_PROVIDER_RETIRED"}),{status:410,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store","X-Robots-Tag":"noindex"}});
