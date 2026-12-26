const places=[
 {name:'咖啡館',description:'用英文點餐、選擇飲料與客製化需求。',href:'/tide/interior.html?room=cafe',x:-3,z:-1.6,wall:0xf4d5ad,roof:0xb86e55},
 {name:'語言教室',description:'找 AI 老師練習口說，沿用你的學習設定。',href:'/tide/interior.html?room=classroom',x:3,z:-1.6,wall:0xf8e7bd,roof:0x608f91},
 {name:'我的家',description:'查看生活便利貼與拍立得收藏。',href:'/tide/interior.html?room=home',x:0,z:2.7,wall:0xf4e1cc,roof:0x9b806e}
];
const fallback=document.querySelector('#fallback'),panel=document.querySelector('#panel'),labels=document.querySelector('#places');
let renderer;
function showFallback(error){
 console.warn('World rendering unavailable',error);
 labels.hidden=true;panel.hidden=true;fallback.hidden=false;
 document.querySelector('#world-status').textContent='3D 地圖暫時無法顯示，仍可直接進入各學習場景。';
 if(renderer){renderer.domElement.remove();renderer.dispose();}
}
try{
 const canvas=document.createElement('canvas');
 const context=canvas.getContext('webgl2',{antialias:true,alpha:false});
 if(!context)throw new Error('WebGL2 unavailable');
 renderer=new THREE.WebGLRenderer({canvas,context});
 mount();
}catch(error){showFallback(error);}
function mount(){
 const scene=new THREE.Scene();scene.background=new THREE.Color(0xdce9d4);
 const camera=new THREE.OrthographicCamera(-8,8,8,-8,.1,100);
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
 document.body.prepend(renderer.domElement);
 scene.add(new THREE.HemisphereLight(0xfff5df,0x9eae98,2));
 const sun=new THREE.DirectionalLight(0xffe4b8,2.4);sun.position.set(-7,12,8);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-9,right:9,top:9,bottom:-9});sun.shadow.normalBias=.03;scene.add(sun);
 const geometry=new THREE.BoxGeometry(),materials=new Map();
 function material(color){if(!materials.has(color))materials.set(color,new THREE.MeshStandardMaterial({color,roughness:.85}));return materials.get(color);}
 function mesh(g,c,x,y,z,w,h,d,parent=scene){const m=new THREE.Mesh(g,material(c));m.position.set(x,y,z);m.scale.set(w,h,d);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;}
 const box=(c,x,y,z,w,h,d,parent)=>mesh(geometry,c,x,y,z,w,h,d,parent);
 box(0xa8c49a,0,-.35,0,12,.7,11);box(0xe5d6b7,0,.025,0,9,.05,1.2);box(0xe5d6b7,0,.026,1.6,1.3,.05,4.3);
 const roof=new THREE.CylinderGeometry(0,1,1,4);const sphere=new THREE.SphereGeometry(1,12,8);
 for(const p of places){
  const g=new THREE.Group();g.position.set(p.x,0,p.z);scene.add(g);
  box(0xc9b395,0,.1,0,2.7,.2,2.4,g);box(p.wall,0,1.03,0,2.35,1.8,2.05,g);
  const top=mesh(roof,p.roof,0,2.28,0,1.9,.85,1.7,g);top.rotation.y=Math.PI/4;
  box(0x80644e,0,.65,1.04,.53,1.1,.08,g);
  for(const x of [-.73,.73]){box(0xf9edce,x,1.25,1.04,.58,.65,.09,g);box(0x8eb4ba,x,1.25,1.1,.45,.51,.04,g);box(0xf9edce,x,1.25,1.13,.045,.51,.04,g);}
  box(0xe9d6a9,0,.09,1.5,1.05,.18,.55,g);
  p.anchor=new THREE.Vector3(p.x,2.95,p.z);p.button=document.createElement('button');p.button.textContent=p.name;p.button.onclick=()=>select(p);labels.append(p.button);
 }
 for(const [x,z] of [[-5,-3.7],[5,-3.6],[-5,3.5],[5,3.5],[-2.5,4.5],[2.5,4.5],[0,-4.4]]){
  box(0x907253,x,.45,z,.22,.9,.22);mesh(sphere,0x73965f,x,1.2,z,.65,.85,.65);mesh(sphere,0x8eaf73,x-.22,1.55,z,.46,.48,.46);
 }
 let angle=.55,zoom=1,drag=null,frame=0,selected=null;const point=new THREE.Vector3();
 function draw(){frame=0;const aspect=innerWidth/innerHeight,half=Math.max(6.8,6.8/aspect)/zoom;camera.left=-half*aspect;camera.right=half*aspect;camera.top=half;camera.bottom=-half;camera.position.set(Math.sin(angle)*15,15,Math.cos(angle)*15);camera.lookAt(0,0,0);camera.updateProjectionMatrix();renderer.render(scene,camera);
  for(const p of places){point.copy(p.anchor).project(camera);p.button.style.left=((point.x+1)*innerWidth/2)+'px';p.button.style.top=((1-point.y)*innerHeight/2)+'px';}}
 function schedule(){if(!frame)frame=requestAnimationFrame(()=>{try{draw();fallback.hidden=true;}catch(error){showFallback(error);}});}
 function resize(){renderer.setSize(innerWidth,innerHeight);schedule();}
 function select(p){selected=p;document.querySelector('#name').textContent=p.name;document.querySelector('#description').textContent=p.description;document.querySelector('#enter').href=p.href;panel.hidden=false;}
 document.querySelector('#close').onclick=()=>{panel.hidden=true;selected=null;};
 const el=renderer.domElement;
 el.onpointerdown=e=>{drag={id:e.pointerId,x:e.clientX,angle};el.setPointerCapture(e.pointerId);};
 el.onpointermove=e=>{if(drag?.id===e.pointerId){angle=drag.angle+(drag.x-e.clientX)*.006;schedule();}};
 el.onpointerup=el.onpointercancel=()=>{drag=null;};
 el.addEventListener('wheel',e=>{e.preventDefault();zoom=Math.max(.8,Math.min(1.6,zoom-e.deltaY*.001));schedule();},{passive:false});
 el.addEventListener('webglcontextlost',e=>{e.preventDefault();showFallback(new Error('WebGL context lost'));});
 addEventListener('resize',resize);addEventListener('pagehide',e=>{if(e.persisted)return;removeEventListener('resize',resize);cancelAnimationFrame(frame);scene.traverse(o=>{if(o.isMesh)o.geometry.dispose();});for(const m of materials.values())m.dispose();renderer.dispose();});
 resize();
}
