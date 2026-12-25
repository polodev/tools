import type { PDFDocumentProxy } from 'pdfjs-dist'
import { ChevronLeft, ChevronRight, Download, Eraser, Plus, X } from 'lucide-react'
import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { limitSide, makeCanvas } from '../images'
import { Drop, IMAGES, PDF, Seg, Tick, decode, fail, save, stem, toast, useBusy } from '../kit'
import { editPdf, openPdf, pdfBlob, renderPage } from '../pdf'

interface Sign { url: string; ratio: number }
/** Position and width as fractions of the page as it is shown. */
interface Placed { id: number; page: number; x: number; y: number; w: number; sign: Sign }
let next = 1

/** Cut away empty space; optionally turn white paper transparent. */
function clean(src: HTMLCanvasElement, paper: boolean): Sign | null {
  const c = limitSide(src, 1600), ctx = c.getContext('2d')!, d = ctx.getImageData(0, 0, c.width, c.height), p = d.data
  let x0 = c.width, y0 = c.height, x1 = -1, y1 = -1
  for (let i = 0; i < p.length; i += 4) {
    if (paper) { const l = Math.min(p[i], p[i + 1], p[i + 2]); p[i + 3] = Math.round(p[i + 3] * Math.min(1, Math.max(0, (205 - l) / 70))) }
    if (p[i + 3] > 12) { const x = (i / 4) % c.width, y = Math.floor(i / 4 / c.width); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y) }
  }
  if (x1 < x0) return null
  const out = makeCanvas(x1 - x0 + 1, y1 - y0 + 1)
  out.getContext('2d')!.putImageData(d, -x0, -y0)
  return { url: out.toDataURL(), ratio: out.height / out.width }
}

export default function PdfSign() {
  const [file, setFile] = useState<File | null>(null), [pdf, setPdf] = useState<PDFDocumentProxy | null>(null)
  const [n, setN] = useState(1), [img, setImg] = useState(''), [sign, setSign] = useState<Sign | null>(null), [placed, setPlaced] = useState<Placed[]>([])
  const [busy, run] = useBusy()
  const open = ([f]: File[]) => run('Opening…', async () => { const p = await openPdf(f); setPdf(p); setFile(f); setN(1); setPlaced([]) })
  useEffect(() => {
    if (!pdf) return
    let stop = false
    renderPage(pdf, n, { width: 1400 }).then(({ canvas }) => { if (!stop) setImg(canvas.toDataURL('image/jpeg', 0.85)) }).catch(e => fail(e, 'This page could not be shown'))
    return () => { stop = true }
  }, [pdf, n])
  const place = (s = sign) => { if (s) setPlaced(l => [...l, { id: next++, page: n, x: 0.55, y: 0.75, w: 0.28, sign: s }]) }
  const change = (id: number, p: Partial<Placed>) => setPlaced(l => l.map(x => (x.id === id ? { ...x, ...p } : x)))
  const download = () => run('Saving…', async () => {
    const { degrees } = await import('pdf-lib')
    const doc = await editPdf(file!), pages = doc.getPages(), embedded = new Map<string, Awaited<ReturnType<typeof doc.embedPng>>>()
    for (const p of placed) {
      if (!embedded.has(p.sign.url)) embedded.set(p.sign.url, await doc.embedPng(p.sign.url))
      // pdf.js knows the page's rotation and crop, so let it map screen to paper.
      const v = (await pdf!.getPage(p.page)).getViewport({ scale: 1 })
      const w = p.w * v.width, h = w * p.sign.ratio
      const [x, y] = v.convertToPdfPoint(p.x * v.width, p.y * v.height + h)
      pages[p.page - 1].drawImage(embedded.get(p.sign.url)!, { x, y, width: w, height: h, rotate: degrees(v.rotation) })
    }
    save(pdfBlob(await doc.save()), `${stem(file!.name)}-signed.pdf`)
  })
  if (!pdf) return <><Drop accept={PDF} label="Choose the PDF to sign" onFiles={open} />{busy && <p className="note">{busy}</p>}</>
  return (
    <div className="split">
      <div className="stack">
        <div className="row">
          <button className="icon" disabled={n === 1} onClick={() => setN(n - 1)} aria-label="Previous page"><ChevronLeft size={18} /></button>
          Page {n} of {pdf.numPages}
          <button className="icon" disabled={n === pdf.numPages} onClick={() => setN(n + 1)} aria-label="Next page"><ChevronRight size={18} /></button>
        </div>
        <div className="paper">
          {img && <img src={img} alt={`Page ${n}`} />}
          {placed.filter(p => p.page === n).map(p => <Stamp key={p.id} p={p} change={c => change(p.id, c)} remove={() => setPlaced(l => l.filter(x => x.id !== p.id))} />)}
        </div>
      </div>
      <div className="stack box">
        <SignPad onSign={s => { setSign(s); place(s) }} />
        {sign && <button className="btn" onClick={() => place()}><Plus size={17} />Add it to this page again</button>}
        <button className="btn main" disabled={!placed.length || !!busy} onClick={download}><Download size={17} />{busy || 'Download signed PDF'}</button>
        <p className="note">This puts a picture of your signature on the page. It is not a certified digital signature.</p>
        <Drop accept={PDF} small label="Another PDF" onFiles={open} />
      </div>
    </div>
  )
}

