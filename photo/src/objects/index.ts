import { Control, FabricObject, IText, Point, classRegistry, util, type TMat2D } from 'fabric'
import type { Look, Pt } from '../core/types'
import { inkOn, makeCanvas, resample } from '../core/util'

declare module 'fabric' {
  interface FabricObject { tool?: string; look?: Look }
}
// Saved with every object, so undo can bring back its tool and look.
FabricObject.customProperties = ['tool', 'look']

const mid = (a: Pt, b: Pt) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })

/** Line with optional arrow heads. Edited by dragging its two ends. */
export class Arrow extends FabricObject {
  static type = 'Arrow'
  declare a: Pt
  declare b: Pt
  declare heads: 'end' | 'both' | 'none'

  constructor(o: any = {}) {
    super({ a: { x: 0, y: 0 }, b: { x: 0, y: 0 }, heads: 'end', ...o })
    this.controls = { a: end('a'), b: end('b') }
    this.hasBorders = false
  }
  /** Ends in image coordinates. */
  ends(): [Pt, Pt] {
    const m = this.calcTransformMatrix()
    return [new Point(this.a).transform(m), new Point(this.b).transform(m)]
  }
  setEnds(p: Pt, q: Pt) {
    const c = mid(p, q)
    this.set({
      left: c.x, top: c.y, angle: 0, scaleX: 1, scaleY: 1, skewX: 0, skewY: 0, flipX: false, flipY: false,
      width: Math.max(1, Math.abs(p.x - q.x)), height: Math.max(1, Math.abs(p.y - q.y)),
      a: { x: p.x - c.x, y: p.y - c.y }, b: { x: q.x - c.x, y: q.y - c.y },
    })
    this.setCoords()
  }
  _render(ctx: CanvasRenderingContext2D) {
    const { a, b, strokeWidth: w } = this
    const len = Math.hypot(b.x - a.x, b.y - a.y)
    if (!len) return
    const ang = Math.atan2(b.y - a.y, b.x - a.x)
    const head = Math.min(w * 5, len * (this.heads === 'both' ? 0.5 : 0.9))
    const color = String(this.stroke)
    const inset = head * 0.75
    const cut = (on: boolean) => (on ? inset : 0)
    const both = this.heads === 'both', any = this.heads !== 'none'
    ctx.save()
    ctx.translate(a.x, a.y)
    ctx.rotate(ang)
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.strokeStyle = ctx.fillStyle = color
    ctx.lineWidth = w
    ctx.beginPath()
    ctx.moveTo(cut(both), 0)
    ctx.lineTo(Math.max(cut(both), len - cut(any)), 0)
    ctx.stroke()
    const tip = (x: number, dir: 1 | -1) => {
      ctx.beginPath()
      ctx.moveTo(x, 0)
      ctx.lineTo(x - dir * head, head * 0.5)
      ctx.lineTo(x - dir * head * 0.78, 0)
      ctx.lineTo(x - dir * head, -head * 0.5)
      ctx.closePath()
      ctx.fill()
    }
    if (any) tip(len, 1)
    if (both) tip(0, -1)
    ctx.restore()
  }
  toObject(extra: any[] = []) { return super.toObject([...extra, 'a', 'b', 'heads'] as any) as any }
}

function end(which: 'a' | 'b') {
  return new Control({
    actionName: 'moveEnd',
    cursorStyle: 'crosshair',
    positionHandler: (_d, _m, o) => {
      const vp = o.canvas?.viewportTransform ?? ([1, 0, 0, 1, 0, 0] as TMat2D)
      return new Point((o as Arrow)[which]).transform(util.multiplyTransformMatrices(vp, o.calcTransformMatrix()))
    },
    actionHandler: (e, t, x, y) => {
      const o = t.target as Arrow
      const [p, q] = o.ends()
      const other = which === 'a' ? q : p
      const to = (e as MouseEvent).shiftKey ? snapAngle(other, { x, y }) : { x, y }
      which === 'a' ? o.setEnds(to, q) : o.setEnds(p, to)
      return true
    },
  })
}

export function snapAngle(from: Pt, to: Pt): Pt {
  const d = Math.hypot(to.x - from.x, to.y - from.y)
  const step = Math.PI / 12
  const a = Math.round(Math.atan2(to.y - from.y, to.x - from.x) / step) * step
  return { x: from.x + Math.cos(a) * d, y: from.y + Math.sin(a) * d }
}

/** Freehand stroke (pen and highlighter). */
export class Ink extends FabricObject {
  static type = 'Ink'
  declare pts: Pt[]

  constructor(o: any = {}) { super({ pts: [], ...o }) }

  setPoints(pts: Pt[]) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
    for (const p of pts) { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y) }
    const c = { x: (x0 + x1) / 2, y: (y0 + y1) / 2 }
    this.set({
      left: c.x, top: c.y, angle: 0, scaleX: 1, scaleY: 1, skewX: 0, skewY: 0, flipX: false, flipY: false,
      width: Math.max(1, x1 - x0), height: Math.max(1, y1 - y0),
      pts: pts.map(p => ({ x: p.x - c.x, y: p.y - c.y })),
    })
    this.setCoords()
  }
  points(): Pt[] {
    const m = this.calcTransformMatrix()
    return this.pts.map(p => new Point(p).transform(m)).map(({ x, y }) => ({ x, y }))
  }
  _render(ctx: CanvasRenderingContext2D) {
    const p = this.pts
    if (!p.length) return
    ctx.lineCap = ctx.lineJoin = 'round'
    ctx.lineWidth = this.strokeWidth
    ctx.strokeStyle = String(this.stroke)
    ctx.beginPath()
    ctx.moveTo(p[0].x, p[0].y)
    for (let i = 1; i < p.length - 1; i++) {
      const m = mid(p[i], p[i + 1])
      ctx.quadraticCurveTo(p[i].x, p[i].y, m.x, m.y)
    }
    const last = p[p.length - 1]
    ctx.lineTo(last.x, last.y + (p.length === 1 ? 0.01 : 0))
    ctx.stroke()
  }
  toObject(extra: any[] = []) { return super.toObject([...extra, 'pts'] as any) as any }
}

