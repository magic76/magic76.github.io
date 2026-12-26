import {readFileSync as read} from 'node:fs';
import assert from 'node:assert/strict';
const file=name=>read(new URL('./dist/'+name,import.meta.url));
for(const c of 'abc'){
  const pair=[0,1].map(i=>file(c+'-'+i+'.webp'));
  assert.notDeepEqual(...pair);
  for(const image of pair)assert.equal(image.toString('ascii',8,12),'WEBP');
}
const bin=file('mia.vrm');
assert.equal(bin.toString('ascii',0,4),'glTF');
assert.equal(bin.readUInt32LE(8),bin.length);
const model=JSON.parse(bin.subarray(20,20+bin.readUInt32LE(12)).toString());
const vrm=model.extensions.VRMC_vrm;
assert.equal(vrm.specVersion,'1.0');
for(const joint of ['head','leftUpperArm','rightUpperArm','chest'])assert(model.nodes[vrm.humanoid.humanBones[joint].node]);
for(const name of ['PupilL','PupilR','LidL','LidR','Smile'])assert(model.nodes.some(n=>n.name===name));
import {lines,mouthAt,lidsAt} from './dist/mia/dialogue.mjs';
assert.deepEqual([-1,20,80,140,180].map(lidsAt),['open','half','blink','half','open']);
for(const [i,line] of lines.entries()){
  assert(file('mia/'+i+'.mp3').length>10000);
  assert.equal(mouthAt(i,0),'m');
  assert.equal(mouthAt(i,1.5),'m');
  assert.equal(mouthAt(i,4),'m');
  for(const [j,[time,shape]] of line.cues.entries()){
    assert(time>(line.cues[j-1]?.[0]??0));
    assert.equal(mouthAt(i,time),shape);
  }
}
