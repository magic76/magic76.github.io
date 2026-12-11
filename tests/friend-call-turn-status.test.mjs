import test from "node:test";
import assert from "node:assert/strict";
import {friendVoiceStatusKey,friendVisualStateKey,isFriendCallActive} from "../web-spa/src/friends/friendVoiceStatusKey.ts";

test("friend interruption returns to the actual input mode",()=>{
 for(const [micEnabled,muted,expected] of [
  [true,false,"liveStatus.hearing"],
  [true,true,"liveStatus.micMuted"],
  [false,false,"voice:friendLive.textChat"]
 ]){
  assert.equal(friendVoiceStatusKey("speaking","idle",false,true,micEnabled,muted),"liveStatus.speaking");
  assert.equal(friendVoiceStatusKey("listening","idle",false,true,micEnabled,muted),expected);
 }
});

test("reply and connection feedback is preserved when the mic is muted",()=>{
 for(const [phase,key] of [["processing","processing"],["no-reply","noReply"],["recovering","recovering"]]){
  assert.equal(friendVoiceStatusKey("listening",phase,false,true,true,true),"liveStatus."+key);
 }
 assert.equal(friendVoiceStatusKey("error","idle",true,false,false,false),"common:gemini.keyNeeded");
});

test("friend visual state retains connection and recovery states",()=>{
 for(const phase of ["processing","recovering","no-transcript","no-reply"])assert.equal(friendVisualStateKey("listening",phase,false),"waiting");
 assert.equal(friendVisualStateKey("requesting-mic","idle",false),"connecting");
 assert.equal(friendVisualStateKey("reporting","idle",false),"waiting");
 assert.equal(friendVisualStateKey("error","idle",true),"idle");
 assert.equal(friendVisualStateKey("speaking","idle",false),"speaking");
 for(const state of ["requesting-mic","connecting","listening","speaking","ending","reporting"])assert.equal(isFriendCallActive(state),true);
 for(const state of ["idle","ended","error"])assert.equal(isFriendCallActive(state),false);
});
