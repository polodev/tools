import { RotateCw } from 'lucide-react'
import type { Tool } from '../core/types'
import { RotatePanel } from '../ui/panels'

export const rotate: Tool = {
  id: 'rotate', label: 'Rotate', icon: RotateCw, group: 'photo',
  hint: 'Turn, mirror or level the photo.',
  Panel: RotatePanel,
}
