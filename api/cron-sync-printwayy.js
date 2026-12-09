/**
 * =========================================================================
 * VERCEL CRON JOB — SINCRONIZAÇÃO AUTOMÁTICA PRINTWAYY -> SUPABASE
 * =========================================================================
 * Roda automaticamente no servidor da Vercel (mesmo com navegador fechado),
 * atualizando clientes, equipamentos, faturas e alertas no Supabase.
 * =========================================================================
 */

const SUPABASE_URL =
  process.env.VITE_SUPABASE_URL || 'https://hdfjmnkdumhfnfxdxfmo.supabase.co'
const SUPABASE_KEY =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.VITE_SUPABASE_ANON_KEY ||
  'sb_publishable_lGB4OLJvkJxlAwCYppB3Lg_YFizEPkY'

async function pwFetch(apiKey, path, params = {}) {
  const qs = new URLSearchParams(params)
  const url = `https://api.printwayy.com/devices/v1/${path}${qs.toString() ? `?${qs.toString()}` : ''}`
  const res = await fetch(url, {
    headers: { 'printwayy-key': apiKey, Accept: 'application/json' },
  })
  if (!res.ok) throw new Error(`PrintWayy ${path} -> HTTP ${res.status}`)
  return res.json()
}

async function pwFetchAll(apiKey, path, maxPages = 4, extra = {}) {
  const all = []
  for (let p = 0; p < maxPages; p++) {
    const res = await pwFetch(apiKey, path, { ...extra, top: '100', skip: String(p * 100) })
    const batch = Array.isArray(res?.data) ? res.data : []
    all.push(...batch)
    if (typeof res?.count === 'number' && all.length >= res.count) break
    if (batch.length < 100) break
  }
  return all
}

async function supabaseUpsert(table, rows, onConflict = 'id') {
  if (!rows || rows.length === 0) return { ok: true, count: 0 }
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}?on_conflict=${onConflict}`, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${SUPABASE_KEY}`,
      'Content-Type': 'application/json',
      Prefer: 'resolution=merge-duplicates,return=minimal',
    },
    body: JSON.stringify(rows),
  })
  if (!res.ok) {
    const txt = await res.text().catch(() => '')
    return { ok: false, error: `${table} (${res.status}): ${txt.slice(0, 200)}` }
  }
  return { ok: true, count: rows.length }
}

