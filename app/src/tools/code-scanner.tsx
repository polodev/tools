import { Camera, ExternalLink, Square } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { prepareZXingModule, readBarcodes } from 'zxing-wasm/reader'
import wasm from 'zxing-wasm/reader/zxing_reader.wasm?url'
import { limitSide, makeCanvas } from '../images'
import { CopyButton, Drop, IMAGES, UserError, decode, toast, useBusy } from '../kit'

prepareZXingModule({ overrides: { locateFile: (path: string, prefix: string) => (path.endsWith('.wasm') ? wasm : prefix + path) } })
interface Hit { text: string; format: string }

async function read(c: HTMLCanvasElement): Promise<Hit[]> {
  const found = await readBarcodes(c.getContext('2d')!.getImageData(0, 0, c.width, c.height), { tryHarder: true, maxNumberOfSymbols: 10 })
  return found.filter(r => r.isValid && r.text).map(r => ({ text: r.text, format: String(r.format).replace('QRCode', 'QR code') }))
}

export default function CodeScanner() {
  const [hits, setHits] = useState<Hit[]>([]), [live, setLive] = useState(false), [busy, run] = useBusy()
  const video = useRef<HTMLVideoElement>(null)
  const file = ([f]: File[]) => run('Reading…', async () => {
    setLive(false); setHits([])
    const found = await read(limitSide(await decode(f), 2400))
    if (!found.length) throw new UserError('No code was found. Crop closer to the code and try again.')
    setHits(found)
  })
  useEffect(() => {
    if (!live) return
    let stop = false, stream: MediaStream | undefined
    void (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 } } })
        if (stop) return stream.getTracks().forEach(t => t.stop())
        const v = video.current!
        v.srcObject = stream
        await v.play()
        while (!stop) {
          if (v.videoWidth) {
            const c = makeCanvas(v.videoWidth, v.videoHeight)
            c.getContext('2d')!.drawImage(v, 0, 0)
            const found = await read(c)
            if (found.length && !stop) { setHits(found); navigator.vibrate?.(60); setLive(false); return }
          }
          await new Promise(r => setTimeout(r, 150))
        }
      } catch (e) { if (!stop) { console.warn(e); toast('The camera could not be opened. Allow camera access, or use an image.', true); setLive(false) } }
    })()
    return () => { stop = true; stream?.getTracks().forEach(t => t.stop()) }
  }, [live])
  return (
    <div className="stack" style={{ maxWidth: 680 }}>
      <div className="row"><button className="btn main" onClick={() => { setHits([]); setLive(!live) }}>{live ? <Square size={16} /> : <Camera size={17} />}{live ? 'Stop' : 'Scan with camera'}</button>{(live || hits.length > 0) && <Drop accept={IMAGES} small label="Use an image" onFiles={file} />}</div>
      {live && <video ref={video} playsInline muted style={{ width: '100%', borderRadius: 12, background: '#000' }} />}
      {!live && !hits.length && <Drop accept={IMAGES} label="Choose an image of a code" onFiles={file} />}
      {busy && <p className="note">{busy}</p>}
      {hits.map((h, i) => (
        <div className="box stack" key={i}><span className="note">{h.format}</span><p style={{ fontSize: 18, overflowWrap: 'anywhere', whiteSpace: 'pre-wrap' }}>{h.text}</p>
          <div className="row"><CopyButton main text={h.text} />{/^https?:\/\//i.test(h.text) && <a className="btn" href={h.text} target="_blank" rel="noreferrer noopener"><ExternalLink size={16} />Open link</a>}</div>
        </div>
      ))}
      {hits.some(h => /^https?:/i.test(h.text)) && <p className="note">Read the address before you open it. Anyone can print a QR code.</p>}
    </div>
  )
}
