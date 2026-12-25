import { cache } from 'fabric'
import { Type } from 'lucide-react'
import { editor } from '../core/editor'
import type { Tool } from '../core/types'
import { inkOn } from '../core/util'
import { Label } from '../objects'

/** Hind Siliguri follows each font so Bangla always has a proper face. */
export const FONTS = [
  { id: 'sans', label: 'Sans', css: "'Hind Siliguri', system-ui, sans-serif" },
  { id: 'serif', label: 'Serif', css: "Georgia, 'Hind Siliguri', serif" },
  { id: 'hand', label: 'Handwritten', css: "Caveat, 'Hind Siliguri', cursive" },
  { id: 'poster', label: 'Poster', css: "Anton, 'Hind Siliguri', sans-serif" },
  { id: 'mono', label: 'Mono', css: "'JetBrains Mono', 'Hind Siliguri', monospace" },
]

/** Canvas text does not wait for web fonts, so measure again once they arrive. */
function whenFontReady(o: Label) {
  const font = `${o.fontWeight} 20px ${o.fontFamily}`
  if (document.fonts.check(font, o.text)) return
  document.fonts.load(font, o.text).then(() => {
    cache.clearFontCache()
    o.initDimensions()
    o.setCoords()
    o.canvas?.requestRenderAll()
  }).catch(() => { /* offline: the fallback font stays */ })
}

export const text: Tool = {
  id: 'text', label: 'Text', icon: Type, key: 't', group: 'draw', cursor: 'text',
  hint: 'Click on the photo and type. Click outside when you are done.',
  style: { color: '#e5482d', fontSize: 40, font: 'sans', bold: true, textStyle: 'plain' },
  clickToPlace: true,
  keepUpright: true,
  start: p => {
    const o = new Label('', { left: p.x, top: p.y })
    o.on('changed', () => whenFontReady(o))
    // Keep the left edge where the user clicked while the text grows.
    o.set({ originX: 'left', left: p.x })
    return o
  },
  placed: o => {
    const t = o as Label
    editor.canvas.setActiveObject(t)
    t.enterEditing()
    t.hiddenTextarea?.focus()
  },
  paint: (o, l, unit) => {
    const t = o as Label
    const size = l.fontSize! * unit
    const font = FONTS.find(f => f.id === l.font) ?? FONTS[0]
    t.set({
      fontSize: size, fontFamily: font.css, fontWeight: l.bold ? 700 : 400, lineHeight: 1.15,
      fill: l.textStyle === 'label' ? inkOn(l.color!) : l.color,
      plate: l.textStyle === 'label' ? l.color : '',
      stroke: l.textStyle === 'outline' ? inkOn(l.color!) : null,
      strokeWidth: l.textStyle === 'outline' ? size * 0.14 : 0,
      strokeLineJoin: 'round', paintFirst: 'stroke',
    } as any)
    t.initDimensions()
    whenFontReady(t)
  },
  bake: () => { /* the editor folds the scale into fontSize */ },
}
