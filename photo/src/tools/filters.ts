import { Blend } from 'lucide-react'
import type { Tool } from '../core/types'
import { FiltersPanel } from '../ui/panels'

export const filters: Tool = {
  id: 'filters', label: 'Filters', icon: Blend, group: 'photo',
  hint: 'One-tap looks. Set the strength below.',
  Panel: FiltersPanel,
}
