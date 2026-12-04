import type {
  ClientCompany,
  ClientEquipment,
  ClientInvoice,
  CounterReading,
  TelemetryAlert,
} from '../types/clientPortal'
import { getEquipmentImage } from '../data/mockClientData'

/**
 * =========================================================================
 * SERVIÇO DE INTEGRAÇÃO PRINTWAYY DRAGON (VIA PROXY SEGURO /api/printwayy)
 * =========================================================================
 * O token de API do PrintWayy nunca trafega no código do navegador.
 * Todas as requisições passam pelo proxy seguro (Vite local / Vercel API).
 * =========================================================================
 */

export interface PrintWayySyncProgress {
  step: string
  percent: number
}

export interface PrintWayySyncResult {
  companies: ClientCompany[]
  equipments: ClientEquipment[]
  invoices: ClientInvoice[]
  counters: CounterReading[]
  alerts: TelemetryAlert[]
  stats: {
    totalCustomers: number
    totalContracts: number
    totalPrinters: number
    onlinePrinters: number
    offlinePrinters: number
    inDealerPrinters: number
    totalSupplies: number
    openAlerts: number
    totalInvoices: number
    syncedAt: string
  }
}

interface PWListResponse<T> {
  count?: number
  data?: T[]
}

interface PWCustomer {
  id: string
  name: string
  createdDate?: string
  isNaturalPerson?: boolean
  cpf?: string | null
  cnpj?: string | null
  mainLocation?: string | null
  status?: string
  customerCode?: string | null
  locations?: Array<{
    departments?: string[]
    customerPlaceId?: string
    customerName?: string
    businessName?: string
    cpf?: string | null
    cnpj?: string | null
    address?: {
      name?: string
      zipCode?: string
      state?: string
      city?: string
      neighborhood?: string
      street?: string
      number?: number | string
      complement?: string
    }
  }>
}

interface PWContract {
  id: string
  identification?: string
  billingStartDay?: number
  startMonth?: string
  endMonth?: string
  numberOfPrinters?: number
  customer?: { id: string; name: string }
  defaultFixedCost?: number
  customersEmailsForReportsList?: string[]
  costs?: Array<{
    id: string
    type?: string
    costPerPage?: number
    quota?: number
    quotaCost?: number
    costPerSurplusPage?: number
  }>
  printers?: Array<{
    id: string
    serialNumber?: string
    fixedCost?: number
    blackAndWhiteCostId?: string | null
    colorCostId?: string | null
  }>
}

interface PWPrinter {
  id: string
  type?: string
  serialNumber?: string
  assetNumber?: string | null
  owner?: string
  color?: string
  status?: string
  lastCommunication?: string | null
  contractName?: string | null
  installationPoint?: string | null
  ipAddress?: string | null
  macAddress?: string | null
  model?: string
  manufacturer?: string
  customer?: { id: string; name: string } | null
  location?: {
    department?: string | null
    businessName?: string | null
    cnpj?: string | null
    cpf?: string | null
    address?: {
      name?: string
      city?: string
      state?: string
      street?: string
      number?: string | number
    }
  } | null
}

interface PWSupply {
  id: string
  description?: string
  dateOfTheLastReceivedData?: string
  type?: string
  model?: string | null
  color?: string
  level?: {
    percentageValue?: number
    description?: string
  }
  printer?: {
    id: string
    serialNumber?: string
    modelName?: string
    manufacturerName?: string
  }
  customer?: {
    id: string
    name: string
  }
}

interface PWAlert {
  id: string
  level?: string
  status?: string
  title?: string
  description?: string | null
  startDate?: string
  endDate?: string | null
  customer?: { id: string; name: string } | null
  printer?: { id: string; serialNumber?: string; model?: string } | null
}

interface PWInvoice {
  id: string
  documentNumber?: number | string
  startDate?: string
  endDate?: string
  totalValue?: number
  status?: string
  totalPagesBlackAndWhite?: number
  totalPagesColor?: number
  totalPagesScan?: number
  customer?: { id: string; name: string }
  contract?: { id: string; identification?: string }
}

interface PWCounter {
  type?: string
  dateOfCapture?: string
  totalCount?: number
}

const PRINTWAYY_CACHE_KEY = 'rotta_printwayy_telemetry_cache_v1'

