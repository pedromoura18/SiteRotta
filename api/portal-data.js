import { verifyJwt, extractBearerToken } from './_authUtils.js'

/**
 * =========================================================================
 * ROTTA TECNOLOGIA — GATEWAY AUTENTICADO DE DADOS DO PORTAL (/api/portal-data)
 * =========================================================================
 * Etapa 2 de Blindagem (Zero Acesso Anônimo ao Banco e Isolamento por Cliente):
 * - Exige JWT HS256 válido assinado pelo servidor em TODAS as requisições.
 * - Diretoria (role: 'admin'): acesso completo a todas as tabelas e PDFs.
 * - Cliente (role: 'client'): isolamento rígido por tenant (empresa_id extraído
 *   do JWT assinado — impossível ler ou alterar dados de outra empresa).
 * - PDFs de contratos: servidos via URL assinada temporária (5 min) a partir
 *   do bucket privado `contratos-pdfs`, validando titularidade no servidor.
 * =========================================================================
 */

function getServerEnv() {
  const supabaseUrl = process.env.VITE_SUPABASE_URL || 'https://hdfjmnkdumhfnfxdxfmo.supabase.co'
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || ''
  const jwtSecret = process.env.AUTH_JWT_SECRET || ''
  return { supabaseUrl, serviceKey, jwtSecret }
}

async function readJsonBody(req, maxBytes = 20 * 1024 * 1024) {
  if (req.body && typeof req.body === 'object') return req.body
  return new Promise((resolve) => {
    let raw = ''
    let aborted = false
    req.on('data', (chunk) => {
      raw += chunk
      if (raw.length > maxBytes) {
        aborted = true
        req.destroy()
      }
    })
    req.on('end', () => {
      if (aborted) return resolve({ __tooLarge: true })
      try {
        resolve(raw ? JSON.parse(raw) : {})
      } catch {
        resolve({})
      }
    })
    req.on('error', () => resolve({}))
  })
}

function sendJson(res, statusCode, payload) {
  res.statusCode = statusCode
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store, max-age=0')
  res.end(JSON.stringify(payload))
}

async function supaFetch(env, path, opts = {}) {
  const res = await fetch(`${env.supabaseUrl}/rest/v1/${path}`, {
    method: opts.method || 'GET',
    headers: {
      apikey: env.serviceKey,
      Authorization: `Bearer ${env.serviceKey}`,
      'Content-Type': 'application/json',
      ...(opts.headers || {}),
    },
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  })
  const text = await res.text()
  let data = null
  try {
    data = text ? JSON.parse(text) : null
  } catch {
    data = text
  }
  return { ok: res.ok, status: res.status, data, headers: res.headers }
}

function extractStoragePath(pdfUrlOrPath) {
  const raw = String(pdfUrlOrPath || '').trim()
  if (!raw) return ''
  // Formato novo privado: storage://contratos-pdfs/ctr-123/arquivo.pdf
  if (raw.startsWith('storage://contratos-pdfs/')) {
    return raw.slice('storage://contratos-pdfs/'.length).replace(/^\/+/, '')
  }
  // Formato legado público: https://.../storage/v1/object/public/contratos-pdfs/contratos/ctr-123/arquivo.pdf
  const pubMarker = '/storage/v1/object/public/contratos-pdfs/'
  const pubIdx = raw.indexOf(pubMarker)
  if (pubIdx !== -1) {
    return decodeURIComponent(raw.slice(pubIdx + pubMarker.length).split('?')[0]).replace(/^\/+/, '')
  }
  // Formato autenticado/sign: /storage/v1/object/sign/contratos-pdfs/...
  const signMarker = '/contratos-pdfs/'
  const signIdx = raw.indexOf(signMarker)
  if (signIdx !== -1) {
    return decodeURIComponent(raw.slice(signIdx + signMarker.length).split('?')[0]).replace(/^\/+/, '')
  }
  return raw.replace(/^\/+/, '')
}

