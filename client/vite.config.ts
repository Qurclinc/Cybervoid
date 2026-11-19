import { fileURLToPath, URL } from 'node:url'
import { defineConfig, loadEnv, type ProxyOptions } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd())
  // Куда dev-сервер проксирует /api (HTTP и WebSocket). Так кука сессии остаётся same-origin
  const backendUrl = env.VITE_DEV_BACKEND_URL || 'http://localhost:8000'
  // Веб-эндпоинт Garage и его домен: бакет выбирается заголовком Host = <бакет><домен>
  const storageUrl = env.VITE_DEV_STORAGE_URL || 'http://localhost:3902'
  const webDomain = env.VITE_DEV_GARAGE_WEB_DOMAIN || '.web.garage.localhost'
  const buckets = (env.VITE_DEV_BUCKETS || 'cybervoid-avatars,cybervoid-attachments').split(',')

  // /media/<бакет>/<ключ> → Garage (так же, как nginx в Docker), ссылки на файлы относительные
  const media: Record<string, ProxyOptions> = Object.fromEntries(
    buckets.map((bucket) => [
      `/media/${bucket}/`,
      {
        target: storageUrl,
        rewrite: (path: string) => path.slice(`/media/${bucket}`.length),
        headers: { host: `${bucket}${webDomain}` },
      },
    ]),
  )

  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    server: {
      // 8080 входит в ALLOWED_ORIGINS бэкенда (CORS и проверка Origin у WebSocket)
      port: 8080,
      strictPort: true,
      // Доступ с других устройств в локальной сети: http://<IP-компьютера>:8080
      host: true,
      proxy: {
        '/api': {
          target: backendUrl,
          ws: true,
        },
        ...media,
      },
    },
  }
})
