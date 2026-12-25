import type { PDFNumber as Num, PDFRawStream as Raw } from 'pdf-lib'
import { Download } from 'lucide-react'
import { useState } from 'react'
import { encode, limitSide, makeCanvas } from '../images'
import { Drop, PDF, Seg, bytes, save, stem, useBusy } from '../kit'
import { editPdf, openPdf, pdfBlob, renderPage } from '../pdf'

type Level = 'light' | 'strong' | 'flat'

/** Re-saves the photos inside the PDF and leaves text and drawings alone. */
async function shrinkImages(file: File, side: number, quality: number, say: (s: string) => void) {
  const { PDFArray, PDFName, PDFNumber, PDFRawStream } = await import('pdf-lib')
  const doc = await editPdf(file), N = PDFName.of
  const all = doc.context.enumerateIndirectObjects().filter(([, o]) => o instanceof PDFRawStream && o.dict.lookup(N('Subtype')) === N('Image'))
  for (const [i, [ref, o]] of all.entries()) {
    say(`Image ${i + 1} of ${all.length}…`)
    const s = o as Raw
    let filter = s.dict.lookup(N('Filter'))
    if (filter instanceof PDFArray && filter.size() === 1) filter = filter.lookup(0)
    if (filter !== N('DCTDecode') || s.dict.has(N('Decode')) || s.dict.lookup(N('Mask')) instanceof PDFArray) continue
    // Browsers get print (CMYK) colors wrong, so leave those images as they are.
    const cs = s.dict.lookup(N('ColorSpace'))
    if (cs === N('DeviceCMYK')) continue
    if (cs instanceof PDFArray) {
      const icc = cs.lookup(1)
      if (cs.lookup(0) !== N('ICCBased') || !(icc instanceof PDFRawStream) || (icc.dict.lookup(N('N')) as Num)?.asNumber() === 4) continue
    }
    try {
      const bmp = await createImageBitmap(new Blob([s.contents as BlobPart], { type: 'image/jpeg' }), { imageOrientation: 'none' as ImageOrientation })
      let c = makeCanvas(bmp.width, bmp.height)
      c.getContext('2d')!.drawImage(bmp, 0, 0)
      c = limitSide(c, side)
      const out = new Uint8Array(await (await encode(c, 'jpg', quality)).arrayBuffer())
      if (out.length > s.contents.length * 0.95) continue
      const dict = s.dict.clone(doc.context)
      dict.set(N('Width'), PDFNumber.of(c.width)); dict.set(N('Height'), PDFNumber.of(c.height))
      dict.set(N('ColorSpace'), N('DeviceRGB')); dict.set(N('BitsPerComponent'), PDFNumber.of(8)); dict.set(N('Filter'), N('DCTDecode')); dict.delete(N('DecodeParms'))
      doc.context.assign(ref, PDFRawStream.of(dict, out))
    } catch (e) { console.warn('image left as is', e) }
  }
  return pdfBlob(await doc.save({ useObjectStreams: true }))
}

async function flatten(file: File, say: (s: string) => void) {
  const { PDFDocument } = await import('pdf-lib')
  const pdf = await openPdf(file), out = await PDFDocument.create()
  for (let n = 1; n <= pdf.numPages; n++) {
    say(`Page ${n} of ${pdf.numPages}…`)
    const { canvas, viewport, page } = await renderPage(pdf, n, { scale: 120 / 72 })
    const jpg = await out.embedJpg(await (await encode(canvas, 'jpg', 0.6)).arrayBuffer())
    const size: [number, number] = [viewport.width / viewport.scale, viewport.height / viewport.scale]
    out.addPage(size).drawImage(jpg, { x: 0, y: 0, width: size[0], height: size[1] })
    page.cleanup()
  }
  await pdf.loadingTask.destroy()
  return pdfBlob(await out.save())
}

export default function PdfCompress() {
  const [file, setFile] = useState<File | null>(null), [level, setLevel] = useState<Level>('light'), [out, setOut] = useState<Blob | null>(null)
  const [busy, run] = useBusy()
  const go = (f: File, l: Level) => run('Working…', async say => {
    setFile(f); setLevel(l); setOut(null)
    setOut(l === 'flat' ? await flatten(f, say) : await shrinkImages(f, l === 'light' ? 2000 : 1200, l === 'light' ? 0.75 : 0.5, say))
  })
  if (!file) return <Drop accept={PDF} label="Choose a PDF" onFiles={([f]) => go(f, level)} />
  const gain = out ? Math.round((1 - out.size / file.size) * 100) : 0
  return (
    <div className="stack box" style={{ maxWidth: 620 }}>
      <b>{file.name}</b>
      <Seg label="How much" value={level} options={[['light', 'Good quality'], ['strong', 'Smaller'], ['flat', 'Smallest']]} onChange={l => { if (!busy) go(file, l) }} />
      <p className="note">{level === 'flat' ? 'Turns each page into a picture. Text can no longer be selected or searched.' : 'Shrinks the photos inside. Text stays sharp and selectable.'}</p>
      {busy ? <p role="status">{busy}</p> : out && (gain > 0
        ? <p style={{ fontSize: 19 }}>{bytes(file.size)} → <b>{bytes(out.size)}</b> <span className="good">{gain}% smaller</span></p>
        : <p>This setting does not make the file smaller. {level !== 'flat' && 'It probably has few photos in it. Try Smallest.'}</p>)}
      <div className="row">
        <button className="btn main" disabled={!out || gain <= 0} onClick={() => save(out!, `${stem(file.name)}-small.pdf`)}><Download size={17} />Download</button>
        <Drop accept={PDF} small label="Another PDF" onFiles={([f]) => go(f, level)} />
      </div>
    </div>
  )
}
