import { SlidersHorizontal } from 'lucide-react'
import type { Tool } from '../core/types'
import { AdjustPanel } from '../ui/panels'

export const adjust: Tool = {
  id: 'adjust', label: 'Adjust', icon: SlidersHorizontal, group: 'photo',
  hint: 'Light and color. Double-click a slider to reset it.',
  Panel: AdjustPanel,
}
