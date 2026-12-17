import { verifyJwt, extractBearerToken } from './_authUtils.js'

// Whitelist estrita de prefixos de rotas da API PrintWayy permitidos (prevenção contra SSRF)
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

function isAllowedPath(pathStr) {
  const clean = String(pathStr || '').replace(/^\/+/, '').trim()
  if (!clean || clean.includes('..') || clean.includes('://') || clean.includes('@')) {
    return false
  }
  const firstSegment = clean.split('/')[0]
  return ALLOWED_PATH_PREFIXES.includes(firstSegment)
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization')
  res.setHeader('Cache-Control', 'no-store, max-age=0')

  if (req.method === 'OPTIONS') {
    res.statusCode = 204
    res.end()
    return
  }

  if (req.method !== 'GET') {
    res.statusCode = 405
    res.setHeader('Content-Type', 'application/json')
    res.end(JSON.stringify({ error: 'Method not allowed' }))
    return
  }

  // Trava de segurança: exige JWT válido de Administrador (Douglas) assinado pelo servidor
  const jwtSecret = process.env.AUTH_JWT_SECRET
  if (jwtSecret) {
    const token = extractBearerToken(req)
    const verified = verifyJwt(token, jwtSecret)
    if (!verified.valid || verified.payload?.role !== 'admin') {
      res.statusCode = 401
      res.setHeader('Content-Type', 'application/json')
      res.end(
        JSON.stringify({
          error: 'Acesso negado: autenticação de Diretoria obrigatória para consultar telemetria PrintWayy.',
        })
      )
      return
    }
  }

  const apiKey = process.env.PRINTWAYY_API_KEY
  if (!apiKey) {
    res.statusCode = 500
    res.setHeader('Content-Type', 'application/json')
    res.end(
      JSON.stringify({
        error: 'PRINTWAYY_API_KEY não configurada nas variáveis de ambiente da Vercel.',
      })
    )
    return
  }

  try {
    const reqUrl = new URL(req.url || '/', 'http://localhost')
    const targetPath = (reqUrl.searchParams.get('path') || '').replace(/^\/+/, '')

    if (!isAllowedPath(targetPath)) {
      res.statusCode = 400
      res.setHeader('Content-Type', 'application/json')
      res.end(JSON.stringify({ error: 'Rota PrintWayy não permitida ou inválida.' }))
      return
    }

    const upstreamParams = new URLSearchParams()
    reqUrl.searchParams.forEach((val, key) => {
      if (key !== 'path') {
        upstreamParams.append(key, val)
      }
    })

    const queryString = upstreamParams.toString()
    const upstreamUrl = `https://api.printwayy.com/devices/v1/${targetPath}${queryString ? `?${queryString}` : ''}`

    const upstreamRes = await fetch(upstreamUrl, {
      method: 'GET',
      headers: {
        'printwayy-key': apiKey,
        Accept: 'application/json',
      },
    })

    const bodyText = await upstreamRes.text()
    res.statusCode = upstreamRes.status
    res.setHeader(
      'Content-Type',
      upstreamRes.headers.get('content-type') || 'application/json; charset=utf-8'
    )
    res.end(bodyText)
  } catch (err) {
    res.statusCode = 502
    res.setHeader('Content-Type', 'application/json')
    res.end(
      JSON.stringify({
        error: 'Falha ao comunicar com a API do PrintWayy.',
        details: err instanceof Error ? err.message : 'Erro desconhecido',
      })
    )
  }
}
