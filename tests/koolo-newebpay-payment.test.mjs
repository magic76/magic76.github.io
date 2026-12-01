import test from "node:test";
import assert from "node:assert/strict";
import { createCipheriv, createHash } from "node:crypto";
import { newebpayConfig, encryptTradeInfo, tradeSha, verifyPaymentReceipt } from "../server/koolo-newebpay-payment.mjs";

const env = {
  NEWEBPAY_MERCHANT_ID: "MS_TEST".replace("_", ""),
  NEWEBPAY_HASH_KEY: "a".repeat(32),
  NEWEBPAY_HASH_IV: "b".repeat(16),
  NEWEBPAY_ENV: "stage"
};
const config = newebpayConfig(env);
const expected = { orderNo: "KL123456", amount: 10, paymentTypes: ["CREDIT"] };
const payload = { Status: "SUCCESS", Result: {
  MerchantID: config.merchant, MerchantOrderNo: expected.orderNo,
  Amt: 10, TradeNo: "123456789", PaymentType: "CREDIT",
  Card6No: "123456"
} };
function independentEncrypt(text) {
  const cipher = createCipheriv("aes-256-cbc", config.key, config.iv);
  return cipher.update(text, "utf8", "hex") + cipher.final("hex");
}
function independentSha(info) {
  return createHash("sha256").update("HashKey=" + config.key + "&" + info + "&HashIV=" + config.iv).digest("hex").toUpperCase();
}
function receipt(value = payload) {
  const TradeInfo = independentEncrypt(JSON.stringify(value));
  return { MerchantID: config.merchant, Status: "SUCCESS", TradeInfo, TradeSha: independentSha(TradeInfo) };
}
test("NewebPay configuration fails closed and checkout is off by default", () => {
  assert.equal(config.ready, true);
  assert.equal(config.enabled, false);
  assert.equal(newebpayConfig({ ...env, NEWEBPAY_ENABLED: "true" }).enabled, true);
  for (const field of Object.keys(env)) assert.equal(newebpayConfig({ ...env, [field]: "" }).ready, false);
  assert.equal(newebpayConfig({ ...env, NEWEBPAY_HASH_KEY: "中".repeat(32) }).ready, false);
});
test("Web Crypto matches independent Node AES-CBC and SHA256, including UTF-8 and PKCS7", async () => {
  for (const text of ["", "x".repeat(16), "ItemDesc=命理驗證&RespondType=JSON"]) {
    const encrypted = await encryptTradeInfo(text, config);
    assert.equal(encrypted, independentEncrypt(text));
    assert.equal(await tradeSha(encrypted, config), independentSha(encrypted));
  }
});
test("valid receipt returns only the order reconciliation fields, even when checkout is disabled", async () => {
  assert.deepEqual(await verifyPaymentReceipt(receipt(), config, expected), {
    orderNo: expected.orderNo, amount: 10, tradeNo: "123456789", paymentType: "CREDIT"
  });
});
test("rejects forged or mismatched receipts and never treats unrelated status as success", async () => {
  const valid = receipt();
  for (const fields of [
    { ...valid, TradeSha: "0".repeat(64) },
    { ...valid, TradeInfo: "0".repeat(32) + valid.TradeInfo },
    { ...valid, MerchantID: "OTHER" },
    { ...valid, Status: "FAILED" },
    { ...valid, TradeInfo: "abc" },
    receipt({ ...payload, Status: "FAILED" }),
    ...[
      { Amt: 11 }, { Amt: "010" }, { MerchantOrderNo: "OTHER" },
      { MerchantID: "OTHER" }, { PaymentType: "VACC" }, { TradeNo: "" }
    ].map(fields => receipt({ ...payload, Result: { ...payload.Result, ...fields } }))
  ]) assert.equal(await verifyPaymentReceipt(fields, config, expected), null);
  assert.equal(await verifyPaymentReceipt(valid, config, { ...expected, paymentTypes: [] }), null);
  assert.equal(await verifyPaymentReceipt(valid, newebpayConfig({}), expected), null);
  const malformed = independentEncrypt("not JSON");
  assert.equal(await verifyPaymentReceipt({ ...valid, TradeInfo: malformed, TradeSha: independentSha(malformed) }, config, expected), null);
});
