import { Grid2x2 } from 'lucide-react'
import type { Tool } from '../core/types'
import { Redact } from '../objects'
import { rect } from './shapes'

export const redact: Tool = {
  id: 'redact', label: 'Blur', icon: Grid2x2, key: 'b', group: 'draw',
  hint: 'Drag over anything private. For passwords or card numbers use Solid, which cannot be reversed.',
  style: { redact: 'pixelate', strength: 14 },
  start: p => new Redact({ left: p.x, top: p.y, width: 1, height: 1, strokeWidth: 0 }),
  drag: rect.drag,
  paint: (o, l, unit) => o.set({ mode: l.redact, cell: l.strength! * unit, fill: '#111111' } as any),
  bake: rect.bake,
}