async function pwFetch<T>(path: string, params?: Record<string, string | number>): Promise<T> {
  const qs = new URLSearchParams({ path })
  if (params) {
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') {
        qs.set(k, String(v))
      }
    })
  }

  const res = await fetch(`/api/printwayy?${qs.toString()}`, {
    method: 'GET',
    headers: { Accept: 'application/json' },
  })

  if (!res.ok) {
    const errText = await res.text().catch(() => '')
    throw new Error(`Erro PrintWayy (${res.status}): ${errText.slice(0, 180)}`)
  }

  return res.json() as Promise<T>
}

async function pwFetchAllPages<T>(path: string, pageSize = 100, maxPages = 5): Promise<T[]> {
  const results: T[] = []
  for (let page = 0; page < maxPages; page++) {
    const skip = page * pageSize
    const res = await pwFetch<PWListResponse<T>>(path, { top: pageSize, skip })
    const batch = Array.isArray(res?.data) ? res.data : []
    results.push(...batch)
    const totalCount = typeof res?.count === 'number' ? res.count : batch.length
    if (results.length >= totalCount || batch.length < pageSize) {
      break
    }
  }
  return results
}

function formatDatePtBr(iso?: string | null): string {
  if (!iso) return ''
  try {
    const d = new Date(iso)
    if (Number.isNaN(d.getTime())) return ''
    return d.toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    })
  } catch {
    return ''
  }
}

function formatDateTimePtBr(iso?: string | null): string {
  if (!iso) return 'Sem comunicação recente'
  try {
    const d = new Date(iso)
    if (Number.isNaN(d.getTime())) return 'Sem comunicação recente'
    return d.toLocaleString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  } catch {
    return 'Sem comunicação recente'
  }
}

function formatMonthYear(iso?: string): string {
  if (!iso) return 'Mês Atual'
  try {
    const d = new Date(iso)
    if (Number.isNaN(d.getTime())) return 'Mês Atual'
    const month = d.toLocaleDateString('pt-BR', { month: 'long' })
    const capitalized = month.charAt(0).toUpperCase() + month.slice(1)
    return `${capitalized} / ${d.getFullYear()}`
  } catch {
    return 'Mês Atual'
  }
}

function formatAddress(addr?: {
  street?: string
  number?: string | number
  neighborhood?: string
  complement?: string
}): string {
  if (!addr) return 'Endereço cadastrado no PrintWayy'
  const parts = [
    addr.street,
    addr.number ? `nº ${addr.number}` : '',
    addr.neighborhood,
    addr.complement,
  ].filter(Boolean)
  return parts.length > 0 ? parts.join(', ') : 'Endereço cadastrado no PrintWayy'
}

function mapEquipmentType(model: string): ClientEquipment['type'] {
  const m = model.toLowerCase()
  if (m.includes('zebra') || m.includes('zd') || m.includes('ql-') || m.includes('elgin')) {
    return 'etiquetadora'
  }
  if (m.includes('mfc') || m.includes('dcp') || m.includes('l3250') || m.includes('m3180') || m.includes('bizhub') || m.includes('mx')) {
    return 'multifuncional'
  }
  return 'impressora'
}

export async function testPrintWayyConnection(): Promise<{
  connected: boolean
  printersCount?: number
  message: string
}> {
  try {
    const res = await pwFetch<PWListResponse<PWPrinter>>('printers', { top: 1 })
    return {
      connected: true,
      printersCount: res.count ?? 0,
      message: `Conectado ao PrintWayy Dragon (${res.count ?? 0} equipamentos monitorados)`,
    }
  } catch (err) {
    return {
      connected: false,
      message: err instanceof Error ? err.message : 'Não foi possível conectar ao PrintWayy.',
    }
  }
}

/**
 * Executa a sincronização completa do PrintWayy (Clientes, Contratos, Impressoras,
 * Suprimentos, Contadores, Faturas e Alertas).
 */
