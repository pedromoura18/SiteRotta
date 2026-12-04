import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type Plugin } from 'vite'

const ALLOWED_PATH_PREFIXES = [
  'printers',
  'customers',
  'contracts',
  'supplies',
  'alerts',
  'invoices',
  'support-tickets',
  'stock',
]

function printwayyLocalProxy(apiKey: string): Plugin {
  return {
    name: 'printwayy-local-proxy',
    configureServer(server) {
      server.middlewares.use('/api/printwayy', async (req, res) => {
        if (req.method === 'OPTIONS') {
          res.statusCode = 204
          res.end()
          return
        }

        if (!apiKey) {
          res.statusCode = 500
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify({ error: 'PRINTWAYY_API_KEY ausente no arquivo .env local.' }))
          return
        }

        try {
          const parsed = new URL(req.url || '/', 'http://localhost')
          const targetPath = (parsed.searchParams.get('path') || '').replace(/^\/+/, '')
          const firstSegment = targetPath.split('/')[0]

          if (!targetPath || targetPath.includes('..') || !ALLOWED_PATH_PREFIXES.includes(firstSegment)) {
            res.statusCode = 400
            res.setHeader('Content-Type', 'application/json')
            res.end(JSON.stringify({ error: 'Rota PrintWayy inválida.' }))
            return
          }

          const qs = new URLSearchParams()
          parsed.searchParams.forEach((val, key) => {
            if (key !== 'path') qs.append(key, val)
          })

          const upstreamUrl = `https://api.printwayy.com/devices/v1/${targetPath}${qs.toString() ? `?${qs.toString()}` : ''}`
          const upstreamRes = await fetch(upstreamUrl, {
            method: 'GET',
            headers: {
              'printwayy-key': apiKey,
              Accept: 'application/json',
            },
          })

          const text = await upstreamRes.text()
          res.statusCode = upstreamRes.status
          res.setHeader('Content-Type', 'application/json; charset=utf-8')
          res.end(text)
        } catch (err) {
          res.statusCode = 502
          res.setHeader('Content-Type', 'application/json')
          res.end(
            JSON.stringify({
              error: 'Erro no proxy local PrintWayy',
              details: err instanceof Error ? err.message : 'Erro desconhecido',
            })
          )
        }
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // Carrega PRINTWAYY_API_KEY do .env SEM prefixo VITE_ (fica apenas no servidor, nunca vai para o bundle)
  const env = loadEnv(mode, process.cwd(), '')
  return {
    plugins: [react(), printwayyLocalProxy(env.PRINTWAYY_API_KEY || '')],
  }
})
