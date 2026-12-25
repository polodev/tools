import { Download } from 'lucide-react'
import QR from 'qrcode'
import { useEffect, useState } from 'react'
import { Field, Input, Seg, save } from '../kit'

type Kind = 'link' | 'wifi' | 'contact' | 'whatsapp'
const wifi = (s: string) => s.replace(/([\\;,":])/g, '\\$1'), card = (s: string) => s.replace(/([\\;,])/g, '\\$1').replace(/\n/g, '\\n')

export default function QrCode() {
  const [kind, setKind] = useState<Kind>('link'), [f, setF] = useState<Record<string, string>>({ text: 'https://' })
  const [dark, setDark] = useState('#000000'), [light, setLight] = useState('#ffffff'), [svg, setSvg] = useState(''), [error, setError] = useState('')
  const v = (k: string) => f[k] ?? '', field = (k: string, label: string, p = {}) => <Input label={label} value={v(k)} onChange={e => setF({ ...f, [k]: e.target.value })} {...p} />
  const phone = v('wa').replace(/\D/g, '').replace(/^0(?=1\d{9}$)/, '880')
  const data = {
    link: v('text').trim() === 'https://' ? '' : v('text').trim(),
    wifi: v('ssid') && `WIFI:T:${v('pass') ? 'WPA' : 'nopass'};S:${wifi(v('ssid'))};${v('pass') ? `P:${wifi(v('pass'))};` : ''};`,
    contact: v('name') && ['BEGIN:VCARD', 'VERSION:3.0', `N:${card(v('name'))};;;;`, `FN:${card(v('name'))}`, v('phone') && `TEL;TYPE=CELL:${v('phone')}`, v('email') && `EMAIL:${v('email')}`, v('org') && `ORG:${card(v('org'))}`, 'END:VCARD'].filter(Boolean).join('\r\n'),
    whatsapp: phone && `https://wa.me/${phone}${v('msg') ? `?text=${encodeURIComponent(v('msg'))}` : ''}`,
  }[kind]
  const opt = { errorCorrectionLevel: 'M' as const, margin: 2, color: { dark, light } }
  useEffect(() => {
    let stop = false
    if (!data) { setSvg(''); setError(''); return }
    QR.toString(data, { ...opt, type: 'svg' }).then(s => { if (!stop) { setSvg(s); setError('') } }, () => { if (!stop) { setSvg(''); setError('That is too long for a QR code. Shorten the text.') } })
    return () => { stop = true }
  // eslint-disable-next-line
  }, [data, dark, light])
  return (
    <div className="split">
      <div className="stack">
        <Seg label="What should it open?" value={kind} options={[['link', 'Link or text'], ['wifi', 'Wi-Fi'], ['contact', 'Contact'], ['whatsapp', 'WhatsApp']]} onChange={setKind} />
        {kind === 'link' && <Field label="Link or text"><textarea style={{ minHeight: 110 }} value={v('text')} onChange={e => setF({ ...f, text: e.target.value })} /></Field>}
        {kind === 'wifi' && <>{field('ssid', 'Network name')}{field('pass', 'Password (leave empty if none)', { autoComplete: 'off' })}</>}
        {kind === 'contact' && <>{field('name', 'Name')}{field('phone', 'Phone', { type: 'tel' })}{field('email', 'Email', { type: 'email' })}{field('org', 'Company')}</>}
        {kind === 'whatsapp' && <>{field('wa', 'WhatsApp number', { type: 'tel', placeholder: '01712 345678' })}{field('msg', 'First message (optional)')}</>}
        <div className="two"><Field label="Code color"><input type="color" value={dark} onChange={e => setDark(e.target.value)} /></Field><Field label="Background"><input type="color" value={light} onChange={e => setLight(e.target.value)} /></Field></div>
      </div>
      <div className="stack">
        <div className="preview qr">{svg ? <div dangerouslySetInnerHTML={{ __html: svg }} style={{ width: '100%' }} /> : <p className="note">{error || 'Fill in the form to see the code'}</p>}</div>
        <div className="row fill">
          <button className="btn main" disabled={!svg} onClick={async () => save(await (await fetch(await QR.toDataURL(data, { ...opt, width: 1200 }))).blob(), 'qr-code.png')}><Download size={17} />PNG</button>
          <button className="btn" disabled={!svg} onClick={() => save(new Blob([svg], { type: 'image/svg+xml' }), 'qr-code.svg')}><Download size={17} />SVG</button>
        </div>
        <p className="note">Test it with your phone before you print it. The code never expires.</p>
      </div>
    </div>
  )
}
