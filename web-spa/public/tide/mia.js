// Sculpt in local space. The actor faces +Z, looking toward the front counter.
const {Group,Mesh,Vector3,Color,CatmullRomCurve3}=THREE;
const {sin,cos,PI,sqrt,exp,abs}=Math;
const skin=0xffb18a,cream=0xffe7c1,green=0x124744,gold=0xffb538,ink=0x30151a;
const dot=new THREE.SphereGeometry(1,8,6),sphere=new THREE.SphereGeometry(1,28,18),materials=new Map();
function attach(parent,obj,x=0,y=0,z=0){
 parent.add(obj);obj.position.set(x,y,z);return obj;
}
function mesh(parent,geo,c){
 if(typeof c==='number'){
  if(!materials.has(c))materials.set(c,new THREE.MeshStandardMaterial({color:c,roughness:c===gold ? .28:.67,metalness:c===gold ? .48:0}));
  c=materials.get(c);
 }
 return attach(parent,new Mesh(geo,c));
}
function oval(parent,c,x,y,z,a,b,d,tilt=0){
 const obj=mesh(parent,a<.009?dot:sphere,c);
 obj.scale.set(a,b,d);obj.position.set(x,y,z);obj.rotation.z=tilt;return obj;
}
function surface(n,m,point){
 const vertices=[],indices=[];
 for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
  vertices.push(...point(i/n,j/m));
  if(i<n&&j<m){
   const a=j*(n+1)+i,b=a+n+1;
   indices.push(a,a+1,b,b,a+1,b+1);
  }
 }
 const geo=new THREE.BufferGeometry();
 geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
 geo.setIndex(indices);geo.computeVertexNormals();return geo;
}
// Smoothly tapered locks, hems and facial contours.
function stroke(parent,c,points,width,tip=1,flat=1){
 const curve=new CatmullRomCurve3(points.map(p=>new Vector3(...p)));
 const length=points.length*4;
 const geo=new THREE.TubeGeometry(curve,length,width,width>.07?20:8,false);
 const pos=geo.attributes.position, stride=geo.parameters.radialSegments+1;
 for(let i=0;i<=length;i++){
  const u=i/length,center=curve.getPointAt(u);
  const k=tip+(1-tip)*Math.pow(Math.max(0,sin(PI*u)),.62);
  for(let j=i*stride;j<i*stride+stride;j++){
   pos.setXYZ(j,center.x+k*(pos.getX(j)-center.x),center.y+k*(pos.getY(j)-center.y),center.z+flat*k*(pos.getZ(j)-center.z));
  }
 }
 geo.computeVertexNormals();return mesh(parent,geo,c);
}
const bell=(x,w)=>exp(-x*x/(w*w));
const jaw=y=>.326*sqrt(Math.max(0,1-(y/.395)**2))*(1+Math.min(0,y)*.42);
function faceZ(x,y){
 const width=jaw(y)||.0001;
 return .319*sqrt(Math.max(0,1-(y/.395)**2))*sqrt(Math.max(0,1-(x/width)**2))
 +.048*bell(x,.044)*bell(y+.092,.041)+.03*bell(x,.034)*bell(y+.04,.107)
 +.024*bell(x,.13)*bell(y+.205,.085)+.023*bell(abs(x)-.151,.092)*bell(y+.099,.083)
 -.018*bell(abs(x)-.127,.091)*bell(y-.008,.067);
}
function sculpt(head,compact){
 const freckles=new THREE.InstancedMesh(dot,new THREE.MeshStandardMaterial({color:0xcb7854}),32);
 head.add(freckles);let index=0;
 const colors=[];
 const geo=surface(compact?56:112,compact?44:88,(u,v)=>{
  const a=2*PI*(u-.5),y=-.395*cos(v*PI),x=jaw(y)*sin(a);
  const z=cos(a)>0?faceZ(x,y):.36*sin(v*PI)*cos(a);
  const blush=bell(abs(x)-.185,.097)*bell(y+.098,.072);
  const col=new Color(0xffc6a4).lerp(new Color(0xf46459),.53*blush+.42*bell(x,.061)*bell(y+.101,.047));
  col.lerp(new Color(0x933831),.39*bell(abs(x)-.13,.09)*bell(y-.035,.066));
  col.multiplyScalar(1-.28*bell(y+.345,.065)-.23*bell(abs(x)-.282,.05));
  colors.push(col.r,col.g,col.b);return [x,y,z];
 });
 geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
 mesh(head,geo,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.79}));
 for(let s of [-1,1]){
  for(let i=0;i<16;i++){
   const x=s*(.038+.184*((i*.618+s*.03)%1)),y=-.079+.017*sin(i*5+s)-i*.0017;
   const r=.0016+.0012*(1+sin(8*i));
   freckles.setMatrixAt(index++,new THREE.Matrix4().makeScale(r,r,.002).setPosition(x,y,faceZ(x,y)));
  }
  oval(head,0xca6b54,s*.028,-.115,faceZ(.028,-.115),.011,.004,.004,s*.24);
  oval(head,skin,s*.302,-.062,.013,.056,.081,.043);
  oval(head,0xd87858,s*.319,-.062,.049,.027,.046,.014);
  mesh(head,new THREE.TorusGeometry(.036,.006,10,32),gold).position.set(s*.31,-.157,.213);
 }
}
function eye(head,s){
 const lid=attach(head,new Group(),s*.124,-.003,.29);
 lid.rotation.y=s*.36;lid.rotation.z=s*.082;
 const shape=u=>Math.pow(Math.max(0,sin(u*PI)),.78);
 const rim=(u,h)=>[(u-.5)*.183,shape(u)*h,.014*shape(u)];
 const white=surface(32,10,(u,v)=>{
  const [x,y,z]=rim(u,-.044+v*.104);
  return [x,y,z+.016*shape(u)*sin(PI*v)];
 });
 mesh(lid,white,new THREE.MeshStandardMaterial({color:0xfff9ea,side:THREE.DoubleSide}));
 const iris=attach(lid,new Group(),-s*.004,.004,.032);
 oval(iris,0x30141a,0,0,0,.047,.048,.009);
 oval(iris,0x72361e,0,-.003,.005,.038,.042,.008);
 oval(iris,0xb96526,0,-.017,.011,.03,.023,.004);
 oval(iris,0x1b1015,0,.006,.014,.03,.034,.006);
 oval(iris,0xffffff,-.016,.02,.02,.011,.011,.004);
 oval(iris,0xffeac2,.018,-.013,.021,.004,.004,.002);
 const edge=h=>Array.from({length:9},(_,i)=>rim(i/8,h));
 const top=edge(.06);top[s===1?'push':'unshift']([s*.112,.024,0]);
 stroke(lid,ink,top,.008,.08);
 stroke(lid,0x8e4532,edge(-.044),.0025,.12);
 for(let i=0;i<3;i++){
  const [x,y,z]=rim(s===1?.78+i*.07:.22-i*.07,.059);
  stroke(lid,ink,[[x,y,z],[x+s*.014,y+.007,z],[x+s*.023,y+.019,z]],.003,.06);
 }
 const brow=stroke(head,0x472024,[[.044,.108],[.102,.133],[.155,.141],[.206,.119],[.23,.11]].map(([x,y])=>[x*s,y,faceZ(x,y)+.006]),.014,.07,.6);
 return (blink,gaze,t)=>{
  lid.scale.y=.87-.83*blink;iris.position.x=-s*.004+gaze;
  brow.position.y=.005*sin(1.8*t+s)+.004*s;
 };
}
function smile(head){
 // Bake the open shape once so speech animation needs no geometry updates.
 const lips=[];
 function layer(color,edge,depth){
  function point(u,v,open){
   const x=(u-.5)*.212,weight=Math.pow(Math.max(0,sin(PI*u)),.72);
   const seam=-.205+.031*(2*u-1)**2+.007*(u-.5);
   const y=seam+edge(v,open)*weight;
   return [x,y,faceZ(x,y)+.007+depth*weight];
  }
  const geo=surface(28,5,(u,v)=>point(u,v,0));
  const target=surface(28,5,(u,v)=>point(u,v,1));
  geo.morphAttributes.position=[target.attributes.position];
  const lip=mesh(head,geo,color===0xffefd2?new THREE.MeshBasicMaterial({color,side:THREE.DoubleSide}):new THREE.MeshStandardMaterial({color,side:THREE.DoubleSide,roughness:.58}));
  lips.push(lip);
 }
 layer(0x682027,(v,a)=>(v-.5)*(.006+.04*a)-.013*a,.008);
 layer(0xc65041,(v,a)=>.002+.007*a+.013*v,.01);
 layer(0xf37865,(v,a)=>-.002-.033*a-.017*(1-v),.01);
 layer(0xffefd2,(v,a)=>.001-.001*(1-v)+a*(.005-.009*(1-v)),.009);
 return amount=>{
  lips.forEach(lip=>lip.morphTargetInfluences[0]=amount);
  lips[3].visible=amount>.25;
 };
}
function waves(head){
 oval(head,0x35171c,0,.058,-.148,.411,.423,.331);
 oval(head,0x431d1c,0,.293,-.057,.36,.215,.33);
 for(let s of [-1,1]){
  for(let i=0;i<6;i++){
   const d=i*.032;
   stroke(head,i%2?0x502422:0x612923,[[.04*s,.36,.014],[s*(.29+d*.45),.26,.09-d*2],[s*(.353+d*.51),.01,.071-d*2],[s*(.34+.06*sin(i*3)),-.234,.012-d],[s*(.364-.052*sin(i*2)),-.302+.058*cos(i),.088-d]],.11,.04);
  }
 }
 const locks=[
 [[.078,.307,.242],[-.067,.349,.344],[-.194,.209,.344],[-.315,.118,.284],[-.435,.142,.173]],
 [[.098,.318,.187],[-.111,.404,.235],[-.289,.324,.22],[-.386,.105,.16],[-.412,-.092,.126],[-.324,-.28,.169]],
 [[.07,.30,.301],[-.018,.318,.35],[-.132,.225,.35],[-.264,.176,.279],[-.322,.058,.194]],
 [[.045,.308,.28],[.173,.351,.3],[.281,.254,.237],[.367,.152,.179],[.441,.023,.064]],
 [[.072,.309,.28],[.143,.274,.346],[.237,.177,.307],[.346,.124,.162],[.393,-.085,.077]],
 [[.068,.32,.298],[.039,.244,.355],[.053,.167,.338],[.027,.108,.328]],
 [[-.288,.197,.231],[-.338,.042,.197],[-.295,-.13,.183],[-.336,-.256,.2],[-.252,-.311,.205]],
 [[.29,.187,.215],[.285,.058,.178],[.338,-.072,.141],[.302,-.248,.132],[.369,-.292,.129]]
 ];
 locks.forEach((path,i)=>{
  const w=[.082,.097,.047,.094,.066,.016,.041,.032][i];
  stroke(head,[0x652b20,0x56221e,0x723325][i%3],path,w,.025,.86);
  for(let j of [-1,1]){
   const strand=path.map(([x,y,z],k)=>[x+j*.01,y+w*.31*j,z+.8*w*sin(Math.PI*k/(path.length-1))+.004]);
   stroke(head,j===1?0x91452c:0x461e1a,strand,w*.026,.04);
  }
 });
 for(let i=0;i<2;i++)oval(head,gold,.301+i*.022,.17-i*.037,.337-i*.023,.065,.01,.012,.52);
}
function outfit(body){
 oval(body,cream,0,1.329,0,.422,.38,.244);
 oval(body,skin,0,1.64,.065,.123,.23,.121);
 oval(body,green,0,1.297,.064,.368,.312,.212);
 for(let s of [-1,1]){
  oval(body,cream,s*.353,1.411,.05,.15,.29,.188,s*.16);
  oval(body,cream,s*.372,1.269,.181,.154,.139,.185);
  oval(body,0xffdfb8,s*.372,1.246,.249,.149,.112,.134);
  oval(body,cream,s*.149,1.595,.19,.075,.127,.04,s*.53);
  stroke(body,green,[[s*.24,1.65,.044],[s*.235,1.565,.174],[s*.214,1.422,.225],[s*.202,1.33,.25]],.034,1,.4);
  oval(body,gold,s*.218,1.46,.236,.018,.018,.012);
  oval(body,skin,s*.341,1.212+s*.026,.39+s*.036,.103,.082,.089);
  const y=1.205+s*.043;
  stroke(body,skin,[[s*.371,1.257,.224],[s*.372,1.219,.374],[s*.288,y,.446+s*.039],[s*.069,y-.012,.459+s*.039],[-s*.213,y-.032,.434+s*.039],[-s*.24,y-.016,.301]],.083,.87);

 }
}
export function createMia(scene,compact=false){
 const body=attach(scene,new Group(),0,0,-.73);
 const head=attach(body,new Group(),0,1.985,.136);
 sculpt(head,compact);waves(head);outfit(body);
 const eyes=[eye(head,-1),eye(head,1)],speak=smile(head);
 // Reuse a coarse ellipsoid for the software path, preserving the same silhouette.
 if(compact){
  const coarse=new THREE.SphereGeometry(1,12,9);
  body.traverse(o=>{if(o.geometry===sphere)o.geometry=coarse});
 }
 function update(t,cam,talking){
  const angle=Math.atan2(cam.position.x,cam.position.z+.73);
  body.position.y=.005*sin(2*t);
  head.rotation.set(.085+.025*sin(t*1.4),THREE.MathUtils.clamp(angle*.9,-1,1),.108+.035*sin(t*1.25),'YXZ');
  const blink=Math.pow(Math.max(0,cos(1.72*t)),180);
  for(const look of eyes)look(blink,Math.sin(angle)*.012,t);
  speak(talking ? .52+.44*sin(22*t):0);
 }
 return {target:body,update};
}
