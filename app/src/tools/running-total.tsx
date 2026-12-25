import { Eye, Pause, Play, RotateCcw } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { MusicBox, Stage, digits, latin, useAwake, useKeys } from '../focus'
import { Pick, Range, Seg, useSaved } from '../kit'
import { series } from '../math'
import { useMusicWhile } from '../music'

type Status = 'ready' | 'run' | 'ask' | 'done'

export default function RunningTotal() {
  const [o, setO] = useSaved('running-total', { digits: '1' as '1' | '2' | '3', count: '10', seconds: 2, bn: 'no' as 'no' | 'yes' })
  const [status, setStatus] = useState<Status>('ready'), [paused, setPaused] = useState(false), [list, setList] = useState<number[]>([]), [i, setI] = useState(0), [given, setGiven] = useState('')
  const askedAt = useRef(0), show = (v: string | number) => digits(v, o.bn === 'yes'), sum = list.reduce((a, b) => a + b, 0), on = status === 'run'

  const start = () => { setList(series(+o.digits, +o.count)); setI(0); setGiven(''); setPaused(false); setStatus('run') }
  const stop = () => { setStatus('ready'); setPaused(false) }
  const forward = () => { if (i + 1 < list.length) setI(i + 1); else { askedAt.current = performance.now(); setStatus('ask') } }
  // A press meant for Pause as the last number ended must not give the total away.
  const reveal = () => { if (performance.now() - askedAt.current > 600) setStatus('done') }
  const toggle = () => (on ? setPaused(!paused) : status === 'ask' ? reveal() : start())
  const act = useRef(forward)
  act.current = forward
  useEffect(() => {
    if (!on || paused) return
    const t = setTimeout(() => act.current(), o.seconds * 1000)
    return () => clearTimeout(t)
  // eslint-disable-next-line
  }, [on, i, paused, list])
  useEffect(() => { const hide = () => { if (document.hidden) setPaused(true) }; document.addEventListener('visibilitychange', hide); return () => document.removeEventListener('visibilitychange', hide) }, [])
  useAwake(on && !paused)
  useMusicWhile(on && !paused)
  useKeys({ ' ': toggle, arrowright: () => { if (on) forward() }, escape: () => { if (on && !document.fullscreenElement) stop() } })

  const set = (p: Partial<typeof o>) => { if (status !== 'ready') stop(); setO({ ...o, ...p }) }
  let run = 0
  return (
    <div className="split">
      <Stage label="Running total" tools={<>
        <button className="btn main big" onClick={toggle}>{status === 'ask' ? <Eye size={19} /> : on && !paused ? <Pause size={19} /> : <Play size={19} />}{status === 'ready' ? 'Start' : status === 'ask' ? 'Show total' : status === 'done' ? 'Go again' : paused ? 'Resume' : 'Pause'}</button>
        {on && <button className="btn big" onClick={stop}><RotateCcw size={18} />Stop</button>}
      </>}>
        {on && <div className="bar"><i style={{ width: `${((i + 1) / list.length) * 100}%` }} /><span>{show(i + 1)} of {show(list.length)}</span></div>}
        {status === 'ready' && <p className="stage-text">Add each number to the last total in your head. The answer comes at the end.</p>}
        {on && <div className="sum" key={i} style={{ '--n': 5 } as React.CSSProperties}>{show(list[i])}</div>}
        {status === 'ask' && <><p className="stage-text">What is the total?</p><form onSubmit={e => { e.preventDefault(); reveal() }}><input className="answer" autoFocus inputMode="numeric" autoComplete="off" aria-label="Your total" value={show(given)} onChange={e => setGiven(latin(e.target.value).slice(0, 9))} /></form></>}
        {status === 'done' && <div className="end">
          <div className="sum" style={{ '--n': 7 } as React.CSSProperties}>{show(sum)}</div>
          {given && <p className={+given === sum ? 'good' : 'bad-text'}>{+given === sum ? 'You got it right' : `You said ${show(given)}, off by ${show(Math.abs(+given - sum))}`}</p>}
          <table><thead><tr><th>Number</th><th style={{ textAlign: 'right' }}>Total</th></tr></thead><tbody>{list.map((v, k) => <tr key={k}><td>{k ? '+ ' : ''}{show(v)}</td><td>{show(run += v)}</td></tr>)}</tbody></table>
        </div>}
      </Stage>
      <div className="stack box">
        <Seg label="Digits in each number" value={o.digits} options={[['1', '1'], ['2', '2'], ['3', '3']]} onChange={d => set({ digits: d })} />
        <Pick label="How many numbers" value={o.count} options={['5', '10', '15', '20', '30', '50'].map(v => [v, v] as const)} onChange={count => set({ count })} />
        <Range label="Time for each number" value={o.seconds} min={1} max={15} unit=" sec" onChange={seconds => setO({ ...o, seconds })} />
        <Seg label="Digits style" value={o.bn} options={[['no', '123'], ['yes', '১২৩']]} onChange={bn => setO({ ...o, bn })} />
        <MusicBox when="while it runs" playing={on && !paused} />
        <p className="note">Space pauses, → shows the next number.</p>
      </div>
    </div>
  )
}