function Stamp({ p, change, remove }: { p: Placed; change(c: Partial<Placed>): void; remove(): void }) {
  const from = useRef<{ x: number; y: number; p: Placed; size: boolean } | null>(null)
  const down = (e: PointerEvent, size: boolean) => { e.stopPropagation(); e.preventDefault(); (e.currentTarget as Element).setPointerCapture(e.pointerId); from.current = { x: e.clientX, y: e.clientY, p, size } }
  const move = (e: PointerEvent) => {
    const f = from.current
    if (!f) return
    const r = (e.currentTarget as Element).closest('.paper')!.getBoundingClientRect(), dx = (e.clientX - f.x) / r.width, dy = (e.clientY - f.y) / r.height
    if (f.size) change({ w: Math.min(1 - f.p.x, Math.max(0.05, f.p.w + dx)) })
    else change({ x: Math.min(1 - p.w, Math.max(0, f.p.x + dx)), y: Math.min(0.98, Math.max(0, f.p.y + dy)) })
  }
  const up = () => { from.current = null }
  return (
    <div className="stamp" style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%`, width: `${p.w * 100}%` }} onPointerDown={e => down(e, false)} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
      <img src={p.sign.url} alt="Your signature" draggable={false} />
      <button onPointerDown={e => e.stopPropagation()} onClick={remove} aria-label="Remove signature"><X size={14} /></button>
      <i onPointerDown={e => down(e, true)} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />
    </div>
  )
}

function SignPad({ onSign }: { onSign(s: Sign): void }) {
  const [how, setHow] = useState<'draw' | 'photo'>('draw'), [ink, setInk] = useState('#10239e'), [paper, setPaper] = useState(true), [used, setUsed] = useState(false)
  const ref = useRef<HTMLCanvasElement>(null), last = useRef<{ x: number; y: number } | null>(null)
  const at = (e: PointerEvent) => { const r = ref.current!.getBoundingClientRect(); return { x: ((e.clientX - r.left) / r.width) * 800, y: ((e.clientY - r.top) / r.height) * 400 } }
  const line = (e: PointerEvent) => {
    if (!last.current) return
    const p = at(e), c = ref.current!.getContext('2d')!, l = last.current
    c.strokeStyle = ink; c.lineWidth = 7; c.lineCap = 'round'
    c.beginPath(); c.moveTo(l.x, l.y); c.lineTo(p.x + 0.01, p.y); c.stroke()
    last.current = p; setUsed(true)
  }
  const clear = () => { ref.current?.getContext('2d')!.clearRect(0, 0, 800, 400); setUsed(false) }
  const done = (c: HTMLCanvasElement, white: boolean) => { const s = clean(c, white); s ? onSign(s) : toast('The signature is empty', true) }
  return (
    <>
      <Seg label="Your signature" value={how} options={[['draw', 'Draw'], ['photo', 'From photo']]} onChange={h => { setHow(h); setUsed(false) }} />
      {how === 'draw' ? <>
        <canvas ref={ref} className="pad" width={800} height={400} aria-label="Draw your signature here"
          onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); last.current = at(e); line(e) }} onPointerMove={line} onPointerUp={() => { last.current = null }} onPointerCancel={() => { last.current = null }} />
        <div className="row">
          {['#10239e', '#111111'].map(c => <button key={c} className="dot" style={{ background: c }} aria-label={c === '#111111' ? 'Black ink' : 'Blue ink'} aria-pressed={ink === c} onClick={() => setInk(c)} />)}
          <button className="btn" onClick={clear}><Eraser size={16} />Clear</button>
          <button className="btn main push" disabled={!used} onClick={() => done(ref.current!, false)}>Use</button>
        </div>
      </> : <>
        <Tick label="Remove the white paper" checked={paper} onChange={setPaper} />
        <Drop accept={IMAGES} small label="Choose signature photo" onFiles={async ([f]) => { try { done(await decode(f), paper) } catch (e) { fail(e, 'That image could not be opened') } }} />
      </>}
    </>
  )
}
