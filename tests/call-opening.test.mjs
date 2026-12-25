import test from "node:test";
import assert from "node:assert/strict";
import {nextOpening} from "../web-spa/src/friends/callOpening.ts";

function phases(...states){
 let phase="idle";
 return states.map(state=>phase=nextOpening(phase,state==="rejoining"?"connecting":state,state==="rejoining"));
}

test("answer once on either first voice state, then stay active across turns and handoffs",()=>{
 for(const first of ["speaking","listening"]){
  assert.deepEqual(phases("requesting-mic","connecting",first,"waiting","speaking","listening","connecting","speaking"),
   ["dialing","dialing","answered","active","active","active","active","active"]);
 }
});

test("restoring a session never triggers a fresh answer",()=>{
 assert.deepEqual(phases("connecting","rejoining","connecting","listening"),["dialing","active","active","active"]);
 assert.deepEqual(phases("connecting","speaking","rejoining","speaking"),["dialing","answered","active","active"]);
 assert.deepEqual(phases("listening","speaking"),["active","active"]);
});

test("cancel, error and hangup clear the opening and allow redial",()=>{
 for(const end of ["ending","ended","error","idle"]){
  assert.deepEqual(phases("connecting",end,"requesting-mic","speaking","ended","connecting","listening"),
   ["dialing","idle","dialing","answered","idle","dialing","answered"]);
 }
});
