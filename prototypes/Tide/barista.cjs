// Local rig joints are named consistently in Unity and the browser.
module.exports = function barista({select,box,ball,tube}) {
 const milk='fff1cf',gold='ffba54',teal='166864',skin='ffbd91',hair='56282a';
select('mia');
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
select('head');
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
 select('eyes');
 ball('361e27',s*.162,0,-.444,.092,.127,.048);
 ball('ffffff',s*.15,.024,-.47,.027,.029,.01);
 select('head');
}
ball(hair,-.151,.309,-.328,.62,.292,.26,31);
ball('6a332d',.263,.295,-.314,.434,.231,.223,-47);
for(let i=0;i<2;i++)ball(gold,.345+i*.032,.237-i*.053,-.425,.138,.029,.036,27);
ball('f7a079',0,-.071,-.468,.061,.04,.04);
select('mouth');
for(let i=-3;i<=3;i++)ball('883430',i*.023,.003*i*i,.001*i*i,.034,.024,.021);
}
