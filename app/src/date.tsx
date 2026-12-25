import flatpickr from 'flatpickr'
import 'flatpickr/dist/flatpickr.min.css'
import { CalendarDays } from 'lucide-react'
import { useEffect, useRef } from 'react'
import './date.css'

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']

/** Reads 26/12/2000, 26-12-2000, 26 Dec 2000, Dec 26 2000 and 2000-12-26, with an optional time. */
export function readDate(text: string): Date | undefined {
  const [, h, mi, s] = text.match(/(\d{1,2}):(\d\d)(?::(\d\d))?/) ?? []
  const p: string[] = text.replace(/\d{1,2}:.*$/, '').replace(/T/, ' ').toLowerCase().match(/\d+|[a-z]+/g) ?? []
  if (p.length < 3) return
  let [d, m, y] = p
  if (d.length === 4) [y, m, d] = p
  else if (/[a-z]/.test(d)) [m, d, y] = p
  const month = /[a-z]/.test(m) ? MONTHS.indexOf(m.slice(0, 3)) : +m - 1
  const out = new Date(+y, month, +d, +(h ?? 0), +(mi ?? 0), +(s ?? 0))
  // Reject dates that do not exist, such as 31 February.
  return y.length === 4 && out.getMonth() === month && out.getDate() === +d ? out : undefined
}

/** Calendar with month and year menus; typing a date works too. Values look like 2000-12-26 or 2000-12-26T09:30:00. */
export function DateInput({ label, value, time, max, onChange }: { label: string; value: string; time?: boolean; max?: 'today'; onChange(v: string): void }) {
  const ref = useRef<HTMLInputElement>(null), fp = useRef<flatpickr.Instance | null>(null), latest = useRef(onChange), good = useRef(value)
  latest.current = onChange
  good.current = value
  useEffect(() => {
    let years: HTMLSelectElement | undefined
    const sync = (f: flatpickr.Instance) => {
      if (!years) return
      const y = String(f.currentYear)
      if (![...years.options].some(o => o.value === y)) years.add(new Option(y, y))
      years.value = y
    }
    const f = flatpickr(ref.current!, {
      allowInput: true, disableMobile: true, enableTime: time, enableSeconds: time, time_24hr: true,
      dateFormat: time ? 'j M Y, H:i:S' : 'j F Y', maxDate: max ? new Date() : undefined, defaultDate: value ? readDate(value) : undefined,
      parseDate: s => readDate(s) as Date, errorHandler: () => { /* handled on blur */ },
      onReady: (_d, _s, f) => {
        const now = new Date().getFullYear()
        years = document.createElement('select')
        years.className = 'fp-years'
        years.setAttribute('aria-label', 'Year')
        for (let y = max ? now : now + 20; y >= 1900; y--) years.add(new Option(String(y), String(y)))
        years.onchange = () => f.changeYear(+years!.value)
        f.currentYearElement.parentElement!.replaceWith(years)
        sync(f)
      },
      onYearChange: (_d, _s, f) => sync(f), onMonthChange: (_d, _s, f) => sync(f), onOpen: (_d, _s, f) => sync(f),
      onChange: ([d], _s, f) => { sync(f); if (d) latest.current(f.formatDate(d, time ? 'Y-m-d\\TH:i:S' : 'Y-m-d')) },
    })
    fp.current = f
    return () => { f.destroy(); fp.current = null }
  // eslint-disable-next-line
  }, [time, max])
  useEffect(() => {
    const f = fp.current
    if (!f || document.activeElement === ref.current) return
    const d = value ? readDate(value) : undefined
    if (+(d ?? 0) !== +(f.selectedDates[0] ?? 0)) d ? f.setDate(d, false) : f.clear(false)
  }, [value])
  /** Use a typed date as soon as it is complete. */
  const typed = (text: string) => {
    const f = fp.current, d = readDate(text)
    if (f && d && !(max && +d > Date.now())) onChange(f.formatDate(d, time ? 'Y-m-d\\TH:i:S' : 'Y-m-d'))
  }
  /** Put back the last good date when the typed one makes no sense. */
  const settle = () => setTimeout(() => {
    const f = fp.current
    if (f && !f.isOpen && document.activeElement !== ref.current) f.setDate(good.current ? readDate(good.current)! : [], false)
  }, 50)
  return <label className="field"><span>{label}</span><span className="date-box"><input ref={ref} placeholder="26/12/2000" autoComplete="off" onInput={e => typed(e.currentTarget.value)} onBlur={settle} /><CalendarDays size={18} /></span></label>
}
