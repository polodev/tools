import { ArrowLeftRight } from 'lucide-react'
import { bijoyToUnicode, unicodeToBijoy } from '@kovapdf/bijoy-unicode'
import { useMemo, useState } from 'react'
import { CopyButton, Field } from '../kit'

export default function BijoyUnicode() {
  const [toUni, setToUni] = useState(true), [text, setText] = useState('')
  const out = useMemo(() => (toUni ? bijoyToUnicode(text) : unicodeToBijoy(text)), [text, toUni])
  const from = toUni ? 'Bijoy' : 'Unicode', to = toUni ? 'Unicode' : 'Bijoy'
  return (
    <div className="stack">
      <div className="row"><button className="btn" onClick={() => { setText(out); setToUni(!toUni) }}><ArrowLeftRight size={17} />{from} to {to}</button><button className="btn" onClick={() => { setText(toUni ? 'Avgvi †mvbvi evsjv, Avwg †Zvgvq fv‡jvevwm|' : 'আমার সোনার বাংলা, আমি তোমায় ভালোবাসি।') }}>Try an example</button></div>
      <div className="two">
        <Field label={`${from} text`}><textarea style={{ minHeight: 300 }} autoFocus value={text} spellCheck={false} placeholder={toUni ? 'Paste text typed in Bijoy, for example Avgvi evsjv' : 'বাংলা লেখা এখানে দিন'} onChange={e => setText(e.target.value)} /></Field>
        <Field label={`${to} text`}><textarea style={{ minHeight: 300 }} readOnly value={out} /></Field>
      </div>
      <div className="row"><CopyButton main text={out} label={`Copy ${to}`} />{!toUni && <span className="note">In Word, choose the SutonnyMJ font after pasting.</span>}</div>
    </div>
  )
}
