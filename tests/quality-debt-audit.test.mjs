import test from 'node:test';
import assert from 'node:assert/strict';
import {stronglyConnected,noInbound} from '../scripts/debt-graph.mjs';
const graph=entries=>new Map(entries.map(([node,targets])=>[node,new Set(targets)]));
test('SCC includes a cycle only once and catches self imports',()=>{
 const g=graph([['a',['b']],['b',['c']],['c',['a','d']],['d',[]],['e',['e']],['z',['missing']]]);
 assert.deepEqual(stronglyConnected(g),[['a','b','c'],['e']]);
});
test('no inbound is a conservative review candidate, not proof of dead code',()=>{
 const g=graph([['main',['a']],['a',['b']],['b',[]],['unused',[]],['ssg',[]]]);
 assert.deepEqual(noInbound(g,['main','ssg']),['unused']);
});
test('acyclic and empty graphs do not invent cycles',()=>{
 assert.deepEqual(stronglyConnected(graph([['a',['b']],['b',[]]])),[]);
 assert.deepEqual(stronglyConnected(new Map()),[]);
});
