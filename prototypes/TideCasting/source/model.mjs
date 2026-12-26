import * as T from 'three';
import {GLTFExporter} from 'three/examples/jsm/exporters/GLTFExporter.js';
import fs from 'node:fs';
globalThis.FileReader = class {readAsDataURL(blob){blob.arrayBuffer().then(res=>{this.result='data:application/octet-stream;base64,'+Buffer.from(res).toString('base64');this.onloadend()})}readAsArrayBuffer(blob){blob.arrayBuffer().then(res=>{this.result=res;this.onloadend()})}};
const {PI,sin,cos,sqrt,abs,exp}=Math,V=(...p)=>new T.Vector3(...p),C=n=>new T.Color(n);
const root=new T.Scene(),bones={};
function G(p,name,x=0,y=0,z=0,bone=false){let g=new T.Group();g.name=name;p.add(g);g.position.set(x,y,z);if(bone)bones[name]=g;return g}
const bone=(p,n,x=0,y=0,z=0)=>G(p,n,x,y,z,true);
const hips=bone(root,'hips',0,.88),spine=bone(hips,'spine',0,.13),chest=bone(spine,'chest',0,.25),neck=bone(chest,'neck',0,.14),head=bone(neck,'head',0,.115);
const face=G(head,'Portrait');face.scale.setScalar(.116);
let id=0;
const geo=new T.SphereGeometry(1,24,16),mat=new Map();
function M(g,c,geometry){
 let material=c;
 if(typeof c!=='object'){
 if(!mat.has(c))mat.set(c,new T.MeshStandardMaterial({color:c,side:T.DoubleSide,roughness:c===gold?.26:.8,metalness:c===gold?.34:0}));material=mat.get(c)}
 const o=new T.Mesh(geometry,material);o.name='shape'+(++id);g.add(o);return o;
}
function E(g,c,x,y,z,a,b,d,r=0){const o=M(g,c,geo);o.position.set(x,y,z);o.scale.set(a,b,d);o.rotation.z=r;return o}
function S(g,n,m,f){
 const vv=[],colors=[],ii=[];
 for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
 let [x,y,z,c]=f(i/n,j/m);vv.push(x,y,z);colors.push(...c.toArray());let k=(n+1)*j+i;
 if(i<n&&j<m)ii.push(k,k+1,k+n+1,k+n+1,k+1,k+n+2);
 }
 const o=new T.BufferGeometry();o.setAttribute('position',new T.Float32BufferAttribute(vv,3));o.setAttribute('color',new T.Float32BufferAttribute(colors,3));o.setIndex(ii);o.computeVertexNormals();
 return M(g,new T.MeshStandardMaterial({vertexColors:true,roughness:.85,side:T.DoubleSide}),o);
}
function L(g,c,pts,w,k=.07,zscale=.65){
 const path=new T.CatmullRomCurve3(pts.map(p=>V(...p))), n=pts.length*4;
 const b=new T.TubeGeometry(path,n,w,8,false),a=b.attributes.position;
 for(let i=0;i<=n;i++){
 const u=i/n,p=path.getPointAt(u),radius=k+(1-k)*Math.pow(Math.max(0,sin(PI*u)),.69);
 for(let j=i*9;j<(i+1)*9;j++)a.setXYZ(j,p.x+(a.getX(j)-p.x)*radius,p.y+(a.getY(j)-p.y)*radius,p.z+(a.getZ(j)-p.z)*radius*zscale);
 }
 b.computeVertexNormals();return M(g,c,b)
}
const skin=0xffc69c,white=0xfff2d4,gold=0xffb64b,teal=0x184845,ink=0x341622,hair=0x4b2322;
E(chest,white,0,-.097,0,.188,.223,.117);
E(chest,teal,0,-.156,.018,.192,.21,.127);
S(chest,24,8,(u,v)=>{const x=(u-.5)*.249;return [x,-.135+.16*v+.017*x*x,.149-.019*v-.89*x*x,C(0x165954).multiplyScalar(.86+.14*v)]});
E(neck,skin,0,.035,0,.047,.127,.051);
E(hips,teal,0,.018,0,.185,.235,.14);
for(let s of [-1,1]){
 let n=s<0?'right':'left';
 let a=bone(chest,n+'UpperArm',s*.169,.071),b=bone(a,n+'LowerArm',s*.278),h=bone(b,n+'Hand',s*.242);
 let d=bone(hips,n+'UpperLeg',s*.088),e=bone(d,n+'LowerLeg',0,-.415),f=bone(e,n+'Foot',0,-.395);
 E(a,white,s*.085,0,0,.161,.073,.079);E(b,skin,s*.093,0,0,.152,.042,.045);E(h,skin,s*.047,0,.01,.08,.026,.04);
 E(d,0x252a36,0,-.16,0,.086,.285,.095);E(e,0x252a36,0,-.149,0,.072,.265,.078);E(f,ink,0,-.017,.05,.072,.049,.132);
 S(chest,10,10,(u,v)=>{let x=.005+.078*u;return [s*x,.126-.03*u-v*(.105-.07*u),.106-.026*u+.016*v+.008*sin(PI*u),C(0xfff3dc).multiplyScalar(.85+.14*v)]});
 L(chest,teal,[[s*.128,.092,.034],[s*.126,.05,.099],[s*.121,-.026,.107],[s*.104,-.095,.13]],.016,1,.55);
 E(chest,gold,s*.121,-.02,.124,.009,.009,.004);
}
const B=(x,w)=>exp(-x*x/w/w);
const width=y=>.873*sqrt(Math.max(0,1-y*y))*(1+Math.min(0,y)*.43);
const Z=(x,y)=>.854*sqrt(Math.max(0,1-(x/(width(y)||.001))**2))*sqrt(Math.max(0,1-y*y))+.074*B(x,.106)*B(y+.277,.104)+.052*B(x,.077)*B(y+.11,.24)+.056*B(x,.355)*B(y+.53,.18)+.039*B(abs(x)-.42,.24)*B(y+.213,.17);
S(face,84,62,(u,v)=>{
 let y=-cos(PI*v),a=2*PI*(u-.5),x=sin(a)*width(y),z=cos(a)>0?Z(x,y):.9*cos(a)*sin(PI*v);
 let c=C(0xffd1a7).lerp(C(0xff6d5a),.53*B(abs(x)-.466,.23)*B(y+.23,.154)+.41*B(x,.13)*B(y+.268,.115));
 c.lerp(C(0xc26250),.39*B(abs(x)-.344,.222)*B(y-.063,.153));
 return [x,y,z,c.multiplyScalar(1-.28*B(y-.5,.193)-.15*B(y+.85,.14))];
});
for(let s of [-1,1]){
 E(face,skin,s*.8,-.18,.069,.136,.196,.106);E(face,0xe58266,s*.827,-.184,.157,.085,.115,.04);
 M(face,gold,new T.TorusGeometry(.084,.015,8,28)).position.set(s*.728,-.455,.631);
 for(let i=0;i<12;i++){let x=s*(.096+.45*((i*.612)%1)),y=-.19+.038*sin(s+i*5)-i*.006;E(face,0xd37d58,x,y,Z(x,y)+.003,.006,.006,.004)}
 E(face,0xd26954,s*.061,-.319,Z(.061,-.319),.021,.006,.009);
 const lid=G(face,'Lid'+(s<0?'R':'L'),s*.307,-.025,Z(.307,-.025)+.024);
 lid.rotation.y=s*.419;lid.rotation.z=s*.096;
 const rim=(u,h)=>[(u-.5)*.53,.012*s*(u-.5)+h*sin(PI*u)**.79,.043*sin(PI*u)];
 S(lid,28,8,(u,v)=>{let [x,y,z]=rim(u,-.096+.235*v);return [x,y,z+.027*sin(v*PI)*sin(u*PI),C(0xfff9ea).lerp(C(0xbc8c8e),v**4*.77)]});
 let eye=G(lid,'Pupil'+(s<0?'R':'L'),-s*.035,.019,.079);
 E(eye,ink,0,0,0,.118,.116,.017);E(eye,0x814122,0,-.008,.011,.104,.1,.019);
 E(eye,0xdd812f,0,-.051,.026,.077,.047,.008);
 E(eye,0x281521,0,.011,.03,.071,.087,.009);
 E(eye,0xfffaff,-.047,.048,.041,.032,.032,.008);
 E(eye,0xffebc2,.051,-.043,.042,.012,.011,.004);
 const edge=h=>Array.from({length:11},(_,i)=>rim(i/10,h));
 let lash=edge(.137);lash[s<0?'unshift':'push']([s*.312,.06,-.017]);
 L(lid,0x29101b,lash,.023,.035);L(lid,0x8f4b3e,edge(-.098),.006,.13);
 for(let i=0;i<4;i++){let [x,y,z]=rim(s<0?.051+i*.058:.949-i*.058,.137);L(lid,ink,[[x,y,z],[x+s*.038,y+.01,z+.008],[x+s*.076,y+.06,z+.009]],.009,.03)}
 let brow=[[.121,.232],[.237,.272],[.41,.299],[.513,.285],[.628,.225]].map(([x,y])=>[x*s,y,Z(x,y)+.013]);
 L(face,0x582927,brow,.035,.09);
}
const smile=G(face,'Smile',0,-.526,0);
for(const [h,c,w,depth] of [[-.024,0xee7766,.025,.017],[.008,0xea6958,.015,.013],[0,0x852f31,.01,.029]]){
 L(smile,c,Array.from({length:11},(_,i)=>{let x=(i-5)*.0468,y=.049*(x/.234)**2+x*.05+h;return [x,y,Z(x,y-.526)+depth]}),w,.05,.67);
}
// Sculpted swept locks with a continuous painted sheen.
const wig=G(face,'Waves');
E(wig,0x331920,0,.064,-.372,1.024,1.116,.82);
E(wig,0x56221d,0,.696,-.144,.889,.539,.84);
function lock(path,width,c){
 const pts=new T.CatmullRomCurve3(path.map(p=>V(...p)));
 S(wig,16,24,(u,t)=>{
 const p=pts.getPoint(t),dir=pts.getTangent(t),l=V(-dir.y,dir.x,0).normalize(),front=dir.clone().cross(l);
 const a=2*PI*u,w=width*(.04+Math.pow(Math.max(0,sin(PI*t)),.6));
 p.addScaledVector(l,w*cos(a)).addScaledVector(front,w*.55*sin(a));
 const col=C(c).lerp(C(0xeb8d50),.105*B(t-.422,.165)+.22*B(t-.398,.051)*B(u-.195,.099)+.12*B(u-.309,.027));
 return [...p.toArray(),col.multiplyScalar(.72+.27*sin(a)+.11*cos(a*11))];
 });
}
for(let s of [-1,1]){
 for(let j=0;j<7;j++){
  let a=j*.095;
  lock([[0,.916,.015],[s*(.702+.19*a),.696,.432-a],[s*(.917+.17*a),-.026,.33-a*1.52],[s*(.823+.117*sin(j*4)),-.614,.235-1.35*a],[s*(1.061-.197*sin(j*3)),-.73+.118*sin(j*2),.322-1.43*a]],.266,[0x612c21,0x76301c,0x50211f][j%3]);
 }
}
const paths=[
 [.29,[.211,.87,.498],[-.299,1.016,.63],[-.746,.607,.621],[-.896,.184,.489],[-1.201,.027,.469]],
 [.23,[.215,.782,.745],[-.168,.822,.895],[-.61,.434,.773],[-.78,.169,.623],[-1.126,.311,.307]],
 [.134,[.226,.773,.849],[-.004,.611,.982],[-.284,.441,.875],[-.55,.2,.746],[-.696,.064,.587]],
 [.243,[.121,.926,.633],[.51,.908,.719],[.788,.539,.559],[.988,.129,.321],[1.203,.138,.08]],
 [.19,[.162,.787,.78],[.439,.632,.847],[.679,.292,.649],[.925,.202,.47],[1.037,-.121,.341]],
 [.053,[.151,.734,.863],[.054,.585,.927],[.104,.329,.913],[.066,.219,.823]],
 [.096,[-.617,.456,.694],[-.841,.199,.588],[-.792,-.284,.383],[-.888,-.646,.369],[-.711,-.818,.324]],
 [.099,[.689,.387,.553],[.8,.086,.526],[.866,-.174,.381],[.777,-.517,.343],[.939,-.781,.245]],
 [.045,[-.106,1.081,.31],[-.62,1.056,.399],[-.887,.716,.432],[-1.117,.615,.249]]
];
paths.forEach(([w,...pts],i)=>lock(pts,w,[0x6a281d,0x713223,0x68271d][i%3]));
for(let i=0;i<2;i++)E(wig,gold,.715+i*.054,.412-i*.086,.849-i*.053,.136,.024,.035,.53);
const data=await new GLTFExporter().parseAsync(root,{trs:true});
const humanBones={};for(let key in bones)humanBones[key]={node:data.nodes.findIndex(n=>n.name===key)};
data.extensionsUsed=['VRMC_vrm'];
data.extensions={VRMC_vrm:{specVersion:'1.0',meta:{name:'Mia · Marigold',version:'1',authors:['Koolo'],licenseUrl:'https://vrm.dev/licenses/1.0/',commercialUsage:'corporation',allowRedistribution:true,modification:'allowModificationRedistribution',avatarPermission:'everyone',creditNotation:'unnecessary'},humanoid:{humanBones}}};
let bin=Buffer.from(data.buffers[0].uri.split(',')[1],'base64');delete data.buffers[0].uri;
let text=Buffer.from(JSON.stringify(data));text=Buffer.concat([text,Buffer.alloc((4-text.length%4)%4,32)]);
const fields=(...array)=>Buffer.from(new Uint32Array(array).buffer);
fs.writeFileSync('mia.vrm',Buffer.concat([fields(0x46546c67,2,28+text.length+bin.length,text.length,0x4e4f534a),text,fields(bin.length,0x004e4942),bin]));
