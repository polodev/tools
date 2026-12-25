import { useState } from 'react'
import { CopyButton, Drop, IMAGES, Seg, UserError, decode, useBusy, useSaved, useUrl } from '../kit'
import { limitSide } from '../images'

export default function ImageToText() {
  const [lang, setLang] = useSaved<'ben+eng' | 'ben' | 'eng'>('ocr-lang', 'ben+eng')
  const [file, setFile] = useState<File | null>(null), [text, setText] = useState('')
  const [busy, run] = useBusy(), url = useUrl(file)
  const read = (f: File, l = lang) => run('Getting ready…', async say => {
    setFile(f); setText('')
    let c = await decode(f)
    c = limitSide(c, 3500)
    const { createWorker } = await import('tesseract.js')
    const w = await createWorker(l.split('+'), 1, { logger: m => say(m.status === 'recognizing text' ? `Reading… ${Math.round(m.progress * 100)}%` : 'Downloading language data…') })
      .catch(() => { throw new UserError('The language data could not be downloaded. Check your connection.') })
    try {
      const out = (await w.recognize(c)).data.text.trim()
      setText(out)
      if (!out) throw new UserError('No text was found. Try a sharper or closer photo.')
    } finally { await w.terminate() }
  }, 'The text could not be read')
  return (
    <div className="stack">
      <div className="row"><Seg label="Language in the image" value={lang} options={[['ben+eng', 'Bangla + English'], ['ben', 'Bangla'], ['eng', 'English']]} onChange={l => { setLang(l); if (file) read(file, l) }} /></div>
      {!file ? <Drop accept={IMAGES} label="Choose an image" onFiles={([f]) => read(f)} /> : (
        <div className="two">
          <div className="stack"><div className="preview"><img src={url || undefined} alt="Your image" /></div><Drop accept={IMAGES} small label="Another image" onFiles={([f]) => read(f)} /></div>
          <div className="stack">
            <textarea style={{ minHeight: 320 }} aria-label="Text found" value={text} placeholder={busy || 'Text appears here'} onChange={e => setText(e.target.value)} />
            <div className="row"><CopyButton main text={text} label="Copy text" />{busy && <span className="note" role="status">{busy}</span>}</div>
          </div>
        </div>
      )}
      <p className="note">Clear, straight, printed text works best. The first use downloads the language data; the image itself never leaves your device.</p>
    </div>
  )
}
