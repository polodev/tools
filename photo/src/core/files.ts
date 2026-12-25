import { makeCanvas, resample } from './util'

const MAX_SIDE = 16384
const MAX_AREA = 64e6

export interface Loaded { canvas: HTMLCanvasElement; name: string; shrunk: boolean }

/** Decode any image the browser understands (EXIF rotation included) into a canvas. */
export async function loadImage(blob: Blob, name = 'photo'): Promise<Loaded> {
  const url = URL.createObjectURL(blob)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    const w = img.naturalWidth || 1000, h = img.naturalHeight || 1000
    const k = Math.min(1, MAX_SIDE / Math.max(w, h), Math.sqrt(MAX_AREA / (w * h)))
    const canvas = makeCanvas(w * k, h * k)
    const ctx = canvas.getContext('2d')!
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
    return { canvas, name: name.replace(/\.[^.]+$/, '') || 'photo', shrunk: k < 1 }
  } finally {
    URL.revokeObjectURL(url)
  }
}

export const imageFrom = (dt: DataTransfer | null): File | null =>
  [...(dt?.files ?? [])].find(f => f.type.startsWith('image/')) ?? null

export async function readClipboard(): Promise<Blob | null> {
  for (const item of await navigator.clipboard.read()) {
    const type = item.types.find(t => t.startsWith('image/'))
    if (type) return item.getType(type)
  }
  return null
}

export type Format = 'png' | 'jpg' | 'webp' | 'pdf'

const toBlob = (c: HTMLCanvasElement, type: string, q?: number) =>
  new Promise<Blob>((ok, no) => c.toBlob(b => (b ? ok(b) : no(new Error('The image is too large to export'))), type, q))

/** JPG has no transparency, so put white behind it. */
function flatten(c: HTMLCanvasElement) {
  const out = makeCanvas(c.width, c.height)
  const ctx = out.getContext('2d')!
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, out.width, out.height)
  ctx.drawImage(c, 0, 0)
  return out
}

export async function encode(c: HTMLCanvasElement, format: Format, quality: number): Promise<Blob> {
  if (format === 'png') return toBlob(c, 'image/png')
  if (format === 'jpg') return toBlob(flatten(c), 'image/jpeg', quality)
  if (format === 'pdf') return toPdf(c, quality)
  const b = await toBlob(c, 'image/webp', quality)
  if (b.type !== 'image/webp') throw new Error('This browser cannot save WebP. Try PNG or JPG.')
  return b
}

/** One page PDF wrapping a JPEG. */
async function toPdf(src: HTMLCanvasElement, quality: number) {
  // PDF pages may be at most 14400 points on a side.
  const jpg = new Uint8Array(await (await toBlob(flatten(src), 'image/jpeg', quality)).arrayBuffer())
  const k = Math.min(0.75, 14400 / Math.max(src.width, src.height))
  const w = +(src.width * k).toFixed(2), h = +(src.height * k).toFixed(2)
  const draw = `q ${w} 0 0 ${h} 0 0 cm /I Do Q`
  const parts: (string | Uint8Array)[] = []
  const offsets: number[] = []
  let size = 0
  const put = (p: string | Uint8Array) => { parts.push(p); size += p.length }
  const obj = (n: number, ...body: (string | Uint8Array)[]) => {
    offsets.push(size); put(`${n} 0 obj\n`); body.forEach(put); put('\nendobj\n')
  }
  put('%PDF-1.4\n')
  obj(1, '<</Type/Catalog/Pages 2 0 R>>')
  obj(2, '<</Type/Pages/Kids[3 0 R]/Count 1>>')
  obj(3, `<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${w} ${h}]/Resources<</XObject<</I 4 0 R>>>>/Contents 5 0 R>>`)
  obj(4, `<</Type/XObject/Subtype/Image/Width ${src.width}/Height ${src.height}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${jpg.length}>>\nstream\n`, jpg, '\nendstream')
  obj(5, `<</Length ${draw.length}>>\nstream\n${draw}\nendstream`)
  const xref = size
  put(`xref\n0 6\n0000000000 65535 f \n${offsets.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('')}`)
  put(`trailer\n<</Size 6/Root 1 0 R>>\nstartxref\n${xref}\n%%EOF`)
  return new Blob(parts as BlobPart[], { type: 'application/pdf' })
}

export function save(blob: Blob, filename: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 30_000)
}

export { resample }
