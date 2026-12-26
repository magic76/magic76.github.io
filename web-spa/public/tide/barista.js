// Keep the actor hierarchy, hit target and expression driver behind one interface.
export function createBarista(scene,group){
 for(const name of ['mia','head','eyes','mouth']) group[name]=new THREE.Group();
 const {mia,head,eyes,mouth}=group;
 scene.add(mia); mia.add(head); head.add(eyes,mouth);
 eyes.position.y=.012; mouth.position.set(0,-.17,.452);
function update(t,cam,talking){
 mia.position.set(0,.009*Math.sin(2*t),-.73);
 head.position.y=2.02+.009*Math.sin(t*2);head.rotation.z=.07*Math.sin(t*1.5);
 head.rotation.y=Math.max(-1,Math.min(1,Math.atan2(cam.position.x,cam.position.z+.73)));
 eyes.scale.y=1-.94*Math.pow(Math.max(0,Math.cos(1.7*t)),140);
 mouth.scale.y=talking?1.4+.6*Math.sin(24*t):1;
}
 return {target:mia,update};
}
