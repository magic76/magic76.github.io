import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {fallbackSeoImage,normalizeSeoImage,normalizePublicSeoImages} from "../scripts/seo-image-metadata.mjs";

const png={type:"image/png",width:1200,height:630};
const html=(extra="")=>'<html><head><meta name="robots" content="index,follow"><meta property="og:title" content="English &amp; practice">'+extra+'</head><body>content</body></html>';
test("localized public routes map to relevant existing feature art",()=>{
 assert.match(fallbackSeoImage("/ja/teacher/"),/og-teacher-v3\.png$/);
 assert.match(fallbackSeoImage("/vi/learn/"),/og-learn-v3\.png$/);
 assert.match(fallbackSeoImage("/ko/games/taboo/"),/og-games-v3\.png$/);
 assert.match(fallbackSeoImage("/es/story/"),/og-story-v3\.png$/);
 assert.match(fallbackSeoImage("/en/chat/"),/og-chat-v3-en\.png$/);
 assert.match(fallbackSeoImage("/pt-BR/"),/koolo-shared-v3\.png$/);
});
test("complete preview metadata preserves an existing topical image and robots policy",()=>{
 const url="https://koolo.app/social/og/course/travel-en.png";
 const original=html('<meta property="og:image" content="'+url+'"><meta name="twitter:image" content="old">');
 const result=normalizeSeoImage(original,"/en/teacher/course/travel/",image=>{assert.equal(image,url);return png;});
 assert.ok(result.includes('<meta name="robots" content="index,follow">'));
 assert.ok(result.includes('<meta name="googlebot" content="max-image-preview:large">'));
 assert.ok(result.includes('<meta name="twitter:image" content="'+url+'">'));
 assert.ok(result.includes('<meta property="og:image:width" content="1200">'));
 assert.ok(result.includes('<meta property="og:image:height" content="630">'));
 assert.ok(result.includes('<meta property="og:image:alt" content="English &amp; practice">'));
 assert.equal((result.match(/property="og:image"/g)||[]).length,1);
 assert.ok(result.endsWith("</head><body>content</body></html>"));
});
test("private pages cannot be normalized as public SEO pages",()=>{
 assert.throws(()=>normalizeSeoImage(html().replace("index,follow","noindex,follow"),"/me/",()=>png),/Expected indexable/);
});
test("sitemap-only normalization verifies actual PNG and leaves private files untouched",()=>{
 const out=mkdtempSync(join(tmpdir(),"koolo-seo-images-"));
 try{
  mkdirSync(join(out,"social"),{recursive:true});mkdirSync(join(out,"me"),{recursive:true});
  const image=Buffer.alloc(24);Buffer.from([137,80,78,71,13,10,26,10]).copy(image);image.writeUInt32BE(1200,16);image.writeUInt32BE(630,20);
  writeFileSync(join(out,"social/koolo-shared-v3.png"),image);
  writeFileSync(join(out,"index.html"),html());const privateHtml=html().replace("index,follow","noindex,follow");
  writeFileSync(join(out,"me/index.html"),privateHtml);
  assert.equal(normalizePublicSeoImages(out,"<urlset><url><loc>https://koolo.app/</loc></url></urlset>"),1);
  assert.match(readFileSync(join(out,"index.html"),"utf8"),/max-image-preview:large/);
  assert.equal(readFileSync(join(out,"me/index.html"),"utf8"),privateHtml);
  rmSync(join(out,"social/koolo-shared-v3.png"));
  assert.throws(()=>normalizePublicSeoImages(out,"<urlset><url><loc>https://koolo.app/</loc></url></urlset>"),/Missing public SEO image/);
 }finally{rmSync(out,{recursive:true,force:true});}
});
