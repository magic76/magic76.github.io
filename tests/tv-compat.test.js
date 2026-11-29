const {test} = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.resolve(__dirname, "..");
const html = fs.readFileSync(path.join(root, "web-spa/public/tv/index.html"), "utf8");
const classic = html.match(/<script>([\s\S]*?)<\/script>/)[1];

function runProbe(major, modern) {
  const elements = {
    report: {textContent: ""},
    summary: {textContent: ""},
    retry: {addEventListener() {}},
    "open-site": {}
  };
  const window = {
    kooloTvModules: modern,
    kooloTvModern: modern,
    addEventListener(name, fn) { if (name === "load") fn(); },
    setTimeout(fn) { fn(); }
  };
  const document = {
    getElementById(id) { return elements[id]; },
    addEventListener() {}
  };
  vm.runInNewContext(classic, {
    window, document, navigator: {userAgent: "Mozilla/5.0 Chrome/" + major + ".0"}
  });
  return elements;
}

test("TV entry is independent of the modern app bundle and does not request access", () => {
  assert.match(html, /name="robots" content="noindex,nofollow"/);
  assert.match(html, /id="open-site" href="\//);
  assert.doesNotMatch(html, /<script[^>]+src=|<link[^>]+href=|navigator\.mediaDevices\.getUserMedia\s*\(|fetch\s*\(/);
  assert.match(html, /<script type="module">window\.kooloTvModules = true;/);
});

test("TV report works without modern modules or browser APIs", () => {
  const result = runProbe(53, false);
  assert.match(result.report.textContent, /Chromium: 53/);
  assert.match(result.report.textContent, /ES modules: NO/);
  assert.match(result.report.textContent, /Modern syntax .*: NO/);
  assert.match(result.report.textContent, /Microphone API: NO/);
  assert.match(result.summary.textContent, /舊版瀏覽器/);
});

test("modern browser report is not presented as full feature acceptance", () => {
  const result = runProbe(132, true);
  assert.match(result.report.textContent, /ES modules: YES/);
  assert.match(result.report.textContent, /Modern syntax .*: YES/);
  assert.match(result.summary.textContent, /仍需實際測試/);
});

const checkBuild = process.env.CREW_CLOUDFLARE_TEST === "1" ? test : test.skip;
checkBuild("Cloudflare output preserves the standalone TV diagnostic", () => {
  assert.equal(fs.readFileSync(path.join(root, "dist/tv/index.html"), "utf8"), html);
});
