export function decorateRoom(id,mesh,THREE){
 const entries=[];
 function sign(lines,x,y,z,w,h,bg,fg){const c=document.createElement('canvas');c.width=768;c.height=384;const ctx=c.getContext('2d');ctx.fillStyle=bg;ctx.fillRect(0,0,768,384);ctx.strokeStyle=fg;ctx.lineWidth=4;ctx.strokeRect(14,14,740,356);ctx.fillStyle=fg;ctx.textAlign='center';ctx.font='bold 42px sans-serif';lines.forEach((line,i)=>ctx.fillText(line,384,70+i*62,700));const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;const m=mesh('ffffff',x,y,z,w,h,.025);m.material=new THREE.MeshBasicMaterial({map:t});return m;}
 function plant(x,y,z){mesh('b97e5b',x,y+.15,z,.32,.3,.32,'tube');for(let i=0;i<5;i++)mesh('75966b',x+Math.sin(i*2.4)*.12,y+.39+i*.025,z+Math.cos(i*2.4)*.12,.15,.36,.13,'ball',i*14-28);}
 if(id==='cafe'){
 sign(['COFFEE MENU','Espresso  $3','Latte  $4','Tea  $3'],-1.3,2.2,-.85,1.25,.85,'#294c43','#fff0cb');
 const cup=mesh('fff2db',.15,1.2,.07,.24,.24,.24,'tube'),coffee=mesh('956044',.15,1.325,.07,.20,.012,.20,'tube');cup.visible=coffee.visible=false;
 entries.push(['試做咖啡',.15,1.32,.07,[0,1.65,2.3],'點擊放上或收起一杯咖啡。',null,()=>{cup.visible=!cup.visible;coffee.visible=cup.visible;}]);
 }else if(id==='classroom'){
 sign(['TODAY’S ENGLISH','Tell me about your day.','What did you do today?'],0,2.1,-3.22,3.3,1.35,'#34564d','#fff5d6');
 mesh('f8ebd5',-.3,1.01,.02,.45,.035,.31);mesh('d4a76e',.25,1.02,.02,.18,.04,.28);plant(2.8,0,-2.6);
 entries.push(['課堂筆記',-.3,1.12,.02,[0,1.65,2.2],'Today I learned… 試著用英文完成這句話。','/teacher/live']);
 }else{
 for(let i=0;i<6;i++)mesh(['9b7665','849d89','c5a36b'][i%3],.96+i*.12,1.12,-2.48,.1,.42,.24);
 plant(-2.7,0,-2.9);const curtain=[];for(const x of [-2.85,-.75])for(let i=0;i<3;i++)curtain.push(mesh('d5a99a',x+i*.1,2.15,-3.28,.12,1.45,.12));
 let shut=false;entries.push(['窗簾',-1.8,2.2,-3.25,[-1.1,1.65,.7],'點擊切換窗簾開合。',null,()=>{shut=!shut;curtain.forEach((m,i)=>{m.position.x=shut?-2.6+i*.32:(i<3?-2.85+i*.1:-.75+(i-3)*.1);m.scale.x=shut?.34:.12;});}]);
 }return entries;
}
