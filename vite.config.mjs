import { defineConfig } from 'vite'
export default defineConfig({
  base: './',
  build: {
    target: 'es2022',
    rollupOptions: {
      input: { widget: 'index.html', settings: 'settings.html' },
    },
  },
})
