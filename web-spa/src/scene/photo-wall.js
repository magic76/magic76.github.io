// Read only the latest three photos for a freshly server-confirmed account.
export function attachPhotoWall(frames,draw,THREE){
 let generation=0,closed=false,script;
 function clear(){generation++;for(const m of frames){m.material.map?.dispose();m.material.map=null;m.material.color.setHex(0xd6c9b4);m.material.needsUpdate=true;}draw();}
 async function owner(){const r=await fetch('/api/auth/session',{credentials:'same-origin',cache:'no-store'});if(!r.ok)throw Error('Session unavailable');const a=await r.json();return a.enabled===true&&typeof a.user?.id==='string'&&a.user.id?a.user.id:null;}
 async function db(){if(!window.CrewDB){script??=new Promise((resolve,reject)=>{const s=document.createElement('script');s.src='/features/shared/db.js';s.onload=resolve;s.onerror=reject;document.head.append(s);});await script;}return window.CrewDB.open();}
 async function refresh(){clear();const rev=generation;const valid=()=>!closed&&rev===generation&&!document.hidden;try{
 const member=await owner();if(!member||!valid())return;
 const database=await db();if(!valid())return;
 const prefix='learn-photo:'+encodeURIComponent(member)+':';
 const rows=await new Promise((resolve,reject)=>{const result=[];const req=database.transaction('media','readonly').objectStore('media').openCursor(IDBKeyRange.bound(prefix,prefix+'\uffff'),'prev');req.onerror=()=>reject(req.error);req.onsuccess=()=>{const c=req.result;if(!c||result.length===frames.length)return resolve(result);const row=c.value;if(typeof row.id==='string'&&row.id.startsWith(prefix)&&typeof row.preview==='string'&&row.preview.startsWith('data:image/jpeg;base64,'))result.push(row.preview);c.continue();};});
 if(!valid()||await owner()!==member||!valid())return;
 await Promise.all(rows.map(async(src,i)=>{const img=new Image();img.src=src;await img.decode();if(!valid())return;const canvas=document.createElement('canvas');canvas.width=canvas.height=256;const ctx=canvas.getContext('2d');const side=Math.min(img.width,img.height);ctx.drawImage(img,(img.width-side)/2,(img.height-side)/2,side,side,0,0,256,256);const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;const mat=frames[i].material;mat.map?.dispose();mat.map=texture;mat.color.setHex(0xffffff);mat.needsUpdate=true;draw();}));
 }catch{if(valid())clear();}}
 const visibility=()=>{if(document.hidden)clear();else void refresh();};
 const blur=()=>clear(),focus=()=>void refresh();
 document.addEventListener('visibilitychange',visibility);window.addEventListener('blur',blur);window.addEventListener('focus',focus);window.addEventListener('pageshow',focus);window.addEventListener('pagehide',blur);void refresh();
 return()=>{closed=true;clear();document.removeEventListener('visibilitychange',visibility);window.removeEventListener('blur',blur);window.removeEventListener('focus',focus);window.removeEventListener('pageshow',focus);window.removeEventListener('pagehide',blur);};
}
