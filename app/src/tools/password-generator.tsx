import { RefreshCw } from 'lucide-react'
import { useEffect, useState } from 'react'
import { CopyButton, Range, Tick, useSaved } from '../kit'

const SETS = { lower: 'abcdefghijklmnopqrstuvwxyz', upper: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', digits: '0123456789', symbols: '!@#$%^&*()-_=+[]{}?' }
/** Unbiased random number below n. */
function below(n: number) {
  const b = new Uint32Array(1), limit = Math.floor(2 ** 32 / n) * n
  do crypto.getRandomValues(b); while (b[0] >= limit)
  return b[0] % n
}
function make(length: number, sets: string[]) {
  // One from each set so sites that demand it are happy, the rest from everything, then shuffle.
  const all = sets.join(''), out = sets.map(s => s[below(s.length)])
  while (out.length < length) out.push(all[below(all.length)])
  for (let i = out.length - 1; i > 0; i--) { const j = below(i + 1); [out[i], out[j]] = [out[j], out[i]] }
  return out.join('')
}

export default function PasswordGenerator() {
  const [o, setO] = useSaved('password', { length: 18, lower: true, upper: true, digits: true, symbols: true, clear: true })
  const [list, setList] = useState<string[]>([])
  const sets = (Object.keys(SETS) as (keyof typeof SETS)[]).filter(k => o[k]).map(k => (o.clear ? SETS[k].replace(/[Il1O0o]/g, '') : SETS[k]))
  const again = () => setList(sets.length ? Array.from({ length: 5 }, () => make(o.length, sets)) : [])
  // eslint-disable-next-line
  useEffect(again, [JSON.stringify(o)])
  const bits = Math.floor(o.length * Math.log2(sets.join('').length || 1))
  const tick = (k: keyof typeof SETS | 'clear', label: string) => <Tick label={label} checked={o[k]} onChange={v => setO({ ...o, [k]: v })} />
  return (
    <div className="split">
      <div className="stack">
        {!list.length && <p>Choose at least one kind of character.</p>}
        {list.map((p, i) => <div className="box row" key={i} style={{ flexWrap: 'nowrap', padding: '10px 10px 10px 16px' }}><span className="code" style={{ fontSize: 17, overflowWrap: 'anywhere', flex: 1 }}>{p}</span><CopyButton text={p} main={!i} /></div>)}
        <div className="row"><button className="btn" onClick={again}><RefreshCw size={16} />Make new ones</button><span className="note">{bits >= 100 ? 'Very strong' : bits >= 70 ? 'Strong' : bits >= 50 ? 'OK for minor accounts' : 'Weak, make it longer'}</span></div>
      </div>
      <div className="stack box">
        <Range label="Length" value={o.length} min={4} max={64} onChange={length => setO({ ...o, length })} />
        {tick('lower', 'Small letters')}{tick('upper', 'Capital letters')}{tick('digits', 'Numbers')}{tick('symbols', 'Symbols')}{tick('clear', 'Skip look-alikes (l, 1, O, 0)')}
      </div>
    </div>
  )
}
