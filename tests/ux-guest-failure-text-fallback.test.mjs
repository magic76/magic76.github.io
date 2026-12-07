import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";

const source=readFileSync(new URL("../web-spa/src/live/GuestTrialExperience.tsx",import.meta.url),"utf8");

test("ended or failed Friend Live guest session offers offline free options without restarting a grant",()=>{
 assert.match(source,/isFriend=location\.pathname\.startsWith\("\/friend\/live"\)/);
 for(const route of ["/games?mode=friend","/teacher/vocabulary","/fortune"])
  assert.ok(source.includes('to="'+route+'"'),"free destination "+route);
 assert.doesNotMatch(source,/textParams|friendLive\.useText|live\.start\(|GUEST_TOKEN_ENDPOINT|onGrant/);
});
