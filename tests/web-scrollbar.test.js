const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(__dirname, "..");

test("Crew Web hides root and nested scrollbar chrome, not scrolling", () => {
  const css = fs.readFileSync(path.join(root, "web-spa/src/scrollbar-policy.css"), "utf8");
  const html = fs.readFileSync(path.join(root, "web-spa/index.html"), "utf8");
  assert.ok(css.includes("scrollbar-width: none !important"));
  assert.ok(css.includes("-ms-overflow-style: none !important"));
  assert.ok(css.includes("#root *::-webkit-scrollbar"));
  assert.ok(css.includes("body *::-webkit-scrollbar-corner"));
  assert.ok(css.includes("body *::-webkit-scrollbar-button"));
  assert.ok(html.includes("html::-webkit-scrollbar"));
  assert.ok(html.includes("#root *::-webkit-scrollbar"));
  assert.ok(html.includes("body *::-webkit-scrollbar"));
  // Hiding the scrollbar is not the same as disabling page scrolling.
  assert.doesNotMatch(css, /overflow\s*:\s*hidden\s*!important/);
  assert.doesNotMatch(html, /overflow\s*:\s*hidden\s*!important/);
});

test("Global policy is imported last and includes body portals while leaving scrolling enabled", () => {
  const main = fs.readFileSync(path.join(root, "web-spa/src/main.tsx"), "utf8");
  const css = fs.readFileSync(path.join(root, "web-spa/src/scrollbar-policy.css"), "utf8");
  const imports = [...main.matchAll(/import ["'](\.[^"']+\.css)["']/g)].map(match => match[1]);
  assert.equal(imports.at(-1), "./scrollbar-policy.css");
  assert.ok(css.includes("body *,"));
  assert.ok(css.includes("#root * {"));
  assert.ok(css.includes("body *::-webkit-scrollbar"));
  assert.ok(css.includes("scrollbar-gutter: auto !important"));
  assert.doesNotMatch(css, /overflow(?:-x|-y)?\s*:\s*(?:hidden|clip)/);
});

test("Scroll surfaces retain their independent scrolling behavior", () => {
  const css = fs.readFileSync(path.join(root, "web-spa/src/styles.css"), "utf8");
  const shared = fs.readFileSync(path.join(root, "features/shared/design-system.css"), "utf8");
  assert.ok(css.includes(".teacher-picker"));
  assert.ok(css.includes(".story-filmstrip"));
  assert.ok(css.includes(".fortune-result-tabs"));
  assert.ok(shared.includes("overflow:auto"));
});

test("Shared product chrome exposes the contact email as a mail link", () => {
  const chrome = fs.readFileSync(path.join(root, "web-spa/src/components/AppChrome.tsx"), "utf8");
  const styles = fs.readFileSync(path.join(root, "web-spa/src/styles.css"), "utf8");
  assert.ok(chrome.includes('href="mailto:cs@koolo.app"'));
  assert.ok(chrome.includes('t("contact.label")'));
 const common=JSON.parse(fs.readFileSync(path.join(root,"web-spa/src/i18n/locales/zh-TW/common.json"),"utf8"));
 assert.equal(common.contact.label,"聯絡我們");
  assert.ok(styles.includes(".crew-contact-footer"));
});


const readSource = file => fs.readFileSync(path.join(root, file), "utf8");
const compactPolicy = css => css.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\s+/g, " ").trim().replace(/\s*([{},:;])\s*/g, "$1");
const canonicalPolicy = compactPolicy(readSource("web-spa/src/scrollbar-policy.css"));
function assertRenderedPolicy(html, label) {
  const styles = [...html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/g)].map(match => compactPolicy(match[1]));
  assert.ok(styles.some(style => style.includes(canonicalPolicy)), label + ": complete inline scrollbar policy");
}

