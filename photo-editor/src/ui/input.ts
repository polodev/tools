import { editor } from '../core/editor'
import { imageFrom, readClipboard } from '../core/files'
import { get, set, toast } from '../core/store'
import { TOOLS } from '../tools'

export const isMac = /Mac|iPhone|iPad/.test(navigator.userAgent)
export const mod = isMac ? '⌘' : 'Ctrl+'

export function pickFile(use: (f: File) => void) {
  const i = document.createElement('input')
  i.type = 'file'
  i.accept = 'image/*'
  i.onchange = () => { if (i.files?.[0]) use(i.files[0]) }
  i.click()
}

/** Open right away, or ask when that would replace the current photo. */
export function receive(blob: Blob, name = 'photo') {
  if (!get().open) return void editor.open(blob, name)
  dismiss()
  set({ incoming: { blob, name, url: URL.createObjectURL(blob) } })
}
export function dismiss() {
  const i = get().incoming
  if (i) { URL.revokeObjectURL(i.url); set({ incoming: null }) }
}

export async function pasteButton() {
  try {
    const b = await readClipboard()
    b ? receive(b) : toast('There is no image on the clipboard', true)
  } catch { toast(`Press ${mod}V to paste`, true) }
}

const inField = (t: EventTarget | null) => t instanceof HTMLElement && !!t.closest('input:not([type=range]):not([type=color]), textarea, select')

export function bindInput() {
  const ac = new AbortController(), opt = { signal: ac.signal }

  window.addEventListener('paste', e => {
    const f = imageFrom(e.clipboardData)
    if (f) { e.preventDefault(); editor.stopTyping(); receive(f, f.name === 'image.png' ? 'photo' : f.name) }
    else if (!inField(e.target) && !editor.typing) toast('There is no image on the clipboard', true)
  }, opt)

  window.addEventListener('dragover', e => { e.preventDefault(); document.body.classList.add('dropping') }, opt)
  window.addEventListener('dragleave', e => { if (!e.relatedTarget) document.body.classList.remove('dropping') }, opt)
  window.addEventListener('drop', e => {
    e.preventDefault()
    document.body.classList.remove('dropping')
    const f = imageFrom(e.dataTransfer)
    f ? receive(f, f.name) : toast('Drop an image file', true)
  }, opt)

  window.addEventListener('beforeunload', e => { if (editor.dirty) e.preventDefault() }, opt)
  window.addEventListener('keyup', e => { if (e.code === 'Space') editor.setSpace(false) }, opt)
  window.addEventListener('blur', () => editor.setSpace(false), opt)

  window.addEventListener('keydown', e => {
    const k = e.key.toLowerCase(), cmd = e.metaKey || e.ctrlKey
    const does = (f: () => unknown) => { e.preventDefault(); f() }
    if (get().incoming) {
      if (k === 'escape') does(dismiss)
      return
    }
    if (cmd && k === 'o') return does(() => pickFile(f => receive(f, f.name)))
    if (!get().open) return
    if (cmd && k === 's') return does(() => editor.download())
    if (inField(e.target) || editor.typing) return
    if (cmd) {
      if (k === 'z') return does(() => (e.shiftKey ? editor.redo() : editor.undo()))
      if (k === 'y') return does(() => editor.redo())
      if (k === 'c' && !e.shiftKey) return does(() => editor.copy())
      if (k === 'd') return does(() => editor.duplicate())
      if (k === '0') return does(() => editor.fit())
      if (k === '1') return does(() => editor.zoomTo(1))
      if (k === '=' || k === '+') return does(() => editor.zoomTo(get().zoom * 1.25))
      if (k === '-') return does(() => editor.zoomTo(get().zoom / 1.25))
      return
    }
    if (e.altKey) return
    const onButton = e.target instanceof HTMLElement && !!e.target.closest('button')
    if (e.code === 'Space' && !onButton) return does(() => editor.setSpace(true))
    if (k === 'enter' && !onButton && get().crop) return does(() => editor.setTool('select'))
    if (k === 'enter' && !onButton && editor.pending) return does(() => editor.applyPending())
    if (k === 'escape') return does(() => {
      if (editor.canvas.getActiveObject()) { editor.canvas.discardActiveObject(); editor.canvas.requestRenderAll() }
      else editor.cancelTool()
    })
    if (k === 'delete' || k === 'backspace') return does(() => editor.removeSelected())
    if (k.startsWith('arrow') && get().selected && !(e.target instanceof HTMLInputElement)) {
      const d = e.shiftKey ? 10 : 1
      return does(() => editor.nudge(k === 'arrowleft' ? -d : k === 'arrowright' ? d : 0, k === 'arrowup' ? -d : k === 'arrowdown' ? d : 0))
    }
    const tool = TOOLS.find(t => t.key === k)
    if (tool && !e.shiftKey) does(() => editor.setTool(tool.id))
  }, opt)

  return () => ac.abort()
}
