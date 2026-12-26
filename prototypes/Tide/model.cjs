// Model dimensions in metres. Local +Z points from the doorway to the sea.
const parts=[];
let group='room';
function part(kind,c,x,y,z,w,h,d,r=0){
 parts.push({group,kind,c,x,y,z,w,h,d,r});
}
const box=part.bind(null,'box'), ball=part.bind(null,'ball'),tube=part.bind(null,'tube');
const wood='945333',oak='d89155',dark='43262b',milk='fff1cf',gold='ffba54',teal='166864';
for(let i=-8;i<=8;i++) box(i%2?'bd7745':'b46c43',i*.42,0,0,.413,.08,10);
box('ffdca3',0,3.67,0,7,.1,10);
for(let s of [-1,1]){
 box('f4b679',3.38*s,1.8,0,.15,3.6,10);
 for(let z=-4;z<5;z+=2)box(wood,3.24*s,1.8,z,.14,3.6,.18);
}
for(let z=-4;z<=4;z+=2)box(wood,0,3.53,z,6.7,.18,.18);
box(teal,0,.4,3.85,6.7,.8,.16);
box(oak,0,.82,3.8,6.7,.11,.38);
for(let x of [-3.2,-1.8,1.05,2.92])box(wood,x,2.15,3.84,.1,2.7,.12);
box(wood,0,3,3.83,6.7,.09,.14);
box('bay',0,1.8,8,21,12,.01);
box(teal,-.67,.51,.26,3.8,1,.8);
for(let x=-2.5;x<1.22;x+=.105)box('278179',x,.51,-.16,.06,.92,.045);
box(gold,-.67,.91,-.17,3.82,.027,.04);
box(wood,-.67,1.01,.24,3.98,.14,1.13);
box(oak,-.67,1.08,.24,4,.045,1.15);
box(teal,-1.5,.5,2.6,3.6,1,.8);
box(oak,-1.5,1,2.6,3.6,.08,.92);
for(let i=0;i<5;i++){
 let x=-1.92+.24*i;
 tube(i%2?milk:wood,x,1.23,2.57,.19,.38,.19);
 tube(gold,x,1.43,2.57,.2,.04,.2);
}
box('bb5032',-1.18,1.36,.43,.82,.5,.46);
box('d86540',-1.18,1.63,.43,.88,.08,.51);
box(dark,-1.18,1.32,.19,.66,.28,.04);
for(let x of [-1.4,-1.18,-.96]){
 tube(milk,x,1.74,.43,.15,.16,.15);
 ball(gold,x,1.53,.18,.06,.06,.05);
}
function plant(x,y,z,k){
 tube('d86943',x,y+.14*k,z,.31*k,.3*k,.31*k);
 tube('f39258',x,y+.28*k,z,.35*k,.06*k,.35*k);
 for(let i=0;i<9;i++){
 let a=i*2.4;
 ball(['45824c','77a540','1a6149'][i%3],x+.14*k*Math.sin(a),y+(.47+.05*(i%4))*k,z+.13*k*Math.cos(a),.13*k,.47*k,.14*k,-48*Math.sin(a));
 }
}
plant(.97,1.11,.42,.77);plant(2.87,.04,3.12,1.8);plant(-2.6,1.04,2.6,1.4);
for(let x of [-1.38,.86,2.23]){
 tube(dark,x,3.25,.53,.018,.87,.018);
 tube(gold,x,2.83,.53,.1,.18,.1);
 ball('d56434',x,2.71,.53,.61,.31,.61);
 ball('glow',x,2.63,.53,.55,.19,.55);
}
for(let z of [1.95,-1.65]){
 tube(wood,2.42,.44,z,.16,.86,.16);
 tube(oak,2.42,.88,z,1.19,.1,1.19);
 for(let s of [-1,1]){
 tube(wood,2.42,.27,z+.84*s,.12,.54,.12);
 tube(teal,2.42,.53,z+.84*s,.61,.15,.61);
 }
 plant(2.72,.93,z,.53);
}
require('./barista.cjs')({select:name=>group=name,box,ball,tube});
group='cup';
tube(milk,0,.018,0,.4,.034,.4);
tube(teal,0,.131,0,.273,.2,.273);
tube(gold,0,.23,0,.28,.018,.28);
tube('753822',0,.24,0,.257,.006,.257);
for(let i=0;i<4;i++)ball(milk,0,.244,-.066+i*.036,.034+i*.034,.008,.032);
for(let i=-5;i<=5;i++)ball(teal,.128+.083*Math.cos(i*.31),.139+.063*Math.sin(i*.31),0,.04,.041,.038);
const fs = require('node:fs');
const path = require('node:path');
const resources = path.join(__dirname,'Assets/Resources');
const web = path.resolve(__dirname,'../../web-spa/public/tide');
const model = JSON.stringify({parts},(_,v)=>typeof v==='number'?+v.toFixed(4):v);
fs.writeFileSync(path.join(resources,'Cafe.json'),model);
if (fs.existsSync(web)) {
 fs.writeFileSync(path.join(web,'Cafe.json'),JSON.stringify({parts:JSON.parse(model).parts.filter(p=>p.group==='room')}));
}