function encodeStoragePath(path) {
  return path
    .split('/')
    .filter(Boolean)
    .map((seg) => encodeURIComponent(seg))
    .join('/')
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization')

  if (req.method === 'OPTIONS') {
    res.statusCode = 204
    res.end()
    return
  }

  if (req.method !== 'POST') {
    return sendJson(res, 405, { ok: false, error: 'Method not allowed' })
  }

  const env = getServerEnv()
  if (!env.jwtSecret || !env.serviceKey) {
    return sendJson(res, 500, {
      ok: false,
      error: 'Servidor de dados não configurado (AUTH_JWT_SECRET / SUPABASE_SERVICE_ROLE_KEY).',
    })
  }

  // ── PORTÃO DE AUTENTICAÇÃO JWT OBRIGATÓRIO ──
  const token = extractBearerToken(req)
  const verified = verifyJwt(token, env.jwtSecret)
  if (!verified.valid || !verified.payload) {
    return sendJson(res, 401, {
      ok: false,
      error: 'Acesso negado: sessão expirada ou não autenticada.',
    })
  }

  const role = verified.payload.role
  const isAdmin = role === 'admin'
  const tenantCompanyId = String(verified.payload.companyId || '').trim()

  if (!isAdmin && !tenantCompanyId) {
    return sendJson(res, 403, { ok: false, error: 'Contexto de empresa inválido na sessão.' })
  }

  const body = await readJsonBody(req)
  if (body?.__tooLarge) {
    return sendJson(res, 413, { ok: false, error: 'Arquivo muito grande (limite de 15 MB).' })
  }

  const action = String(body.action || '').trim()

  const eqTenantFilter = (col = 'empresa_id') =>
    isAdmin ? '' : `&${col}=eq.${encodeURIComponent(tenantCompanyId)}`

  const requireAdmin = () => {
    if (!isAdmin) {
      sendJson(res, 403, { ok: false, error: 'Permissão negada: ação restrita à Diretoria Master.' })
      return false
    }
    return true
  }

  try {
    // ── 1. HEALTH CHECK (ADMIN) ──
    if (action === 'health') {
      if (!requireAdmin()) return
      const r = await supaFetch(env, 'empresas?select=id', {
        headers: { Prefer: 'count=exact', Range: '0-0' },
      })
      if (!r.ok) {
        return sendJson(res, 200, {
          ok: false,
          message: typeof r.data === 'object' ? r.data?.message || 'Erro no Supabase' : 'Erro no Supabase',
        })
      }
      const contentRange = r.headers.get('content-range') || ''
      const total = Number(contentRange.split('/')[1]) || 0
      return sendJson(res, 200, {
        ok: true,
        companiesCount: total,
        message: `Supabase Blindado Online (${total} empresas na nuvem)`,
      })
    }

    // ── 2. CARGA COMPLETA EM 1 CHAMADA (ISOLADA POR TENANT) ──
    if (action === 'load_all') {
      const [
        companiesRes,
        contractsRes,
        equipmentsRes,
        ticketsRes,
        suppliesRes,
        invoicesRes,
        countersRes,
        alertsRes,
      ] = await Promise.all([
        supaFetch(
          env,
          `empresas?select=*&order=razao_social.asc${isAdmin ? '' : `&id=eq.${encodeURIComponent(tenantCompanyId)}`}`
        ),
        supaFetch(env, `contratos?select=*&order=cliente_nome.asc${eqTenantFilter('empresa_id')}`),
        supaFetch(
          env,
          `equipamentos?select=*,empresas(razao_social,nome_fantasia)&order=patrimonio.asc${eqTenantFilter('empresa_id')}`
        ),
        supaFetch(
          env,
          `chamados?select=*,empresas(razao_social),equipamentos(modelo,patrimonio,departamento)&order=created_at.desc${eqTenantFilter('empresa_id')}`
        ),
        supaFetch(
          env,
          `pedidos_suprimento?select=*,empresas(razao_social),equipamentos(modelo,patrimonio)&order=created_at.desc${eqTenantFilter('empresa_id')}`
        ),
        supaFetch(
          env,
          `faturas?select=*,empresas(razao_social)&order=created_at.desc${eqTenantFilter('empresa_id')}`
        ),
        supaFetch(
          env,
          `leituras_contadores?select=*,empresas(razao_social),equipamentos(modelo,patrimonio)&order=data_leitura.desc${eqTenantFilter('empresa_id')}`
        ),
        supaFetch(
          env,
          `alertas_telemetria?select=*&order=updated_at.desc&limit=100${eqTenantFilter('empresa_id')}`
        ),
      ])

      return sendJson(res, 200, {
        ok: true,
        role,
        companies: Array.isArray(companiesRes.data) ? companiesRes.data : [],
        contracts: Array.isArray(contractsRes.data) ? contractsRes.data : [],
        equipments: Array.isArray(equipmentsRes.data) ? equipmentsRes.data : [],
        tickets: Array.isArray(ticketsRes.data) ? ticketsRes.data : [],
        supplies: Array.isArray(suppliesRes.data) ? suppliesRes.data : [],
        invoices: Array.isArray(invoicesRes.data) ? invoicesRes.data : [],
        counters: Array.isArray(countersRes.data) ? countersRes.data : [],
        alerts: Array.isArray(alertsRes.data) ? alertsRes.data : [],
      })
    }

    // ── 3. LEITURAS INDIVIDUAIS (SEMPRE FILTRADAS POR TENANT PARA CLIENTES) ──
    if (action === 'get_companies') {
      const r = await supaFetch(
        env,
        `empresas?select=*&order=razao_social.asc${isAdmin ? '' : `&id=eq.${encodeURIComponent(tenantCompanyId)}`}`
      )
      return sendJson(res, 200, { ok: r.ok, data: Array.isArray(r.data) ? r.data : [] })
    }

    if (action === 'get_contracts') {
      const r = await supaFetch(
        env,
        `contratos?select=*&order=cliente_nome.asc${eqTenantFilter('empresa_id')}`
      )
      return sendJson(res, 200, { ok: r.ok, data: Array.isArray(r.data) ? r.data : [] })
    }

    if (action === 'get_equipments') {
      const r = await supaFetch(
        env,
        `equipamentos?select=*,empresas(razao_social,nome_fantasia)&order=patrimonio.asc${eqTenantFilter('empresa_id')}`
      )
      return sendJson(res, 200, { ok: r.ok, data: Array.isArray(r.data) ? r.data : [] })
    }

    if (action === 'get_tickets') {
      const r = await supaFetch(
        env,
        `chamados?select=*,empresas(razao_social),equipamentos(modelo,patrimonio,departamento)&order=created_at.desc${eqTenantFilter('empresa_id')}`
      )
      return sendJson(res, 200, { ok: r.ok, data: Array.isArray(r.data) ? r.data : [] })
    }

    if (action === 'get_supplies') {
      const r = await supaFetch(
        env,
        `pedidos_suprimento?select=*,empresas(razao_social),equipamentos(modelo,patrimonio)&order=created_at.desc${eqTenantFilter('empresa_id')}`
      )
      return sendJson(res, 200, { ok: r.ok, data: Array.isArray(r.data) ? r.data : [] })
    }

    if (action === 'get_invoices') {
      const r = await supaFetch(
        env,
        `faturas?select=*,empresas(razao_social)&order=created_at.desc${eqTenantFilter('empresa_id')}`
      )
      return sendJson(res, 200, { ok: r.ok, data: Array.isArray(r.data) ? r.data : [] })
    }

    if (action === 'get_counters') {
      const r = await supaFetch(
        env,
        `leituras_contadores?select=*,empresas(razao_social),equipamentos(modelo,patrimonio)&order=data_leitura.desc${eqTenantFilter('empresa_id')}`
      )
      return sendJson(res, 200, { ok: r.ok, data: Array.isArray(r.data) ? r.data : [] })
    }

    if (action === 'get_alerts') {
      const r = await supaFetch(
        env,
        `alertas_telemetria?select=*&order=updated_at.desc&limit=100${eqTenantFilter('empresa_id')}`
      )
      return sendJson(res, 200, { ok: r.ok, data: Array.isArray(r.data) ? r.data : [] })
    }

    // ── 4. GRAVAÇÕES RESTRITAS À DIRETORIA (ADMIN ONLY) ──
    if (action === 'save_companies') {
      if (!requireAdmin()) return
      const records = Array.isArray(body.records) ? body.records : []
      if (records.length === 0) return sendJson(res, 200, { ok: true })
      const r = await supaFetch(env, 'empresas?on_conflict=id', {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: records,
      })
      return sendJson(res, r.ok ? 200 : 500, {
        ok: r.ok,
        error: r.ok ? undefined : r.data?.message || JSON.stringify(r.data),
      })
    }

    if (action === 'save_contracts') {
      if (!requireAdmin()) return
      const records = Array.isArray(body.records) ? body.records : []
      if (records.length === 0) return sendJson(res, 200, { ok: true })
      const r = await supaFetch(env, 'contratos?on_conflict=id', {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: records,
      })
      return sendJson(res, r.ok ? 200 : 500, {
        ok: r.ok,
        error: r.ok ? undefined : r.data?.message || JSON.stringify(r.data),
      })
    }

    if (action === 'save_equipments') {
      if (!requireAdmin()) return
      const records = Array.isArray(body.records) ? body.records : []
      if (records.length === 0) return sendJson(res, 200, { ok: true })
      const r = await supaFetch(env, 'equipamentos?on_conflict=id', {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: records,
      })
      return sendJson(res, r.ok ? 200 : 500, {
        ok: r.ok,
        error: r.ok ? undefined : r.data?.message || JSON.stringify(r.data),
      })
    }

    if (action === 'save_invoices') {
      if (!requireAdmin()) return
      const records = Array.isArray(body.records) ? body.records : []
      if (records.length === 0) return sendJson(res, 200, { ok: true })
      const r = await supaFetch(env, 'faturas?on_conflict=id', {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: records,
      })
      return sendJson(res, r.ok ? 200 : 500, {
        ok: r.ok,
        error: r.ok ? undefined : r.data?.message || JSON.stringify(r.data),
      })
    }

    if (action === 'update_invoice_status') {
      if (!requireAdmin()) return
      const invoiceId = String(body.invoiceId || '').trim()
      if (!invoiceId) return sendJson(res, 400, { ok: false, error: 'invoiceId obrigatório.' })
      const r = await supaFetch(env, `faturas?id=eq.${encodeURIComponent(invoiceId)}`, {
        method: 'PATCH',
        body: {
          status: body.status,
          data_pagamento: body.paidAt || null,
          updated_at: new Date().toISOString(),
        },
      })
      return sendJson(res, r.ok ? 200 : 500, { ok: r.ok })
    }

    if (action === 'save_counters') {
      if (!requireAdmin()) return
      const records = Array.isArray(body.records) ? body.records : []
      if (records.length === 0) return sendJson(res, 200, { ok: true })
      const r = await supaFetch(env, 'leituras_contadores?on_conflict=id', {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: records,
      })
      return sendJson(res, r.ok ? 200 : 500, {
        ok: r.ok,
        error: r.ok ? undefined : r.data?.message || JSON.stringify(r.data),
      })
    }

    if (action === 'save_alerts') {
      if (!requireAdmin()) return
      const records = Array.isArray(body.records) ? body.records : []
      if (records.length === 0) return sendJson(res, 200, { ok: true })
      const r = await supaFetch(env, 'alertas_telemetria?on_conflict=id', {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: records,
      })
      return sendJson(res, r.ok ? 200 : 500, { ok: r.ok })
    }

    if (action === 'update_ticket_status') {
      if (!requireAdmin()) return
      const ticketId = String(body.ticketId || '').trim()
      if (!ticketId) return sendJson(res, 400, { ok: false, error: 'ticketId obrigatório.' })
      const payload = { status: body.status, updated_at: new Date().toISOString() }
      if (body.techNote !== undefined) payload.nota_tecnica = body.techNote
      const r = await supaFetch(env, `chamados?id=eq.${encodeURIComponent(ticketId)}`, {
        method: 'PATCH',
        body: payload,
      })
      return sendJson(res, r.ok ? 200 : 500, { ok: r.ok })
    }

    if (action === 'update_supply_status') {
      if (!requireAdmin()) return
      const orderId = String(body.orderId || '').trim()
      if (!orderId) return sendJson(res, 400, { ok: false, error: 'orderId obrigatório.' })
      const payload = { status: body.status, updated_at: new Date().toISOString() }
      if (body.trackingCode !== undefined) payload.codigo_rastreio = body.trackingCode
      const r = await supaFetch(env, `pedidos_suprimento?id=eq.${encodeURIComponent(orderId)}`, {
        method: 'PATCH',
        body: payload,
      })
      return sendJson(res, r.ok ? 200 : 500, { ok: r.ok })
    }

    // ── 5. GRAVAÇÕES PERMITIDAS PARA CLIENTE (COM TRAVA RÍGIDA NO PRÓPRIO TENANT) OU ADMIN ──
    if (action === 'update_company_email') {
      const targetId = isAdmin ? String(body.companyId || '').trim() : tenantCompanyId
      const email = String(body.email || '').trim().toLowerCase()
      if (!targetId || !email.includes('@')) {
        return sendJson(res, 400, { ok: false, error: 'Dados inválidos.' })
      }
      if (!isAdmin && body.companyId && body.companyId !== tenantCompanyId) {
        return sendJson(res, 403, { ok: false, error: 'Acesso negado a outra empresa.' })
      }
      const r = await supaFetch(env, `empresas?id=eq.${encodeURIComponent(targetId)}`, {
        method: 'PATCH',
        body: { email, updated_at: new Date().toISOString() },
      })
      return sendJson(res, r.ok ? 200 : 500, { ok: r.ok })
    }

    if (action === 'save_ticket') {
      const record = body.record && typeof body.record === 'object' ? { ...body.record } : null
      if (!record || !record.id) return sendJson(res, 400, { ok: false, error: 'Chamado inválido.' })
      // Cliente SEMPRE grava exclusivamente na sua própria empresa (impede spoofing de empresa_id)
      if (!isAdmin) {
        record.empresa_id = tenantCompanyId
      }
      const r = await supaFetch(env, 'chamados?on_conflict=id', {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: record,
      })
      return sendJson(res, r.ok ? 200 : 500, { ok: r.ok })
    }

    if (action === 'add_ticket_update') {
      const ticketId = String(body.ticketId || '').trim()
      const update = body.update
      if (!ticketId || !update) return sendJson(res, 400, { ok: false, error: 'Dados inválidos.' })

      const fetchRes = await supaFetch(
        env,
        `chamados?id=eq.${encodeURIComponent(ticketId)}&select=id,empresa_id,updates`
      )
      const row = Array.isArray(fetchRes.data) ? fetchRes.data[0] : null
      if (!row) return sendJson(res, 404, { ok: false, error: 'Chamado não encontrado.' })
      if (!isAdmin && row.empresa_id !== tenantCompanyId) {
        return sendJson(res, 403, { ok: false, error: 'Acesso negado ao chamado de outra empresa.' })
      }

      const currentUpdates = Array.isArray(row.updates) ? row.updates : []
      const patchRes = await supaFetch(env, `chamados?id=eq.${encodeURIComponent(ticketId)}`, {
        method: 'PATCH',
        body: { updates: [...currentUpdates, update], updated_at: new Date().toISOString() },
      })
      return sendJson(res, patchRes.ok ? 200 : 500, { ok: patchRes.ok })
    }

    if (action === 'save_supply_order') {
      const record = body.record && typeof body.record === 'object' ? { ...body.record } : null
      if (!record || !record.id) return sendJson(res, 400, { ok: false, error: 'Pedido inválido.' })
      if (!isAdmin) {
        record.empresa_id = tenantCompanyId
      }
      const r = await supaFetch(env, 'pedidos_suprimento?on_conflict=id', {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: record,
      })
      return sendJson(res, r.ok ? 200 : 500, { ok: r.ok })
    }

    // ── 6. STORAGE PRIVADO DE CONTRATOS PDF (UPLOAD ADMIN + URL ASSINADA TEMPORÁRIA) ──
    if (action === 'upload_contract_pdf') {
      if (!requireAdmin()) return
      const contractId = String(body.contractId || '').trim()
      const fileName = String(body.fileName || 'contrato.pdf').trim()
      const base64Data = String(body.base64Data || '').trim()

      if (!contractId || !base64Data) {
        return sendJson(res, 400, { ok: false, error: 'contractId e arquivo PDF são obrigatórios.' })
      }

      const safeName = fileName
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-zA-Z0-9._-]+/g, '_')
      const storagePath = `contratos/${contractId}/${safeName}`
      const cleanBase64 = base64Data.includes(',') ? base64Data.split(',')[1] : base64Data
      const fileBuffer = Buffer.from(cleanBase64, 'base64')

      const uploadRes = await fetch(
        `${env.supabaseUrl}/storage/v1/object/contratos-pdfs/${encodeStoragePath(storagePath)}`,
        {
          method: 'POST',
          headers: {
            apikey: env.serviceKey,
            Authorization: `Bearer ${env.serviceKey}`,
            'Content-Type': 'application/pdf',
            'x-upsert': 'true',
          },
          body: fileBuffer,
        }
      )

      if (!uploadRes.ok) {
        const errText = await uploadRes.text().catch(() => '')
        return sendJson(res, 500, { ok: false, error: `Falha no upload do PDF: ${errText.slice(0, 200)}` })
      }

      const storageRef = `storage://contratos-pdfs/${storagePath}`
      return sendJson(res, 200, {
        ok: true,
        url: storageRef,
        fileName,
      })
    }

    if (action === 'get_contract_pdf_url') {
      const contractId = String(body.contractId || '').trim()
      if (!contractId) return sendJson(res, 400, { ok: false, error: 'contractId obrigatório.' })

      const fetchRes = await supaFetch(
        env,
        `contratos?id=eq.${encodeURIComponent(contractId)}&select=id,empresa_id,pdf_anexo_url,pdf_anexo_nome`
      )
      const row = Array.isArray(fetchRes.data) ? fetchRes.data[0] : null
      if (!row || !row.pdf_anexo_url) {
        return sendJson(res, 404, { ok: false, error: 'PDF não encontrado para este contrato.' })
      }

      // Garante isolamento: cliente só pode baixar PDF do PRÓPRIO contrato
      if (!isAdmin && row.empresa_id !== tenantCompanyId) {
        return sendJson(res, 403, { ok: false, error: 'Acesso negado ao contrato de outra empresa.' })
      }

      const objectPath = extractStoragePath(row.pdf_anexo_url)
      if (!objectPath) {
        return sendJson(res, 404, { ok: false, error: 'Caminho do PDF inválido.' })
      }

      const signRes = await fetch(
        `${env.supabaseUrl}/storage/v1/object/sign/contratos-pdfs/${encodeStoragePath(objectPath)}`,
        {
          method: 'POST',
          headers: {
            apikey: env.serviceKey,
            Authorization: `Bearer ${env.serviceKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ expiresIn: 300 }), // Link temporário válido por 5 minutos
        }
      )

      const signJson = await signRes.json().catch(() => null)
      if (!signRes.ok || !signJson?.signedURL) {
        return sendJson(res, 500, {
          ok: false,
          error: signJson?.message || 'Não foi possível gerar link seguro temporário para o PDF.',
        })
      }

      const fullSignedUrl = signJson.signedURL.startsWith('http')
        ? signJson.signedURL
        : `${env.supabaseUrl}/storage/v1${signJson.signedURL}`

      return sendJson(res, 200, {
        ok: true,
        signedUrl: fullSignedUrl,
        fileName: row.pdf_anexo_nome || 'contrato.pdf',
      })
    }

    // ── 7. ESTOQUE DE TONERS, PEÇAS E MOVIMENTAÇÕES (ADMIN ONLY) ──
    if (action === 'get_inventory') {
      if (!requireAdmin()) return
      const [itemsRes, movsRes] = await Promise.all([
        supaFetch(env, 'estoque_itens?select=*&order=nome.asc'),
        supaFetch(env, 'estoque_movimentacoes?select=*&order=created_at.desc&limit=150'),
      ])
      if (!itemsRes.ok) {
        return sendJson(res, 200, {
          ok: false,
          tableMissing: itemsRes.status === 404,
          items: [],
          movements: [],
        })
      }
      return sendJson(res, 200, {
        ok: true,
        items: Array.isArray(itemsRes.data) ? itemsRes.data : [],
        movements: Array.isArray(movsRes.data) ? movsRes.data : [],
      })
    }

    if (action === 'save_inventory_item') {
      if (!requireAdmin()) return
      const record = body.record && typeof body.record === 'object' ? body.record : null
      if (!record || !record.id || !record.nome) {
        return sendJson(res, 400, { ok: false, error: 'Item de estoque inválido.' })
      }
      const r = await supaFetch(env, 'estoque_itens?on_conflict=id', {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: record,
      })
      return sendJson(res, r.ok ? 200 : 500, {
        ok: r.ok,
        error: r.ok ? undefined : r.data?.message || 'Erro ao salvar item de estoque.',
      })
    }

    if (action === 'delete_inventory_item') {
      if (!requireAdmin()) return
      const itemId = String(body.itemId || '').trim()
      if (!itemId) return sendJson(res, 400, { ok: false, error: 'itemId obrigatório.' })
      const r = await supaFetch(env, `estoque_itens?id=eq.${encodeURIComponent(itemId)}`, {
        method: 'DELETE',
      })
      return sendJson(res, r.ok ? 200 : 500, { ok: r.ok })
    }

    if (action === 'record_inventory_movement') {
      if (!requireAdmin()) return
      const itemRecord = body.itemRecord && typeof body.itemRecord === 'object' ? body.itemRecord : null
      const movementRecord =
        body.movementRecord && typeof body.movementRecord === 'object' ? body.movementRecord : null
      if (!itemRecord || !movementRecord) {
        return sendJson(res, 400, { ok: false, error: 'Dados de movimentação inválidos.' })
      }
      const [itemRes, movRes] = await Promise.all([
        supaFetch(env, 'estoque_itens?on_conflict=id', {
          method: 'POST',
          headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
          body: itemRecord,
        }),
        supaFetch(env, 'estoque_movimentacoes?on_conflict=id', {
          method: 'POST',
          headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
          body: movementRecord,
        }),
      ])
      return sendJson(res, itemRes.ok && movRes.ok ? 200 : 500, {
        ok: Boolean(itemRes.ok && movRes.ok),
      })
    }

    // ── 8. ORÇAMENTOS / PROPOSTAS COMERCIAIS (ADMIN ONLY) ──
    if (action === 'get_quotes') {
      if (!requireAdmin()) return
      const r = await supaFetch(env, 'orcamentos?select=*&order=created_at.desc&limit=200')
      if (!r.ok) {
        return sendJson(res, 200, { ok: false, tableMissing: r.status === 404, data: [] })
      }
      return sendJson(res, 200, { ok: true, data: Array.isArray(r.data) ? r.data : [] })
    }

    if (action === 'save_quote') {
      if (!requireAdmin()) return
      const record = body.record && typeof body.record === 'object' ? body.record : null
      if (!record || !record.id || !record.cliente_nome) {
        return sendJson(res, 400, { ok: false, error: 'Orçamento inválido.' })
      }
      const r = await supaFetch(env, 'orcamentos?on_conflict=id', {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: record,
      })
      return sendJson(res, r.ok ? 200 : 500, { ok: r.ok })
    }

    if (action === 'delete_quote') {
      if (!requireAdmin()) return
      const quoteId = String(body.quoteId || '').trim()
      if (!quoteId) return sendJson(res, 400, { ok: false, error: 'quoteId obrigatório.' })
      const r = await supaFetch(env, `orcamentos?id=eq.${encodeURIComponent(quoteId)}`, {
        method: 'DELETE',
      })
      return sendJson(res, r.ok ? 200 : 500, { ok: r.ok })
    }

    // ── 9. CONTAS A PAGAR / DESPESAS FINANCEIRAS (ADMIN ONLY) ──
    if (action === 'get_expenses') {
      if (!requireAdmin()) return
      const r = await supaFetch(env, 'despesas?select=*&order=vencimento.desc&limit=300')
      if (!r.ok) {
        return sendJson(res, 200, { ok: false, tableMissing: r.status === 404, data: [] })
      }
      return sendJson(res, 200, { ok: true, data: Array.isArray(r.data) ? r.data : [] })
    }

    if (action === 'save_expense') {
      if (!requireAdmin()) return
      const record = body.record && typeof body.record === 'object' ? body.record : null
      if (!record || !record.id || !record.descricao) {
        return sendJson(res, 400, { ok: false, error: 'Despesa inválida.' })
      }
      const r = await supaFetch(env, 'despesas?on_conflict=id', {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: record,
      })
      return sendJson(res, r.ok ? 200 : 500, { ok: r.ok })
    }

    if (action === 'delete_expense') {
      if (!requireAdmin()) return
      const expenseId = String(body.expenseId || '').trim()
      if (!expenseId) return sendJson(res, 400, { ok: false, error: 'expenseId obrigatório.' })
      const r = await supaFetch(env, `despesas?id=eq.${encodeURIComponent(expenseId)}`, {
        method: 'DELETE',
      })
      return sendJson(res, r.ok ? 200 : 500, { ok: r.ok })
    }

    return sendJson(res, 400, { ok: false, error: `Ação desconhecida: ${action}` })
  } catch (err) {
    return sendJson(res, 500, {
      ok: false,
      error: err instanceof Error ? err.message : 'Erro interno no gateway de dados.',
    })
  }
}
