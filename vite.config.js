import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],

  // Basis-Pfad, unter dem die fertige Website erreichbar ist. Muss mit "/" beginnen
  // und enden. Alle Medien werden über asset() (src/config/assets.js) relativ dazu geladen.
  //   '/'           – Website liegt im Wurzelverzeichnis einer Domain (Standard)
  //   '/mir-3d/'    – z.B. GitHub Pages: https://<name>.github.io/mir-3d/
  //   '/pfad/mir/'  – Unterordner auf einem Webserver
  // Pfade im Code (asset()) und in index.html (Favicon, Skripte) passt Vite automatisch an.
  base: '/',
})
