import type { FabricObject } from 'fabric'
import { Highlighter, Pencil } from 'lucide-react'
import type { Pt, Tool } from '../core/types'
import { Ink, snapAngle } from '../objects'

const raw = new WeakMap<FabricObject, Pt[]>()

const base: Pick<Tool, 'group' | 'start' | 'drag' | 'bake'> = {
  group: 'draw',
  start: p => { const o = new Ink(); raw.set(o, [p]); o.setPoints([p]); return o },
  drag: (o, from, to, shift) => {
    const pts = shift ? [from, snapAngle(from, to)] : [...raw.get(o)!, to]
    raw.set(o, pts)
    ;(o as Ink).setPoints(pts)
  },
  bake: o => (o as Ink).setPoints((o as Ink).points()),
}

export const pen: Tool = {
  ...base, id: 'pen', label: 'Pen', icon: Pencil, key: 'p', clickToPlace: true,
  hint: 'Draw freely. Hold Shift for a straight line.',
  style: { color: '#e5482d', size: 5 },
  paint: (o, l, unit) => o.set({ stroke: l.color, strokeWidth: l.size! * unit }),
}
export const highlighter: Tool = {
  ...base, id: 'highlighter', label: 'Highlight', icon: Highlighter, key: 'h',
  hint: 'Drag across text to highlight it. Hold Shift for a straight line.',
  style: { color: '#ffd60a', size: 26 },
  // Multiply keeps dark text readable under the colour.
  paint: (o, l, unit) => o.set({ stroke: l.color, strokeWidth: l.size! * unit, globalCompositeOperation: 'multiply' }),
}
