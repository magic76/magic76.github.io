import { newebpayConfig, encryptTradeInfo, tradeSha, readPaymentReceipt, queryCheckValue, verifyQueryResult } from "./koolo-newebpay-payment.mjs";
import { paymentTestOwner, paymentTestFormFields, paymentTestEscape as esc } from "./koolo-ecpay-live-test.mjs";

const HOST = "https://koolo.app";
const PAGE = "/admin/payment-test?provider=newebpay";
const NOTIFY = HOST + "/api/fortune/newebpay/live-test-notify";
const RETURN = HOST + "/api/fortune/newebpay/live-test-return";
const GATEWAY = "https://core.newebpay.com";
const STAGE_GATEWAY = "https://ccore.newebpay.com";
const stagePage = PAGE + "&environment=stage";
const stageOrder = /^KS[a-f0-9]{28}$/;
const settings = stage => ({ page:stage?stagePage:PAGE, gateway:stage?STAGE_GATEWAY:GATEWAY, notify:stage?NOTIFY.replace("live-test","stage-test"):NOTIFY, returnUrl:stage?RETURN.replace("live-test","stage-test"):RETURN, table:stage?"koolo_newebpay_stage_test_orders":"koolo_newebpay_live_test_orders", order:stage?stageOrder:ORDER, prefix:stage?"KS":"KN" });
const VERSION = "2.3";
const AMOUNT = 10;
const PAYMENT_TYPES = ["CREDIT", "LINEPAY", "APPLEPAY", "ANDROIDPAY"];
const UUID = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;
const ORDER = /^KN[a-f0-9]{28}$/;
const now = () => Math.floor(Date.now() / 1000);
const headers = { "Cache-Control": "private, no-store", "Vary": "Cookie", "X-Robots-Tag": "noindex, nofollow, noarchive", "X-Frame-Options": "DENY", "X-Content-Type-Options": "nosniff", "Referrer-Policy": "strict-origin" };
const plain = (body, status = 200) => new Response(body, { status, headers: { ...headers, "Content-Type": "text/plain; charset=utf-8" } });
const redirect = (stage = false) => new Response(null, { status: 303, headers: { ...headers, Location: settings(stage).page } });
function html(body, status = 200, stage = false) {
  return new Response('<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>藍新金流驗證台</title><style>body{font:16px/1.6 system-ui,sans-serif;background:#f6f7f8;color:#18242b;margin:0}main{max-width:760px;margin:auto;padding:20px;overflow-wrap:anywhere}section{background:white;border:1px solid #d9dfe2;border-radius:14px;padding:16px;margin:16px 0}button{font:inherit;padding:10px 14px;border:1px solid #205a4d;border-radius:9px;background:#205a4d;color:white;cursor:pointer}button:disabled{background:#737b80;cursor:default}a{color:#155b50}label{display:block;margin:10px 0}form{margin:12px 0}article{border-top:1px solid #ddd;padding:12px 0}</style><main><a href="/usage">‹ 返回管理後台</a><h1>藍新金流驗證台</h1><nav><a href="/admin/payment-test">綠界</a> · <a href="/admin/payment-test?provider=newebpay">藍新正式</a> · <a href="/admin/payment-test?provider=newebpay&amp;environment=stage">藍新測試</a></nav>'+body+'</main></html>', {
    status, headers: { ...headers, "Content-Type": "text/html; charset=utf-8", "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; form-action 'self' " + settings(stage).gateway + "; frame-ancestors 'none'; base-uri 'none'" }
  });
}
function config(env, stage = false) {
  const c = newebpayConfig(stage ? { NEWEBPAY_MERCHANT_ID:env.NEWEBPAY_STAGE_MERCHANT_ID, NEWEBPAY_HASH_KEY:env.NEWEBPAY_STAGE_HASH_KEY, NEWEBPAY_HASH_IV:env.NEWEBPAY_STAGE_HASH_IV, NEWEBPAY_ENV:"stage", NEWEBPAY_ENABLED:env.NEWEBPAY_STAGE_ENABLED } : env);
  // Deliberately exclude stage credentials and unsupported merchant formats from this live route.
  return { ...c, ready: c.ready && c.environment === (stage ? "stage" : "production") && /^[A-Za-z0-9]{3,15}$/.test(c.merchant) };
}
export async function checkoutFields(c, orderNo, timestamp = now(), stage = false) {
  const target = settings(stage);
  if (!c.ready || c.environment !== (stage?"stage":"production") || !target.order.test(orderNo)) throw new Error("INVALID_LIVE_ORDER");
  // Explicit immediate methods only; actual visibility still depends on merchant approval and device.
  const input = new URLSearchParams({
    MerchantID: c.merchant, RespondType: "JSON", TimeStamp: String(timestamp), Version: VERSION,
    MerchantOrderNo: orderNo, Amt: String(AMOUNT), ItemDesc: "Koolo payment verification",
    TradeLimit: "600", NotifyURL: target.notify, ReturnURL: target.returnUrl, ClientBackURL: HOST + target.page,
    CREDIT: "1", APPLEPAY: stage?"0":"1", ANDROIDPAY: stage?"0":"1", LINEPAY: stage?"0":"1",
    SAMSUNGPAY: "0", WEBATM: "0", VACC: "0", CVS: "0", BARCODE: "0", CVSCOM: "0", InstFlag: "0"
  });
  const TradeInfo = await encryptTradeInfo(input.toString(), c);
  return { MerchantID: c.merchant, TradeInfo, TradeSha: await tradeSha(TradeInfo, c), Version: VERSION };
}
export async function newebpayTestPage(ctx, stage = false) {
  const target = settings(stage);
  const a = await paymentTestOwner(ctx);
  if (a.error) return a.error;
  const c = config(ctx.env, stage);
  let rows = [], dbReady = true;
  try {
    rows = (await a.db.prepare(`SELECT id,merchant_order_no,merchant_id,created_at,paid_at,payment_type,query_at,query_result FROM ${target.table} WHERE user_id=? ORDER BY created_at DESC LIMIT 20`).bind(a.uid).all()).results || [];
  } catch { dbReady = false; }
  const checks = Object.entries({ ...c.checks, environment: c.environment === (stage?"stage":"production"), Database: dbReady }).map(([k,v]) => "<li>"+esc(k)+"："+(v?"已設定":"未設定／格式不符")+"</li>").join("");
  const list = rows.map(row => {
    const canQuery = c.ready && row.merchant_id === c.merchant && (row.paid_at || now()-row.created_at>=600) && (!row.query_at || now()-row.query_at>=600);
    return '<article><strong>'+esc(row.merchant_order_no)+'</strong> · NT$10<p>'+esc(row.paid_at ? "付款通知驗章成功 · "+row.payment_type : "等待付款通知")+'</p><p>查詢比對：'+esc(row.query_result || "尚未查詢")+'</p><form method="post" action="'+esc(target.page)+'"><input type="hidden" name="action" value="query"><input type="hidden" name="id" value="'+esc(row.id)+'"><button '+(canQuery?"":"disabled")+'>向藍新查詢訂單</button></form></article>';
  }).join("");
  return html('<section><strong>'+(stage?"測試環境，不會真實扣款":"正式環境，會真實扣款 NT$10")+'</strong><p>僅供授權管理員驗證，不開通任何商品。請先確認商店合約、付款工具與測試金額允許此交易。</p></section><section><h2>參數檢查</h2><ul>'+checks+'</ul><p>建立新訂單：'+(c.enabled?"已開啟":"已關閉")+'</p><p>格式通過不代表金鑰有效。'+(stage?"測試區先驗證信用卡流程，請使用官方測試卡。":"信用卡、Apple Pay、Google Pay 與 LINE Pay 依實際商店核准與裝置顯示。")+'</p></section><section><h2>建立驗證訂單</h2><form method="post" action="'+esc(target.page)+'"><input type="hidden" name="action" value="create"><input type="hidden" name="id" value="'+crypto.randomUUID()+'"><label><input type="checkbox" name="confirm" value="yes" required> '+(stage?"我確認使用測試卡，不使用真實卡片。":"我確認此為正式付款，可能產生手續費。")+'</label><button '+(c.ready&&c.enabled&&dbReady?"":"disabled")+'>建立 NT$10 驗證訂單</button></form></section><section><h2>我的驗證紀錄</h2><p>如果已扣款但尚未收到通知，請先核對，勿重複付款。</p>'+(list||"<p>尚無紀錄。</p>")+'<a href="'+esc(target.page)+'">重新整理</a></section><section><h2>退款驗證</h2><p>請在藍新商店後台按訂單編號人工取消授權或退款。查詢結果僅供對帳，不會自動退款或發放權益。</p><a href="https://www.newebpay.com/">前往藍新</a></section>',200,stage);
}
export async function newebpayTestPost(ctx, stage = false) {
  const target = settings(stage);
  const a = await paymentTestOwner(ctx);
  if (a.error) return a.error;
  if (ctx.request.headers.get("Origin") !== HOST) return plain("Bad origin",403);
  const f = await paymentTestFormFields(ctx.request,2048);
  if (!f || !UUID.test(f.id || "")) return plain("Bad request",400);
  const c = config(ctx.env, stage);
  if (!c.ready) return plain("Not configured",503);
  try {
    if (f.action === "create") {
      if (!c.enabled || f.confirm !== "yes") return plain("Disabled or not confirmed",403);
      const orderNo = target.prefix+f.id.replaceAll("-","").toLowerCase().slice(0,28), t = now();
      const fields = await checkoutFields(c,orderNo,t,stage);
      const result = await a.db.prepare(`INSERT INTO ${target.table}(id,user_id,merchant_order_no,merchant_id,created_at) SELECT ?,?,?,?,? WHERE (SELECT COUNT(*) FROM ${target.table} WHERE created_at>?)<3 ON CONFLICT DO NOTHING`).bind(f.id,a.uid,orderNo,c.merchant,t,t-86400).run();
      if (result.meta?.changes !== 1) return plain("Order already exists or daily limit reached",409);
      return html('<section><h2>訂單已建立，尚未付款</h2><p>'+esc(orderNo)+' · NT$10</p><form method="post" accept-charset="UTF-8" action="'+target.gateway+'/MPG/mpg_gateway">'+Object.entries(fields).map(([k,v])=>'<input type="hidden" name="'+esc(k)+'" value="'+esc(v)+'">').join("")+'<button>前往藍新付款</button></form><a href="'+esc(target.page)+'">返回（不付款）</a></section>',201,stage);
    }
    if (f.action !== "query") return plain("Bad action",400);
    const row = await a.db.prepare(`SELECT * FROM ${target.table} WHERE id=? AND user_id=?`).bind(f.id,a.uid).first();
    if (!row || row.merchant_id !== c.merchant) return plain("Not found",404);
    const t = now();
    if (!row.paid_at && t-row.created_at<600) return plain("Wait before querying",429);
    const lease = await a.db.prepare(`UPDATE ${target.table} SET query_at=?,query_result='查詢中' WHERE id=? AND user_id=? AND (query_at IS NULL OR query_at<=?)`).bind(t,row.id,a.uid,t-600).run();
    if (lease.meta?.changes !== 1) return plain("Query cooldown",429);
    let summary = "查詢失敗或未通過驗章";
    try {
      const fields = { MerchantID:c.merchant, Version:"1.3", RespondType:"JSON", TimeStamp:String(t), MerchantOrderNo:row.merchant_order_no, Amt:String(AMOUNT), CheckValue:await queryCheckValue(c,row.merchant_order_no,AMOUNT) };
      const resp = await fetch(target.gateway+"/API/QueryTradeInfo",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams(fields),redirect:"manual",signal:AbortSignal.timeout(15000)});
      if (resp.ok) {
        const raw = await resp.text();
        const q = raw.length<=32768 ? await verifyQueryResult(JSON.parse(raw),c,{orderNo:row.merchant_order_no,amount:AMOUNT}) : null;
        if (q) {
          const current = await a.db.prepare(`SELECT trade_no,paid_at FROM ${target.table} WHERE id=?`).bind(row.id).first();
          summary = q.status==="1" ? current?.trade_no===q.tradeNo ? "已付款，與通知一致" : "查詢顯示已付款，通知未確認或不一致；人工核對" : "查詢交易狀態："+(["0","2","3","6"].includes(q.status)?q.status:"未知")+"；人工核對";
        }
      }
    } catch { /* Never log raw provider data. */ }
    await a.db.prepare(`UPDATE ${target.table} SET query_result=? WHERE id=? AND query_at=?`).bind(summary,row.id,t).run();
    return redirect(stage);
  } catch { return plain("操作未完成，請核對紀錄，勿重複付款",503); }
}
export async function newebpayTestNotify({request,env}, stage = false) {
  const target = settings(stage);
  if (new URL(request.url).origin !== HOST || request.method !== "POST") return plain("Not found",404);
  const c = config(env, stage);
  if (!c.ready || !env.CREW_AUTH_DB) return plain("Unavailable",503);
  const fields = await paymentTestFormFields(request,40000);
  const receipt = await readPaymentReceipt(fields,c);
  if (!receipt || !target.order.test(receipt.orderNo) || receipt.amount !== AMOUNT || !PAYMENT_TYPES.includes(receipt.paymentType)) return plain("Invalid receipt",422);
  try {
    const db = env.CREW_AUTH_DB;
    const row = await db.prepare(`SELECT id,paid_at,trade_no,payment_type FROM ${target.table} WHERE merchant_order_no=? AND merchant_id=? AND amount_twd=10`).bind(receipt.orderNo,c.merchant).first();
    if (!row) return plain("Not found",404);
    const matches = v => v?.paid_at && v.trade_no===receipt.tradeNo && v.payment_type===receipt.paymentType;
    if (row.paid_at) return matches(row)?plain("OK"):plain("Conflict",409);
    const result = await db.prepare(`UPDATE ${target.table} SET paid_at=?,trade_no=?,payment_type=? WHERE id=? AND paid_at IS NULL`).bind(now(),receipt.tradeNo,receipt.paymentType,row.id).run();
    if (result.meta?.changes===1) return plain("OK");
    const current = await db.prepare(`SELECT paid_at,trade_no,payment_type FROM ${target.table} WHERE id=?`).bind(row.id).first();
    return matches(current)?plain("OK"):plain("Conflict",409);
  } catch { return plain("Unavailable",503); }
}
export function newebpayTestReturn({request}, stage = false) {
  // Browser return never mutates or confirms a payment, even with a valid signature.
  if (new URL(request.url).origin!==HOST || request.method!=="POST") return plain("Not found",404);
  return redirect(stage);
}
