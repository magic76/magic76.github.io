function e(e){let t=e.getContext(`webgl2`,{depth:!1,antialias:!1,powerPreference:`low-power`,failIfMajorPerformanceCaveat:!0});if(!t)return;let n=t.createProgram();if(!n)return;for(let[e,r]of[[t.VERTEX_SHADER,`#version 300 es
out vec2 point;
void main(){
 point=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);
 gl_Position=vec4(point,0.,1.);
}`],[t.FRAGMENT_SHADER,`#version 300 es
precision highp float;
in vec2 point;
out vec4 pixel;
uniform vec4 motion; // seconds, yaw, pitch, audio envelope
uniform vec3 touch; // position and age
uniform vec4 state; // recording, call, thinking, replying
mat2 spin(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
void main(){
 float t=motion.x;
 float age=touch.z;
 float wave=distance(point,touch.xy)-age*1.8;
 float ripple=exp(-60.*wave*wave-2.8*age);
 vec2 p=point*(1.-.06*ripple);
 float radius=mix(.69,.825,state.y)+.08*motion.w;
 float r=length(p)/radius;
 // Sample the front surface of a unit sphere, then rotate in object space.
 vec3 n=vec3(p/radius,sqrt(max(0.,1.-r*r)));
 vec3 q=n;
 q.zy=spin(motion.z+.35*sin(.65*t))*q.zy;
 q.xz=spin(motion.y+.43*t)*q.xz;
 float fold=sin(q.y*4.+2.*sin(q.x*3.+q.z*2.+t)+.6*cos(q.z*5.-t));
 float rim=pow(1.-n.z,2.);
 float gleam=pow(max(0.,dot(normalize(n),normalize(vec3(-.48,.62,.56)))),24.);
 vec3 blue=vec3(.17,.86,1.);
 vec3 purple=vec3(.67,.36,1.);
 if(state.y>0.){
  blue=mix(vec3(.42,.32,1.),vec3(.12,.83,1.),state.w);
  purple=mix(vec3(.75,.38,1.),vec3(.51,.3,1.),state.w);
  blue=mix(blue,vec3(1.,.84,.3),state.z);
  purple=mix(purple,vec3(1.,.44,.08),state.z);
  blue=mix(blue,vec3(1.,.46,.29),state.x);
  purple=mix(purple,vec3(1.,.16,.44),state.x);
 }
 vec3 c=mix(blue,purple,smoothstep(-.85,.85,q.x+.4*fold));
 c*=.58+.42*fold*fold;
 c+=vec3(.8,.9,1.)*(.56*rim+.3*pow(abs(fold),12.)+.7*gleam);
 float alpha=(.28+.4*fold*fold+.3*rim)*(1.-smoothstep(.975,1.,r));
 float light=.46*exp(-24.*abs(r-1.))+.65*ripple;
 // Orbiting points draw inward while the learner speaks.
 vec2 b=spin(.4+.25*sin(t*.4)+motion.y)*p;
 float a=atan(b.y,b.x+.00001);
 float d=length(b)-(.94-.21*state.x+.025*sin(3.*a+t));
 float bead=pow(max(0.,cos(12.*a-3.*t)),18.);
 light+=exp(-95.*abs(d))*(.14+.85*bead);
 light*=1.+.6*motion.w;
 pixel=vec4(c*alpha+light*mix(blue,vec3(1.),.38),min(1.,alpha+light));
}`]]){let i=t.createShader(e);if(!i){t.deleteProgram(n);return}t.shaderSource(i,r),t.compileShader(i),t.attachShader(n,i),t.deleteShader(i)}if(t.linkProgram(n),!t.getProgramParameter(n,t.LINK_STATUS)){t.deleteProgram(n);return}t.useProgram(n);let r=t.getUniformLocation(n,`motion`),i=t.getUniformLocation(n,`touch`),a=t.getUniformLocation(n,`state`);return{draw(e,n,o,s,c,l,u,d,f,p=0,m=0){t.uniform4f(r,e,n,o,s),t.uniform3f(i,c,l,u),t.uniform4f(a,d,+!!f,p,m),t.drawArrays(t.TRIANGLES,0,3)},dispose(){t.useProgram(null),t.deleteProgram(n),e.isConnected||t.getExtension(`WEBGL_lose_context`)?.loseContext()}}}export{e as renderOrb};