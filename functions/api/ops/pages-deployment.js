// Cloudflare Notifications -> owner-only Telegram. No frontend or CI dependency.
const PROJECT = "4463b8ef-5ea3-45db-9320-044e9d924e47";
const PROJECT_NAME = "magic76-github-io";
const EVENTS = {
  EVENT_DEPLOYMENT_SUCCESS: "🚀 Koolo｜正式站部署成功",
  EVENT_DEPLOYMENT_FAILED: "❌ Koolo｜正式站部署失敗",
};
const response = (status) => new Response(null, {status, headers: {"Cache-Control": "no-store"}});
function matchesSecret(expected, supplied) {
  if (typeof expected !== "string" || !/^[a-f0-9]{64}$/.test(expected) || !/^[a-f0-9]{64}$/.test(supplied || "")) return false;
  let diff = 0;
  for (let i = 0; i < 64; i++) diff |= expected.charCodeAt(i) ^ supplied.charCodeAt(i);
  return diff === 0;
}
export async function onRequest({request, env}) {
  if (request.method !== "POST") return response(405);
  if (!matchesSecret(env.KOOLO_PAGES_ALERT_SECRET, request.headers.get("cf-webhook-auth"))) return response(403);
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
  const lines = [EVENTS[data.event]];
  if (/^[a-f0-9]{7,64}$/i.test(data.commit_hash || "")) lines.push("Commit: " + data.commit_hash.slice(0, 12));
  if (/^[0-9a-f-]{36}$/i.test(data.deployment_id || "")) lines.push("部署紀錄：https://dash.cloudflare.com/?to=/69dbbbbf2278ec58ab40a718e6627e04/pages/view/" + PROJECT_NAME + "/" + data.deployment_id);
  if (data.event === "EVENT_DEPLOYMENT_SUCCESS") lines.push("https://koolo.app");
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
