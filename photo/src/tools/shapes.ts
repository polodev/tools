import { Ellipse, Rect } from 'fabric'
import { Circle, Square } from 'lucide-react'
import type { Look, Pt, Tool } from '../core/types'

const area = (a: Pt, b: Pt, shift: boolean) => {
  let w = b.x - a.x, h = b.y - a.y
  if (shift) { const s = Math.max(Math.abs(w), Math.abs(h)); w = s * (Math.sign(w) || 1); h = s * (Math.sign(h) || 1) }
  return { left: a.x + w / 2, top: a.y + h / 2, w: Math.max(1, Math.abs(w)), h: Math.max(1, Math.abs(h)) }
}
const colors = (l: Look, unit: number) => ({
  stroke: l.color, strokeWidth: l.size! * unit, strokeUniform: true,
  fill: l.fill === 'solid' ? l.color : l.fill === 'tint' ? `${l.color}40` : 'transparent',
})
const style: Look = { color: '#e5482d', size: 5, fill: 'none' }

export const rect: Tool = {
  id: 'rect', label: 'Box', icon: Square, key: 'r', group: 'draw', style,
  hint: 'Drag to draw a box. Hold Shift for a square.',
  start: p => new Rect({ left: p.x, top: p.y, width: 1, height: 1 }),
  drag: (o, a, b, shift) => { const { left, top, w, h } = area(a, b, shift); o.set({ left, top, width: w, height: h }) },
  paint: (o, l, unit) => o.set({ ...colors(l, unit), rx: 4 * unit, ry: 4 * unit } as any),
  bake: (o, sx, sy) => o.set({ width: o.width * sx, height: o.height * sy }),
}
export const ellipse: Tool = {
  id: 'ellipse', label: 'Circle', icon: Circle, key: 'o', group: 'draw', style,
  hint: 'Drag to draw an oval. Hold Shift for a circle.',
  start: p => new Ellipse({ left: p.x, top: p.y, rx: 1, ry: 1 }),
  drag: (o, a, b, shift) => { const { left, top, w, h } = area(a, b, shift); o.set({ left, top, rx: w / 2, ry: h / 2 } as any) },
  paint: (o, l, unit) => o.set(colors(l, unit)),
  bake: (o, sx, sy) => { const e = o as Ellipse; e.set({ rx: e.rx * sx, ry: e.ry * sy }) },
}
