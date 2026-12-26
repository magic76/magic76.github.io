const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const { stripTypeScriptTypes } = require("node:module");
const path = require("node:path");
const read = (file) => fs.readFileSync(path.resolve(__dirname, "../", file), "utf8");
const code = stripTypeScriptTypes(read("web-spa/src/scene/topics.ts"), { mode: "strip" }).replace(/\bexport\s+/g, "");
const { sceneTopics, topicContext, rescueContext, SILENCE_MS } = vm.runInNewContext(
  code + "\n({sceneTopics,topicContext,rescueContext,SILENCE_MS})",
);
test("three scenes share one topic format with five topics each", () => {
  assert.deepEqual(Object.keys(sceneTopics).sort(), ["cafe", "classroom", "home"]);
  for (const scene of Object.values(sceneTopics)) {
    assert.equal(scene.topics.length, 5);
    for (const t of scene.topics) {
      assert.ok(t.id && t.entry && t.label && t.en && t.chunk && t.example && t.opener);
      assert.equal(t.replies.length, 3);
    }
  }
});
test("every topic entry exists as a tappable scene label", () => {
  const labels = read("web-spa/src/scene/locations.js") + read("web-spa/src/scene/room-details.js");
  for (const scene of Object.values(sceneTopics))
    for (const t of scene.topics) assert.ok(labels.includes(`"${t.entry}"`) || labels.includes(`'${t.entry}'`), t.entry);
});
test("scene context is structured, silent and does not claim literal sight", () => {
  const ctx = topicContext("cafe", sceneTopics.cafe.topics[1], ["mia"]);
  assert.match(ctx, /silent context/);
  assert.match(ctx, /menu/);
  assert.match(ctx, /Already talked about: the barista/);
  assert.match(rescueContext("home", sceneTopics.home.topics[0], []), /quiet/);
  assert.equal(SILENCE_MS, 12000);
});
