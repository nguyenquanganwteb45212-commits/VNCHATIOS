// c:\Users\admin\OneDrive\Desktop\APPCHAT\vite.config.js
// JavaScript / vite.config.js / Node ESM / Vite 6 + React + Enterprise API Proxy
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  esbuild: {
    drop: ['debugger'],
  },
  build: {
    sourcemap: false,
    minify: 'esbuild',
    target: 'es2020',
  },
  server: {
    host: true,
    port: 5173,
    watch: {
      ignored: ['**/ios/**', '**/android/**', '**/server/**', '**/store/**'],
    },
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:3001',
        changeOrigin: true,
      },
    },
  },
});
