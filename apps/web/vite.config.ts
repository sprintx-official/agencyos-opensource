import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

export default defineConfig(({ mode }) => {
  const envDirectory = path.resolve(__dirname, '../..')
  const env = loadEnv(mode, envDirectory, '')
  const proxyTarget = env.VITE_PROXY_TARGET
  const proxyOrigin = env.VITE_PROXY_ORIGIN

  const proxy = proxyTarget
    ? {
        '/api': {
          target: proxyTarget,
          changeOrigin: true,
          secure: true,
          ...(proxyOrigin ? { headers: { Origin: proxyOrigin } } : {}),
        },
        '/socket.io': {
          target: proxyTarget,
          changeOrigin: true,
          secure: true,
          ws: true,
          ...(proxyOrigin ? { headers: { Origin: proxyOrigin } } : {}),
        },
      }
    : undefined

  return {
    envDir: envDirectory,
    plugins: [react()],
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(__dirname, './src'),
      },
    },
    optimizeDeps: {
      include: ['@agencyos/types', '@agencyos/validation', 'socket.io-client'],
    },
    server: {
      port: 5173,
      ...(proxy ? { proxy } : {}),
    },
    preview: {
      port: 4173,
      host: '0.0.0.0',
      allowedHosts: env.VITE_ALLOWED_HOSTS?.split(',') ?? [],
    },
  }
})
