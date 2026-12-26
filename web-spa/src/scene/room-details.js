export function decorateRoom(id,mesh,THREE){
 const entries=[];
 function sign(lines,x,y,z,w,h,bg,fg){const c=document.createElement('canvas');c.width=768;c.height=384;const ctx=c.getContext('2d');ctx.fillStyle=bg;ctx.fillRect(0,0,768,384);ctx.strokeStyle=fg;ctx.lineWidth=4;ctx.strokeRect(14,14,740,356);ctx.fillStyle=fg;ctx.textAlign='center';ctx.font='bold 42px sans-serif';lines.forEach((line,i)=>ctx.fillText(line,384,70+i*62,700));const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;const m=mesh('ffffff',x,y,z,w,h,.025);m.material=new THREE.MeshBasicMaterial({map:t});return m;}
 function plant(x,y,z){mesh('b97e5b',x,y+.15,z,.32,.3,.32,'tube');for(let i=0;i<5;i++)mesh('75966b',x+Math.sin(i*2.4)*.12,y+.39+i*.025,z+Math.cos(i*2.4)*.12,.15,.36,.13,'ball',i*14-28);}
 if(id==='cafe'){
 sign(['COFFEE MENU','Espresso  $3','Latte  $4','Tea  $3'],-1.3,2.2,-.85,1.25,.85,'#294c43','#fff0cb');
 // Dessert case, cups, plants, wall frames and string lights (no new labels).
 mesh('8a5a44',0.92,1.08,-.15,1.05,.5,.55);mesh('cfe4e6',0.92,1.42,-.15,1.0,.34,.5);
 for(let i=0;i<4;i++){mesh(['e8a2b4','f2d492','b7d3a8','e8b4a0'][i],0.62+i*.2,1.3,-.15,.16,.14,.3,'tube');mesh('fff6e8',0.62+i*.2,1.39,-.15,.17,.04,.31,'tube');}
 for(const x of [-1.9,-1.55,1.95]){mesh('fff2db',x,1.16,.18,.2,.1,.2,'tube');mesh('956044',x,1.22,.18,.16,.015,.16,'tube');}
 plant(-2.1,0,-1.7);plant(2.15,0,-1.9);plant(-1.85,.95,.35);
 sign(['☕','fresh daily'],1.15,2.75,-2.6,.8,.55,'#fff3df','#96536b');
 sign(['♪','seaside cafe'],-1.15,2.8,-2.6,.8,.55,'#f7e3ee','#74366b');
 for(let i=0;i<9;i++)mesh(i%2?'ffd98a':'ffb7c9',-2.4+i*.6,3.05-Math.sin(i/8*Math.PI)*.22,-2.2,.09,.09,.09,'ball');
 for(const x of [-1.7,1.7]){mesh('7a4a3a',x,2.95,-.6,.05,.5,.05,'tube');mesh('e07856',x,2.62,-.6,.52,.3,.52,'tube');mesh('ffe9b8',x,2.46,-.6,.4,.05,.4,'tube');}
 for(const [x,z] of [[-0.95,1.9],[1.0,2.0]]){mesh('a97c5f',x,.72,z,.85,.07,.85,'tube');mesh('7a5a44',x,.36,z,.09,.72,.09,'tube');mesh('fff2db',x-.18,.8,z,.16,.09,.16,'tube');mesh('c97b8a',x+.22,.78,z+.1,.24,.05,.18);}
 const cup=mesh('fff2db',.15,1.2,.07,.24,.24,.24,'tube'),coffee=mesh('956044',.15,1.325,.07,.20,.012,.20,'tube');cup.visible=coffee.visible=false;
 entries.push(['試做咖啡',.15,1.32,.07,[0,1.65,2.3],'點擊放上或收起一杯咖啡。',null,()=>{cup.visible=!cup.visible;coffee.visible=cup.visible;}]);
 }else if(id==='classroom'){
 sign(['TODAY’S ENGLISH','Tell me about your day.','What did you do today?'],0,2.1,-3.22,3.3,1.35,'#34564d','#fff5d6');
 mesh('f8ebd5',-.3,1.01,.02,.45,.035,.31);mesh('d4a76e',.25,1.02,.02,.18,.04,.28);plant(2.8,0,-2.6);
 // Clock, bookshelf with books, posters, curtains, student desks.
 mesh('fff8ec',-.95,3.05,-3.3,.5,.5,.07,'tube');mesh('74366b',-.95,3.13,-3.24,.04,.2,.03);mesh('74366b',-.87,3.05,-3.24,.18,.04,.03);
 mesh('9a7355',-1.4,1.05,-2.9,.95,2.1,.35);
 for(let s=0;s<3;s++){mesh('c9a173',-1.4,.45+s*.62,-2.7,.85,.06,.3);for(let i=0;i<5;i++)mesh(['b56576','6d8ea0','e0b458','7f9c7a','9672a4'][(i+s)%5],-1.7+i*.16,.68+s*.62,-2.7,.12,.4,.22);}
 sign(['ABC','123'],1.25,3.0,-3.3,.85,.6,'#fdeeda','#96536b');
 sign(['★','You can do it!'],-1.35,1.5,-3.3,.8,.5,'#e9f0e4','#4c6b57');
 for(const x of [1.75,2.6])for(let i=0;i<3;i++)mesh('d9a7b8',x+i*.09,2.1,-3.28,.1,1.5,.1);
 for(const [x,z] of [[-1.9,1.9],[1.9,2.0],[-.2,2.6]]){mesh('d9b48c',x,.68,z,1.05,.07,.6);for(const dx of [-.45,.45])mesh('8a6a4f',x+dx,.34,z,.08,.68,.5);mesh('f8ebd5',x-.18,.74,z,.34,.03,.24);mesh('b56576',x+.25,.74,z,.2,.04,.28);}
 plant(-1.55,0,-.6);
 entries.push(['課堂筆記',-.3,1.12,.02,[0,1.65,2.2],'Today I learned… 試著用英文完成這句話。','/teacher/live']);
 }else{
 for(let i=0;i<6;i++)mesh(['9b7665','849d89','c5a36b'][i%3],.96+i*.12,1.12,-2.48,.1,.42,.24);
 plant(-2.7,0,-2.9);
 // Armchair, floor lamp, wall art, side table, cushions (Mia stays clear).
 mesh('c98a9a',1.25,.42,-1.35,1.05,.55,.95);mesh('d9a0ae',1.25,.85,-1.75,1.05,.75,.22);
 for(const dx of [-.55,.55])mesh('bd7f92',1.25+dx,.62,-1.35,.22,.75,.95);
 mesh('f2d492',1.1,.78,-1.55,.42,.34,.14,'box',-8);mesh('a8c3b0',1.45,.76,-1.55,.36,.3,.14,'box',7);
 mesh('7a5a44',1.85,.75,-2.5,.06,1.5,.06,'tube');mesh('f6d9a0',1.85,1.62,-2.5,.52,.42,.52,'tube');mesh('7a5a44',1.85,.03,-2.5,.4,.05,.4,'tube');
 sign(['✿','home'],.15,2.75,-3.42,.95,.62,'#fdf1e3','#96536b');
 mesh('eef3e6',-3.38,2.3,-.9,.05,.85,.95);mesh('f2d492',-3.34,2.45,-.9,.03,.34,.34,'ball');mesh('a8c3b0',-3.34,2.05,-.9,.03,.22,.7);
 mesh('a97c5f',0.95,.55,.2,.62,.06,.62,'tube');mesh('7a5a44',0.95,.27,.2,.08,.55,.08,'tube');
 mesh('fff2db',0.85,.62,.15,.16,.09,.16,'tube');mesh('b56576',1.08,.6,.3,.24,.05,.18);
 plant(1.9,0,-2.85);plant(-1.6,0,.9);
 for(let i=0;i<7;i++)mesh(i%2?'ffd98a':'ffb7c9',-1.8+i*.6,3.25-Math.sin(i/6*Math.PI)*.18,-3.25,.08,.08,.08,'ball');const curtain=[];for(const x of [-2.85,-.75])for(let i=0;i<3;i++)curtain.push(mesh('d5a99a',x+i*.1,2.15,-3.28,.12,1.45,.12));
 let shut=false;entries.push(['窗簾',-1.8,2.2,-3.25,[-1.1,1.65,.7],'點擊切換窗簾開合。',null,()=>{shut=!shut;curtain.forEach((m,i)=>{m.position.x=shut?-2.6+i*.32:(i<3?-2.85+i*.1:-.75+(i-3)*.1);m.scale.x=shut?.34:.12;});}]);
 }return entries;
}
