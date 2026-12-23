import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,mkdirSync,writeFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {jpegDimensions,V2_FILES,v2BundleReady,v2ShareFor,privateShareHead} from "../scripts/seo-image-v2.mjs";
import {normalizeSeoImage} from "../scripts/seo-image-metadata.mjs";

function jpeg(width=1200,height=630){
 // Synthetic SOF0 segment for the metadata parser, not a renderable photograph.
 const bytes=Buffer.from([255,216,255,192,0,11,8,0,0,0,0,1,1,17,0,255,217]);
 bytes.writeUInt16BE(height,7);bytes.writeUInt16BE(width,9);
 return bytes;
}
test("V3 routes have separate locale assets and never replace topic-specific guides",()=>{
 assert.equal(V2_FILES.length,10);
 assert.match(v2ShareFor("/").url,/social\/koolo-shared-v3\.png$/);
 assert.match(v2ShareFor("/en/teacher/").url,/social\/og\/og-teacher-v3-en\.png$/);
 assert.match(v2ShareFor("/ja/teacher/").url,/social\/og\/og-teacher-v3-en\.png$/);
 assert.match(v2ShareFor("/chat").url,/social\/og\/og-chat-v3\.png$/);
 assert.match(v2ShareFor("/en/learn").url,/social\/og\/og-learn-v3-en\.png$/);
 assert.match(v2ShareFor("/en/lab/ai-talk").url,/social\/og\/og-ai-talk-v3-en\.png$/);
 for(const slug of ["story","fortune","games","research"])assert.match(v2ShareFor("/"+slug).url,new RegExp("og-"+slug+"-v3\\.png$"));
 for(const path of ["/teacher/live","/teacher/course/travel/","/guides/english-pronunciation/","/me"])assert.equal(v2ShareFor(path),null);
});
test("complete bundle is required and JPEG dimensions are validated",()=>{
 const out=mkdtempSync(join(tmpdir(),"koolo-v2-"));
 try{
  assert.equal(v2BundleReady(out),false);
  mkdirSync(join(out,"social/og/v2"),{recursive:true});
  writeFileSync(join(out,V2_FILES[0]),jpeg());
  assert.throws(()=>v2BundleReady(out),/Incomplete/);
  for(const file of V2_FILES)writeFileSync(join(out,file),jpeg());
  assert.equal(v2BundleReady(out),true);
  assert.deepEqual(jpegDimensions(jpeg()),{width:1200,height:630});
  writeFileSync(join(out,V2_FILES[0]),jpeg(1000));
  assert.throws(()=>v2BundleReady(out),/dimensions/);
  assert.throws(()=>jpegDimensions(Buffer.from("not an image")),/signature/);
 }finally{rmSync(out,{recursive:true,force:true});}
});
test("private share metadata does not alter indexability or expose user data",()=>{
 const shell='<html><head><meta name="robots" content="noindex,follow"><title>Koolo</title></head><body><div id="root"></div></body></html>';
 const share=privateShareHead(shell,"/en/lab/ai-talk");
 assert.match(share,/name="robots" content="noindex,follow"/);
 assert.match(share,/og-ai-talk-v3-en\.png/);
 assert.match(share,/name="twitter:card" content="summary_large_image"/);
 assert.doesNotMatch(share,/rel="canonical"|max-image-preview/);
 assert.equal(privateShareHead(shell,"/me"),shell);
 assert.equal(privateShareHead(shell,"/chat"),shell);
 assert.equal(privateShareHead(shell,"/learn"),shell);
 assert.throws(()=>privateShareHead(shell.replace("noindex","index"),"/lab/ai-talk"),/must remain noindex/);
});
test("selected V3 replaces legacy image and keeps localized public metadata",()=>{
 const page='<html><head><meta name="robots" content="index,follow"><meta property="og:title" content="AI Tutor"><meta property="og:image" content="https://koolo.app/social/og/teacher-koolo-v2.png"></head><body>lesson</body></html>';
 const selected=v2ShareFor("/en/teacher/");
 const result=normalizeSeoImage(page,"/en/teacher/",url=>{assert.equal(url,selected.url);return {type:"image/png",width:1200,height:630};},selected);
 assert.match(result,/og-teacher-v3-en\.png/);
 assert.doesNotMatch(result,/teacher-koolo-v2\.png/);
 assert.match(result,/og:image:alt" content="AI Tutor"/);
 assert.match(result,/og:image:width" content="1200"/);
});
