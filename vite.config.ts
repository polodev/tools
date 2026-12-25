import react from '@vitejs/plugin-react'
import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { defineConfig, type Plugin } from 'vite'
import { ICONS } from './app/src/icons'
import { TOOLS, category } from './app/src/registry'

/** White symbol on the category color. */
function favicon(id: string) {
  const glyph = renderToStaticMarkup(createElement(ICONS[id], { size: 20, color: '#fff', strokeWidth: 2.2 }))
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="${category(toolById(id).category).color}"/><g transform="translate(6 6)">${glyph}</g></svg>`
}
const toolById = (id: string) => TOOLS.find(t => t.id === id)!
const shared = TOOLS.filter(t => !t.ownPage)
// pdf.js loads these on demand for unusual fonts and image formats.
const PDFJS = ['cmaps', 'standard_fonts', 'wasm']

/** Gives every tool in the registry its own URL, title and icon, all served by the one app. */
function toolPages(): Plugin {
  return {
    name: 'tool-pages',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const [path, query] = (req.url ?? '').split('?')
        const icon = path.match(/^\/([\w-]+)\/icon\.svg$/)
        if (icon && ICONS[icon[1]]) { res.setHeader('Content-Type', 'image/svg+xml'); return res.end(favicon(icon[1])) }
        const pdf = path.match(/^\/pdfjs\/([\w/.-]+)$/)
        if (pdf && !pdf[1].includes('..')) req.url = `/node_modules/pdfjs-dist/${pdf[1]}`
        if (shared.some(t => path === `/${t.id}/`)) req.url = '/index.html' + (query ? `?${query}` : '')
        next()
      })
    },
    closeBundle() {
      const home = readFileSync('dist/index.html', 'utf8')
      for (const t of TOOLS) {
        mkdirSync(`dist/${t.id}`, { recursive: true })
        writeFileSync(`dist/${t.id}/icon.svg`, favicon(t.id))
        if (t.ownPage) continue
        writeFileSync(`dist/${t.id}/index.html`, home
          .replace(/<title>.*?<\/title>/, `<title>${t.name.replace('&', '&amp;')} | Tools</title>`)
          .replace(/(name="description" content=")[^"]*/, `$1${t.about.replace(/&/g, '&amp;')}`)
          .replaceAll('="./', '="../').replace('../icon.svg', './icon.svg'))
      }
      for (const d of PDFJS) cpSync(`node_modules/pdfjs-dist/${d}`, `dist/pdfjs/${d}`, { recursive: true })
    },
  }
}

export default defineConfig({
  // Relative, so the site works under /tools/ and at the root of a custom domain alike.
  base: './',
  plugins: [react(), toolPages()],
  build: {
    chunkSizeWarningLimit: 1500,
    rolldownOptions: { input: ['index.html', 'photo-editor/index.html'] },
  },
})
