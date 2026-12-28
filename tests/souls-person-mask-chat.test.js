const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {stripTypeScriptTypes}=require("node:module");
const root=path.resolve(__dirname,"..");
const read=relative=>fs.readFileSync(path.join(root,relative),"utf8");
const code=read("web-spa/src/souls/soulMaskBrush.ts");
const compiled=stripTypeScriptTypes(code,{mode:"strip"})
 .replace(/\bexport\s+function\s+/g,"function ");
const mod={exports:{}};
new Function("module",compiled+"\nmodule.exports={paintMaskPoint,paintMaskStroke};")(mod);
const {paintMaskPoint,paintMaskStroke}=mod.exports;

function sourcePixels(width=18,height=18){
 const p=new Uint8ClampedArray(width*height*4);
 for(let i=0;i<p.length;i+=4){
  p[i]=220;p[i+1]=90;p[i+2]=50;p[i+3]=255;
 }
 return p;
}
test("erase brush removes only touched foreground, preserving pixels outside radius",()=>{
 const src=sourcePixels(),out=new Uint8ClampedArray(src);
 paintMaskPoint(out,src,18,18,9,9,3,"erase");
 assert.equal(out[(9*18+9)*4+3],0);
 assert.equal(out[(0*18+0)*4+3],255);
 assert.equal(out[(9*18+9)*4],220);
});
test("restore brush fills missing object with source colors and does not affect surrounding alpha",()=>{
 const src=sourcePixels(),out=new Uint8ClampedArray(src.length);
 paintMaskPoint(out,src,18,18,9,9,3,"restore");
 assert.equal(out[(9*18+9)*4+3],255);
 assert.equal(out[(0*18+0)*4+3],0);
 assert.equal(out[(9*18+9)*4],220);
});
test("stroke interpolation fills missing gaps between pointer events",()=>{
 const src=sourcePixels(60,16),out=new Uint8ClampedArray(src);
 paintMaskStroke(out,src,60,16,{x:5,y:8},{x:54,y:8},4,"erase");
 for(let x=5;x<=54;x++)assert.equal(out[(8*60+x)*4+3],0);
});
test("invalid brush buffers and off-canvas strokes fail safely",()=>{
 const src=sourcePixels(),out=new Uint8ClampedArray(src);
 paintMaskPoint(out,new Uint8ClampedArray(6),18,18,3,3,5,"erase");
 assert.deepEqual(out,src);
 paintMaskPoint(out,src,18,18,1000,1000,5,"erase");
 assert.deepEqual(out,src);
});
