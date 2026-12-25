import { useEffect, useState } from 'react'
import { CopyButton, Field, Seg } from '../kit'

type Kind = 'base64' | 'url' | 'html' | 'jwt' | 'hash'
const toB64 = (s: string) => { let b = ''; for (const x of new TextEncoder().encode(s)) b += String.fromCharCode(x); return btoa(b) }
const fromB64 = (s: string) => new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(atob(s.replace(/\s/g, '').replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)))
const pretty = (s: string) => JSON.stringify(JSON.parse(s), null, 2)

async function convert(kind: Kind, decode: boolean, s: string): Promise<string> {
  if (kind === 'base64') return decode ? fromB64(s) : toB64(s)
  if (kind === 'url') return decode ? decodeURIComponent(s.replace(/\+/g, ' ')) : encodeURIComponent(s)
  if (kind === 'html') return decode ? new DOMParser().parseFromString(s.replace(/</g, '&lt;'), 'text/html').documentElement.textContent ?? '' : s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`.replace('&#38;', '&amp;').replace('&#60;', '&lt;').replace('&#62;', '&gt;').replace('&#34;', '&quot;'))
  if (kind === 'jwt') {
    const [h, p, sig] = s.trim().replace(/^Bearer\s+/i, '').split('.')
    if (!h || !p) throw new Error()
    const body = JSON.parse(fromB64(p)), when = (k: string, n: string) => (typeof body[k] === 'number' ? `${n}: ${new Date(body[k] * 1000).toLocaleString()}${k === 'exp' && body[k] * 1000 < Date.now() ? ' (expired)' : ''}\n` : '')
    return `Header\n${pretty(fromB64(h))}\n\nPayload\n${pretty(fromB64(p))}\n\n${when('iat', 'Issued')}${when('exp', 'Expires')}${sig ? 'The signature was not checked.' : 'There is no signature.'}`
  }
  const data = new TextEncoder().encode(s), out: string[] = []
  for (const a of ['SHA-256', 'SHA-1', 'SHA-512']) out.push(`${a}\n${[...new Uint8Array(await crypto.subtle.digest(a, data))].map(b => b.toString(16).padStart(2, '0')).join('')}`)
  return out.join('\n\n')
}
const BAD = { base64: 'This is not Base64 text.', url: 'This has a broken % code in it.', html: 'This could not be converted.', jwt: 'This is not a JWT. It should look like xxxxx.yyyyy.zzzzz', hash: 'This could not be hashed.' }

export default function Encoder() {
  const [kind, setKind] = useState<Kind>('base64'), [dir, setDir] = useState<'encode' | 'decode'>('encode'), [src, setSrc] = useState(''), [out, setOut] = useState(''), [bad, setBad] = useState('')
  const both = kind !== 'jwt' && kind !== 'hash'
  useEffect(() => {
    let stop = false
    if (!src) { setOut(''); setBad(''); return }
    convert(kind, dir === 'decode', src).then(o => { if (!stop) { setOut(o); setBad('') } }, () => { if (!stop) { setOut(''); setBad(BAD[kind]) } })
    return () => { stop = true }
  }, [kind, dir, src])
  return (
    <div className="stack">
      <div className="row">
        <Seg label="Type" value={kind} options={[['base64', 'Base64'], ['url', 'URL'], ['html', 'HTML'], ['jwt', 'JWT'], ['hash', 'SHA hash']]} onChange={setKind} />
        {both && <Seg label="Do" value={dir} options={[['encode', 'Encode'], ['decode', 'Decode']]} onChange={setDir} />}
      </div>
      <div className="two">
        <Field label={kind === 'jwt' ? 'Token' : 'Text'}><textarea className="code" autoFocus style={{ minHeight: 300 }} spellCheck={false} value={src} onChange={e => setSrc(e.target.value)} /></Field>
        <Field label="Result"><textarea className="code" style={{ minHeight: 300 }} readOnly value={out} /></Field>
      </div>
      {bad && <p className="bad-text">{bad}</p>}
      <div className="row"><CopyButton main text={out} />{both && <button className="btn" disabled={!out} onClick={() => { setSrc(out); setDir(dir === 'encode' ? 'decode' : 'encode') }}>Swap</button>}</div>
    </div>
  )
}