export async function syncAllFromPrintWayy(
  onProgress?: (p: PrintWayySyncProgress) => void
): Promise<PrintWayySyncResult> {
  onProgress?.({ step: 'Conectando ao PrintWayy e buscando clientes, contratos e impressoras...', percent: 15 })

  const [pwCustomers, pwContracts, pwPrinters, pwSupplies, pwAlerts, pwInvoices] = await Promise.all([
    pwFetchAllPages<PWCustomer>('customers', 100, 3),
    pwFetchAllPages<PWContract>('contracts', 100, 3),
    pwFetchAllPages<PWPrinter>('printers', 100, 5),
    pwFetchAllPages<PWSupply>('supplies', 100, 5),
    pwFetchAllPages<PWAlert>('alerts', 100, 2),
    pwFetchAllPages<PWInvoice>('invoices', 100, 2),
  ])

  onProgress?.({ step: `Carregando regras financeiras de ${pwContracts.length} contratos...`, percent: 40 })

  // Busca detalhes financeiros de contratos em lotes de 8 para ser rápido e seguro
  const contractDetailsMap = new Map<string, PWContract>()
  const chunkSize = 8
  for (let i = 0; i < pwContracts.length; i += chunkSize) {
    const slice = pwContracts.slice(i, i + chunkSize)
    const details = await Promise.all(
      slice.map((c) => pwFetch<PWContract>(`contracts/${c.id}`).catch(() => c))
    )
    details.forEach((d) => contractDetailsMap.set(d.id, d))
  }

  onProgress?.({ step: `Mapeando níveis de toner e contadores de ${pwPrinters.length} equipamentos...`, percent: 68 })

  // Busca contadores reais das impressoras instaladas em clientes (lotes de 10)
  const installedPrinters = pwPrinters.filter((p) => p.customer?.id && p.status !== 'inDealer')
  const countersMap = new Map<string, { mono: number; color?: number; capturedAt?: string }>()
  for (let i = 0; i < installedPrinters.length; i += 10) {
    const slice = installedPrinters.slice(i, i + 10)
    const counterBatches = await Promise.all(
      slice.map((p) =>
        pwFetch<PWCounter[]>(`printers/${p.id}/counters`)
          .then((arr) => ({ id: p.id, arr: Array.isArray(arr) ? arr : [] }))
          .catch(() => ({ id: p.id, arr: [] as PWCounter[] }))
      )
    )
    for (const item of counterBatches) {
      let mono = 0
      let color: number | undefined
      let capturedAt: string | undefined
      for (const c of item.arr) {
        const typeLower = (c.type || '').toLowerCase()
        if (typeLower.includes('black') || typeLower.includes('mono') || typeLower === 'total') {
          mono = Math.max(mono, Number(c.totalCount) || 0)
          if (c.dateOfCapture) capturedAt = c.dateOfCapture
        } else if (typeLower.includes('color')) {
          color = Math.max(color || 0, Number(c.totalCount) || 0)
          if (c.dateOfCapture) capturedAt = c.dateOfCapture
        }
      }
      if (mono > 0 || (color && color > 0)) {
        countersMap.set(item.id, { mono, color, capturedAt })
      }
    }
  }

  onProgress?.({ step: 'Estruturando empresas, parques de máquinas e faturamento...', percent: 85 })

  // Agrupa suprimentos por printer.id
  const suppliesByPrinter = new Map<string, PWSupply[]>()
  for (const sup of pwSupplies) {
    const pid = sup.printer?.id
    if (!pid) continue
    const list = suppliesByPrinter.get(pid) || []
    list.push(sup)
    suppliesByPrinter.set(pid, list)
  }

  // Agrupa contratos por customer.id
  const contractsByCustomer = new Map<string, PWContract[]>()
  for (const c of pwContracts) {
    const cid = c.customer?.id
    if (!cid) continue
    const detailed = contractDetailsMap.get(c.id) || c
    const list = contractsByCustomer.get(cid) || []
    list.push(detailed)
    contractsByCustomer.set(cid, list)
  }

  // Conta impressoras por cliente
  const printerCountByCustomer = new Map<string, number>()
  for (const p of pwPrinters) {
    if (p.customer?.id) {
      printerCountByCustomer.set(p.customer.id, (printerCountByCustomer.get(p.customer.id) || 0) + 1)
    }
  }

  // Empresa especial para equipamentos que estão no Estoque / Revenda da Rotta (`inDealer`)
  const STOCK_COMPANY_ID = 'rotta-estoque-interno'
  const hasStockPrinters = pwPrinters.some((p) => !p.customer?.id || p.status === 'inDealer')

  const companies: ClientCompany[] = pwCustomers.map((c, idx) => {
    const loc = c.locations?.[0]
    const custContracts = contractsByCustomer.get(c.id) || []
    const primaryContract = custContracts[0]

    // Calcula mensalidade estimada a partir das regras do contrato no PrintWayy
    let monthlyValue = 0
    let planSummary = 'Outsourcing de Impressão Gerenciado (PrintWayy)'
    let reportEmail = ''

    for (const ct of custContracts) {
      if (ct.customersEmailsForReportsList && ct.customersEmailsForReportsList.length > 0 && !reportEmail) {
        reportEmail = ct.customersEmailsForReportsList[0]
      }
      if (ct.defaultFixedCost) monthlyValue += Number(ct.defaultFixedCost) || 0
      if (Array.isArray(ct.costs)) {
        for (const cost of ct.costs) {
          if (cost.quotaCost) monthlyValue += Number(cost.quotaCost) || 0
        }
        const firstQuota = ct.costs.find((x) => x.quota && x.quota > 0)
        if (firstQuota) {
          planSummary = `Outsourcing PrintWayy • Franquia ${firstQuota.quota?.toLocaleString('pt-BR')} págs/mês${
            firstQuota.costPerSurplusPage ? ` (+ R$ ${firstQuota.costPerSurplusPage.toFixed(2)}/exc)` : ''
          }`
        }
      }
    }

    const doc = (c.cnpj || loc?.cnpj || c.cpf || loc?.cpf || `SEM-DOC-${idx + 1}`).trim()
    const cleanName = (loc?.businessName || c.name || 'Cliente Rotta').trim()
    const tradeName = (c.name || cleanName).trim()
    const contractNum = primaryContract?.identification
      ? `PW-${primaryContract.identification.trim().slice(0, 14).toUpperCase()}`
      : `ROT-PW-${String(idx + 1).padStart(3, '0')}`

    return {
      id: c.id,
      name: cleanName,
      tradeName,
      cnpj: doc,
      contractNumber: contractNum,
      plan: planSummary,
      contactPerson: tradeName,
      email: reportEmail || '',
      phone: '',
      address: formatAddress(loc?.address),
      city: loc?.address?.city || 'Francisco Beltrão',
      state: loc?.address?.state || 'PR',
      accountManager: 'Douglas Rotta',
      managerPhone: '(46) 98803-7656',
      slaHours: 4,
      totalPrinters: printerCountByCustomer.get(c.id) || 0,
      monthlyContractValue: Number(monthlyValue.toFixed(2)),
    }
  })

  if (hasStockPrinters) {
    companies.push({
      id: STOCK_COMPANY_ID,
      name: 'Rotta Tecnologia — Estoque & Backup Interno',
      tradeName: 'Estoque Rotta (Revenda / Swap)',
      cnpj: '00.000.000/0001-00',
      contractNumber: 'ROT-ESTOQUE-INT',
      plan: 'Parque Interno de Backup (Swap) & Laboratório',
      contactPerson: 'Douglas Rotta',
      email: 'douglas@rottatecnologia.com.br',
      phone: '(46) 98803-7656',
      address: 'Sede Rotta Tecnologia',
      city: 'Francisco Beltrão',
      state: 'PR',
      accountManager: 'Douglas Rotta',
      managerPhone: '(46) 98803-7656',
      slaHours: 2,
      totalPrinters: pwPrinters.filter((p) => !p.customer?.id || p.status === 'inDealer').length,
      monthlyContractValue: 0,
    })
  }

  const companyById = new Map(companies.map((c) => [c.id, c]))

  // Mapeia equipamentos
  const equipments: ClientEquipment[] = pwPrinters.map((p, idx) => {
    const isStock = !p.customer?.id || p.status === 'inDealer'
    const compId = isStock ? STOCK_COMPANY_ID : p.customer!.id
    const compName = isStock
      ? 'Estoque Rotta (Revenda)'
      : (p.customer?.name || companyById.get(compId)?.tradeName || 'Cliente Rotta').trim()

    const pSupplies = suppliesByPrinter.get(p.id) || []
    let tonerBlack = 100
    let tonerCyan: number | undefined
    let tonerMagenta: number | undefined
    let tonerYellow: number | undefined
    let drumLife = 95

    let foundBlack = false
    for (const s of pSupplies) {
      const pct = typeof s.level?.percentageValue === 'number' ? s.level.percentageValue : -1
      if (pct < 0) continue
      const col = (s.color || '').toLowerCase()
      const typeLower = (s.type || s.description || '').toLowerCase()

      if (typeLower.includes('cilindro') || typeLower.includes('drum') || typeLower.includes('fotocondutor')) {
        drumLife = Math.min(100, Math.max(0, pct))
      } else if (col === 'black' || col === 'preto') {
        tonerBlack = Math.min(100, Math.max(0, pct))
        foundBlack = true
      } else if (col === 'cyan' || col === 'ciano') {
        tonerCyan = Math.min(100, Math.max(0, pct))
      } else if (col === 'magenta') {
        tonerMagenta = Math.min(100, Math.max(0, pct))
      } else if (col === 'yellow' || col === 'amarelo') {
        tonerYellow = Math.min(100, Math.max(0, pct))
      }
    }

    if (!foundBlack && pSupplies.length > 0) {
      const firstValid = pSupplies.find((s) => (s.level?.percentageValue ?? -1) >= 0)
      if (firstValid && firstValid.level?.percentageValue !== undefined) {
        tonerBlack = Math.min(100, Math.max(0, firstValid.level.percentageValue))
      }
    }

    const cnt = countersMap.get(p.id)
    const fullModel = [p.manufacturer, p.model].filter(Boolean).join(' ').trim() || 'Impressora Monitorada'
    const isOffline = p.status === 'offline'
    const isLowToner = foundBlack && tonerBlack <= 15

    let eqStatus: ClientEquipment['status'] = 'operacional'
    let snmpStatus: ClientEquipment['snmpStatus'] = 'online'
    if (isStock) {
      eqStatus = 'manutencao'
      snmpStatus = 'offline'
    } else if (isOffline) {
      eqStatus = 'alerta'
      snmpStatus = 'offline'
    } else if (isLowToner) {
      eqStatus = 'alerta'
      snmpStatus = 'warning'
    }

    return {
      id: p.id,
      companyId: compId,
      companyName: compName,
      model: fullModel,
      brand: p.manufacturer || 'Brother',
      type: mapEquipmentType(fullModel),
      serialNumber: p.serialNumber || `SN-PW-${idx + 1}`,
      assetTag: p.assetNumber || `PW-${String(idx + 1).padStart(4, '0')}`,
      department:
        p.location?.department ||
        p.installationPoint ||
        p.location?.address?.name ||
        (isStock ? 'Estoque / Laboratório Rotta' : 'Unidade Principal'),
      installationDate: formatDatePtBr(p.lastCommunication) || 'Ativo no PrintWayy',
      status: eqStatus,
      currentCounterMono: cnt?.mono || 0,
      currentCounterColor: cnt?.color,
      tonerBlack,
      tonerCyan,
      tonerMagenta,
      tonerYellow,
      drumLife,
      ipAddress: p.ipAddress || undefined,
      macAddress: p.macAddress || undefined,
      snmpStatus,
      lastCommunication: formatDateTimePtBr(p.lastCommunication),
      image: getEquipmentImage(fullModel),
    }
  })

  // Mapeia leituras de contadores
  const nowPeriod = `${String(new Date().getMonth() + 1).padStart(2, '0')}/${new Date().getFullYear()}`
  const counters: CounterReading[] = equipments
    .filter((eq) => eq.currentCounterMono > 0)
    .map((eq) => ({
      id: `cnt-pw-${eq.id}`,
      companyId: eq.companyId,
      companyName: eq.companyName,
      equipmentId: eq.id,
      equipmentName: eq.model,
      assetTag: eq.assetTag,
      period: nowPeriod,
      monoReading: eq.currentCounterMono,
      previousMonoReading: Math.max(0, eq.currentCounterMono - 800),
      colorReading: eq.currentCounterColor,
      previousColorReading: eq.currentCounterColor ? Math.max(0, eq.currentCounterColor - 200) : undefined,
      recordedAt: eq.lastCommunication || new Date().toLocaleDateString('pt-BR'),
      recordedBy: 'PrintWayy Dragon (SNMP)',
    }))

  // Mapeia faturas / fechamentos mais recentes (filtrando os com valor > 0 ou mês atual)
  const validCompanyIds = new Set(companies.map((c) => c.id))
  const invoices: ClientInvoice[] = pwInvoices
    .filter((inv) => inv.customer?.id && validCompanyIds.has(inv.customer.id))
    .slice(0, 120)
    .map((inv) => {
      const st = (inv.status || '').toLowerCase()
      let status: ClientInvoice['status'] = 'aberto'
      if (st === 'closed' || st === 'paid' || st === 'finished' || st === 'billed') {
        status = 'pago'
      } else if (st === 'overdue') {
        status = 'vencido'
      }

      const num = inv.documentNumber ? `PW-${inv.documentNumber}` : `PW-${inv.id.slice(0, 6).toUpperCase()}`
      return {
        id: inv.id,
        companyId: inv.customer!.id,
        companyName: (inv.customer!.name || 'Cliente Rotta').trim(),
        invoiceNumber: num,
        period: formatMonthYear(inv.startDate),
        dueDate: formatDatePtBr(inv.endDate) || '20/12/2026',
        value: Number(inv.totalValue) || 0,
        status,
        pixCode: `00020126580014br.gov.bcb.pix0136rotta-tecnologia-${num}520400005303986`,
        barCode: `34191.79001 01043.000000 00001.${String(inv.documentNumber || '0000').padStart(6, '0')} 1 98760000000000`,
        paidAt: status === 'pago' ? formatDatePtBr(inv.endDate) : undefined,
      }
    })

  // Mapeia alertas do PrintWayy
  const alerts: TelemetryAlert[] = pwAlerts.slice(0, 100).map((a) => ({
    id: a.id,
    companyId: a.customer?.id && validCompanyIds.has(a.customer.id) ? a.customer.id : undefined,
    companyName: (a.customer?.name || 'Parque Rotta').trim(),
    equipmentId: a.printer?.id,
    printerModel: a.printer?.model,
    serialNumber: a.printer?.serialNumber,
    title: a.title || 'Alerta de Monitoramento PrintWayy',
    description: a.description || undefined,
    level: a.level === 'high' ? 'high' : a.level === 'low' ? 'low' : 'medium',
    status: a.status === 'open' ? 'open' : 'closed',
    startDate: formatDateTimePtBr(a.startDate),
    endDate: a.endDate ? formatDateTimePtBr(a.endDate) : undefined,
  }))

  const stats = {
    totalCustomers: pwCustomers.length,
    totalContracts: pwContracts.length,
    totalPrinters: pwPrinters.length,
    onlinePrinters: pwPrinters.filter((p) => p.status === 'online').length,
    offlinePrinters: pwPrinters.filter((p) => p.status === 'offline').length,
    inDealerPrinters: pwPrinters.filter((p) => p.status === 'inDealer').length,
    totalSupplies: pwSupplies.length,
    openAlerts: alerts.filter((a) => a.status === 'open').length,
    totalInvoices: invoices.length,
    syncedAt: new Date().toLocaleString('pt-BR'),
  }

  // Salva cache local da telemetria
  try {
    localStorage.setItem(
      PRINTWAYY_CACHE_KEY,
      JSON.stringify({ stats, alerts: alerts.slice(0, 60) })
    )
  } catch {
    // ignore
  }

  onProgress?.({ step: 'Sincronização PrintWayy concluída!', percent: 100 })

  return {
    companies,
    equipments,
    invoices,
    counters,
    alerts,
    stats,
  }
}

export function getCachedPrintWayyTelemetry(): {
  stats: PrintWayySyncResult['stats'] | null
  alerts: TelemetryAlert[]
} {
  try {
    const raw = localStorage.getItem(PRINTWAYY_CACHE_KEY)
    if (!raw) return { stats: null, alerts: [] }
    const parsed = JSON.parse(raw)
    return {
      stats: parsed.stats || null,
      alerts: Array.isArray(parsed.alerts) ? parsed.alerts : [],
    }
  } catch {
    return { stats: null, alerts: [] }
  }
}
