export function makeCanvas(w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = Math.max(1, Math.round(w))
  c.height = Math.max(1, Math.round(h))
  return c
}

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

/** Black or white, whichever reads better on `hex`. */
export function inkOn(hex: string) {
  const n = parseInt(hex.slice(1), 16)
  return 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255) > 150 ? '#111111' : '#ffffff'
}

/** Shrink in halves first: a single big downscale loses detail. */
export function resample(src: HTMLCanvasElement, w: number, h: number) {
  let cur = src
  while (cur.width / 2 > w && cur.height / 2 > h) {
    const half = makeCanvas(cur.width / 2, cur.height / 2)
    half.getContext('2d')!.drawImage(cur, 0, 0, half.width, half.height)
    cur = half
  }
  const out = makeCanvas(w, h)
  const ctx = out.getContext('2d')!
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(cur, 0, 0, out.width, out.height)
  return out
}