test("Non-SPA scrollbar policies match the complete SPA policy and preserve overflow", async () => {
  const scripts = await import("../scripts/scrollbar-policy-css.mjs");
  const server = await import("../server/koolo-scrollbar-css.mjs");
  for (const policy of [scripts.SCROLLBAR_POLICY_CSS, server.SCROLLBAR_POLICY_CSS]) {
    assert.equal(compactPolicy(policy), canonicalPolicy);
    assert.doesNotMatch(policy, /(?:^|[;{])\s*overflow(?:-x|-y)?\s*:/);
  }
  for (const file of ["web-spa/public/fortune/migrate.html", "web-spa/public/offline.html", "web-spa/public/tv/index.html", "web-spa/tv/app/index.html"]) {
    assertRenderedPolicy(readSource(file), file);
  }
});

test("SEO writers publish the scrollbar policy in both languages", async () => {
  const os = require("node:os");
  const out = fs.mkdtempSync(path.join(os.tmpdir(), "koolo-scrollbar-"));
  try {
    const bazi = await import("../scripts/bazi-seo.mjs");
    const numerology = await import("../scripts/numerology-seo.mjs");
    const intent = await import("../scripts/intent-seo.mjs");
    const editorial = await import("../scripts/editorial-articles.mjs");
    bazi.writeBaziSeoPages(out);
    numerology.writeNumerologySeoPages(out);
    intent.writeIntentSeoPages(out);
    for (const prefix of ["", "en/"]) {
      for (const slug of [...bazi.BAZI_SEO_SLUGS, ...numerology.NUMEROLOGY_SEO_SLUGS]) {
        const file = prefix + "fortune/" + slug + "/index.html";
        assertRenderedPolicy(fs.readFileSync(path.join(out, file), "utf8"), file);
      }
      for (const slug of intent.INTENT_SEO_SLUGS) {
        const file = prefix + "guides/" + slug + "/index.html";
        assertRenderedPolicy(fs.readFileSync(path.join(out, file), "utf8"), file);
      }
      assertRenderedPolicy(editorial.renderEditorialHub([], Boolean(prefix)), "editorial hub " + prefix);
    }
  } finally {
    fs.rmSync(out, {recursive: true, force: true});
  }
  // The legacy generator writes checked-in files at module import; inspect its template instead.
  const legacy = readSource("scripts/generate-seo.mjs");
  assert.ok(legacy.includes('import {SCROLLBAR_POLICY_CSS} from "./scrollbar-policy-css.mjs"'));
  assert.ok(legacy.includes('<style id="koolo-static-scrollbar-style">' + '$' + '{SCROLLBAR_POLICY_CSS}</style>'));
});

test("Server HTML hides scrollbar chrome without changing the existing CSP", async () => {
  const lab = await import("../server/koolo-fortune-lab-html.mjs");
  const labHtml = lab.reportLabHtml("scrollbar-test-nonce");
  assertRenderedPolicy(labHtml, "fortune lab");
  assert.ok(labHtml.includes('<style nonce="scrollbar-test-nonce">'));
  const checkout = await import("../server/koolo-fortune-checkout-view.mjs");
  const response = checkout.bookCheckoutConfirmation({mode: "bazi", amountTwd: 99, order: {fields: {}, orderNo: "SCROLLBAR-TEST"}, headers: {}, locale: "zh-TW"});
  assert.equal(response.status, 201);
  assertRenderedPolicy(await response.text(), "fortune checkout");
  // Other acceptance/checkout handlers require authentication and orders.
  for (const file of ["koolo-book-acceptance", "koolo-ecpay-live-test", "koolo-newebpay-live-test", "koolo-public-voice-checkout", "koolo-voice-payment-acceptance"]) {
    const source = readSource("server/" + file + ".mjs");
    assert.ok(source.includes('import {SCROLLBAR_POLICY_CSS} from "./koolo-scrollbar-css.mjs"'), file);
    assert.match(source, /<style>[\s\S]*?\+SCROLLBAR_POLICY_CSS\+'<\/style>/, file);
  }
});

test("SSG reuses the Vite scrollbar style before stylesheet links and fails if missing", () => {
  const html = readSource("web-spa/index.html");
  const prepare = readSource("scripts/prepare-cloudflare.mjs");
  const style = html.match(/<style id="koolo-scrollbar-style">([\s\S]*?)<\/style>/);
  assert.ok(style);
  assert.match(style[1], /scrollbar-width:\s*none\s*!important/);
  assert.doesNotMatch(style[1], /(?:^|[;{])\s*overflow(?:-x|-y)?\s*:/);
  assert.ok(prepare.includes('const scrollbarStyle=viteHtml.match(/<style id="koolo-scrollbar-style">'));
  assert.ok(prepare.includes('if(!scrollbarStyle)throw Error("Missing Koolo scrollbar style in Vite HTML")'));
  assert.ok(prepare.includes('const linkedAppStylesheet=scrollbarStyle+"\\n  "+['));
  assert.equal([...prepare.matchAll(/\.replace\('<link rel="stylesheet" href="\/seo\.css">',linkedAppStylesheet/g)].length, 5);
  assert.equal(prepare.split('id="koolo-static-scrollbar-style"').length-1,5,"each React SSG template removes its old static policy");
  // Localized shells inherit the entire Vite head, including the inline style.
  assert.ok(prepare.includes('const head=viteHtml.slice(0,viteHtml.indexOf("</head>"))'));
});
