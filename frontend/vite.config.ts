import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'node:path'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const isDesktop = mode === 'desktop' || process.env.VITE_DESKTOP === '1'
  return {
    base: isDesktop ? './' : '/v2/',
    plugins: [react(), tailwindcss()],
    build: {
      outDir: isDesktop ? '../desktop/dist-renderer' : '../v2',
      emptyOutDir: true,
    },
    server: {
      proxy: {
        '/api': {
          target: 'https://kevs.my.id',
          changeOrigin: true,
          secure: true,
        },
      },
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
      },
    },
  }
})
