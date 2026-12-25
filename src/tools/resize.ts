import { Scaling } from 'lucide-react'
import type { Tool } from '../core/types'
import { ResizePanel } from '../ui/panels'

export const resize: Tool = {
  id: 'resize', label: 'Resize', icon: Scaling, group: 'photo',
  hint: 'Change the size in pixels.',
  Panel: ResizePanel,
}
