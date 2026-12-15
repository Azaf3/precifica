import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],
  // Caminhos relativos: funciona no GitHub Pages em qualquer subpasta (azaf3.github.io/precifica).
  base: './',
})
