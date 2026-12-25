/** Background music for the Focus tools. One player for the whole site, so it carries on between pages. */
import { useEffect } from 'react'
import { create } from 'zustand'
import { BASE } from './router'

/** To add a piece: put the file in public/music and list it here. */
export const PIECES = {
  'light-through-the-blinds': 'Light Through The Blinds',
  'paperbacks-and-puddles': 'Paperbacks and Puddles',
  'tea-and-old-paper': 'Tea and Old Paper',
  'turning-pages-at-midnight': 'Turning Pages at Midnight',
}
type Piece = keyof typeof PIECES
export type Choice = 'all' | 'rain' | Piece
const IDS = Object.keys(PIECES) as Piece[]

const KEY = 'tools:music'
const saved = (() => { try { return JSON.parse(localStorage.getItem(KEY) || '{}') } catch { return {} } })()
export const useMusic = create<{ on: boolean; choice: Choice; volume: number }>(() => ({
  on: saved.on ?? true, volume: saved.volume ?? 35, choice: saved.choice === 'rain' || saved.choice in PIECES ? saved.choice : 'all',
}))
useMusic.subscribe(s => { try { localStorage.setItem(KEY, JSON.stringify(s)) } catch { /* private mode */ } update() })

const wanted = new Set<string>()
/** A tool says when it is running; music plays while at least one is. */
export function wantMusic(who: string, yes: boolean) {
  if (wanted.has(who) === yes) return
  if (yes) wanted.add(who); else wanted.delete(who)
  update()
}
export function useMusicWhile(yes: boolean) {
  useEffect(() => { wantMusic('page', yes); return () => wantMusic('page', false) }, [yes])
}

/** What is really coming out of the speaker, for the page to show. */
export const useSound = create<{ now: string; blocked: boolean }>(() => ({ now: '', blocked: false }))
const report = (now: string, blocked = false) => { const s = useSound.getState(); if (s.now !== now || s.blocked !== blocked) useSound.setState({ now, blocked }) }

const player = new Audio()
player.preload = 'none'
let current: Piece | null = null, heart = 0, seen = -1, stuck = 0
function load(id: Piece, at = 0) {
  current = id; seen = -1; stuck = 0
  player.src = `${BASE}music/${id}.m4a`
  if (at) player.currentTime = at
  if ('mediaSession' in navigator) navigator.mediaSession.metadata = new MediaMetadata({ title: PIECES[id], artist: 'Focus music' })
}
const another = () => { const rest = IDS.filter(i => i !== current); return rest[Math.floor(Math.random() * rest.length)] }
player.onended = () => { load(another()); update() }
player.onplaying = () => report(current ? PIECES[current] : '')

/** Media keys and headphone buttons switch the music setting; any other interruption is undone by the heartbeat. */
if ('mediaSession' in navigator) {
  navigator.mediaSession.setActionHandler('pause', () => useMusic.setState({ on: false }))
  navigator.mediaSession.setActionHandler('play', () => useMusic.setState({ on: true }))
}

function update() {
  const { on, choice, volume } = useMusic.getState(), play = on && wanted.size > 0
  rain(play && choice === 'rain', volume)
  if (play && !heart) heart = window.setInterval(beat, 1000)
  if (!play) { clearInterval(heart); heart = 0; report('') }
  if (!play || choice === 'rain') return player.pause()
  if (choice === 'all' ? !current : current !== choice) load(choice === 'all' ? another() : choice)
  player.loop = choice !== 'all'
  player.volume = volume / 100
  start()
}
function start() {
  if (!player.paused) return
  // After a reload browsers refuse sound until the first click or key.
  player.play().catch(e => { if (e.name === 'NotAllowedError') report('', true) })
}
/** Every second while music should play: start it again if something stopped it. */
function beat() {
  if (useMusic.getState().choice === 'rain') {
    if (audio?.state === 'running') report('Soft rain')
    else { report('', true); void audio?.resume() }
    return
  }
  if (player.error) { load(current ?? another()); return start() }
  if (player.paused) return start()
  stuck = player.currentTime === seen ? stuck + 1 : 0
  seen = player.currentTime
  if (stuck >= 8) { load(current!, seen); start() }
}
for (const t of ['pointerup', 'keyup']) addEventListener(t, () => { if (heart) beat() })

let audio: AudioContext | null = null, gain: GainNode | null = null
/** Soft brown noise, made here, no file. */
function rain(on: boolean, volume: number) {
  if (on && !gain) {
    audio = new AudioContext()
    const b = audio.createBuffer(1, audio.sampleRate * 8, audio.sampleRate), d = b.getChannelData(0), fade = audio.sampleRate / 2
    let last = 0
    for (let i = 0; i < d.length; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.5 }
    // Blend the end into the start, so the loop has no click.
    for (let i = 0; i < fade; i++) { const j = d.length - fade + i, k = i / fade; d[j] = d[j] * (1 - k) + d[i] * k }
    const s = audio.createBufferSource()
    s.buffer = b; s.loop = true; s.loopStart = 0.5; s.loopEnd = 8
    gain = audio.createGain(); gain.gain.value = 0
    s.connect(gain).connect(audio.destination); s.start()
  }
  if (!audio || !gain) return
  if (on) void audio.resume()
  gain.gain.setTargetAtTime(on ? volume / 100 : 0, audio.currentTime, 0.3)
}
