import { Pause, Play, RotateCcw, SkipForward } from 'lucide-react'
import { Stage, useAwake, useKeys } from '../focus'
import { Range, Seg, Tick, toast } from '../kit'
import { PHASES, change, choose, clockText, history, reset, skip, toggle, usePomodoro, type Phase } from '../pomodoro'

export default function Pomodoro() {
  const { settings: s, state, left, done, task } = usePomodoro()
  const running = state.status === 'running', h = history(done), most = Math.max(4, ...h.week.map(d => d.count)), turn = 2 * Math.PI * 140
  useAwake(running)
  useKeys({ ' ': toggle, s: skip })
  const notify = async (on: boolean) => {
    if (on && !('Notification' in window)) return toast('This browser has no notifications', true)
    if (on && (await Notification.requestPermission()) !== 'granted') return toast('Notifications are blocked in your browser settings', true)
    change({ notify: on })
  }
  return (
    <div className="split">
      <div className="stack">
        <Stage label="Pomodoro timer" tools={<>
          <button className="btn main big" onClick={toggle}>{running ? <Pause size={19} /> : <Play size={19} />}{running ? 'Pause' : state.status === 'paused' ? 'Resume' : 'Start'}</button>
          <button className="btn big" onClick={skip}><SkipForward size={18} />Skip</button>
          <button className="btn big" disabled={state.status === 'ready'} onClick={reset}><RotateCcw size={18} />Reset</button>
        </>}>
          <div className="phases">{(Object.keys(PHASES) as Phase[]).map(p => <button key={p} aria-pressed={state.phase === p} disabled={running} onClick={() => choose(p)}>{PHASES[p]}</button>)}</div>
          <div className="ring" data-phase={state.phase}>
            <svg viewBox="0 0 300 300" aria-hidden="true"><circle cx="150" cy="150" r="140" /><circle cx="150" cy="150" r="140" className="on" strokeDasharray={turn} strokeDashoffset={turn * (1 - left / state.duration)} /></svg>
            <div><time role="timer">{clockText(left)}</time><span>{state.phase === 'focus' && task ? task : `Round ${Math.min(state.round + 1, s.longEvery)} of ${s.longEvery}`}</span></div>
          </div>
        </Stage>
        <p className="note">Space starts and pauses, S skips. The timer keeps going while you use other tools here.</p>
        <div className="box stack">
          <div className="row"><b>{h.today} {h.today === 1 ? 'round' : 'rounds'} today</b><span className="note push">{h.streak ? `${h.streak} day${h.streak > 1 ? 's' : ''} in a row` : 'Finish a round to start a streak'}</span></div>
          <div className="week">{h.week.map((d, i) => <div key={i}><b>{d.count || ''}</b><i style={{ height: `${(d.count / most) * 64 + 3}px` }} data-on={d.count > 0} /><span>{d.name}</span></div>)}</div>
        </div>
      </div>
      <div className="stack box">
        <label className="field"><span>What are you working on? (optional)</span><input value={task} maxLength={60} onChange={e => usePomodoro.setState({ task: e.target.value })} /></label>
        <Seg label="Preset" value={`${s.focus}/${s.short}/${s.long}`} options={[['25/5/15', '25 / 5'], ['50/10/20', '50 / 10'], ['90/20/30', '90 / 20']]} onChange={v => { const [focus, short, long] = v.split('/').map(Number); change({ focus, short, long }) }} />
        <Range label="Focus" value={s.focus} min={1} max={120} unit=" min" onChange={focus => change({ focus })} />
        <Range label="Short break" value={s.short} min={1} max={30} unit=" min" onChange={short => change({ short })} />
        <Range label="Long break" value={s.long} min={1} max={60} unit=" min" onChange={long => change({ long })} />
        <Range label="Long break after" value={s.longEvery} min={2} max={8} unit=" rounds" onChange={longEvery => change({ longEvery })} />
        {state.status !== 'ready' && <p className="note">New times apply from the next round.</p>}
        <Tick label="Start the next one by itself" checked={s.autoStart} onChange={autoStart => change({ autoStart })} />
        <Tick label="Chime at the end" checked={s.chime} onChange={v => change({ chime: v })} />
        <Tick label="Show a notification" checked={s.notify} onChange={notify} />
        <Tick label="Soft rain sound while focusing" checked={s.sound} onChange={sound => change({ sound })} />
        {s.sound && <Range label="Sound volume" value={s.volume} min={5} max={100} unit="%" onChange={volume => change({ volume })} />}
      </div>
    </div>
  )
}
