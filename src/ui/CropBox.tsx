import type { PointerEvent } from 'react'
import { editor } from '../core/editor'
import { set, useStore } from '../core/store'
import type { Box } from '../core/types'
import { clamp } from '../core/util'

/** Largest centred box with this aspect ratio. */
export function fitAspect(a: number, W: number, H: number): Box {
  const w = Math.min(W, H * a), h = w / a
  return { w, h, x: (W - w) / 2, y: (H - h) / 2 }
}

const HANDLES = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'] as const

export function CropBox() {
  const crop = useStore(s => s.crop)
  useStore(s => s.rev)
  if (!crop || !editor.source) return null
  const { box, aspect } = crop
  const W = editor.width, H = editor.height
  const [z, , , , px, py] = editor.canvas.viewportTransform

  const start = (e: PointerEvent, dir: string) => {
    if (e.button !== 0 || editor.spaceDown) return
    e.stopPropagation()
    const el = e.currentTarget as HTMLElement
    el.setPointerCapture(e.pointerId)
    const x0 = e.clientX, y0 = e.clientY, b = { ...box }, min = Math.min(16, W, H)
    const move = (m: globalThis.PointerEvent) => {
      const dx = (m.clientX - x0) / z, dy = (m.clientY - y0) / z
      if (dir === 'move') return set({ crop: { aspect, box: { ...b, x: clamp(b.x + dx, 0, W - b.w), y: clamp(b.y + dy, 0, H - b.h) } } })
      let l = b.x, t = b.y, r = b.x + b.w, d = b.y + b.h
      if (dir.includes('w')) l = clamp(l + dx, 0, r - min)
      if (dir.includes('e')) r = clamp(r + dx, l + min, W)
      if (dir.includes('n')) t = clamp(t + dy, 0, d - min)
      if (dir.includes('s')) d = clamp(d + dy, t + min, H)
      if (aspect) {
        // Keep the opposite corner still and stay inside the photo.
        const fromW = dir === 'e' || dir === 'w' || (dir.length === 2 && (r - l) / aspect >= d - t)
        let w = fromW ? r - l : (d - t) * aspect
        w = Math.min(w, dir.includes('w') ? r : W - l, (dir.includes('n') ? d : H - t) * aspect)
        const h = w / aspect
        if (dir.includes('w')) l = r - w; else r = l + w
        if (dir.includes('n')) t = d - h; else d = t + h
      }
      set({ crop: { aspect, box: { x: l, y: t, w: r - l, h: d - t } } })
    }
    const up = () => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up) }
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerup', up)
    el.addEventListener('pointercancel', up)
  }

  return (
    <div className="crop" style={{ left: px + box.x * z, top: py + box.y * z, width: box.w * z, height: box.h * z }}
      onPointerDown={e => start(e, 'move')} onDoubleClick={() => editor.setTool('select')}>
      <i className="v" /><i className="h" />
      {HANDLES.map(d => <b key={d} className={d} onPointerDown={e => start(e, d)} />)}
      <span className="size">{Math.round(box.w)} × {Math.round(box.h)}</span>
    </div>
  )
}
