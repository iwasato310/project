import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],

  // 開発サーバーの設定
  server: {
    proxy: {
      // /api で始まるリクエストをFastAPIへ転送する
      '/api': {
        target: 'http://localhost:8000',

        // 転送先に合わせてリクエストのHostを変更
        changeOrigin: true,

        // /api/items → /items に変換 (/apiを削除)
        rewrite: (path) => path.replace(/^\/api/, ''),
      },
    },
  },

})
