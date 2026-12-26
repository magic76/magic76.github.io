const assert = require('node:assert/strict');
const {lines} = require('./Assets/Resources/Story.json');
const seen = new Set();
function walk(i, path) {
  if (i === 10) return assert.equal(path.at(-1), 8);
  if (!i && path.length) return assert.ok([8,9].includes(path.at(-1)));
  assert.ok(!path.includes(i) && path.length < 10);
  seen.add(i);
  const line = lines[i];
  for (const key of ['line','hint','a','b']) assert.ok(line[key].trim());
  for (const next of [line.x,line.y]) walk(next,[...path,i]);
}
walk(0,[]);
assert.equal(seen.size,lines.length);
console.log('Verified',seen.size,'dialogue states');
