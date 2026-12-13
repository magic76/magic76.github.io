import emmaPhoto from '../../../assets/teacher/teacher-emma.webp'
import emmaLips from './emmaLips.webp'

export type PhotoCalibration = { lips: string; vertex: string }

// The only approved calibration is for the exact original Emma photograph.
// Never infer landmarks or reuse a different person's mouth texture.
export const emmaPhotoVertex = `
attribute vec2 grid;
uniform vec4 pose;
uniform mediump vec3 face;
varying vec2 uv;
varying vec2 mouth;
varying float lash;
float bell(vec2 p){return exp(-dot(p,p));}
void main(){
  float x=grid.x*384.;
  float u=(x-201.)/28.;
  float k=clamp(u,-1.,1.);
  float seam=187.7-3.4*k-4.7*k*k+.5*sin(k*6.);
  float lip=clamp(grid.y,0.,1.);
  float y=grid.y<0.?seam*(1.+grid.y):seam+(384.-seam)*max(0.,grid.y-1.);
  uv=vec2(x,y)/384.;
  vec2 p=vec2(x-191.,y-144.);
  vec2 eye=vec2(x-(x<194.?166.:224.),y-129.+.13*(x-194.));
  float lid=face.y*(1.-smoothstep(11.,18.,abs(eye.x)));
  // Preserve a soft lash line as the projected lid covers the sclera.
  lash=smoothstep(.55,.96,lid)*(1.-smoothstep(4.,8.,abs(eye.y)));
  p.y+=lid*(3.-.87*clamp(eye.y,-6.,6.))*(1.-smoothstep(6.,16.,abs(eye.y)));
  // Map both edges of the split mesh to the same photographed mouth.
  // Keep the corners relaxed and carry the lower lip with the chin.
  float jaw=smoothstep(.04,1.,face.x);
  float gap=max(0.,1.-u*u);
  float dy=y-seam;
  float influence=1.-smoothstep(3.,24.,abs(dy));
  float width=1.-smoothstep(.68,1.58,abs(u));
  float spread=face.z-.5;
  float open=jaw*(1.-.22*spread);
  p.x+=jaw*(3.*spread-2.2)*u*width*influence;
  p.y+=jaw*(3.2*k*k-.65)*width*influence;
  p.y+=open*lip*8.8*gap*(1.-smoothstep(2.,36.,abs(dy)));
  p.y+=jaw*3.2*bell((p-vec2(9.,70.))/vec2(37.,24.));
  // 256x144 detail crop, corners (48,69) and (208,47).
  mouth=vec2(128.+80.*u,62.-11.*k-4.*k*k+26.*gap*lip+dy*3.25)/vec2(256.,144.);
  float r=length(p/vec2(105.,130.));
  float weight=1.-smoothstep(.62,1.21,r);
  float z=59.*sqrt(max(0.,1.-r*r))+17.*bell((p-vec2(8.,17.))/vec2(11.,19.));
  float a=pose.x*.65,b=pose.y*.68,c=pose.z*.72;
  vec3 q=vec3(p.x*cos(a)+z*sin(a),p.y,z*cos(a)-p.x*sin(a));
  q.yz=mat2(cos(b),sin(b),-sin(b),cos(b))*q.yz;
  q.xy=mat2(cos(c),sin(c),-sin(c),cos(c))*q.xy;
  vec2 pos=mix(p,q.xy,weight);
  pos.y+=pose.w*.34*bell(vec2((x-186.)/131.,(y-246.)/76.))*(1.-smoothstep(320.,384.,y));
  gl_Position=vec4((pos-vec2(1.,48.))*vec2(1.,-1.)/190.,-q.z/210.,1.);
}`

export function photoCalibration(role: 'teacher' | 'friend' | 'custom', id: string, photo: string): PhotoCalibration | undefined {
  if (role === 'teacher' && id === 'emma' && photo === emmaPhoto) return { lips: emmaLips, vertex: emmaPhotoVertex }
  return undefined
}
