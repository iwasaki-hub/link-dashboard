import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, loadEnv } from 'vite'
import { createMetadataHandler } from './server/metadata/handler.ts'
import { createLogoDomainHandler } from './server/metadata/logoDomain.ts'
import { validLogoKey } from './src/utils/logoDomain.ts'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  return {
  define: { __LOGO_DEV_PUBLISHABLE_KEY__: JSON.stringify(validLogoKey(env.LOGO_DEV_PUBLISHABLE_KEY) ? env.LOGO_DEV_PUBLISHABLE_KEY : '') },
  plugins: [react(), tailwindcss(), {
    name: 'local-url-metadata-api',
    configureServer(server) {
      const handler = createMetadataHandler({ config: { url: env.VITE_SUPABASE_URL ?? '', key: env.VITE_SUPABASE_PUBLISHABLE_KEY ?? '' } })
      server.middlewares.use('/api/url-metadata', (request, response) => { void handler(request, response) })
      const logoHandler = createLogoDomainHandler()
      server.middlewares.use('/api/logo-domain', (request, response) => { void logoHandler(request, response) })
    },
  }],
  server: {
    host: '0.0.0.0',
  },
  preview: {
    host: '0.0.0.0',
  },
  }
})
