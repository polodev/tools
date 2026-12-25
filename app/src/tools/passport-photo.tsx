import { Download, Printer } from 'lucide-react'
import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { encode, encodeUnder, makeCanvas } from '../images'
import { Drop, IMAGES, Input, Pick, Range, bytes, decode, fail, save, useBusy } from '../kit'
import { pdfBlob } from '../pdf'

/** Print sizes are in mm at 300 dpi. Online forms ask for exact pixels. */
const SIZES = {
  bd: { name: 'Passport 45 × 55 mm', w: 45, h: 55 }, pp: { name: 'Passport 40 × 50 mm', w: 40, h: 50 }, eu: { name: 'Schengen, UK 35 × 45 mm', w: 35, h: 45 },
  us: { name: 'USA, India 2 × 2 in', w: 50.8, h: 50.8 }, stamp: { name: 'Stamp 20 × 25 mm', w: 20, h: 25 },
  job: { name: 'Job form photo 300 × 300 px', w: 300, h: 300, px: true }, sign: { name: 'Job form signature 300 × 80 px', w: 300, h: 80, px: true }, own: { name: 'Other size (mm)', w: 0, h: 0 },
} as const
type SizeId = keyof typeof SIZES
const PAPER = { '4r': { name: '4 × 6 in photo paper', w: 101.6, h: 152.4 }, a4: { name: 'A4', w: 210, h: 297 } }
const DPM = 300 / 25.4