export default async function handler(req, res) {
  const apiKey = process.env.PRINTWAYY_API_KEY
  if (!apiKey) {
    res.statusCode = 500
    res.setHeader('Content-Type', 'application/json')
    res.end(JSON.stringify({ ok: false, error: 'PRINTWAYY_API_KEY não configurada.' }))
    return
  }

  // Opcional: valida CRON_SECRET se configurado na Vercel
  if (process.env.CRON_SECRET) {
    const authHeader = req.headers?.authorization || ''
    if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
      res.statusCode = 401
      res.setHeader('Content-Type', 'application/json')
      res.end(JSON.stringify({ ok: false, error: 'Unauthorized' }))
      return
    }
  }

  try {
    const [customers, printers, supplies, activeAlerts, invoices] = await Promise.all([
      pwFetchAll(apiKey, 'customers', 3),
      pwFetchAll(apiKey, 'printers', 5),
      pwFetchAll(apiKey, 'supplies', 5),
      pwFetchAll(apiKey, 'alerts', 2, { status: 'active' }),
      pwFetchAll(apiKey, 'invoices', 2),
    ])

    const nowIso = new Date().toISOString()

    // 1. Empresas: busca existentes no Supabase para NUNCA sobrescrever dados corrigidos manualmente
    const existingRes = await fetch(`${SUPABASE_URL}/rest/v1/empresas?select=id`, {
      headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` },
    })
    const existingList = existingRes.ok ? await existingRes.json() : []
    const existingIds = new Set(Array.isArray(existingList) ? existingList.map((e) => e.id) : [])

    // Insere apenas clientes novos descobertos no PrintWayy (sem inventar SEM-DOC)
    const newCustomers = customers.filter((c) => !existingIds.has(c.id))
    const companyRows = newCustomers.map((c) => {
      const loc = c.locations?.[0]
      const doc = (c.cnpj || loc?.cnpj || c.cpf || loc?.cpf || '').trim() || null
      return {
        id: c.id,
        razao_social: (loc?.businessName || c.name || 'Cliente Rotta').trim(),
        nome_fantasia: (c.name || '').trim(),
        cnpj_cpf: doc,
        cidade: loc?.address?.city || '',
        estado: loc?.address?.state || '',
        gerente_conta: 'Douglas Rotta',
        sla_horas: 48,
        origem_dados: 'printwayy',
        updated_at: nowIso,
      }
    })

    const compUpsert = await supabaseUpsert('empresas', companyRows)

    // 2. Equipamentos vinculados a empresas
    const supplyByPrinter = new Map()
    for (const s of supplies) {
      if (!s.printer?.id) continue
      const list = supplyByPrinter.get(s.printer.id) || []
      list.push(s)
      supplyByPrinter.set(s.printer.id, list)
    }

    const validCompIds = new Set(customers.map((c) => c.id))
    const eqRows = printers
      .filter((p) => p.customer?.id && validCompIds.has(p.customer.id) && p.status !== 'inDealer')
      .map((p, idx) => {
        const pSups = supplyByPrinter.get(p.id) || []
        const blackSup = pSups.find((s) => (s.color || '').toLowerCase() === 'black')
        const tonerBlack = typeof blackSup?.level?.percentageValue === 'number' && blackSup.level.percentageValue >= 0
          ? blackSup.level.percentageValue
          : -1
        return {
          id: p.id,
          empresa_id: p.customer.id,
          modelo: p.model || 'Impressora',
          marca: p.manufacturer || 'Brother',
          numero_serie: p.serialNumber || `SN-${idx + 1}`,
          patrimonio: p.assetNumber || `PW-${String(idx + 1).padStart(3, '0')}`,
          departamento: p.location?.department || p.installationPoint || 'Geral',
          status: p.status === 'offline' ? 'alerta' : 'operacional',
          toner_preto: tonerBlack,
          ip_rede: p.ipAddress || null,
          mac_address: p.macAddress || null,
          status_snmp: p.status === 'online' ? 'online' : 'offline',
          ultima_comunicacao: p.lastCommunication || null,
          updated_at: nowIso,
        }
      })

    const eqUpsert = await supabaseUpsert('equipamentos', eqRows)

    // 3. Alertas ativos
    const alertRows = activeAlerts.map((a) => ({
      id: a.id,
      empresa_id: a.customer?.id && validCompIds.has(a.customer.id) ? a.customer.id : null,
      titulo: a.title || 'Alerta PrintWayy',
      descricao: a.description || null,
      nivel: a.level || 'medium',
      status: 'open',
      cliente_nome: (a.customer?.name || 'Parque Rotta').trim(),
      modelo_impressora: a.printer?.model || null,
      numero_serie: a.printer?.serialNumber || null,
      updated_at: nowIso,
    }))
    const alertUpsert = await supabaseUpsert('alertas_telemetria', alertRows)

    res.statusCode = 200
    res.setHeader('Content-Type', 'application/json')
    res.end(
      JSON.stringify({
        ok: true,
        syncedAt: nowIso,
        counts: {
          customers: companyRows.length,
          equipments: eqRows.length,
          activeAlerts: alertRows.length,
          invoicesFetched: invoices.length,
        },
        supabase: {
          empresas: compUpsert,
          equipamentos: eqUpsert,
          alertas: alertUpsert,
        },
      })
    )
  } catch (err) {
    res.statusCode = 500
    res.setHeader('Content-Type', 'application/json')
    res.end(
      JSON.stringify({
        ok: false,
        error: err instanceof Error ? err.message : 'Erro desconhecido no cron PrintWayy',
      })
    )
  }
}
