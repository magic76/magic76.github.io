const VOICE_EVENTS=new Set(["voice_paid_purchase_click","voice_paid_order_created","voice_paid_checkout_ready","voice_paid_payment_success","voice_paid_credit_granted"]);
const EVENTS=new Set([
 "fortune_paid_entry_view","fortune_paid_purchase_click","fortune_paid_order_created",
 "fortune_paid_checkout_redirect","fortune_paid_payment_success","fortune_paid_payment_failed",
 "fortune_paid_payment_canceled","fortune_paid_generation_started","fortune_paid_generation_completed",
 "fortune_paid_generation_failed","fortune_paid_reader_opened","fortune_paid_pdf_downloaded"
]);
const MODES=new Set(["bazi","tarot","vedic"]);
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ALPHABET="0123456789ABCDEFGHIJKLMNOPQRSTUV";
function orderNumber(id){
 if(typeof id!=="string"||!UUID.test(id))return "";
 let n=BigInt("0x"+id.replaceAll("-","")),out="";
 for(let i=0;i<26;i++){out=ALPHABET[Number(n&31n)]+out;n>>=5n}
 return "KP"+out;
}
/** One schema for browser and server events: blobs 6–8 and double2 carry only paid metadata. */
export function writePaidEvent(env,event,{mode,amountTwd,orderId,orderNo,userId,adminTest=false}={}){
 const dataset=env?.ANALYTICS_ENGINE;
 if(!dataset||typeof dataset.writeDataPoint!=="function"||!(mode==="voice"?VOICE_EVENTS.has(event):EVENTS.has(event)&&MODES.has(mode))||!Number.isSafeInteger(amountTwd)||amountTwd<0||amountTwd>999999)return false;
 try{
  const visitorId=UUID.test(orderId||"")?orderId:crypto.randomUUID();
  const sessionId=crypto.randomUUID();
  const intent=event.endsWith("_purchase_click")||event==="fortune_paid_entry_view";
  const merchantOrderNo=intent?"":typeof orderNo==="string"&&/^KP[0-7][0-9A-V]{25}$/.test(orderNo)?orderNo:orderNumber(orderId);
  dataset.writeDataPoint({
   indexes:[visitorId],
   blobs:[event,visitorId,mode,sessionId,"web",mode,merchantOrderNo,adminTest?"admin_test":"public",event.endsWith("_purchase_click")&&typeof userId==="string"&&userId.length<=128?userId:""],
   doubles:[1,amountTwd]
  });
  return true;
 }catch{return false}
}
