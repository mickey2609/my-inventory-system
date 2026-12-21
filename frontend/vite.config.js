import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

const now = new Date();
const buildVersion = `v${now.getFullYear()}.${String(now.getMonth() + 1).padStart(2, '0')}.${String(now.getDate()).padStart(2, '0')}.${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}`;

export default defineConfig({
  plugins: [vue()],
  define: {
    __APP_VERSION__: JSON.stringify(buildVersion)
  },
  server: {
    port: 8878,
    host: '127.0.0.1',
    proxy: {
      // 👇 只有「一鍵上傳部署」走筆電本機 (Port 3000)
      '/api/dev/deploy': {
        target: 'http://127.0.0.1:3000',
        changeOrigin: true
      },
      // 👇 其他所有資料庫、登入與設定查詢，維持走原本的 8787
      '/api': {
        target: 'http://127.0.0.1:8787',
        changeOrigin: true
      }
    }
  }
})