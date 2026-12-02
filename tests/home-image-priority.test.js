const test=require("node:test");
const assert=require("node:assert/strict");
const {readFileSync}=require("node:fs");
const read=name=>readFileSync("web-spa/src/pages/"+name+".tsx","utf8");

test("home first teacher portrait is high priority and retains dimensions",()=>{
 for(const [name,width,height] of [["MobileHomePage",154,196],["DesktopHomePage",312,350]]){
  const image=read(name).match(/<img[^>]*src=\{oliviaPhoto\}[^>]*>/)?.[0];
  assert.ok(image,name);
  assert.ok(image.includes('width="'+width+'" height="'+height+'"'));
  assert.match(image,/loading="eager" fetchPriority="high" decoding="async"/);
 }
});

test("later mobile portrait slides are low priority until active",()=>{
 const source=read("MobileHomePage");
 for(const [index,src] of [[2,"resumeFriend?.avatar||zoePhoto"],[3,"friend.avatar"]]){
  const image=source.split("<img").find(part=>part.startsWith(" ")&&part.includes("src={"+src+"}"))?.split("/>")[0];
  assert.ok(image,src);
  assert.ok(image.includes('loading={activeSlide==='+index+'?"eager":"lazy"}'));
  assert.ok(image.includes('fetchPriority={activeSlide==='+index+'?"auto":"low"}'));
 }
});
