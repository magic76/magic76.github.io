import {decorateRoom} from './room-details.js?v=1';
const requested=new URLSearchParams(location.search).get('room');
const id=['cafe','classroom','home'].includes(requested)?requested:'home';
const config={cafe:['咖啡館','/teacher/live?mode=course&lesson=travel_u1_l1','Cafe.json'],classroom:['語言教室','/teacher/live','Classroom.json'],home:['我的家','/notes',null]}[id]||['我的家','/notes',null];
const $=s=>document.querySelector(s),fallback=$('#fallback'),info=$('#info'),spots=$('#spots');
$('#title').textContent=config[0];$('#direct').href=config[1];
let renderer,scene,frame=0,disposed=false,clearPhotos=()=>{};
function fail(e){console.warn(e);disposed=true;clearPhotos();cancelAnimationFrame(frame);renderer?.domElement.remove();renderer?.dispose();spots.hidden=true;info.hidden=true;fallback.firstChild.textContent='3D 場景無法顯示，仍可使用原有功能。';fallback.hidden=false;}
async function start(){
 const canvas=document.createElement('canvas'),context=canvas.getContext('webgl2',{antialias:true});if(!context)throw Error('WebGL2 unavailable');
 renderer=new THREE.WebGLRenderer({canvas,context});renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;document.body.prepend(canvas);
 scene=new THREE.Scene();scene.background=new THREE.Color(0xf4e6d0);
 const cam=new THREE.PerspectiveCamera(62,1,.05,50);cam.position.set(0,1.65,3.6);
 scene.add(new THREE.HemisphereLight(0xfff5df,0xb8a08b,2));const sun=new THREE.DirectionalLight(0xffe4bd,2);sun.position.set(-3,4,3);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-5,right:5,top:5,bottom:-5});sun.shadow.normalBias=.025;scene.add(sun);
 const photoFrames=[];
 const geo={box:new THREE.BoxGeometry(),tube:new THREE.CylinderGeometry(.5,.5,1,24),ball:new THREE.SphereGeometry(.5,20,12)},mats=new Map();
 function mesh(c,x,y,z,w,h,d,kind='box',r=0){if(!mats.has(c))mats.set(c,new THREE.MeshStandardMaterial({color:parseInt(c,16),roughness:.85}));const m=new THREE.Mesh(geo[kind],mats.get(c));m.position.set(x,y,z);m.scale.set(w,h,d);m.rotation.z=r*Math.PI/180;m.castShadow=w<3&&h<3;m.receiveShadow=true;scene.add(m);return m;}
 if(config[2]){const res=await fetch('/tide/'+config[2]);if(!res.ok)throw Error('Room data unavailable');const data=await res.json();for(const p of data.parts){if(p.group!=='room'||!geo[p.kind])continue;const m=mesh(p.c==='bay'?'b3d7df':p.c==='glow'?'fff1ac':p.c,p.x,p.y,-p.z,p.w,p.h,p.d,p.kind,p.r);if(p.c==='bay'){const t=new THREE.TextureLoader().load('/tide/Sea.jpg',()=>schedule());t.colorSpace=THREE.SRGBColorSpace;m.material=new THREE.MeshBasicMaterial({map:t});}}}
 else{
 mesh('bc9470',0,-.05,0,7,.1,10);mesh('f3e5ce',0,1.8,-3.5,7,3.6,.12);for(const x of [-3.45,3.45])mesh('e8d9c3',x,1.8,0,.12,3.6,10);mesh('f9efdf',0,3.6,0,7,.1,10);
 mesh('b4c9b3',-1.9,.25,-1.2,1.5,.5,2.7);mesh('fff4df',-1.9,.55,-1.2,1.45,.22,2.6);mesh('d4a69b',-1.9,.69,-.8,1.43,.12,1.7);mesh('fffaf0',-1.9,.75,-2.1,1,.2,.55);
 mesh('a77c56',1.8,.85,-2.2,2,.12,.85);for(const x of [.95,2.65])for(const z of [-2.5,-1.9])mesh('89664d',x,.4,z,.1,.8,.1);
 mesh('b5d8e2',-1.8,2.15,-3.42,1.8,1.25,.06);mesh('fff4db',-1.8,2.15,-3.36,.08,1.25,.08);mesh('fff4db',-1.8,2.15,-3.36,1.8,.08,.08);
 mesh('b88e65',1.65,2.05,-3.4,2.3,1.25,.1);for(let i=0;i<3;i++){const card=mesh('fff7df',.95+i*.7,2.05,-3.32,.48,.58,.04,'box',i===1?5:-5);const photo=mesh('d6c9b4',card.position.x,2.10,-3.29,.39,.39,.01,'box',i===1?5:-5);photo.material=new THREE.MeshBasicMaterial({color:0xd6c9b4});photoFrames.push(photo);}
 mesh('d9b8a0',0,.025,.7,2.6,.05,2.4);
 }
 const lamp=new THREE.PointLight(0xffc778,0,4);lamp.position.set(2.5,1.5,-2.1);scene.add(lamp);if(!config[2]){mesh('84684d',2.5,1.08,-2.1,.35,.08,.35,'tube');mesh('84684d',2.5,1.28,-2.1,.06,.4,.06,'tube');mesh('f0cf89',2.5,1.52,-2.1,.48,.3,.48,'tube');}
 const entries=id==='cafe'?[['吧台',0,1.45,-.2,[0,1.65,2.3],'用英文向店員點餐。',config[1]],['菜單',-1.5,1.5,-.3,[-1.2,1.65,2.4],'Latte · Espresso · Tea\n試著用英文點一杯飲料。',config[1]],['窗邊',2.2,1.4,-2,[1.8,1.65,-.9],'坐在窗邊欣賞海景。']]:id==='classroom'?[['黑板',0,2.1,-3.2,[0,1.65,1.5],'Today’s topic: Tell me about your day.',config[1]],['老師的桌子',0,1.2,0,[0,1.65,2.2],'開始與 AI 老師練習。',config[1]],['書架',-2.4,1.8,-2.8,[-1.7,1.65,1],'挑選現有學習教材。','/learn/']]:[['照片牆',1.65,2.1,-3.25,[1.5,1.65,.3],'開啟你的真實拍立得與便利貼收藏。','/notes'],['書桌',1.8,1.15,-2.1,[1.4,1.65,.8],'回顧生活紀錄。','/notes'],['檯燈',2.5,1.55,-2.1,[1.4,1.65,.8],'點亮或關閉檯燈。',null,true],['床',-1.9,.85,-1.2,[-1.1,1.65,1.8],'在自己的房間休息一下。']];
 entries.push(...decorateRoom(id,mesh));
 let yaw=0,pitch=0,drag=null,move=null;const point=new THREE.Vector3();
 for(const e of entries){const button=document.createElement('button');button.textContent=e[0];spots.append(button);e.button=button;button.onclick=()=>{if(typeof e[7]==='function')e[7]();else if(e[7])lamp.intensity=lamp.intensity?0:8;const to=new THREE.Vector3(...e[4]);const target=new THREE.Vector3(e[1],e[2],e[3]);const d=target.clone().sub(to);move={from:cam.position.clone(),to,sy:yaw,sp:pitch,ey:yaw+Math.atan2(Math.sin(Math.atan2(-d.x,-d.z)-yaw),Math.cos(Math.atan2(-d.x,-d.z)-yaw)),ep:Math.atan2(d.y,Math.hypot(d.x,d.z)),start:performance.now()};info.querySelector('h2').textContent=e[0];info.querySelector('p').textContent=e[5];const a=info.querySelector('a');a.hidden=!e[6];if(e[6]){a.href=e[6];a.textContent='開啟功能';}info.hidden=false;schedule();};}
 function draw(now){frame=0;if(disposed)return;if(move){const t=matchMedia('(prefers-reduced-motion: reduce)').matches?1:Math.min(1,(now-move.start)/650),u=t*t*(3-2*t);cam.position.lerpVectors(move.from,move.to,u);yaw=move.sy+(move.ey-move.sy)*u;pitch=move.sp+(move.ep-move.sp)*u;if(t===1)move=null;}cam.rotation.set(pitch,yaw,0,'YXZ');renderer.render(scene,cam);for(const e of entries){point.set(e[1],e[2],e[3]).project(cam);e.button.hidden=point.z>1||point.z< -1||Math.abs(point.x)>.95||Math.abs(point.y)>.9;e.button.style.left=(point.x+1)*innerWidth/2+'px';e.button.style.top=(1-point.y)*innerHeight/2+'px';}fallback.hidden=true;if(move)schedule();}
 function schedule(){if(!frame&&!disposed)frame=requestAnimationFrame(t=>{try{draw(t)}catch(e){fail(e)}});}
 function resize(){renderer.setSize(innerWidth,innerHeight);cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();schedule();}
 canvas.onpointerdown=e=>{move=null;drag=[e.pointerId,e.clientX,e.clientY,yaw,pitch];canvas.setPointerCapture(e.pointerId);};canvas.onpointermove=e=>{if(drag?.[0]!==e.pointerId)return;yaw=drag[3]+(e.clientX-drag[1])*.005;pitch=Math.max(-.65,Math.min(.65,drag[4]+(e.clientY-drag[2])*.004));schedule();};canvas.onpointerup=canvas.onpointercancel=()=>drag=null;
 $('#reset').onclick=()=>{move=null;cam.position.set(0,1.65,3.6);yaw=pitch=0;info.hidden=true;schedule();};
 $('#dismiss').onclick=()=>info.hidden=true;canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();fail(Error('Context lost'));});addEventListener('resize',resize);addEventListener('pagehide',e=>{if(e.persisted)return;disposed=true;clearPhotos();cancelAnimationFrame(frame);removeEventListener('resize',resize);scene.traverse(o=>{if(o.isMesh){o.material.map?.dispose();o.material.dispose();}});Object.values(geo).forEach(g=>g.dispose());renderer.dispose();});resize();
 if(id==='home'){const {attachPhotoWall}=await import('./photo-wall.js?v=1');if(!disposed)clearPhotos=attachPhotoWall(photoFrames,schedule);}
}
start().catch(fail);
