import { ImagePlus } from 'lucide-react'
import type { Tool } from '../core/types'
import { ImagePanel } from '../ui/panels'

export const image: Tool = {
  id: 'image', label: 'Image', icon: ImagePlus, key: 'i', group: 'draw',
  hint: 'Place a logo or another picture on top.',
  style: { opacity: 100 },
  Panel: ImagePanel,
  paint: (o, l) => o.set({ opacity: l.opacity! / 100 }),
}
