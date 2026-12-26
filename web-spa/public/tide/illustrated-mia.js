// A-cast illustration, using the original MVP's registered facial patches.
const root=new URL('./cast/',import.meta.url);
const eyes=[[319,344,77,46],[471,294,72,46]];
const lips=[[438,438,95,53]];
async function image(name){
 const img=new Image();img.src=new URL(name,root).href;await img.decode();return img;
}
function patch(img,pose,ellipses){
 const canvas=document.createElement('canvas');canvas.width=384;canvas.height=320;
 const c=canvas.getContext('2d');c.translate(-192,-192);
 for(const [x,y,w,h] of ellipses){
  c.save();c.translate(x,y);c.rotate(-.32);c.scale(w,h);
  const fade=c.createRadialGradient(0,0,0,0,0,1);
  fade.addColorStop(0,'white');fade.addColorStop(.73,'white');fade.addColorStop(1,'transparent');
  c.fillStyle=fade;c.fillRect(-1,-1,2,2);c.restore();
 }
 c.globalCompositeOperation='source-in';c.drawImage(img,...pose);return canvas;
}
export async function createIllustratedMia(scene){
 const [base,blink,half,ah,oh,smile]=await Promise.all(['a-0.webp','blink.webp','half.webp','ah.webp','oh.webp','a-1.webp'].map(image));
 const layers={blink:patch(blink,[206,210,397,322],eyes),half:patch(half,[206,210,397,322],eyes),a:patch(ah,[204,210,397,322],lips),o:patch(oh,[204,210,397,322],lips),e:patch(smile,[0,0,768,1024],lips)};
 const canvas=document.createElement('canvas');canvas.width=768;canvas.height=1024;
 const c=canvas.getContext('2d'),texture=new THREE.CanvasTexture(canvas);
 texture.colorSpace=THREE.SRGBColorSpace;
 const geometry=new THREE.PlaneGeometry(1.05,1.4);
 const material=new THREE.MeshBasicMaterial({map:texture,transparent:true,alphaTest:.04,depthWrite:true,side:THREE.DoubleSide,toneMapped:false});
 const target=new THREE.Group(),plane=new THREE.Mesh(geometry,material);
 target.position.set(0,1.65,-.56);target.add(plane);scene.add(target);
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 let nextBlink=0,last='',disposed=false;
 function update(t,cam){
  if(disposed)return;
  if(!nextBlink)nextBlink=t+1.5;
  if(t-nextBlink>.18)nextBlink=t+2.4+Math.random()*2.9;
  const age=t-nextBlink;
  const lid=reduced.matches?'':age>=0&&age<.06?'half':age>=.06&&age<.12?'blink':age>=.12&&age<.18?'half':'';
  if(last!==(lid||'open')){
   c.clearRect(0,0,768,1024);c.drawImage(base,0,0,768,1024);
   if(lid)c.drawImage(layers[lid],192,192);texture.needsUpdate=true;last=lid||'open';
  }
  // Limit yaw to keep the painted pose anchored behind the counter.
  target.rotation.y=THREE.MathUtils.clamp(Math.atan2(cam.position.x,cam.position.z+.56),-.48,.48);
  plane.position.y=reduced.matches?0:.003*Math.sin(t*1.56);
 }
 function dispose(){disposed=true;scene.remove(target);geometry.dispose();material.dispose();texture.dispose()}
 return {target,update,dispose};
}
