// Carry the HTML release key through every mutable module in this graph.
const revision=new URL(import.meta.url).search;
const canvas=document.createElement("canvas");
const context=canvas.getContext("webgl2",{antialias:true});
const gpu=!!context;
const params=new URLSearchParams(revision),illustrated=params.has('illustrated'),classroom=params.has('classroom');
if(illustrated&&!gpu)throw new Error('Illustrated preview requires WebGL2');
const [{createMia},fallback]=await Promise.all([
 import('./mia.js'+revision),
 gpu ? null : import('./cpu.js'+revision)
]);
const url="./Sea.jpg",data=await (await fetch(classroom?"./Classroom.json":"./Cafe.json")).json();
const scene=new THREE.Scene,cam=new THREE.PerspectiveCamera(56,1,.025,40),renderer=gpu?new THREE.WebGLRenderer({canvas,context}):fallback.software();
document.body.prepend(renderer.domElement);
renderer.setPixelRatio(Math.min(devicePixelRatio,1.65));
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
function resize(){renderer.setSize(innerWidth,innerHeight);cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()}resize();window.onresize=resize;
const group={},geom={box:new THREE.BoxGeometry(),tube:new THREE.CylinderGeometry(.5,.5,1,gpu?32:14),ball:new THREE.SphereGeometry(.5,gpu?24:12,gpu?16:8)},mats={};
const room=group.room=new THREE.Group(),cup=group.cup=new THREE.Group();
scene.add(room,cup,cam);
const actor=illustrated?await (await import('./illustrated-mia.js'+revision)).createIllustratedMia(scene):createMia(scene,!gpu);
const latte=[];
const sea=new THREE.TextureLoader().load(url);sea.colorSpace=THREE.SRGBColorSpace;
mats.bay=new THREE.MeshBasicMaterial({map:sea});mats.glow=new THREE.MeshBasicMaterial({color:0xfff1ac});
for(let {group:g,kind,c,x,y,z,w,h,d,r} of data.parts){
 if(!group[g])continue;
 let mat=mats[c]??=new THREE.MeshStandardMaterial({color:parseInt(c,16),roughness:.72});
 let obj=new THREE.Mesh(geom[kind],mat);obj.position.set(x,y,-z);obj.scale.set(w,h,d);obj.rotation.z=r*Math.PI/180;obj.castShadow=obj.receiveShadow=c!='bay'&&w<6;group[g].add(obj);
 if(g==="cup"&&kind==="ball"&&c==="fff1cf")latte.push(obj);
}
scene.background=new THREE.Color(0xffe6bd);
scene.add(new THREE.HemisphereLight(0xfff4ed,0xffcebc,1.62));
let sun=new THREE.DirectionalLight(0xffe0ac,2.2);sun.position.set(-3,3.4,-3.4);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);sun.shadow.normalBias=.008;sun.shadow.bias=-.0004;scene.add(sun);
let key=new THREE.DirectionalLight(0xfff4e4,1.42);key.position.set(-3,3,4);scene.add(key);
cam.position.set(0,1.72,3.65);cam.rotation.x=-.04;cup.position.set(.1,1.105,.07);
const $=s=>document.querySelector(s),act=$('#act'),alt=$('#alt'),sound=$('#sound');
$('#error').remove();
const lines=classroom?[
 ["Welcome back! Ready to practice English?","拖曳環顧教室，點 Mia 走近老師。","走近 Mia"],
 ["Tell me about your day.","進入現有 AI 老師通話，使用目前選定的老師及學習設定。","開始 AI 老師通話"]
]:[
 ["Hey, you're back! The usual?","拖曳環顧四周，點 Mia 走近吧台。","走向 Mia"],
 ["A latte? Or something stronger?","想喝拿鐵，還是濃一點的？","My usual latte, please.","A double espresso, please."],
 ["Here you go. Careful, it's hot!","點一下咖啡杯，把它拿起來。","拿起咖啡"],
 ["I saved you a seat by the window.","我幫你留了窗邊的位置。","Let's go sit by the window."],
 ["How's the view?","滑動畫面看海，點咖啡杯放下。","It's beautiful.  ·  放下咖啡"],
 ["Same time tomorrow?","下次想點別的嗎？","回吧台再聊一次"]
];
let step=0,voice=false,talking=false,yaw=0,pitch=0,grab=null,path=[],move=null,espresso=false;
const front=[0,1.73,2.38,-.06],seat=[2.19,1.46,-1.02,-.25];
const V=THREE.Vector3,temp=new V(),cupHome=new V(.06,1.105,.09);

