/** Three overlapping, smoothly deforming translucent ribbons.
 * Polar contours vary continuously in radius and width; periodic Catmull-Rom
 * interpolation turns each closed contour into tangent-continuous SVG cubics.
 * Opposing phases emulate the visible folds of a rotating curved glass shell. */
type Point=[number,number];
const SAMPLES=20;
const TAU=Math.PI*2;
const text=([x,y]:Point)=>x.toFixed(2)+","+y.toFixed(2);
export function smoothClosedCurve(points:Point[]){
 const n=points.length;
 let path="M"+text(points[0]);
 for(let i=0;i<n;i++){
  const a=points[(i+n-1)%n],b=points[i],c=points[(i+1)%n],d=points[(i+2)%n];
  const p:Point=[b[0]+(c[0]-a[0])/6,b[1]+(c[1]-a[1])/6];
  const q:Point=[c[0]-(d[0]-b[0])/6,c[1]-(d[1]-b[1])/6];
  path+="C"+text(p)+" "+text(q)+" "+text(c);
 }
 return path+"Z";
}
export function portalCurveFrame(seconds:number){
 return [0,1,2].map(id=>{
  const phase=id*TAU/3;
  const spin=phase+seconds*(id===1?-.16:.19);
  const swell=seconds*.53+phase;
  const outer:Point[]=[],inner:Point[]=[];
  for(let i=0;i<SAMPLES;i++){
   const angle=i*TAU/SAMPLES;
   const local=angle-spin;
   // Rounded, asymmetrical lobes; no flat facets and no shape discontinuities.
   const radius=97+5.6*Math.cos(3*local+swell)+4.1*Math.sin(4*local-swell*.7)+2.6*Math.cos(2*local+phase);
   const width=19+10*Math.cos(2*local+swell*.65)+5*Math.sin(3*local-phase);
   const point=(r:number):Point=>[180+Math.cos(angle)*r,160+Math.sin(angle)*r];
   outer.push(point(radius));
   inner.push(point(radius-width));
  }
  const outerPath=smoothClosedCurve(outer),innerPath=smoothClosedCurve(inner);
  return {id,outer,inner,outerPath,innerPath,bandPath:outerPath+innerPath};
 });
}
