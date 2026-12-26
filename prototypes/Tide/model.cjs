// Model dimensions in metres. Local +Z points from the doorway to the sea.
const parts=[];
let group='room';
function part(kind,c,x,y,z,w,h,d,r=0){
 parts.push({group,kind,c,x,y,z,w,h,d,r});
}
const box=part.bind(null,'box'), ball=part.bind(null,'ball'),tube=part.bind(null,'tube');
const wood='945333',oak='d89155',dark='43262b',milk='fff1cf',gold='ffba54',teal='166864',skin='ffbd91',hair='56282a';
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
group='mia';
ball(milk,0,1.34,0,.68,.86,.46);
ball(teal,0,1.29,-.07,.63,.78,.44);
for(let s of [-1,1]){
 box(teal,s*.16,1.63,-.18,.067,.27,.06,-s*17);
 ball(gold,s*.14,1.57,-.26,.047,.047,.03);
 ball(milk,s*.34,1.38,0,.23,.5,.26,s*14);
 ball(skin,s*.37,1.21,-.24,.17,.18,.54);
 ball(skin,s*.35,1.2,-.5,.2,.18,.19);
}
ball(gold,0,1.42,-.292,.12,.12,.016);
tube(skin,0,1.73,0,.25,.25,.25);
group='head';
ball(hair,0,.09,.095,1.04,1.03,.92);
ball(skin,0,0,-.04,.89,.86,.85);
ball(hair,.02,.61,.18,.47,.39,.46);
for(let s of [-1,1]){
 ball(hair,s*.419,.01,-.045,.205,.75,.57,s*7);
 ball(skin,s*.434,-.08,-.235,.126,.16,.09);
 ball(gold,s*.44,-.17,-.244,.057,.076,.049);
 ball('f58579',s*.248,-.111,-.377,.105,.047,.026,s*8);
 ball(hair,s*.162,.127,-.443,.116,.026,.023,-s*9);
 for(let i=0;i<3;i++)ball('ba6047',s*(.114+.033*i),-.095+.013*(i%2),-.453+.014*i,.013,.013,.014);
 group='eyes';
 ball('361e27',s*.162,0,-.444,.092,.127,.048);
 ball('ffffff',s*.15,.024,-.47,.027,.029,.01);
 group='head';
}
ball(hair,-.151,.309,-.328,.62,.292,.26,31);
ball('6a332d',.263,.295,-.314,.434,.231,.223,-47);
for(let i=0;i<2;i++)ball(gold,.345+i*.032,.237-i*.053,-.425,.138,.029,.036,27);
ball('f7a079',0,-.071,-.468,.061,.04,.04);
group='mouth';
for(let i=-3;i<=3;i++)ball('883430',i*.023,.003*i*i,.001*i*i,.034,.024,.021);
group='cup';
tube(milk,0,.018,0,.4,.034,.4);
tube(teal,0,.131,0,.273,.2,.273);
tube(gold,0,.23,0,.28,.018,.28);
tube('753822',0,.24,0,.257,.006,.257);
for(let i=0;i<4;i++)ball(milk,0,.244,-.066+i*.036,.034+i*.034,.008,.032);
for(let i=-5;i<=5;i++)ball(teal,.128+.083*Math.cos(i*.31),.139+.063*Math.sin(i*.31),0,.04,.041,.038);
require('fs').writeFileSync(__dirname+'/Assets/Resources/Cafe.json',JSON.stringify({parts},(_,v)=>typeof v==='number'?+v.toFixed(4):v));
