import type { Tool } from '../core/types'
import { adjust } from './adjust'
import { arrow, line } from './arrow'
import { crop } from './crop'
import { filters } from './filters'
import { image } from './image'
import { highlighter, pen } from './ink'
import { redact } from './redact'
import { resize } from './resize'
import { rotate } from './rotate'
import { select } from './select'
import { ellipse, rect } from './shapes'
import { step } from './step'
import { text } from './text'

/** Rail order. Add a new tool here and it shows up everywhere. */
export const TOOLS: Tool[] = [
  select, crop, rotate, resize, adjust, filters,
  arrow, line, rect, ellipse, pen, highlighter, text, step, redact, image,
]

export const toolById = (id: string) => TOOLS.find(t => t.id === id)
