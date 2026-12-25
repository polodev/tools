import { filterById } from './filters'
import { NEUTRAL, type Adjust } from './types'
import { makeCanvas } from './util'

const VERT = `#version 300 es
in vec2 p; out vec2 uv;
void main(){ uv = vec2(p.x, 1.0 - p.y); gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }`

const FRAG = `#version 300 es
precision highp float;
in vec2 uv; out vec4 outColor;
uniform sampler2D img;
uniform vec2 px, tileOrigin, tileSize, full;
uniform float exposure, contrast, highlights, shadows, saturation, warmth, tint, sharpen, fade, vignette, amount;
uniform mat3 fm; uniform vec3 fo;
float luma(vec3 c){ return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
void main(){
  vec4 src = texture(img, uv);
  vec3 c = src.rgb;
  if (sharpen > 0.0) {
    vec3 around = texture(img, uv + vec2(px.x, 0.0)).rgb + texture(img, uv - vec2(px.x, 0.0)).rgb
                + texture(img, uv + vec2(0.0, px.y)).rgb + texture(img, uv - vec2(0.0, px.y)).rgb;
    c = clamp(c + (c - around * 0.25) * sharpen * 2.0, 0.0, 1.0);
  }
  c *= exp2(exposure * 1.5);
  c *= vec3(1.0 + warmth * 0.22, 1.0 + tint * -0.16, 1.0 - warmth * 0.22);
  float l = clamp(luma(c), 0.0, 1.0);
  c += shadows * 0.35 * pow(1.0 - l, 2.0) * l * 2.2;
  c += highlights * 0.35 * pow(l, 2.0) * (1.0 - l * 0.45);
  c = (c - 0.5) * (contrast > 0.0 ? 1.0 + contrast * 0.9 : 1.0 + contrast * 0.6) + 0.5;
  c = mix(vec3(luma(c)), c, saturation > 0.0 ? 1.0 + saturation : 1.0 + saturation);
  c = clamp(c, 0.0, 1.0);
  c = mix(c, clamp(fm * c + fo, 0.0, 1.0), amount);
  c = mix(c, c * 0.72 + 0.16, fade);
  vec2 q = (tileOrigin + uv * tileSize) / full - 0.5;
  c *= 1.0 - vignette * smoothstep(0.3, 0.75, length(q)) * 0.85;
  c = clamp(c, 0.0, 1.0);
  outColor = vec4(c * src.a, src.a);
}`

const SLIDERS = ['exposure', 'contrast', 'highlights', 'shadows', 'saturation', 'warmth', 'tint', 'sharpen', 'fade', 'vignette'] as const
const PAD = 1

export const isNeutral = (a: Adjust) =>
  SLIDERS.every(k => a[k] === 0) && (a.filter === NEUTRAL.filter || a.filterAmount === 0)

interface Tile { x: number; y: number; w: number; h: number; tex: WebGLTexture }

/** Applies colour adjustments on the GPU, in tiles so very tall screenshots work too. */
export class Pipeline {
  private canvas = makeCanvas(1, 1)
  private gl: WebGL2RenderingContext | null
  private prog!: WebGLProgram
  private loc: Record<string, WebGLUniformLocation | null> = {}
  private tiles: Tile[] = []
  private source: HTMLCanvasElement | null = null

  constructor() {
    this.gl = this.canvas.getContext('webgl2', { premultipliedAlpha: true, preserveDrawingBuffer: true })
    this.canvas.addEventListener('webglcontextlost', e => e.preventDefault())
    this.canvas.addEventListener('webglcontextrestored', () => { this.tiles = []; this.source = null; this.setup() })
    this.setup()
  }

  get supported() { return !!this.gl }

  private setup() {
    const gl = this.gl
    if (!gl) return
    const prog = gl.createProgram()!
    for (const [type, code] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) {
      const s = gl.createShader(type)!
      gl.shaderSource(s, code)
      gl.compileShader(s)
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s))
      gl.attachShader(prog, s)
    }
    gl.linkProgram(prog)
    gl.useProgram(prog)
    this.prog = prog
    this.loc = {}
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW)
    const p = gl.getAttribLocation(prog, 'p')
    gl.enableVertexAttribArray(p)
    gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0)
  }

  private u(name: string) { return (this.loc[name] ??= this.gl!.getUniformLocation(this.prog, name)) }

  private load(source: HTMLCanvasElement) {
    if (this.source === source) return
    const gl = this.gl!
    this.tiles.forEach(t => gl.deleteTexture(t.tex))
    this.tiles = []
    this.source = source
    const step = Math.min(4096, gl.getParameter(gl.MAX_TEXTURE_SIZE)) - PAD * 2
    for (let y = 0; y < source.height; y += step) for (let x = 0; x < source.width; x += step) {
      const w = Math.min(step, source.width - x), h = Math.min(step, source.height - y)
      const c = makeCanvas(w + PAD * 2, h + PAD * 2)
      const ctx = c.getContext('2d')!
      // Smear the outer edge into the padding so sharpening has neighbours to read.
      ctx.drawImage(source, x, y, w, h, 0, 0, w + PAD * 2, h + PAD * 2)
      ctx.clearRect(PAD, PAD, w, h)
      ctx.drawImage(source, x - PAD, y - PAD, w + PAD * 2, h + PAD * 2, 0, 0, w + PAD * 2, h + PAD * 2)
      const tex = gl.createTexture()!
      gl.bindTexture(gl.TEXTURE_2D, tex)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c)
      for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE)
      for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST)
      this.tiles.push({ x, y, w, h, tex })
    }
  }

  /** Returns `source` untouched when there is nothing to do. */
  run(source: HTMLCanvasElement, a: Adjust, reuse?: HTMLCanvasElement | null): HTMLCanvasElement {
    const gl = this.gl
    if (!gl || gl.isContextLost() || isNeutral(a)) return source
    this.load(source)
    const out = reuse && reuse !== source && reuse.width === source.width && reuse.height === source.height
      ? reuse : makeCanvas(source.width, source.height)
    const ctx = out.getContext('2d')!
    ctx.globalCompositeOperation = 'copy'
    for (const k of SLIDERS) gl.uniform1f(this.u(k), a[k] / 100)
    const f = filterById(a.filter)
    gl.uniform1f(this.u('amount'), f.id === 'none' ? 0 : a.filterAmount / 100)
    gl.uniformMatrix3fv(this.u('fm'), true, f.m)
    gl.uniform3fv(this.u('fo'), f.o)
    gl.uniform2f(this.u('full'), source.width, source.height)
    if (this.tiles.length > 1) { ctx.clearRect(0, 0, out.width, out.height); ctx.globalCompositeOperation = 'source-over' }
    for (const t of this.tiles) {
      const w = t.w + PAD * 2, h = t.h + PAD * 2
      if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h }
      gl.viewport(0, 0, w, h)
      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.uniform2f(this.u('px'), 1 / w, 1 / h)
      gl.uniform2f(this.u('tileOrigin'), t.x - PAD, t.y - PAD)
      gl.uniform2f(this.u('tileSize'), w, h)
      gl.bindTexture(gl.TEXTURE_2D, t.tex)
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
      ctx.drawImage(this.canvas, PAD, PAD, t.w, t.h, t.x, t.y, t.w, t.h)
    }
    ctx.globalCompositeOperation = 'source-over'
    return out
  }
}
