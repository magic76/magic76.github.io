/** A cuboctahedron: 12 shared vertices, six square and eight triangular
 * faces. Project the same solid from different angles instead of spinning
 * a flat polygon. Small radial changes keep the silhouette gently organic. */
type Vec=[number,number,number];
type Point=[number,number];
const vertices:Vec[]=[];
for(let axis=0;axis<3;axis++)for(const a of [-1,1])for(const b of [-1,1]){
 const v:Vec=[0,0,0];v[(axis+1)%3]=a;v[(axis+2)%3]=b;vertices.push(v);
}
const dot=(a:Vec,b:Vec)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=(a:Vec,b:Vec):Vec=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const sub=(a:Vec,b:Vec):Vec=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const unit=(v:Vec):Vec=>{const n=Math.hypot(...v);return [v[0]/n,v[1]/n,v[2]/n]};
const normals:Vec[]=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];
for(const x of [-1,1])for(const y of [-1,1])for(const z of [-1,1])normals.push([x,y,z]);
const faces=normals.map((normal,id)=>{
 const limit=id<6?1:2;
 const ids=vertices.map((v,i)=>dot(v,normal)===limit?i:-1).filter(i=>i>=0);
 const center:Vec=[0,0,0];
 for(const i of ids)for(let axis=0;axis<3;axis++)center[axis]+=vertices[i][axis]/ids.length;
 const u=unit(sub(vertices[ids[0]],center)),v=unit(cross(normal,u));
 ids.sort((a,b)=>{
  const pa=sub(vertices[a],center),pb=sub(vertices[b],center);
  return Math.atan2(dot(pa,v),dot(pa,u))-Math.atan2(dot(pb,v),dot(pb,u));
 });
 return {id,ids,normal:unit(normal)};
});
const pointsText=(points:Point[])=>points.map(([x,y])=>x.toFixed(2)+","+y.toFixed(2)).join(" ");
function hull(points:Point[]){
 const sorted=[...points].sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
 const turn=(a:Point,b:Point,c:Point)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
 const half=(list:Point[])=>{
  const result:Point[]=[];
  for(const p of list){while(result.length>=2&&turn(result[result.length-2],result[result.length-1],p)<=0)result.pop();result.push(p)}
  return result.slice(0,-1);
 };
 return [...half(sorted),...half(sorted.reverse())];
}
export function portalMeshFrame(seconds:number){
 const spin=.42+seconds*Math.PI/12,tilt=.38+.16*Math.sin(seconds*.43),roll=-.13+.16*Math.sin(seconds*.29);
 const cy=Math.cos(spin),sy=Math.sin(spin),cx=Math.cos(tilt),sx=Math.sin(tilt),cz=Math.cos(roll),sz=Math.sin(roll);
 const rotate=([x,y,z]:Vec):Vec=>{
  const a=x*cy+z*sy,b=z*cy-x*sy,c=y*cx-b*sx,d=y*sx+b*cx;
  return [a*cz-c*sz,a*sz+c*cz,d];
 };
 const rotated=vertices.map(([x,y,z],i)=>{
  const pulse=1+.042*Math.sin(seconds*.85+i*1.71);
  return rotate([x*pulse*(1+.055*Math.sin(seconds*.65)),y*pulse*(1-.04*Math.sin(seconds*.65)),z*pulse]);
 });
 const projected:Point[]=rotated.map(([x,y,z])=>{
  const scale=70/(1-z*.065);
  return [180+x*scale,160+y*scale];
 });
 const facets=faces.map(({id,ids,normal})=>{
  const depth=ids.reduce((sum,i)=>sum+rotated[i][2],0)/ids.length;
  const facing=rotate(normal)[2];
  const light=Math.max(0,dot(rotate(normal),[-.45,-.55,.70]));
  return {id,depth,points:pointsText(ids.map(i=>projected[i])),
   fillOpacity:facing>0?.23+.43*light:.12,
   edgeOpacity:facing>0?.18+.36*light:.09};
 }).sort((a,b)=>a.depth-b.depth);
 return {facets,outline:pointsText(hull(projected))};
}
