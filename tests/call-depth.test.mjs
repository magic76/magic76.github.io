import test from "node:test";
import assert from "node:assert/strict";
import {depthVars} from "../web-spa/src/friends/callDepth.ts";

test("centre pointer leaves every depth layer at rest",()=>{
 assert.deepEqual(depthVars(0,0),{
  "--depth-x":"0.00px","--depth-y":"0.00px","--depth-rx":"0.00deg","--depth-ry":"0.00deg",
 });
});

test("tilt stays under three degrees and offsets stay shallow at the edges",()=>{
 const corner=depthVars(1,-1);
 assert.equal(corner["--depth-x"],"7.00px");
 assert.equal(corner["--depth-y"],"-5.00px");
 assert.equal(corner["--depth-rx"],"2.20deg");
 assert.equal(corner["--depth-ry"],"2.60deg");
});

test("out-of-range and non-finite pointer values clamp instead of jumping",()=>{
 assert.deepEqual(depthVars(9,-9),depthVars(1,-1));
 assert.deepEqual(depthVars(Number.NaN,Number.POSITIVE_INFINITY),depthVars(0,1));
});
