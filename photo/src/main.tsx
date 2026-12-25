import '@fontsource/anton/400.css'
import '@fontsource/caveat/400.css'
import '@fontsource/caveat/700.css'
import '@fontsource/hind-siliguri/400.css'
import '@fontsource/hind-siliguri/700.css'
import '@fontsource/jetbrains-mono/400.css'
import '@fontsource/jetbrains-mono/700.css'
import { createRoot } from 'react-dom/client'
import { App } from './ui/App'
import './ui/style.css'

createRoot(document.getElementById('root')!).render(<App />)

// Handy in the console while developing.
if (import.meta.env.DEV) import('./core/editor').then(m => Object.assign(window, { editor: m.editor }))
