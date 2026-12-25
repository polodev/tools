import type { FabricObject } from 'fabric'
import type { ComponentType } from 'react'
import type { Editor } from './editor'

export interface Pt { x: number; y: number }
export interface Box { x: number; y: number; w: number; h: number }

/** Every visual property an annotation can have. A tool uses the subset it lists in `style`. */
export interface Style {
  color: string
  size: number
  opacity: number
  fill: 'none' | 'tint' | 'solid'
  heads: 'end' | 'both' | 'none'
  font: string
  fontSize: number
  bold: boolean
  textStyle: 'plain' | 'label' | 'outline'
  redact: 'pixelate' | 'blur' | 'solid'
  strength: number
}
export type Look = Partial<Style>

/**
 * A tool is one entry in the left rail. Put it in its own file in src/tools
 * and add it to src/tools/index.ts; everything else picks it up from there.
 */
export interface Tool {
  id: string
  label: string
  hint: string
  icon: ComponentType<{ size?: number; strokeWidth?: number }>
  key?: string
  group: 'photo' | 'draw'
  cursor?: string
  hidden?: boolean

  /** Default look. Its keys decide which controls the side panel shows. */
  style?: Look
  /** Custom panel, shown instead of the style controls. */
  Panel?: ComponentType

  /** Called when the tool is picked / left. */
  enter?(ed: Editor): void
  leave?(ed: Editor): void

  /** Pointer down: return a new object. Use `drag` to shape it. */
  start?(at: Pt, ed: Editor): FabricObject | null
  drag?(obj: FabricObject, from: Pt, to: Pt, shift: boolean): void
  /** True when a plain click (no drag) is enough to place the object. */
  clickToPlace?: boolean
  placed?(obj: FabricObject, ed: Editor): void

  /** Push a look onto an object. `unit` converts look sizes into image pixels. */
  paint?(obj: FabricObject, look: Look, unit: number): void
  /** Fold the object's scale into its real dimensions, so strokes stay even. */
  bake?(obj: FabricObject, sx: number, sy: number): void
  /** Do not mirror the object's content when the photo is flipped. */
  keepUpright?: boolean
}

export interface Adjust {
  exposure: number; contrast: number; highlights: number; shadows: number
  saturation: number; warmth: number; tint: number
  sharpen: number; fade: number; vignette: number
  filter: string
  filterAmount: number
}
export const NEUTRAL: Adjust = {
  exposure: 0, contrast: 0, highlights: 0, shadows: 0, saturation: 0, warmth: 0,
  tint: 0, sharpen: 0, fade: 0, vignette: 0, filter: 'none', filterAmount: 100,
}
