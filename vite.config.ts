import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Relative base: works at /photo/ on GitHub Pages and on any other host.
export default defineConfig({ base: './', plugins: [react()], build: { chunkSizeWarningLimit: 900 } })
