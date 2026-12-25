import { useEffect, useState } from 'react'
import { DateInput } from '../date'
import { CopyButton, Input } from '../kit'

const pad = (n: number) => String(n).padStart(2, '0')
const local = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
/** Seconds, milliseconds, microseconds or a written date. */
function parse(s: string) {
  s = s.trim()
  if (!s) return null
  const n = Number(s), a = Math.abs(n)
  const d = isNaN(n) ? new Date(s) : new Date(a < 1e11 ? n * 1000 : a < 1e14 ? n : n / 1000)
  return isNaN(+d) ? null : d
}
function ago(d: Date) {
  const s = (+d - Date.now()) / 1000, f = new Intl.RelativeTimeFormat('en', { numeric: 'auto' })
  for (const [u, n] of [['year', 31557600], ['month', 2629800], ['day', 86400], ['hour', 3600], ['minute', 60]] as const) if (Math.abs(s) >= n) return f.format(Math.trunc(s / n), u)
  return f.format(Math.trunc(s), 'second')
}

export default function Timestamp() {
  const [text, setText] = useState(() => String(Math.floor(Date.now() / 1000))), [now, setNow] = useState(Date.now())
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t) }, [])
  const d = parse(text), zone = Intl.DateTimeFormat().resolvedOptions().timeZone, long = { dateStyle: 'full', timeStyle: 'medium' } as const
  const rows = d && [[`Your time (${zone})`, d.toLocaleString('en-GB', long)], ['UTC', d.toLocaleString('en-GB', { ...long, timeZone: 'UTC' })], ['Relative', ago(d)], ['Seconds', String(Math.floor(+d / 1000))], ['Milliseconds', String(+d)], ['ISO 8601', d.toISOString()]]
  return (
    <div className="stack" style={{ maxWidth: 760 }}>
      <div className="row"><span className="note">Now</span><b className="code" style={{ fontSize: 17 }}>{Math.floor(now / 1000)}</b><button className="btn" onClick={() => setText(String(Math.floor(Date.now() / 1000)))}>Use now</button></div>
      <div className="two">
        <Input label="Timestamp or date" className="code" value={text} spellCheck={false} onChange={e => setText(e.target.value)} />
        <DateInput label="Or pick a date" time value={d ? local(d) : ''} onChange={v => { const p = new Date(v); if (!isNaN(+p)) setText(String(Math.floor(+p / 1000))) }} />
      </div>
      {rows ? <div className="box"><table><tbody>{rows.map(([k, v]) => <tr key={k}><td className="note">{k}</td><td style={{ textAlign: 'left' }}>{v}</td><td><CopyButton text={v} /></td></tr>)}</tbody></table></div> : <p className="bad-text">Enter a Unix timestamp such as 1767225600, or a date such as 2026-01-01.</p>}
    </div>
  )
}
