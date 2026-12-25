import { MoveUpRight, Slash } from 'lucide-react'
import type { Tool } from '../core/types'
import { Arrow, snapAngle } from '../objects'

const base: Omit<Tool, 'id' | 'label' | 'hint' | 'icon'> = {
  group: 'draw',
  start: p => { const o = new Arrow(); o.setEnds(p, p); return o },
  drag: (o, from, to, shift) => (o as Arrow).setEnds(from, shift ? snapAngle(from, to) : to),
  paint: (o, look, unit) => o.set({ stroke: look.color, strokeWidth: look.size! * unit, heads: look.heads ?? 'none' } as any),
  bake: o => (o as Arrow).setEnds(...(o as Arrow).ends()),
}

export const arrow: Tool = {
  ...base, id: 'arrow', label: 'Arrow', icon: MoveUpRight, key: 'a',
  hint: 'Drag towards the thing you want to point at. Hold Shift for straight angles.',
  style: { color: '#e5482d', size: 8, heads: 'end' },
}
export const line: Tool = {
  ...base, id: 'line', label: 'Line', icon: Slash, key: 'l',
  hint: 'Drag to draw a line. Hold Shift for straight angles.',
  style: { color: '#e5482d', size: 5 },
}
