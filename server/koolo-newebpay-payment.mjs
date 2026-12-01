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
// Always authenticate before decrypting. Only return the allowlisted receipt fields.
// This does not declare an order paid: callers still need atomic DB reconciliation.
export async function verifyPaymentReceipt(fields, config, expected) {
  if (!config.ready || !expected || typeof expected.orderNo !== "string" ||
      !Number.isSafeInteger(expected.amount) || expected.amount <= 0 ||
      fields?.MerchantID !== config.merchant || !validCipher(fields.TradeInfo)) return null;
  try {
    if (!equalDigest(fields.TradeSha, await tradeSha(fields.TradeInfo, config))) return null;
    const cipher = Uint8Array.from(fields.TradeInfo.match(/../g), byte => parseInt(byte, 16));
    const key = await aes(config, "decrypt");
    const clear = await crypto.subtle.decrypt({ name: "AES-CBC", iv: encoder.encode(config.iv) }, key, cipher);
    const payload = JSON.parse(decoder.decode(clear));
    const result = payload?.Result;
    if (fields.Status !== "SUCCESS" || payload?.Status !== "SUCCESS" ||
        result?.MerchantID !== config.merchant || result.MerchantOrderNo !== expected.orderNo ||
        ![expected.amount, String(expected.amount)].includes(result.Amt) ||
        typeof result.TradeNo !== "string" || !/^[A-Za-z0-9]{1,32}$/.test(result.TradeNo) ||
        typeof result.PaymentType !== "string" || !expected.paymentTypes?.includes(result.PaymentType)) return null;
    return { orderNo: result.MerchantOrderNo, amount: expected.amount, tradeNo: result.TradeNo, paymentType: result.PaymentType };
  } catch { return null; }
}
