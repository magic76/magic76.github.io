import test from "node:test";
import assert from "node:assert/strict";
import {existsSync,readFileSync} from "node:fs";

test("retired admin sandbox has no navigation, lazy module, or published direct-entry page",()=>{
 const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
 assert.doesNotMatch(read("web-spa/src/App.tsx"),/SandboxLab|sandbox-lab/);
 assert.doesNotMatch(read("web-spa/src/analytics/UsageDashboardPage.tsx"),/sandbox-lab|即時互動沙盒/);
 assert.doesNotMatch(read("scripts/prepare-cloudflare.mjs"),/sandbox-lab/);
 assert.equal(existsSync(new URL("../web-spa/src/sandbox/",import.meta.url)),false);
});
