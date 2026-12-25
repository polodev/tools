import { Crop } from 'lucide-react'
import { get, set } from '../core/store'
import type { Tool } from '../core/types'
import { CropPanel } from '../ui/panels'

export const crop: Tool = {
  id: 'crop', label: 'Crop', icon: Crop, key: 'c', group: 'photo',
  hint: 'Drag the corners, then press Enter.',
  Panel: CropPanel,
  enter: ed => {
    const full = { x: 0, y: 0, w: ed.width, h: ed.height }
    set({ crop: { box: full, aspect: null } })
    ed.canvas.discardActiveObject()
    ed.setPending({
      apply: () => { const c = get().crop; set({ crop: null }); if (c) ed.crop(c.box) },
      cancel: () => set({ crop: null }),
    })
  },
}
