const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");

test("SPA CI validates exact PR heads without master publishing or repository writes",()=>{
 const yaml=fs.readFileSync(path.join(__dirname,"../.github/workflows/crew-spa.yml"),"utf8");
 assert.match(yaml,/on:\n\s*#.*\n\s*pull_request:\n\s*types: \[opened, synchronize, reopened, ready_for_review\]/);
 assert.doesNotMatch(yaml,/^\s{2}push:|workflow_dispatch:|workflow_run:|schedule:/m);
 assert.match(yaml,/group: crew-spa-\$\{\{ github\.event\.pull_request\.number \}\}/);
 assert.match(yaml,/cancel-in-progress: true/);
 assert.match(yaml,/permissions:\n  contents: read/);
 assert.match(yaml,/ref: \$\{\{ github\.event\.pull_request\.head\.sha \}\}/);
 assert.match(yaml,/persist-credentials: false/);
 assert.match(yaml,/npm run build:web/);
 assert.match(yaml,/npm run check:bundle/);
 assert.doesNotMatch(yaml,/Commit Crew Pages build|git (?:push|commit|add|pull --rebase)\b|stage-publisher\.sh|contents: write/);
});
