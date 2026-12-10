// NewebPay MPG AES-CBC protocol primitives. Server only; no network or DB effects.
const encoder = new TextEncoder();
const decoder = new TextDecoder("utf-8", { fatal: true });
const hex = bytes => Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, "0")).join("");
const validCipher = value => typeof value === "string" && value.length <= 32768 && /^(?:[0-9a-fA-F]{32})+$/.test(value);

export function newebpayConfig(env = {}) {
  const merchant = env.NEWEBPAY_MERCHANT_ID;
  const key = env.NEWEBPAY_HASH_KEY;
  const iv = env.NEWEBPAY_HASH_IV;
  const checks = {
    merchant: typeof merchant === "string" && /^[A-Za-z0-9]{3,20}$/.test(merchant),
    key: typeof key === "string" && /^[\x21-\x7e]{32}$/.test(key),
    iv: typeof iv === "string" && /^[\x21-\x7e]{16}$/.test(iv),
    environment: env.NEWEBPAY_ENV === "production" || env.NEWEBPAY_ENV === "stage"
  };
  return { merchant, key, iv, environment: env.NEWEBPAY_ENV, checks,
    ready: Object.values(checks).every(Boolean), enabled: env.NEWEBPAY_ENABLED === "true" };
}
async function aes(config, usage) {
  if (!config.ready) throw new Error("NEWEBPAY_NOT_CONFIGURED");
  return crypto.subtle.importKey("raw", encoder.encode(config.key), "AES-CBC", false, [usage]);
}
export async function encryptTradeInfo(text, config) {
  const key = await aes(config, "encrypt");
  return hex(await crypto.subtle.encrypt({ name: "AES-CBC", iv: encoder.encode(config.iv) }, key, encoder.encode(text)));
}
export async function tradeSha(tradeInfo, config) {
  if (!config.ready || !validCipher(tradeInfo)) throw new Error("NEWEBPAY_INVALID_TRADE_INFO");
  return hex(await crypto.subtle.digest("SHA-256", encoder.encode("HashKey=" + config.key + "&" + tradeInfo + "&HashIV=" + config.iv))).toUpperCase();
}
function equalDigest(a, b) {
  if (typeof a !== "string" || !/^[0-9a-fA-F]{64}$/.test(a)) return false;
  const upper = a.toUpperCase();
  let diff = 0;
  for (let i = 0; i < 64; i++) diff |= upper.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
// Authenticate before decrypting; never return card or customer data.
export async function readPaymentReceipt(fields, config) {
  if (!config.ready || fields?.MerchantID !== config.merchant || !validCipher(fields.TradeInfo)) return null;
  try {
    if (!equalDigest(fields.TradeSha, await tradeSha(fields.TradeInfo, config))) return null;
    const cipher = Uint8Array.from(fields.TradeInfo.match(/../g), byte => parseInt(byte, 16));
    const key = await aes(config, "decrypt");
    const clear = await crypto.subtle.decrypt({ name: "AES-CBC", iv: encoder.encode(config.iv) }, key, cipher);
    const payload = JSON.parse(decoder.decode(clear));
    const result = payload?.Result;
    if (fields.Status !== "SUCCESS" || payload?.Status !== "SUCCESS" ||
        result?.MerchantID !== config.merchant ||
        !/^[A-Za-z0-9_]{1,30}$/.test(result.MerchantOrderNo || "") ||
        !/^[1-9][0-9]{0,9}$/.test(String(result.Amt)) ||
        typeof result.TradeNo !== "string" || !/^[A-Za-z0-9]{1,32}$/.test(result.TradeNo) ||
        typeof result.PaymentType !== "string") return null;
    return { orderNo: result.MerchantOrderNo, amount: Number(result.Amt), tradeNo: result.TradeNo, paymentType: result.PaymentType };
  } catch { return null; }
}
export async function verifyPaymentReceipt(fields, config, expected) {
  const receipt = await readPaymentReceipt(fields, config);
  return receipt && expected && receipt.orderNo === expected.orderNo &&
    receipt.amount === expected.amount && expected.paymentTypes?.includes(receipt.paymentType) ? receipt : null;
}
export async function queryCheckValue(config, orderNo, amount) {
  if (!config.ready) throw new Error("NEWEBPAY_NOT_CONFIGURED");
  const fields = new URLSearchParams({ Amt: String(amount), MerchantID: config.merchant, MerchantOrderNo: orderNo });
  return hex(await crypto.subtle.digest("SHA-256", encoder.encode("IV=" + config.iv + "&" + fields + "&Key=" + config.key))).toUpperCase();
}
export async function verifyQueryResult(payload, config, expected) {
  const v = payload?.Result;
  if (!config.ready || payload?.Status !== "SUCCESS" || v?.MerchantID !== config.merchant ||
      v.MerchantOrderNo !== expected.orderNo || ![expected.amount, String(expected.amount)].includes(v.Amt) ||
      typeof v.TradeNo !== "string" || !/^[A-Za-z0-9]{1,32}$/.test(v.TradeNo)) return null;
  const fields = new URLSearchParams({ Amt: String(v.Amt), MerchantID: v.MerchantID, MerchantOrderNo: v.MerchantOrderNo, TradeNo: v.TradeNo });
  const digest = hex(await crypto.subtle.digest("SHA-256", encoder.encode("HashIV=" + config.iv + "&" + fields + "&HashKey=" + config.key))).toUpperCase();
  if (!equalDigest(v.CheckCode, digest)) return null;
  return { tradeNo: v.TradeNo, status: String(v.TradeStatus), paymentType: v.PaymentType };
}

// Only provider-supported language values may enter the signed MPG payload.
export function newebpayLangType(locale){
  if(typeof locale!=="string"||!locale||locale.length>35||!/^[a-z]{2,3}(?:-[a-z0-9]{2,8})*$/i.test(locale))return "zh-tw";
  const language=locale.toLowerCase().split("-")[0];
  return language==="zh"?"zh-tw":language==="ja"||language==="jp"?"jp":"en";
}

const MPG_ALLOWED_ORIGINS=new Set(["https://koolo.app","https://fortune.koolo.app"]);

// Server-only MPG construction. All arguments are trusted, server-selected order data;
// callers are responsible for authentication, order persistence and release approval.
export async function buildMpgCheckout(c,{orderNo,amount,itemDesc,notifyURL,returnURL,clientBackURL,timestamp,locale}){
  if(!c.ready||!["production","stage"].includes(c.environment)||!/[A-Za-z0-9]/.test(c.merchant||"")||
     !/^[A-Za-z0-9_]{1,30}$/.test(orderNo||"")||!Number.isSafeInteger(amount)||amount<=0||amount>999999999||
     typeof itemDesc!=="string"||!itemDesc||itemDesc.length>50||!Number.isSafeInteger(timestamp)||timestamp<=0)
    throw Error("INVALID_MPG_ORDER");
  for(const url of [notifyURL,returnURL,clientBackURL]){
    const u=new URL(url);
    if(!MPG_ALLOWED_ORIGINS.has(u.origin)||u.username||u.password||u.hash)throw Error("INVALID_MPG_URL");
  }
  if(notifyURL===returnURL)throw Error("INVALID_MPG_URL");
  const Version="2.3";
  const input=new URLSearchParams({
    MerchantID:c.merchant,RespondType:"JSON",TimeStamp:String(timestamp),Version,
    MerchantOrderNo:orderNo,Amt:String(amount),ItemDesc:itemDesc,LangType:newebpayLangType(locale),TradeLimit:"600",
    NotifyURL:notifyURL,ReturnURL:returnURL,ClientBackURL:clientBackURL,
    CREDIT:"1",APPLEPAY:"1",ANDROIDPAY:"1",LINEPAY:"0",SAMSUNGPAY:"1",
    WEBATM:"0",VACC:"0",CVS:"0",BARCODE:"0",CVSCOM:"0",InstFlag:"0"
  });
  const TradeInfo=await encryptTradeInfo(input.toString(),c);
  return {MerchantID:c.merchant,TradeInfo,TradeSha:await tradeSha(TradeInfo,c),Version};
}
