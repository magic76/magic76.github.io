const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path");
const read=file=>fs.readFileSync(path.join(__dirname,"..",file),"utf8");
const cssRule=(css,selector)=>{
 const escaped=selector.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
 const found=css.match(new RegExp(escaped+"\\{([^}]*)\\}"));
 assert.ok(found,`CSS rule is present: ${selector}`);
 return found[1];
};

test("Shorts photo keeps the 3:4 image top visible in every card viewport",()=>{
 const css=read("web-spa/src/teacher/shorts.css");
 const image=cssRule(css,".crew-short-image>img");
 assert.match(image,/object-fit:cover/);
 assert.match(image,/object-position:center top/);
 assert.match(image,/transform-origin:center top/,"hover zoom must not shift the photo top out of frame");
 const preview=cssRule(read("web-spa/src/teacher/homeShorts.css"),".crew-home-short-photo img");
 assert.match(preview,/object-fit:contain/);
 assert.match(preview,/object-position:center top/,"compact cover variants must also keep the photo top visible");
 assert.match(preview,/transform-origin:center top/);
 const actions=cssRule(css,".crew-short-actions");
 assert.match(actions,/display:flex;flex:none;align-items:center/);
 assert.doesNotMatch(actions,/(?:position:\s*(?:absolute|fixed)|(?:top|bottom):)/,"likes must never overlay the photo or question");
 assert.match(cssRule(css,".crew-short-meta"),/flex-wrap:wrap/);
 assert.match(cssRule(css,".crew-short-actions button"),/min-width:44px;min-height:44px/);
 const page=read("web-spa/src/teacher/ShortsPage.tsx");
 const mediaStart=page.indexOf('className="crew-short-media"'),bodyStart=page.indexOf('className="crew-short-body"'),metaStart=page.indexOf('className="crew-short-meta"'),captionStart=page.indexOf('<p lang={post.language}>{post.caption}</p>');
 assert.ok(mediaStart>=0&&mediaStart<bodyStart&&bodyStart<metaStart&&metaStart<captionStart);
 const media=page.slice(mediaStart,bodyStart),meta=page.slice(metaStart,captionStart);
 assert.doesNotMatch(media,/className="crew-short-actions"/);
 assert.match(media,/className="crew-short-primary-copy"><span>\{openingLabel\}<\/span>/,"the first voice question stays on the photo CTA");
 assert.match(meta,/className="crew-short-actions"[\s\S]*?aria-pressed=\{likes.includes\(post.id\)\}/);
});

test("Shorts referral square thumbnail is top-aligned at both 82px and 66px",()=>{
 const css=read("web-spa/src/friends/friends.css");
 const image=cssRule(css,".friend-live-post img");
 assert.match(image,/width:82px;height:82px/);
 assert.match(image,/object-fit:cover;object-position:center top/);
 const small=cssRule(css,".friend-live-page:has(.friend-shorts-first-action) .friend-live-post img");
 assert.match(small,/width:66px;height:66px/);
 assert.doesNotMatch(small,/object-position:/,"66px variant must retain the base top crop");
});
