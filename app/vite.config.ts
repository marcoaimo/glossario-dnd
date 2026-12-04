import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// base relativa: l'app funziona da qualsiasi percorso (GitHub Pages, Vercel, cartella locale)
export default defineConfig({ plugins: [react()], base: './' })