/** Hides whatever is underneath it, photo and annotations alike. */
export class Redact extends FabricObject {
  static type = 'Redact'
  declare mode: 'pixelate' | 'blur' | 'solid'
  declare cell: number

  constructor(o: any = {}) { super({ mode: 'pixelate', cell: 12, ...o }) }

  _render(ctx: CanvasRenderingContext2D) {
    const { width: w, height: h } = this
    if (this.mode === 'solid') {
      ctx.fillStyle = String(this.fill)
      ctx.fillRect(-w / 2, -h / 2, w, h)
      return
    }
    // Work in device pixels, so what is hidden on screen is hidden the same way on export.
    const m = ctx.getTransform()
    const c = [[-w, -h], [w, -h], [w, h], [-w, h]].map(([x, y]) => new DOMPoint(x / 2, y / 2).matrixTransform(m))
    const x0 = Math.floor(Math.min(...c.map(p => p.x))), x1 = Math.ceil(Math.max(...c.map(p => p.x)))
    const y0 = Math.floor(Math.min(...c.map(p => p.y))), y1 = Math.ceil(Math.max(...c.map(p => p.y)))
    const bw = x1 - x0, bh = y1 - y0
    if (bw < 1 || bh < 1) return
    const cell = Math.max(2, this.cell * Math.hypot(m.a, m.b))
    // Averages every pixel of a cell. Shrinking in one go only samples a few and leaks detail.
    const under = makeCanvas(bw, bh)
    under.getContext('2d')!.drawImage(ctx.canvas, -x0, -y0)
    const small = resample(under, Math.max(1, bw / cell), Math.max(1, bh / cell))
    ctx.save()
    ctx.beginPath()
    ctx.rect(-w / 2, -h / 2, w, h)
    ctx.clip()
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(x0, y0, bw, bh)
    ctx.imageSmoothingEnabled = this.mode === 'blur'
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(small, 0, 0, small.width, small.height, x0, y0, bw, bh)
    ctx.restore()
  }
  toObject(extra: any[] = []) { return super.toObject([...extra, 'mode', 'cell'] as any) as any }
}

/** Numbered circle for step by step screenshots. */
export class Step extends FabricObject {
  static type = 'Step'
  declare n: number

  constructor(o: any = {}) { super({ n: 1, ...o }) }

  _render(ctx: CanvasRenderingContext2D) {
    const r = this.width / 2, color = String(this.fill), ink = inkOn(color)
    ctx.beginPath()
    ctx.arc(0, 0, r * 0.94, 0, Math.PI * 2)
    ctx.fillStyle = color
    ctx.fill()
    ctx.lineWidth = r * 0.12
    ctx.strokeStyle = '#ffffff'
    ctx.stroke()
    ctx.fillStyle = ink
    ctx.font = `700 ${r * (this.n > 99 ? 0.8 : 1.08)}px system-ui, sans-serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'alphabetic'
    const t = ctx.measureText(String(this.n))
    ctx.fillText(String(this.n), 0, (t.actualBoundingBoxAscent - t.actualBoundingBoxDescent) / 2)
  }
  toObject(extra: any[] = []) { return super.toObject([...extra, 'n'] as any) as any }
}

/** Text with an optional padded background or outline. */
export class Label extends IText {
  static type = 'Label'
  declare plate: string

  constructor(text: string, o: any = {}) { super(text, { plate: '', ...o }) }

  _renderBackground(ctx: CanvasRenderingContext2D) {
    if (!this.plate) return
    const px = this.fontSize * 0.32, py = this.fontSize * 0.14
    ctx.fillStyle = this.plate
    ctx.beginPath()
    ctx.roundRect(-this.width / 2 - px, -this.height / 2 - py, this.width + px * 2, this.height + py * 2, this.fontSize * 0.2)
    ctx.fill()
  }
  toObject(extra: any[] = []) { return super.toObject([...extra, 'plate'] as any) as any }
}

/** Pixels live here, not in the undo history. */
const bitmaps = new Map<string, HTMLCanvasElement>()
let nextBitmap = 1

/** An image placed on top of the photo. */
export class Picture extends FabricObject {
  static type = 'Picture'
  declare bitmap: string

  constructor(o: any = {}) { super({ bitmap: '', ...o }) }

  static from(canvas: HTMLCanvasElement, o: any = {}) {
    const bitmap = String(nextBitmap++)
    bitmaps.set(bitmap, canvas)
    return new Picture({ width: canvas.width, height: canvas.height, bitmap, ...o })
  }
  _render(ctx: CanvasRenderingContext2D) {
    const c = bitmaps.get(this.bitmap)
    if (!c) return
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(c, -this.width / 2, -this.height / 2, this.width, this.height)
  }
  toObject(extra: any[] = []) { return super.toObject([...extra, 'bitmap'] as any) as any }
}

for (const C of [Arrow, Ink, Redact, Step, Label, Picture]) classRegistry.setClass(C as any, (C as any).type)
