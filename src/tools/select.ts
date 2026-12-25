import { MousePointer2 } from 'lucide-react'
import type { Tool } from '../core/types'

export const select: Tool = {
  id: 'select', label: 'Select', icon: MousePointer2, key: 'v', group: 'photo',
  hint: 'Click anything you added to move, resize or restyle it. Double-click text to edit it.',
}
