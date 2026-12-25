import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// One entry per tool: photo-editor/index.html is served at /tools/photo-editor/.
const tools = ['photo-editor']

export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    chunkSizeWarningLimit: 900,
    rolldownOptions: { input: ['index.html', ...tools.map(t => `${t}/index.html`)] },
  },
})
