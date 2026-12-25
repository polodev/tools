import { encode, type Format } from '../../photo-editor/src/core/files'
import { makeCanvas, resample } from '../../photo-editor/src/core/util'

export { encode, makeCanvas, resample }

export function limitSide(c: HTMLCanvasElement, max: number) {
  const k = max / Math.max(c.width, c.height)
  return k < 1 ? resample(c, c.width * k, c.height * k) : c
}

/** Best quality that stays under `kb`. Shrinks the picture only when quality alone is not enough. */
export async function encodeUnder(c: HTMLCanvasElement, format: Format, kb: number, keepSize = false): Promise<Blob> {
  const max = kb * 1024
  let cur = c
  for (;;) {
    const top = await encode(cur, format, 0.95)
    if (top.size <= max) return top
    let lo = 0.3, hi = 0.95, best: Blob | null = null
    for (let i = 0; i < 6; i++) {
      const q = (lo + hi) / 2, b = await encode(cur, format, q)
      if (b.size <= max) { best = b; lo = q } else hi = q
    }
    if (best) return best
    if (keepSize || Math.max(cur.width, cur.height) < 40) return encode(cur, format, 0.1)
    cur = resample(cur, cur.width * 0.8, cur.height * 0.8)
  }
}
