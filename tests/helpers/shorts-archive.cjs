const assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path");
const root=path.resolve(__dirname,"../..");
const read=file=>JSON.parse(fs.readFileSync(path.join(root,file),"utf8"));
const index=read("features/teacher/shorts/v2/index.json");
const cache=new Map();
// The newest 100 feed entries rotate. Resolve audited historical cases from the
// published archive index, not a fixed page number or the rolling feed.
function archivedPost(id){
 const url=index.lookup[id];
 assert.match(url||"",/^\/features\/teacher\/shorts\/v2\/pages\/[0-9]{5}\.json$/,id+" archive lookup");
 if(!cache.has(url))cache.set(url,read(url.slice(1)).posts);
 const matches=cache.get(url).filter(post=>post.id===id);
 assert.equal(matches.length,1,id+" must resolve to exactly one archived post");
 return matches[0];
}
module.exports={archivedPost};
