// Reduced resolution fallback for WebViews without WebGL.
export function software(){
 const domElement=document.createElement('canvas'),ctx=domElement.getContext('2d');
 let w,h,buf,pix,z,back=document.createElement('canvas'),bg=back.getContext('2d',{willReadFrequently:true});
 const view=new THREE.Matrix4(),matrix=new THREE.Matrix4(),p=new THREE.Vector3(),light=new THREE.Vector3(-.6,.65,.48).normalize();
 function setSize(x,y){
  const s=Math.min(1,680/Math.max(x,y));w=domElement.width=Math.round(s*x);h=domElement.height=Math.round(s*y);
  domElement.style.width=x+'px';domElement.style.height=y+'px';z=new Float32Array(w*h);
  buf=ctx.createImageData(w,h);pix=new Uint32Array(buf.data.buffer);
 }
 function tri(a,b,c,color){
  const u=b.x-a.x,v=b.y-a.y,r=c.x-a.x,s=c.y-a.y,D=u*s-v*r;
  if(D>=0||Math.max(a.z,b.z,c.z)>1||Math.min(a.z,b.z,c.z)<-1)return;
  let l=Math.max(0,Math.floor(Math.min(a.x,b.x,c.x))),m=Math.min(w-1,Math.ceil(Math.max(a.x,b.x,c.x)));
  for(let y=Math.max(0,Math.floor(Math.min(a.y,b.y,c.y))),end=Math.min(h-1,Math.ceil(Math.max(a.y,b.y,c.y)));y<=end;y++){
   for(let x=l;x<=m;x++){
    let i=((x-a.x)*s-(y-a.y)*r)/D,j=((y-a.y)*u-(x-a.x)*v)/D;
    if(i<0||j<0||i+j>1)continue;
    const d=a.z+i*(b.z-a.z)+j*(c.z-a.z),k=y*w+x;
    if(d<z[k]){z[k]=d;pix[k]=color}
   }
  }
 }
 function render(scene,cam){
  scene.updateMatrixWorld();view.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);
  z.fill(2);pix.fill(0);
  scene.traverseVisible(o=>{
   if(!o.isMesh)return;
   if(o.material.map){
    let im=o.material.map.image;if(im)ctx.drawImage(im,-w*.4+cam.rotation.y*w*.4,-h*.24+cam.rotation.x*h,1.8*w,1.5*h);return
   }
   matrix.multiplyMatrices(view,o.matrixWorld);
   const {position:A,normal:N}=o.geometry.attributes,idx=o.geometry.index.array,V=[],col=o.material.color.getHex();
   for(let k=0;k<A.count;k++)V.push(new THREE.Vector3().fromBufferAttribute(A,k).applyMatrix4(matrix).multiply(new THREE.Vector3(w/2,-h/2,1)).add(new THREE.Vector3(w/2,h/2,0)));
   for(let k=0;k<idx.length;k+=3){
    const i=idx[k],a=V[i],b=V[idx[k+1]],c=V[idx[k+2]];
    const f=.83+.21*p.fromBufferAttribute(N,i).transformDirection(o.matrixWorld).dot(light);
    const rgb=0xff000000|Math.min(255,(col>>16)*f)|(Math.min(255,((col>>8)&255)*f)<<8)|(Math.min(255,(col&255)*f)<<16);
    tri(a,b,c,rgb)
   }
  });
  if(back.width!==w||back.height!==h){back.width=w;back.height=h}
  bg.putImageData(buf,0,0);ctx.drawImage(back,0,0)
 }
 return {domElement,setSize,render,shadowMap:{},setPixelRatio(){}}
}