export default function PassportPhoto() {
  const [img, setImg] = useState<HTMLCanvasElement | null>(null)
  const [id, setId] = useState<SizeId>('bd'), [own, setOwn] = useState({ w: 35, h: 45 })
  const [view, setView] = useState({ zoom: 1, x: 0.5, y: 0.45, turn: 0 })
  const [paper, setPaper] = useState<keyof typeof PAPER>('4r'), [kb, setKb] = useState('')
  const [busy, run] = useBusy()
  const ref = useRef<HTMLCanvasElement>(null)
  const s = SIZES[id], px = 'px' in s
  const mm = id === 'own' ? { w: Math.min(200, Math.max(10, own.w || 10)), h: Math.min(280, Math.max(10, own.h || 10)) } : { w: s.w, h: s.h }
  const W = Math.round(px ? s.w : mm.w * DPM), H = Math.round(px ? s.h : mm.h * DPM)

  /** Crop to a W × H canvas. The photo always covers the frame. */
  const draw = (w: number, h: number) => {
    const c = makeCanvas(w, h), x = c.getContext('2d')!
    x.fillStyle = '#fff'; x.fillRect(0, 0, w, h)
    const a = (view.turn * Math.PI) / 180, cos = Math.cos(a), sin = Math.abs(Math.sin(a))
    const k = Math.max((w * cos + h * sin) / img!.width, (w * sin + h * cos) / img!.height) * view.zoom
    const roomX = Math.max(0, img!.width * k - (w * cos + h * sin)), roomY = Math.max(0, img!.height * k - (w * sin + h * cos))
    x.imageSmoothingQuality = 'high'
    x.translate(w / 2, h / 2); x.rotate(a)
    x.drawImage(img!, -img!.width * k / 2 + (0.5 - view.x) * roomX, -img!.height * k / 2 + (0.5 - view.y) * roomY, img!.width * k, img!.height * k)
    return { c, roomX, roomY }
  }
  const PW = Math.min(420, 420 * (W / H)), shown = { w: Math.max(PW, 120), h: Math.max(PW, 120) * (H / W) }
  useEffect(() => {
    if (!img || !ref.current) return
    ref.current.width = shown.w * 2; ref.current.height = shown.h * 2
    ref.current.getContext('2d')!.drawImage(draw(shown.w * 2, shown.h * 2).c, 0, 0)
  })
  const drag = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!e.buttons) return
    const { roomX, roomY } = draw(shown.w, shown.h), k = e.currentTarget.clientWidth / shown.w, in01 = (v: number) => Math.min(1, Math.max(0, v))
    setView(v => ({ ...v, x: roomX ? in01(v.x - e.movementX / k / roomX) : v.x, y: roomY ? in01(v.y - e.movementY / k / roomY) : v.y }))
  }

  const P = PAPER[paper], gap = 2
  const plan = [[P.w, P.h], [P.h, P.w]].map(([w, h]) => ({ w, h, cols: Math.floor((w - 6 + gap) / (mm.w + gap)), rows: Math.floor((h - 6 + gap) / (mm.h + gap)) })).sort((a, b) => b.cols * b.rows - a.cols * a.rows)[0]
  const copies = plan.cols * plan.rows
  const sheet = () => run('Making the sheet…', async () => {
    const { PDFDocument, rgb } = await import('pdf-lib')
    const pt = 72 / 25.4, doc = await PDFDocument.create(), page = doc.addPage([plan.w * pt, plan.h * pt])
    const jpg = await doc.embedJpg(await (await encode(draw(W, H).c, 'jpg', 0.95)).arrayBuffer())
    const x0 = (plan.w - plan.cols * mm.w - (plan.cols - 1) * gap) / 2, y0 = (plan.h - plan.rows * mm.h - (plan.rows - 1) * gap) / 2
    for (let r = 0; r < plan.rows; r++) for (let c = 0; c < plan.cols; c++) {
      const box = { x: (x0 + c * (mm.w + gap)) * pt, y: (y0 + r * (mm.h + gap)) * pt, width: mm.w * pt, height: mm.h * pt }
      page.drawImage(jpg, box)
      page.drawRectangle({ ...box, borderWidth: 0.3, borderColor: rgb(0.7, 0.7, 0.7) })
    }
    save(pdfBlob(await doc.save()), 'passport-photos.pdf')
  })
  const one = () => run('Saving…', async () => {
    const c = draw(W, H).c
    const b = +kb > 0 ? await encodeUnder(c, 'jpg', +kb, true) : await encode(c, 'jpg', 0.95)
    save(b, id === 'sign' ? 'signature.jpg' : 'photo.jpg')
  })
  const [size, setSize] = useState('')
  useEffect(() => {
    if (!img) return
    const t = setTimeout(async () => { const c = draw(W, H).c, b = +kb > 0 ? await encodeUnder(c, 'jpg', +kb, true) : await encode(c, 'jpg', 0.95); setSize(bytes(b.size)) }, 400)
    return () => clearTimeout(t)
  // eslint-disable-next-line
  }, [img, view, kb, W, H])

  const load = async ([f]: File[]) => { try { setImg(await decode(f)); setView({ zoom: 1, x: 0.5, y: 0.45, turn: 0 }) } catch (e) { fail(e, 'That photo could not be opened') } }
  if (!img) return <Drop accept={IMAGES} label="Choose a photo" onFiles={load} />
  return (
    <div className="split">
      <div className="stack">
        <div className="preview"><canvas ref={ref} style={{ width: shown.w, cursor: 'grab', touchAction: 'none', boxShadow: '0 2px 12px #0003' }} onPointerDown={e => e.currentTarget.setPointerCapture(e.pointerId)} onPointerMove={drag} aria-label="Photo crop, drag to move" /></div>
        <p className="note">Drag the photo to center the face. {W} × {H} px{px ? '' : ' at 300 dpi'}.</p>
        <div className="two">
          <Range label="Zoom" value={view.zoom} min={1} max={5} step={0.05} unit="×" onChange={zoom => setView({ ...view, zoom })} />
          <Range label="Level" value={view.turn} min={-15} max={15} step={0.5} unit="°" onChange={turn => setView({ ...view, turn })} />
        </div>
      </div>
      <div className="stack box">
        <Pick label="Size" value={id} options={Object.entries(SIZES).map(([k, v]) => [k as SizeId, v.name] as const)} onChange={setId} />
        {id === 'own' && <div className="two"><Input label="Width" type="number" value={own.w || ''} onChange={e => setOwn({ ...own, w: +e.target.value })} /><Input label="Height" type="number" value={own.h || ''} onChange={e => setOwn({ ...own, h: +e.target.value })} /></div>}
        <p className="note">Rules change, so check the size your form asks for.</p>
        <Input label="Largest file size in KB (optional)" type="number" min={1} placeholder="No limit" value={kb} onChange={e => setKb(e.target.value)} />
        <button className="btn main" disabled={!!busy} onClick={one}><Download size={17} />Download photo{size && ` (${size})`}</button>
        {!px && <>
          <Pick label="Print sheet" value={paper} options={Object.entries(PAPER).map(([k, v]) => [k as keyof typeof PAPER, v.name] as const)} onChange={setPaper} />
          <button className="btn" disabled={!!busy || !copies} onClick={sheet}><Printer size={17} />{copies ? `Sheet with ${copies} copies (PDF)` : 'Too large for this paper'}</button>
          <p className="note">Print at 100% or “Actual size”.</p>
        </>}
        <Drop accept={IMAGES} small label="Use another photo" onFiles={load} />
      </div>
    </div>
  )
}
