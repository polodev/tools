import { useState } from 'react'
import { CopyButton, Input, useSaved } from '../kit'

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const parse = (s: string) => { const m = s.match(/^(\d{4})-(\d\d)-(\d\d)$/); return m ? { y: +m[1], m: +m[2], d: +m[3] } : null }
const monthDays = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate()
const day = (p: { y: number; m: number; d: number }) => Date.UTC(p.y, p.m - 1, p.d) / 864e5
const many = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`

export default function AgeCalculator() {
  const [born, setBorn] = useSaved('born', ''), [on, setOn] = useState(iso(new Date()))
  const a = parse(born), b = parse(on)
  let body = <p className="note">Enter a date of birth.</p>
  if (a && b) {
    const total = day(b) - day(a)
    if (total < 0) body = <p className="bad-text">The second date is before the date of birth.</p>
    else {
      let y = b.y - a.y, m = b.m - a.m, d = b.d - a.d
      if (d < 0) { m--; const pm = b.m === 1 ? 12 : b.m - 1, len = monthDays(b.m === 1 ? b.y - 1 : b.y, pm); d = b.d + Math.max(0, len - a.d) }
      if (m < 0) { y--; m += 12 }
      const bday = (year: number) => ({ y: year, m: a.m, d: Math.min(a.d, monthDays(year, a.m)) })
      const next = day(bday(b.y)) >= day(b) ? bday(b.y) : bday(b.y + 1), wait = day(next) - day(b)
      const text = `${many(y, 'year')}, ${many(m, 'month')}, ${many(d, 'day')}`
      const week = (p: typeof a, o: Intl.DateTimeFormatOptions) => new Date(day(p) * 864e5).toLocaleDateString('en-GB', { ...o, timeZone: 'UTC' })
      body = <div className="box stack">
        <div className="row"><b style={{ fontSize: 25, lineHeight: 1.3 }}>{text}</b><span className="push"><CopyButton text={text} /></span></div>
        <table><tbody>
          <tr><td>Born on a</td><td>{week(a, { weekday: 'long' })}</td></tr>
          <tr><td>Total months</td><td>{(y * 12 + m).toLocaleString()}</td></tr>
          <tr><td>Total weeks</td><td>{Math.floor(total / 7).toLocaleString()}</td></tr>
          <tr><td>Total days</td><td>{total.toLocaleString()}</td></tr>
          <tr><td>Next birthday</td><td>{wait ? `${week(next, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}, in ${many(wait, 'day')}` : 'Today'}</td></tr>
        </tbody></table>
      </div>
    }
  }
  return (
    <div className="stack" style={{ maxWidth: 640 }}>
      <div className="two"><Input label="Date of birth" type="date" value={born} onChange={e => setBorn(e.target.value)} /><Input label="Age on this date" type="date" value={on} onChange={e => setOn(e.target.value)} /></div>
      {body}
    </div>
  )
}
