import { ActiveSelection, Canvas, FabricObject, IText, util, type TMat2D } from 'fabric'
import { Picture } from '../objects'
import { toolById } from '../tools'
import { encode, loadImage, save, type Format } from './files'
import { Pipeline } from './pipeline'
import { get, set, toast } from './store'
import { NEUTRAL, type Adjust, type Box, type Look, type Pt } from './types'
import { clamp, makeCanvas, resample } from './util'

const ACCENT = '#e5482d'
const IDENTITY: TMat2D = [1, 0, 0, 1, 0, 0]
const HISTORY_STEPS = 60
const HISTORY_PIXELS = 400e6

/** Everything needed to get back to a moment in time. Canvases are never modified once stored. */
interface Snapshot { source: HTMLCanvasElement; adjust: Adjust; unit: number; name: string; objects: any[] }

/** Unfinished work (a crop box, a straighten angle) that must be applied or dropped. */
interface Pending { apply(): void; cancel(): void }

/** Fabric canvas that draws the photo first and clips annotations to it. */
class Stage extends Canvas {
  declare ed?: Editor
  _renderObjects(ctx: CanvasRenderingContext2D, objects: FabricObject[]) {
    const ed = this.ed
    if (!ed?.source) return
    ctx.save()
    ctx.beginPath()
    ctx.rect(0, 0, ed.width, ed.height)
    ctx.clip()
    ed.paintPhoto(ctx, this.getZoom())
    super._renderObjects(ctx, objects)
    ctx.restore()
  }
}

/**
 * The document and every operation on it. Knows nothing about React:
 * the UI calls methods here and reads the result from the store.
 */
export class Editor {
  canvas!: Stage
  source: HTMLCanvasElement | null = null
  /** Image pixels per look unit, so a "4" stroke looks the same on any photo. */
  unit = 1
  pending: Pending | null = null

  private host!: HTMLElement
  private photo: HTMLCanvasElement | null = null
  private buffer: HTMLCanvasElement | null = null
  private pipeline = new Pipeline()
  private preview: TMat2D = IDENTITY
  private history: Snapshot[] = []
  private at = -1
  private jobs: Promise<void> = Promise.resolve()
  private fitted = true
  private changed = false
  private photoFrame = 0

  get width() { return this.source?.width ?? 0 }
  get height() { return this.source?.height ?? 0 }
  get dirty() { return this.changed }

  // ---- setup -------------------------------------------------------------

  mount(host: HTMLElement) {
    this.host = host
    const el = document.createElement('canvas')
    host.appendChild(el)
    const c = (this.canvas = new Stage(el, {
      preserveObjectStacking: true, skipOffscreen: false, targetFindTolerance: 8,
      selectionColor: 'rgba(229,72,45,.1)', selectionBorderColor: ACCENT, selectionLineWidth: 1,
      fireMiddleClick: true, stopContextMenu: true,
    }))
    c.ed = this
    c.on('before:render', ({ ctx }) => this.paintBackdrop(ctx as CanvasRenderingContext2D))
    c.on('selection:created', () => this.syncSelection())
    c.on('selection:updated', e => { this.settle(e.deselected); this.syncSelection() })
    c.on('selection:cleared', e => { this.settle(e.deselected); this.syncSelection() })
    c.on('object:modified', ({ target }) => {
      if (target && !(target instanceof ActiveSelection)) this.bake(target)
      this.commit()
      this.syncSelection()
    })
    c.on('text:editing:exited', ({ target }) => {
      if (!target.text.trim()) c.remove(target)
      this.commit()
    })
    this.bindPointer()
    const ro = new ResizeObserver(() => this.resizeStage())
    ro.observe(host)
    this.resizeStage()
    return () => { ro.disconnect(); c.dispose(); host.replaceChildren() }
  }

  private resizeStage() {
    this.canvas.setDimensions({ width: this.host.clientWidth, height: this.host.clientHeight })
    if (this.fitted) this.fit()
    else this.viewChanged()
  }

  // ---- drawing -----------------------------------------------------------

