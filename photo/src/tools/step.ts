import { ListOrdered } from 'lucide-react'
import type { Tool } from '../core/types'
import { Step } from '../objects'

export const step: Tool = {
  id: 'step', label: 'Steps', icon: ListOrdered, key: 'n', group: 'draw',
  hint: 'Click to drop 1, 2, 3… in order.',
  style: { color: '#e5482d', size: 22 },
  clickToPlace: true,
  keepUpright: true,
  start: (p, ed) => {
    const used = ed.canvas.getObjects().map(o => (o instanceof Step ? o.n : 0))
    return new Step({ left: p.x, top: p.y, n: Math.max(0, ...used) + 1, strokeWidth: 0 })
  },
  drag: (o, _from, to) => o.set({ left: to.x, top: to.y }),
  paint: (o, l, unit) => o.set({ fill: l.color, width: l.size! * 2 * unit, height: l.size! * 2 * unit }),
  bake: (o, sx, sy) => { o.look = { ...o.look, size: (o.look?.size ?? 22) * Math.sqrt(Math.abs(sx * sy)) }; o.set({ angle: 0 }) },
}
