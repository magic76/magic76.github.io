import { mouthOffset } from './emmaMotion'

// Front portrait in source texels. The lips share a seam at rest, with a
// separate strip between them for the teeth and oral cavity when speaking.
const vertex = `
attribute vec2 grid;
uniform vec4 pose; // yaw, nod, roll, breath
uniform mediump vec3 face; // jaw, blink
varying vec2 uv;
varying vec2 mouth;
varying float lash;
float bell(vec2 p){return exp(-dot(p,p));}
void main(){
  lash=0.;
  float x=grid.x*1254.;
  float u=(x-661.)/96.;
  float seam=674.-min(1.,u*u)*18.-4.*clamp(u,-1.,1.);
  float lip=clamp(grid.y,0.,1.);
  float y=grid.y<0.?seam*(1.+grid.y):seam+(1254.-seam)*max(0.,grid.y-1.);
  uv=vec2(x,y)/1254.;
  mouth=vec2(u,lip);
  vec2 p=vec2(x-648.,y-516.);
  // Ellipsoidal skull, cheek pads, projecting nose and recessed eye sockets.
  float z=240.*sqrt(max(0.,1.-dot(p/vec2(325.,400.),p/vec2(325.,400.))));
  z+=58.*bell((p-vec2(9.,57.))/vec2(44.,78.));
  vec2 eye=vec2(abs(x-647.)-107.,y-454.+(x-647.)*.018);
  z-=24.*bell(eye/vec2(68.,47.));
  z+=21.*bell(vec2(abs(p.x)-123.,p.y-43.)/vec2(84.,54.));
  float lid=face.y*(1.-smoothstep(57.,79.,abs(eye.x)));
  p.y+=lid*(14.-.89*clamp(eye.y,-31.,31.))*(1.-smoothstep(31.,70.,abs(eye.y)));
  float opening=max(0.,1.-u*u);
  p.y+=face.x*mix(-6.,29.,lip)*opening*(1.-smoothstep(0.,112.,abs(y-seam)));
  p.y+=face.x*12.*bell((p-vec2(0.,263.))/vec2(151.,78.));
  p.x-=face.x*17.*u*bell((p-vec2(12.,150.))/vec2(103.,75.));
  float weight=1.-smoothstep(762.,1010.,y);
  float a=pose.x*weight,b=pose.y*weight,c=pose.z*weight;
  vec3 q=vec3(p.x*cos(a)+z*sin(a),p.y,z*cos(a)-p.x*sin(a));
  q.yz=mat2(cos(b),sin(b),-sin(b),cos(b))*q.yz;
  q.xy=mat2(cos(c),sin(c),-sin(c),cos(c))*q.xy;
  q.y+=pose.w*(1.-smoothstep(940.,1254.,y));
  float w=1.-q.z/3200.;
  gl_Position=vec4((q.xy+vec2(-21.,-96.))*vec2(1.,-1.)/602.,-q.z/700.,w);
}`;
// The teacher photo is a 384px square with a slight roll. Fit each eye and
// the lip seam separately. Fade rotation outside the skull to anchor the room.
const photoVertex = `
attribute vec2 grid;
uniform vec4 pose;
uniform vec2 offset;
uniform mediump vec3 face;
varying vec2 uv;
varying vec2 mouth;
varying float lash;
float bell(vec2 p){return exp(-dot(p,p));}
void main(){
  float x=grid.x*384.;
  float u=(x-201.-offset.x)/28.;
  float k=clamp(u,-1.,1.);
  float seam=offset.y+187.7-3.4*k-4.7*k*k+.5*sin(k*6.);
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
const photoFragment = `
precision mediump float;
uniform sampler2D portrait;
uniform sampler2D lips;
uniform mediump vec3 face;
varying vec2 uv;
varying vec2 mouth;
varying float lash;
void main(){
  vec4 base=texture2D(portrait,uv);
  base.rgb=mix(base.rgb,vec3(.24,.105,.07),lash*.88);
  float edge=length((mouth-vec2(.5,.5))*vec2(2.1,2.));
  float blend=(1.-smoothstep(.69,.98,edge))*smoothstep(.06,.48,face.x);
  gl_FragColor=mix(base,texture2D(lips,mouth),blend);
}`
const fragment = `
precision mediump float;
uniform mediump vec3 face;
uniform sampler2D portrait;
varying vec2 uv;
varying vec2 mouth;
varying float lash;
void main(){
  float t=mouth.y;
  if(t>0.001 && t<0.999){
    float x=mouth.x;
    float shade=1.-smoothstep(.24,1.,abs(x));
    float teeth=1.-smoothstep(.32,.39,t+.09*x*x+.014*cos(x*30.));
    vec3 inside=mix(vec3(.20,.055,.07),vec3(.69,.26,.28),smoothstep(.52,.96,t)*shade);
    vec3 ivory=vec3(.94,.85,.77)*(.64+.23*smoothstep(0.,.24,t));
    teeth*=smoothstep(.14,.53,face.x);
    gl_FragColor=vec4(mix(inside,ivory,teeth*shade),1.);
  }else {
    gl_FragColor=texture2D(portrait,uv);
    gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(.24,.105,.07),lash*.88);
  }
}`;

// Keep the index buffer within the WebGL 1 unsigned short limit.
function geometry() {
  const vertices = [], indices = []
  const columns = 128, rows = 120
  for (let row = -rows; row <= rows + 1; row++) {
    for (let col = 0; col <= columns; col++) {
      const i = vertices.length / 2
      vertices.push(col / columns, row <= 0 ? row / rows : 1 + (row - 1) / rows)
      if (row < rows + 1 && col < columns) {
        const j = i + columns + 1
        indices.push(i, j, i+1, j, j+1, i+1)
      }
    }
  }
  return { vertices: new Float32Array(vertices), indices: new Uint16Array(indices) }
}

export function createPortrait(canvas: HTMLCanvasElement, image: HTMLImageElement | HTMLVideoElement, lips?: HTMLImageElement) {
  const gl = canvas.getContext('webgl', { antialias: false, depth: false, premultipliedAlpha: false })
  if (!gl) return
  const program = gl.createProgram()
  if (!program) return
  for (const [type, source] of [[gl.VERTEX_SHADER, lips ? photoVertex : vertex], [gl.FRAGMENT_SHADER, lips ? photoFragment : fragment]] as const) {
    const shader = gl.createShader(type)
    if (!shader) { gl.deleteProgram(program); return }
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
    gl.deleteShader(shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { gl.deleteProgram(program); return }
  gl.useProgram(program)
  const { vertices, indices } = geometry()
  const points = gl.createBuffer(), triangles = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, points)
  gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW)
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, triangles)
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW)
  const grid = gl.getAttribLocation(program, 'grid')
  gl.enableVertexAttribArray(grid)
  gl.vertexAttribPointer(grid, 2, gl.FLOAT, false, 0, 0)
  const textures = (lips ? [image,lips] : [image]).map((source,index) => {
    const texture = gl.createTexture()
    gl.activeTexture(gl.TEXTURE0 + index)
    gl.uniform1i(gl.getUniformLocation(program,index ? 'lips' : 'portrait'),index)
    gl.bindTexture(gl.TEXTURE_2D, texture)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source)
    return texture
  })
  const video = image instanceof HTMLVideoElement ? image : null
  const offset = gl.getUniformLocation(program,'offset')
  gl.activeTexture(gl.TEXTURE0)
  const pose = gl.getUniformLocation(program,'pose'), face = gl.getUniformLocation(program,'face')
  return {
    draw(yaw: number, nod: number, roll: number, breath: number, jaw: number, blink: number, tone = .5) {
      if (video && video.readyState >= 2) {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, video)
        gl.uniform2f(offset, ...mouthOffset(video.currentTime))
      }
      gl.uniform4f(pose, yaw, nod, roll, breath)
      gl.uniform3f(face, jaw, blink, tone)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0)
    },
    dispose() {
      gl.deleteBuffer(points)
      gl.deleteBuffer(triangles)
      textures.forEach(texture => gl.deleteTexture(texture))
      gl.useProgram(null)
      gl.deleteProgram(program)
    },
  }
}