  private paintBackdrop(ctx: CanvasRenderingContext2D) {
    if (!this.source) return
    const [z, , , , x, y] = this.canvas.viewportTransform
    const w = this.width * z, h = this.height * z
    ctx.save()
    ctx.shadowColor = 'rgba(0,0,0,.35)'
    ctx.shadowBlur = 24
    ctx.shadowOffsetY = 4
    ctx.fillStyle = '#fff'
    ctx.fillRect(x, y, w, h)
    ctx.restore()
    ctx.save()
    ctx.beginPath()
    ctx.rect(x, y, w, h)
    ctx.clip()
    ctx.fillStyle = '#d9d9d9'
    const s = 10
    const x0 = Math.max(0, Math.floor(-x / s)), y0 = Math.max(0, Math.floor(-y / s))
    const x1 = Math.min(w, this.canvas.width - x) / s, y1 = Math.min(h, this.canvas.height - y) / s
    if (this.photoHasAlpha) for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) if ((i + j) % 2) ctx.fillRect(x + i * s, y + j * s, s, s)
    ctx.restore()
  }
  private alphaOf: HTMLCanvasElement | null = null
  private alpha = false
  private get photoHasAlpha() {
    if (this.alphaOf !== this.source) {
      this.alphaOf = this.source
      const t = makeCanvas(64, 64), x = t.getContext('2d')!
      x.drawImage(this.source!, 0, 0, 64, 64)
      this.alpha = x.getImageData(0, 0, 64, 64).data.some((v, i) => i % 4 === 3 && v < 255)
    }
    return this.alpha
  }

  paintPhoto(ctx: CanvasRenderingContext2D, zoom: number) {
    ctx.save()
    ctx.transform(...this.preview)
    ctx.imageSmoothingEnabled = zoom < 3
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(this.photo ?? this.source!, 0, 0)
    ctx.restore()
  }

  /** The finished picture at full size. */
  render(): HTMLCanvasElement {
    if (get().tool === 'crop') this.setTool('select')
    this.applyPending()
    this.stopTyping()
    const c = this.canvas
    this.paintAdjusted()
    const out = makeCanvas(this.width, this.height)
    const ctx = out.getContext('2d')!
    // Selected objects are positioned relative to their selection; release them first.
    const active = c.getActiveObjects()
    if (active.length > 1) c.discardActiveObject()
    const vp = c.viewportTransform, retina = c.enableRetinaScaling
    c.viewportTransform = [...IDENTITY]
    c.enableRetinaScaling = false
    try {
      this.paintPhoto(ctx, 1)
      for (const o of c.getObjects()) o.render(ctx)
    } finally {
      c.viewportTransform = vp
      c.enableRetinaScaling = retina
      c.requestRenderAll()
    }
    return out
  }

  private paintAdjusted() {
    cancelAnimationFrame(this.photoFrame)
    this.photoFrame = 0
    if (!this.source) return
    this.photo = this.pipeline.run(this.source, get().adjust, this.buffer)
    // Only ever draw over our own buffer: `photo` can be a canvas the history still needs.
    if (this.photo !== this.source) this.buffer = this.photo
  }

  private refresh() {
    this.paintAdjusted()
    set({ width: this.width, height: this.height, open: !!this.source })
    this.viewChanged()
  }

  // ---- history -----------------------------------------------------------

  commit() {
    if (!this.source) return
    const s: Snapshot = {
      source: this.source, adjust: get().adjust, unit: this.unit, name: get().name,
      objects: this.canvas.toObject().objects,
    }
    const last = this.history[this.at]
    if (last && last.source === s.source && JSON.stringify([last.adjust, last.objects]) === JSON.stringify([s.adjust, s.objects])) return
    this.history = [...this.history.slice(0, this.at + 1), s]
    while (this.history.length > HISTORY_STEPS || (this.history.length > 2 && this.historyPixels() > HISTORY_PIXELS)) this.history.shift()
    this.at = this.history.length - 1
    this.changed = this.changed || this.at > 0
    this.syncHistory()
  }
  private historyPixels() {
    return [...new Set(this.history.map(h => h.source))].reduce((n, c) => n + c.width * c.height, 0)
  }
  private syncHistory() { set({ canUndo: this.at > 0, canRedo: this.at < this.history.length - 1 }) }

  undo() {
    if (this.pending) return this.cancelTool()
    this.stopTyping()
    this.go(-1)
  }
  redo() {
    this.stopTyping()
    if (this.pending) this.cancelTool()
    this.go(1)
  }

  private go(step: number) {
    this.jobs = this.jobs.then(async () => {
      const s = this.history[this.at + step]
      if (!s) return
      const objects = await util.enlivenObjects<FabricObject>(structuredClone(s.objects))
      const c = this.canvas
      const resized = s.source.width !== this.width || s.source.height !== this.height
      c.discardActiveObject()
      c.remove(...c.getObjects())
      this.at += step
      this.source = s.source
      this.unit = s.unit
      this.preview = IDENTITY
      set({ adjust: s.adjust, name: s.name })
      objects.forEach(o => this.prepare(o))
      c.add(...objects)
      this.changed = true
      this.refresh()
      if (resized) { this.fit(); this.enterTool() }
      this.syncHistory()
    }).catch(e => console.error(e))
  }

  // ---- opening -----------------------------------------------------------

  /** Open an image as the new document. Undo brings the old one back. */
  async open(blob: Blob, name?: string) {
    let img
    try { img = await loadImage(blob, name) } catch { return toast('That file could not be opened as an image', true) }
    this.cancelPending()
    this.stopTyping()
    const c = this.canvas
    c.discardActiveObject()
    c.remove(...c.getObjects())
    this.source = img.canvas
    this.unit = Math.max(0.6, Math.max(this.width, this.height) / 1200)
    this.preview = IDENTITY
    set({ adjust: NEUTRAL, name: img.name })
    this.refresh()
    this.fit()
    this.commit()
    this.changed = false
    this.setTool('select')
    if (img.shrunk) toast(`Very large image, scaled to ${this.width} × ${this.height}`)
  }

  /** Put an image on top of the current photo. */
  async place(blob: Blob) {
    let img
    try { img = await loadImage(blob) } catch { return toast('That file could not be opened as an image', true) }
    this.setTool('select')
    const k = Math.min(1, (this.width * 0.6) / img.canvas.width, (this.height * 0.6) / img.canvas.height)
    const pic = Picture.from(img.canvas, { left: this.width / 2, top: this.height / 2, scaleX: k, scaleY: k, tool: 'image', look: { opacity: 100 } })
    this.prepare(pic)
    this.canvas.add(pic)
    this.canvas.setActiveObject(pic)
    this.commit()
  }

  // ---- exporting ---------------------------------------------------------

  async copy() {
    if (!this.source) return
    try {
      // Safari only allows the write if it starts inside the click, so hand it a promise.
      const png = new Promise<Blob>((ok, no) => { try { ok(encode(this.render(), 'png', 1)) } catch (e) { no(e) } })
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })])
      this.changed = false
      toast('Copied. Paste it anywhere')
    } catch (e) {
      console.error(e)
      toast('The browser blocked copying. Use Download instead', true)
    }
  }

  async download(format: Format = get().format) {
    if (!this.source) return
    try {
      const blob = await encode(this.render(), format, get().quality / 100)
      save(blob, `${get().name}-edited.${format}`)
      this.changed = false
      toast('Downloaded')
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Download failed', true)
    }
  }

  // ---- tools -------------------------------------------------------------

  setTool(id: string) {
    const cur = get().tool
    if (cur !== id) {
      this.stopTyping()
      this.applyPending()
      toolById(cur)?.leave?.(this)
      set({ tool: id })
      if (toolById(id)?.start) this.canvas.discardActiveObject()
    }
    this.enterTool()
  }
  private enterTool() {
    if (!this.source) return
    toolById(get().tool)?.enter?.(this)
    this.syncTargets()
    this.canvas.requestRenderAll()
  }

  /** While drawing, only the object just drawn reacts to the pointer. */
  private syncTargets() {
    const c = this.canvas, id = get().tool, tool = toolById(id)
    const active = c.getActiveObject()
    c.selection = id === 'select'
    c.defaultCursor = tool?.start ? (tool.cursor ?? 'crosshair') : 'default'
    for (const o of c.getObjects()) o.evented = id === 'select' || o === active || (id === 'text' && o.tool === 'text')
  }

  setPending(p: Pending | null) { this.pending = p }
  applyPending() { const p = this.pending; this.pending = null; p?.apply() }
  /** Drop unfinished work and go back to Select. */
  cancelTool() { this.cancelPending(); this.setTool('select') }
  cancelPending() { const p = this.pending; this.pending = null; p?.cancel() }

  // ---- objects -----------------------------------------------------------

  /** Settings shared by all annotations; not saved, so set again after undo. */
  prepare(o: FabricObject) {
    o.set({
      objectCaching: false, transparentCorners: false, cornerStyle: 'circle', cornerSize: 11, touchCornerSize: 32,
      cornerColor: '#fff', cornerStrokeColor: ACCENT, borderColor: ACCENT, borderScaleFactor: 1.5,
      padding: ['Arrow', 'Ink'].includes((o.constructor as any).type) ? 14 : 4,
      perPixelTargetFind: ['arrow', 'line', 'pen', 'highlighter', 'rect', 'ellipse'].includes(o.tool ?? ''),
    })
    if (o.tool === 'text') o.setControlsVisibility({ ml: false, mr: false, mt: false, mb: false })
    if (o.tool === 'step') o.setControlsVisibility({ ml: false, mr: false, mt: false, mb: false, mtr: false })
    if (o instanceof IText) o.set({ editingBorderColor: ACCENT, cursorColor: ACCENT, selectionColor: 'rgba(229,72,45,.3)' })
    o.setCoords()
  }

  lookFor(toolId: string): Look { return { ...toolById(toolId)?.style, ...get().looks[toolId] } }

  paint(o: FabricObject) {
    const tool = toolById(o.tool ?? '')
    tool?.paint?.(o, { ...tool.style, ...o.look }, this.unit)
    o.setCoords()
  }

  /** Change the look of the selection, or of the next object when nothing is selected. */
  setLook(patch: Look, done = true) {
    const objs = this.canvas.getActiveObjects()
    const ids = new Set(objs.length ? objs.map(o => o.tool!) : [get().tool])
    const looks = { ...get().looks }
    ids.forEach(id => { if (toolById(id)?.style) looks[id] = { ...looks[id], ...patch } })
    set({ looks })
    for (const o of objs) { o.look = { ...o.look, ...patch }; this.paint(o) }
    if (objs.length) {
      this.canvas.requestRenderAll()
      this.syncSelection()
      if (done) this.commit()
    }
  }

  private bake(o: FabricObject, prevUnit = this.unit) {
    const tool = toolById(o.tool ?? '')
    const { scaleX: sx, scaleY: sy } = o
    if (o.tool === 'text') {
      const k = (Math.sqrt(sx * sy) * prevUnit) / this.unit
      o.look = { ...o.look, fontSize: (o.look?.fontSize ?? 32) * k }
    }
    if (tool?.bake) { tool.bake(o, sx, sy); o.set({ scaleX: 1, scaleY: 1 }) }
    if (tool?.paint) this.paint(o)
    o.setCoords()
  }
  private settle(objs?: FabricObject[]) {
    objs?.forEach(o => { if (!o.group && (o.scaleX !== 1 || o.scaleY !== 1) && o.tool !== 'image') this.bake(o) })
    this.syncTargets()
  }

  private syncSelection() {
    const objs = this.canvas.getActiveObjects()
    this.syncTargets()
    if (!objs.length) return set({ selected: null })
    const same = objs.every(o => o.tool === objs[0].tool)
    const tool = same ? objs[0].tool! : ''
    set({ selected: { count: objs.length, tool, look: { ...toolById(tool)?.style, ...objs[0].look } } })
  }

  stopTyping() {
    const o = this.canvas.getActiveObject()
    if (o instanceof IText && o.isEditing) o.exitEditing()
  }
  get typing() { const o = this.canvas?.getActiveObject(); return o instanceof IText && o.isEditing }

  removeSelected() {
    const objs = this.canvas.getActiveObjects()
    if (!objs.length) return
    this.canvas.discardActiveObject()
    this.canvas.remove(...objs)
    this.commit()
  }

  async duplicate() {
    const objs = this.canvas.getActiveObjects()
    if (!objs.length) return
    this.canvas.discardActiveObject()
    const copies = await util.enlivenObjects<FabricObject>(structuredClone(objs.map(o => o.toObject())))
    for (const o of copies) {
      o.set({ left: o.left + 20 * this.unit, top: o.top + 20 * this.unit })
      this.prepare(o)
    }
    this.canvas.add(...copies)
    this.canvas.setActiveObject(copies.length === 1 ? copies[0] : new ActiveSelection(copies, { canvas: this.canvas }))
    this.commit()
  }

  reorder(to: 'front' | 'back') {
    const c = this.canvas, objs = c.getActiveObjects()
    ;(to === 'front' ? objs : [...objs].reverse()).forEach(o => (to === 'front' ? c.bringObjectToFront(o) : c.sendObjectToBack(o)))
    c.requestRenderAll()
    this.commit()
  }

  nudge(dx: number, dy: number) {
    const o = this.canvas.getActiveObject()
    if (!o) return
    o.set({ left: o.left + dx, top: o.top + dy })
    o.setCoords()
    this.canvas.requestRenderAll()
    this.commit()
  }

  // ---- photo operations ----------------------------------------------------

  setAdjust(patch: Partial<Adjust>, done = true) {
    if (!this.pipeline.supported) return toast('Color editing needs WebGL, which this browser has turned off', true)
    set({ adjust: { ...get().adjust, ...patch } })
    this.photoFrame ||= requestAnimationFrame(() => { this.paintAdjusted(); this.canvas.requestRenderAll() })
    if (done) this.commit()
  }

  /** Redraw the photo onto a w × h page through `m`, taking the annotations along. */
  private transform(m: TMat2D, w: number, h: number, opt: { flip?: boolean; source?: HTMLCanvasElement; scale?: number } = {}) {
    this.canvas.discardActiveObject()
    let next = opt.source
    if (!next) {
      next = makeCanvas(w, h)
      const ctx = next.getContext('2d')!
      ctx.imageSmoothingQuality = 'high'
      ctx.setTransform(...m)
      ctx.drawImage(this.source!, 0, 0)
    }
    const prevUnit = this.unit
    this.unit *= opt.scale ?? 1
    for (const o of this.canvas.getObjects()) {
      if (opt.flip && toolById(o.tool ?? '')?.keepUpright) {
        const c = o.getCenterPoint().transform(m)
        o.set({ angle: -o.angle })
        o.setPositionByOrigin(c, 'center', 'center')
      } else util.addTransformToObject(o, m)
      if (o.tool !== 'image') this.bake(o, prevUnit)
      o.setCoords()
    }
    this.source = next
    this.refresh()
  }

  rotate(dir: 1 | -1) {
    this.applyPending()
    const { width: w, height: h } = this
    this.transform(dir === 1 ? [0, 1, -1, 0, h, 0] : [0, -1, 1, 0, 0, w], h, w)
    this.fit()
    this.commit()
  }

  flip(axis: 'x' | 'y') {
    this.applyPending()
    const { width: w, height: h } = this
    this.transform(axis === 'x' ? [-1, 0, 0, 1, w, 0] : [1, 0, 0, -1, 0, h], w, h, { flip: true })
    this.commit()
  }

  crop({ x, y, w, h }: Box) {
    x = Math.round(x); y = Math.round(y)
    w = clamp(Math.round(w), 1, this.width - x); h = clamp(Math.round(h), 1, this.height - y)
    if (x === 0 && y === 0 && w === this.width && h === this.height) return
    this.transform([1, 0, 0, 1, -x, -y], w, h)
    this.fit()
    this.commit()
  }

  resize(w: number, h: number) {
    if (w === this.width && h === this.height) return
    this.applyPending()
    const sx = w / this.width, sy = h / this.height
    this.transform([sx, 0, 0, sy, 0, 0], w, h, { source: resample(this.source!, w, h), scale: Math.sqrt(sx * sy) })
    this.fit()
    this.commit()
  }

  /** Tilt by a few degrees, zooming in just enough to leave no empty corners. */
  straighten(deg: number) {
    const { width: w, height: h } = this
    if (!this.pending) {
      this.canvas.discardActiveObject()
      const start = this.canvas.getObjects().map(o => [o, o.calcOwnMatrix()] as const)
      const reset = () => {
        this.preview = IDENTITY
        start.forEach(([o, m]) => { util.applyTransformToObject(o, m); o.setCoords() })
        set({ straighten: 0 })
      }
      this.tilted = start
      this.setPending({
        cancel: () => { reset(); this.canvas.requestRenderAll() },
        apply: () => {
          const m = this.preview, turned = get().straighten !== 0
          reset()
          if (turned) { this.transform(m, w, h); this.commit() }
        },
      })
    }
    const a = (deg * Math.PI) / 180, cos = Math.cos(a), sin = Math.sin(a), s = Math.abs(sin)
    const k = Math.max(cos + (h / w) * s, cos + (w / h) * s)
    const A = k * cos, B = k * sin
    this.preview = [A, B, -B, A, w / 2 - (A * w) / 2 + (B * h) / 2, h / 2 - (B * w) / 2 - (A * h) / 2]
    this.tilted.forEach(([o, m]) => { util.applyTransformToObject(o, util.multiplyTransformMatrices(this.preview, m)); o.setCoords() })
    set({ straighten: deg })
    this.canvas.requestRenderAll()
  }
  private tilted: (readonly [FabricObject, TMat2D])[] = []

  // ---- view --------------------------------------------------------------

  private viewChanged() {
    set(s => ({ zoom: this.canvas.getZoom(), rev: s.rev + 1 }))
    this.canvas.getObjects().forEach(o => o.setCoords())
    this.canvas.requestRenderAll()
  }
  fit() {
    if (!this.source) return
    const c = this.canvas, m = c.width < 600 ? 16 : 40
    const z = Math.min(1, (c.width - m * 2) / this.width, (c.height - m * 2) / this.height)
    this.setView(Math.max(z, 0.01), (c.width - this.width * z) / 2, (c.height - this.height * z) / 2)
    this.fitted = true
  }
  private setView(z: number, x: number, y: number) {
    const c = this.canvas, keep = 60
    x = clamp(x, keep - this.width * z, c.width - keep)
    y = clamp(y, keep - this.height * z, c.height - keep)
    c.setViewportTransform([z, 0, 0, z, x, y])
    this.fitted = false
    this.viewChanged()
  }
  zoomTo(z: number, at: Pt = { x: this.canvas.width / 2, y: this.canvas.height / 2 }) {
    const [z0, , , , x, y] = this.canvas.viewportTransform
    z = clamp(z, 0.02, 16)
    this.setView(z, at.x - ((at.x - x) * z) / z0, at.y - ((at.y - y) * z) / z0)
  }
  pan(dx: number, dy: number) {
    const [z, , , , x, y] = this.canvas.viewportTransform
    this.setView(z, x + dx, y + dy)
  }
  spaceDown = false
  setSpace(on: boolean) {
    this.spaceDown = on
    this.canvas.upperCanvasEl.style.cursor = on ? 'grab' : ''
  }

  // ---- pointer -----------------------------------------------------------

  private bindPointer() {
    const c = this.canvas, host = this.host
    let draft: { obj: FabricObject; from: Pt; moved: boolean } | null = null
    let wasTyping = false

    // Panning and pinching are handled before Fabric sees the event.
    let grab: Pt | null = null
    host.addEventListener('mousedown', e => {
      if (!this.source || !(this.spaceDown || e.button === 1)) return
      e.preventDefault(); e.stopPropagation()
      grab = { x: e.clientX, y: e.clientY }
      const move = (m: MouseEvent) => { this.pan(m.clientX - grab!.x, m.clientY - grab!.y); grab = { x: m.clientX, y: m.clientY } }
      window.addEventListener('mousemove', move)
      window.addEventListener('mouseup', () => window.removeEventListener('mousemove', move), { once: true })
    }, true)
    host.addEventListener('wheel', e => {
      if (!this.source) return
      e.preventDefault()
      const line = e.deltaMode === 1 ? 16 : 1
      if (e.ctrlKey || e.metaKey) {
        const r = host.getBoundingClientRect()
        const d = clamp(e.deltaY * line, -60, 60)
        this.zoomTo(c.getZoom() * Math.exp(-d * 0.01), { x: e.clientX - r.left, y: e.clientY - r.top })
      } else this.pan(-e.deltaX * line, -e.deltaY * line)
    }, { passive: false })

    let pinch: { d: number; at: Pt } | null = null
    const two = (e: TouchEvent) => {
      const [a, b] = [e.touches[0], e.touches[1]], r = host.getBoundingClientRect()
      return { d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), at: { x: (a.clientX + b.clientX) / 2 - r.left, y: (a.clientY + b.clientY) / 2 - r.top } }
    }
    host.addEventListener('touchstart', e => {
      if (e.touches.length < 2 || !this.source) return
      e.preventDefault(); e.stopPropagation()
      if (draft) { c.remove(draft.obj); draft = null }
      pinch = two(e)
    }, { capture: true, passive: false })
    window.addEventListener('touchmove', e => {
      if (!pinch) return
      e.stopPropagation()
      if (e.touches.length < 2) return
      const p = two(e)
      this.pan(p.at.x - pinch.at.x, p.at.y - pinch.at.y)
      this.zoomTo((c.getZoom() * p.d) / pinch.d, p.at)
      pinch = p
    }, { capture: true, passive: false })
    window.addEventListener('touchend', e => { if (pinch && !e.touches.length) pinch = null }, true)

    c.on('mouse:down:before', () => { wasTyping = this.typing })
    c.on('mouse:down', ({ e, target, scenePoint }) => {
      const tool = toolById(get().tool)
      if (!this.source || !tool?.start || target || ('button' in e && e.button !== 0)) return
      // The click that ends typing should not also start a new text.
      if (tool.id === 'text' && wasTyping) return
      const p = { x: scenePoint.x, y: scenePoint.y }
      if (tool.clickToPlace && (p.x < 0 || p.y < 0 || p.x > this.width || p.y > this.height)) return
      const obj = tool.start(p, this)
      if (!obj) return
      obj.tool = tool.id
      obj.look = this.lookFor(tool.id)
      this.prepare(obj)
      this.paint(obj)
      obj.evented = false
      c.add(obj)
      draft = { obj, from: p, moved: false }
    })
    c.on('mouse:move', ({ e, scenePoint }) => {
      if (!draft) return
      const tool = toolById(get().tool)!, p = { x: scenePoint.x, y: scenePoint.y }
      if (!draft.moved && Math.hypot(p.x - draft.from.x, p.y - draft.from.y) * c.getZoom() < 4) return
      draft.moved = true
      tool.drag?.(draft.obj, draft.from, p, e.shiftKey)
      c.requestRenderAll()
    })
    c.on('mouse:up', () => {
      if (!draft) return
      const tool = toolById(get().tool)!, { obj, moved } = draft
      draft = null
      if (!moved && !tool.clickToPlace) { c.remove(obj); return }
      obj.evented = true
      obj.setCoords()
      // Freehand strokes come in series; selecting each one would get in the way.
      if (tool.id !== 'pen' && tool.id !== 'highlighter') c.setActiveObject(obj)
      else this.syncTargets()
      if (tool.placed) tool.placed(obj, this)
      else this.commit()
      c.requestRenderAll()
    })
  }
}

export const editor = new Editor()
