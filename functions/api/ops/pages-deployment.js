// Cloudflare Notifications -> fixed owner Telegram destination.
// Requires shared secret verification via cf-webhook-auth against CF_PAGES_WEBHOOK_SECRET.
const PROJECT = "4463b8ef-5ea3-45db-9320-044e9d924e47";
const PROJECT_NAME = "magic76-github-io";
const EVENTS = {
  EVENT_DEPLOYMENT_SUCCESS: "🚀 Koolo｜正式站部署成功",
  EVENT_DEPLOYMENT_FAILED: "❌ Koolo｜正式站部署失敗",
};
const response = (status) => new Response(null, {status, headers: {"Cache-Control": "no-store"}});
async function equalSecret(actual, expected) {
  if (typeof actual !== "string" || !actual || typeof expected !== "string" || !expected) return false;
  const enc = new TextEncoder();
  const [a, b] = await Promise.all([
    crypto.subtle.digest("SHA-256", enc.encode(actual)),
    crypto.subtle.digest("SHA-256", enc.encode(expected)),
  ]);
  const x = new Uint8Array(a), y = new Uint8Array(b);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}
export async function onRequest({request, env}) {
  if (request.method !== "POST") return response(405);
  const secret = env?.CF_PAGES_WEBHOOK_SECRET;
  if (typeof secret !== "string" || secret.length < 16) return response(503);
  if (!(await equalSecret(request.headers.get("cf-webhook-auth") || "", secret))) return response(401);
  if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get("content-type") || "")) return response(415);
  if (Number(request.headers.get("content-length") || 0) > 32768) return response(413);
  let body;
  try {
    const raw = await request.text();
    if (raw.length > 32768) return response(413);
    body = JSON.parse(raw);
  } catch { return response(400); }
  const data = body?.data;
  if (body?.alert_type !== "pages_event_alert" || data?.project_id !== PROJECT ||
      data?.project_name !== PROJECT_NAME || data?.environment !== "ENVIRONMENT_PRODUCTION" ||
      !Object.hasOwn(EVENTS, data?.event)) return response(204);
  const token = env.CREW_FEEDBACK_TG_BOT_TOKEN;
  const chat = env.CREW_FEEDBACK_TG_CHAT_ID;
  if (!/^[0-9]{5,12}:[A-Za-z0-9_-]{25,}$/.test(token || "") || !/^-?[0-9]{1,20}$/.test(chat || "")) return response(503);
  // Optional metadata from the alert itself; never query another service.
  const subject = typeof data.commit_message === "string" ? data.commit_message.split(/\r?\n/, 1)[0].trim() : "";
  const pr = /^[a-f0-9]{7,64}$/i.test(data.commit_hash || "") &&
    !/[:@]\S|[\p{L}\d]\.[\p{L}]{2,}|[\p{C}]/u.test(subject) &&
    /^(.{1,300} \[KOOLO_CI_\d{8}_[A-F0-9]{8}\]) \(#([1-9]\d{0,9})\)$/u.exec(subject);
  const lines = pr ? [pr[1], EVENTS[data.event].replace("Koolo｜", "PR #" + pr[2] + "｜Koolo｜")] : [EVENTS[data.event]];
  if (/^[a-f0-9]{7,64}$/i.test(data.commit_hash || "")) lines.push("Commit: " + data.commit_hash.slice(0, 12));
  if (/^[0-9a-f-]{36}$/i.test(data.deployment_id || "")) lines.push("部署紀錄：https://dash.cloudflare.com/?to=/69dbbbbf2278ec58ab40a718e6627e04/pages/view/" + PROJECT_NAME + "/" + data.deployment_id);
  try {
    const result = await fetch("https://api.telegram.org/bot" + token + "/sendMessage", {
      method: "POST", headers: {"Content-Type": "application/json"},
      body: JSON.stringify({chat_id: chat, text: lines.join("\n"), link_preview_options: {is_disabled: true}}),
      signal: AbortSignal.timeout(10000),
    });
    if (!result.ok || (await result.json()).ok !== true) return response(502);
    return response(204);
  } catch { return response(502); }
}
