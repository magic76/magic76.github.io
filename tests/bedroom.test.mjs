import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import ts from "typescript";

const file = new URL("../web-spa/src/teacher/bedroomCommand.ts",import.meta.url);
const js = ts.transpile(readFileSync(file,"utf8"),{module:ts.ModuleKind.ESNext});
const {bedroomCommand} = await import("data:text/javascript;base64,"+Buffer.from(js).toString("base64"));

test("bedroom accepts polite English commands, not negations or ambiguous speech",()=>{
  assert.deepEqual(bedroomCommand("Could you open the window, please?"),{open:true});
  assert.deepEqual(bedroomCommand("Shut the window."),{open:false});
  assert.deepEqual(bedroomCommand("Turn the lamp OFF!"),{light:false});
  assert.deepEqual(bedroomCommand("Switch on the light."),{light:true});
  assert.deepEqual(bedroomCommand("It's a pillow."),{noun:"pillow"});
  assert.deepEqual(bedroomCommand("a book"),{noun:"book"});
  for(const input of [undefined,"Don't open the window","open","open the window and close it","the window is open"])
    assert.equal(bedroomCommand(input),null);
});
