import * as T from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
export async function mount(canvas) {
 const url = new URL('mia.vrm',import.meta.url);
 const response = await fetch(url);
 if (!response.ok) throw new Error('Mia VRM unavailable');
 const {scene:avatar,parser} = await new GLTFLoader().parseAsync(await response.arrayBuffer(),'');
 const bones=parser.json.extensions.VRMC_vrm.humanoid.humanBones;
 const joint=key=>parser.getDependency('node',bones[key].node);
 const [head,right,left,chest]=await Promise.all(['head','rightUpperArm','leftUpperArm','chest'].map(joint));
 right.rotation.z=1.38;left.rotation.z=-1.38;
 const find=name=>avatar.getObjectByName(name);
 const lids=[find('LidL'),find('LidR')],eyes=[find('PupilL'),find('PupilR')],smile=find('Smile');
 const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,preserveDrawingBuffer:true});
 renderer.setPixelRatio(Math.min(2,devicePixelRatio));
 renderer.setSize(Math.max(canvas.clientWidth,360),Math.max(canvas.clientWidth,360)*1.25,false);
 const scene=new T.Scene();scene.add(avatar);
 const camera=new T.OrthographicCamera(-.222,.222,.2775,-.2775,.01,6);
 camera.position.set(0,1.42,2);
 scene.add(new T.HemisphereLight(0xfff5ee,0xffdcce,2.04));
 function key(color,intensity,x,y,z){let light=new T.DirectionalLight(color,intensity);light.position.set(x,y,z);scene.add(light)}
 key(0xffebce,1.2,-3,4,5);key(0xffb167,2.5,-4,2,-3);key(0xffe9eb,.46,3,0,4);
 let started=performance.now(),id,joy=0,goal=0;
 function frame(){
  const t=(performance.now()-started)/1000;
  joy+=(goal-joy)*.3;
  head.rotation.set(.038+.021*Math.sin(t*1.8),.087*Math.sin(.97*t)-.056,.045+.043*Math.sin(1.43*t)+.043*joy,'YXZ');
  chest.position.y=.25+.0023*Math.sin(1.97*t);
  const shut=Math.exp(-((t%3.69-2.874)**2)/.0045);
  lids.forEach((item,i)=>{item.scale.y=(1-.962*shut)*(1-.18*joy);eyes[i].position.x=(i===0?-.035:.035)+.012*Math.sin(t*1.02);});
  smile.scale.set(1+.12*joy,1+joy*.39,1);
  renderer.render(scene,camera);id=requestAnimationFrame(frame)
 }
 frame();
 return {smile(v){goal=+!!v},dispose(){cancelAnimationFrame(id);avatar.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});renderer.dispose()}};
}
