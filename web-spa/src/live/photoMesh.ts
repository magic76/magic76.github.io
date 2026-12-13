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

export function createPortrait(canvas: HTMLCanvasElement, image: HTMLImageElement, lips: HTMLImageElement, vertex: string) {
  const gl = canvas.getContext('webgl', { antialias: false, depth: false, premultipliedAlpha: false })
  if (!gl) return
  const program = gl.createProgram()
  if (!program) return
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, photoFragment]] as const) {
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
  const textures = [image,lips].map((source,index) => {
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
  gl.activeTexture(gl.TEXTURE0)
  const pose = gl.getUniformLocation(program,'pose'), face = gl.getUniformLocation(program,'face')
  return {
    draw(yaw: number, nod: number, roll: number, breath: number, jaw: number, blink: number, tone = .5) {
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