function say(){
 if(!voice)return;
 speechSynthesis.cancel();let msg=new SpeechSynthesisUtterance(lines[step][0]);
 msg.lang='en-US';msg.rate=.95;msg.onstart=()=>talking=true;msg.onend=msg.onerror=()=>talking=false;
 speechSynthesis.speak(msg)
}
sound.hidden=!('speechSynthesis' in window);
sound.onclick=()=>{voice=!voice;sound.textContent=voice?'關閉裝置朗讀':'開啟裝置朗讀';if(voice)say();else{speechSynthesis.cancel();talking=false}};
function show(){
 let [a,b,c,d]=lines[step];$('strong').textContent=a;$('span').textContent=b;act.textContent=c;alt.hidden=!d;alt.textContent=d||'';act.disabled=false;say()
}
function walk(points){
 path=points;act.disabled=true;alt.hidden=true;act.textContent='移動中…';$('span').textContent='';$('strong').textContent='';yaw=pitch=0;next()
}
function next(){
 const p=path.shift();if(!p){move=null;show();return}
 let to=new V(...p.slice(0,3));
 move={from:cam.position.clone(),to,a:cam.rotation.x,b:p[3],length:Math.max(.6,to.distanceTo(cam.position)/1.65),elapsed:0};
}
function advance(double=false){
 if(move)return;
 if(classroom){if(step===0){step=1;walk([front]);}else{location.assign('/teacher/live');}return;}
 if(step===5){step=1;walk([[1.63,1.7,-.2,-.1],[1.63,1.73,2,-.05],front]);return}
 step++;
 if(step===1)return walk([front]);
 if(step===2){espresso=double;latte.forEach(m=>m.visible=!double);cup.scale.setScalar(double ? .76 : 1);lines[2][0]=double?"One double espresso. It's hot!":"Your latte. Careful, it's hot!"}
 if(step===4)return walk([[1.62,1.73,1.65,-.08],[1.63,1.68,-.2,-.1],seat]);
 show()
}
act.onclick=()=>advance();alt.onclick=()=>advance(true);
$('#reset').onclick=()=>{step=0;move=null;yaw=pitch=0;cam.position.set(0,1.72,3.65);cam.rotation.set(-.04,0,0);cup.scale.setScalar(1);latte.forEach(m=>m.visible=true);show()};
const el=renderer.domElement,ray=new THREE.Raycaster;
el.onpointerdown=e=>{if(move)return;el.setPointerCapture(e.pointerId);grab=[e.clientX,e.clientY,yaw,pitch]};
el.onpointermove=e=>{if(!grab||move)return;yaw=THREE.MathUtils.clamp(grab[2]+(e.clientX-grab[0])*.004,-1.35,1.35);pitch=THREE.MathUtils.clamp(grab[3]+(e.clientY-grab[1])*.003,-.48,.48)};
el.onpointercancel=()=>grab=null;
el.onpointerup=e=>{
 if(!grab)return;
 if(Math.hypot(e.clientX-grab[0],e.clientY-grab[1])<12&&!move){
 ray.setFromCamera({x:2*e.clientX/innerWidth-1,y:1-2*e.clientY/innerHeight},cam);
 if([0,2,4].includes(step)&&ray.intersectObject(step===0?actor.target:cup,true).length)advance();
 else{yaw=pitch=0}
 }grab=null;
};
let last=0,base=-.04,frameId=0;
function frame(ms){
 let dt=Math.min(.32,(ms-last)*.001),t=ms*.001;last=ms;
 if(move){
 let f=Math.min(1,(move.elapsed+=dt)/move.length),u=f*f*(3-2*f);
 cam.position.lerpVectors(move.from,move.to,u);cam.position.y+=.024*Math.sin(f*12)*Math.sin(Math.PI*f);
 base=move.a+(move.b-move.a)*u;if(f>=1)next()
 }else base=step===0?-.04:step>=4?-.25:-.06;
 cam.rotation.set(base+pitch,yaw,0,'YXZ');
 if(step===3||step===4)cam.localToWorld(temp.set(.08,-.23,-.89));
 else if(step===5)temp.set(2.27,.936,-1.91);else temp.copy(cupHome);
 cup.position.lerp(temp,1-Math.exp(-dt*9));
 actor.update(t,cam,talking);
 renderer.render(scene,cam);frameId=requestAnimationFrame(frame)
}
addEventListener('pagehide',event=>{if(voice)speechSynthesis.cancel();if(event.persisted)return;cancelAnimationFrame(frameId);actor.dispose?.();if(illustrated){scene.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose()}});sea.dispose();renderer.dispose();}});
show();frameId=requestAnimationFrame(frame)
