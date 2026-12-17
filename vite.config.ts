import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type Plugin } from 'vite'

/**
 * Monta exatamente os mesmos handlers serverless da Vercel (/api/auth e /api/printwayy)
 * no servidor local de desenvolvimento do Vite, mantendo segredos 100% fora do navegador.
 */
function rottaLocalApiPlugin(env: Record<string, string>): Plugin {
  const serverKeys = [
    'PRINTWAYY_API_KEY',
    'SUPABASE_SERVICE_ROLE_KEY',
    'AUTH_JWT_SECRET',
    'ADMIN_EMAIL',
    'ADMIN_PASSWORD_HASH',
    'ADMIN_PIN_HASH',
    'VITE_SUPABASE_URL',
    'VITE_SUPABASE_ANON_KEY',
    'VITE_EMAILJS_SERVICE_ID',
    'VITE_EMAILJS_TEMPLATE_ID',
    'VITE_EMAILJS_PUBLIC_KEY',
    'EMAILJS_PRIVATE_KEY',
  ]
  for (const k of serverKeys) {
    if (env[k]) {
      process.env[k] = env[k]
    }
  }

  return {
    name: 'rotta-local-api',
    configureServer(server) {
      server.middlewares.use('/api/auth', async (req, res) => {
        // @ts-expect-error ESM serverless handler without .d.ts
        const mod = await import('./api/auth.js')
        await mod.default(req, res)
      })
      server.middlewares.use('/api/printwayy', async (req, res) => {
        // @ts-expect-error ESM serverless handler without .d.ts
        const mod = await import('./api/printwayy.js')
        await mod.default(req, res)
      })
      server.middlewares.use('/api/portal-data', async (req, res) => {
        // @ts-expect-error ESM serverless handler without .d.ts
        const mod = await import('./api/portal-data.js')
        await mod.default(req, res)
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  return {
    plugins: [react(), rottaLocalApiPlugin(env)],
  }
})
