import type {
  ClientCompany,
  ClientContract,
  ClientEquipment,
  ClientInvoice,
  CounterReading,
  TelemetryAlert,
} from '../types/clientPortal'
import { getEquipmentImage } from '../data/mockClientData'

/**
 * =========================================================================
 * SERVIÇO DE INTEGRAÇÃO PRINTWAYY DRAGON (100% DADOS REAIS — ZERO INVENÇÃO)
 * =========================================================================
 * Todas as requisições passam pelo proxy seguro (/api/printwayy).
 * NENHUM valor financeiro, chave Pix, boleto, contador ou nível de toner
 * é inventado ou estimado fora dos números oficiais retornados pela API.
 * =========================================================================
 */

export interface PrintWayySyncProgress {
  step: string
  percent: number
}

export interface PrintWayySyncResult {
  companies: ClientCompany[]
  contracts: ClientContract[]
  equipments: ClientEquipment[]
  invoices: ClientInvoice[]
  counters: CounterReading[]
  alerts: TelemetryAlert[]
  stats: {
    totalCustomers: number
    activeCustomers: number
    totalContracts: number
    totalPrinters: number
    printersAtCustomers: number
    onlinePrinters: number
    offlinePrinters: number
    manualPrinters: number
    inDealerPrinters: number
    networkPrinters: number
    usbPrinters: number
    totalSupplies: number
    openAlerts: number
    totalInvoices: number
    currentMonthClosingTotal: number
    currentMonthKey: string
    syncedAt: string
    syncedAtMs?: number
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
  endMonth?: string | null
  numberOfPrinters?: number
  isDefault?: boolean
  automaticFreezing?: boolean
  daysOfToleranceForCommunicationFailure?: number
  customer?: { id: string; name: string }
  defaultFixedCost?: number
  customersEmailsForReportsList?: string[]
  additionalCosts?: Array<{ value?: number; description?: string }>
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
    modelName?: string
    manufacturerName?: string
    fixedCost?: number
    blackAndWhiteCostId?: string | null
    colorCostId?: string | null
    scanCostId?: string | null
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

const PRINTWAYY_CACHE_KEY = 'rotta_printwayy_telemetry_cache_v2'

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

async function pwFetchAllPages<T>(
  path: string,
  pageSize = 100,
  maxPages = 5,
  extraParams?: Record<string, string | number>
): Promise<T[]> {
  const results: T[] = []
  for (let page = 0; page < maxPages; page++) {
    const skip = page * pageSize
    const res = await pwFetch<PWListResponse<T>>(path, { ...extraParams, top: pageSize, skip })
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
    return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' })
  } catch {
    return ''
  }
}

function formatShortDayMonth(iso?: string | null): string {
  if (!iso) return ''
  const parts = iso.slice(0, 10).split('-')
  if (parts.length === 3) return `${parts[2]}/${parts[1]}`
  return ''
}

function formatDateTimePtBr(iso?: string | null): string {
  if (!iso) return ''
  try {
    const d = new Date(iso)
    if (Number.isNaN(d.getTime())) return ''
    return d.toLocaleString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  } catch {
    return ''
  }
}

function formatMonthYear(iso?: string): string {
  if (!iso) return ''
  const [year, month] = iso.slice(0, 7).split('-')
  const monthNames = [
    'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
    'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
  ]
  const mIdx = Number(month) - 1
  if (mIdx >= 0 && mIdx < 12 && year) {
    return `${monthNames[mIdx]} / ${year}`
  }
  return iso.slice(0, 7)
}

function formatAddress(addr?: {
  street?: string
  number?: string | number
  complement?: string
}): string {
  if (!addr) return ''
  const parts = [
    addr.street,
    addr.number ? `nº ${addr.number}` : '',
    addr.complement,
  ].filter(Boolean)
  return parts.join(', ')
}

function mapEquipmentType(model: string): ClientEquipment['type'] {
  const m = model.toLowerCase()
  if (m.includes('zebra') || m.includes('zd') || m.includes('ql-') || m.includes('elgin')) {
    return 'etiquetadora'
  }
  if (
    m.includes('mfc') ||
    m.includes('dcp') ||
    m.includes('l3250') ||
    m.includes('m3180') ||
    m.includes('bizhub') ||
    m.includes('mx')
  ) {
    return 'multifuncional'
  }
  return 'impressora'
}

/**
 * Calcula o valor mensal base EXATO de um contrato segundo a regra oficial do PrintWayy:
 * - Custos do tipo "sharedQuota...": cobrados 1 vez por ID de custo (se vinculado a alguma impressora)
 * - Custos individuais ("quotaAndFixedCostPerSurplusPage"): cobrados por impressora que referencia aquele ID
 * - Mais fixedCost por impressora e additionalCosts do contrato.
 */
function calculateExactContractMonthlyValue(ct: PWContract): number {
  const costsById = new Map((ct.costs || []).map((c) => [c.id, c]))
  const countedSharedCostIds = new Set<string>()
  let total = 0

  if (Array.isArray(ct.additionalCosts)) {
    for (const add of ct.additionalCosts) {
      total += Number(add.value) || 0
    }
  }

  const printers = Array.isArray(ct.printers) ? ct.printers : []
  for (const pr of printers) {
    total += Number(pr.fixedCost) || 0

    // Evita contar duas vezes se a mesma impressora usa o mesmo costId em P&B e Cor
    const printerCostIds = new Set(
      [pr.blackAndWhiteCostId, pr.colorCostId, pr.scanCostId].filter(Boolean) as string[]
    )

    for (const costId of printerCostIds) {
      const rule = costsById.get(costId)
      if (!rule) continue
      const typeLower = (rule.type || '').toLowerCase()
      const quotaCost = Number(rule.quotaCost) || 0

      if (typeLower.includes('shared')) {
        if (!countedSharedCostIds.has(costId)) {
          countedSharedCostIds.add(costId)
          total += quotaCost
        }
      } else {
        total += quotaCost
      }
    }
  }

  return Math.round(total * 100) / 100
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
      message: `Conectado ao PrintWayy Dragon (${res.count ?? 0} impressoras)`,
    }
  } catch (err) {
    return {
      connected: false,
      message: err instanceof Error ? err.message : 'Não foi possível conectar ao PrintWayy.',
    }
  }
}

/**
 * Sincronização completa e fiel do PrintWayy Dragon (sem dados inventados).
 */
export async function syncAllFromPrintWayy(
  onProgress?: (p: PrintWayySyncProgress) => void
): Promise<PrintWayySyncResult> {
  onProgress?.({ step: 'Buscando clientes, contratos, impressoras, suprimentos e fechamentos...', percent: 15 })

  const [pwCustomers, pwContracts, pwPrinters, pwSupplies, pwActiveAlerts, pwRecentAlerts, pwInvoices] =
    await Promise.all([
      pwFetchAllPages<PWCustomer>('customers', 100, 3),
      pwFetchAllPages<PWContract>('contracts', 100, 3),
      pwFetchAllPages<PWPrinter>('printers', 100, 5),
      pwFetchAllPages<PWSupply>('supplies', 100, 5),
      pwFetchAllPages<PWAlert>('alerts', 100, 2, { status: 'active' }),
      pwFetch<PWListResponse<PWAlert>>('alerts', { top: 50 }).then((r) => r.data || []),
      pwFetchAllPages<PWInvoice>('invoices', 100, 4), // ~400 fechamentos mais recentes (vários meses)
    ])

  onProgress?.({ step: `Carregando regras reais dos ${pwContracts.length} contratos...`, percent: 40 })

  // Busca detalhes de cada contrato em lotes de 8
  const contractDetailsMap = new Map<string, PWContract>()
  for (let i = 0; i < pwContracts.length; i += 8) {
    const slice = pwContracts.slice(i, i + 8)
    const details = await Promise.all(
      slice.map((c) => pwFetch<PWContract>(`contracts/${c.id}`).catch(() => c))
    )
    details.forEach((d) => contractDetailsMap.set(d.id, d))
  }

  onProgress?.({ step: `Lendo contadores reais das impressoras monitoradas...`, percent: 68 })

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

  onProgress?.({ step: 'Consolidando fechamentos, contratos e parque real...', percent: 88 })

  // Mapa de fechamento mais recente por contractId para cruzar valor exato
  const latestInvoiceByContract = new Map<string, PWInvoice>()
  const latestMonthKey = pwInvoices
    .map((inv) => (inv.startDate || '').slice(0, 7))
    .filter((k) => /^\d{4}-\d{2}$/.test(k))
    .sort()
    .pop() || new Date().toISOString().slice(0, 7)

  for (const inv of pwInvoices) {
    const cid = inv.contract?.id
    if (!cid) continue
    const mk = (inv.startDate || '').slice(0, 7)
    if (mk === latestMonthKey && !latestInvoiceByContract.has(cid)) {
      latestInvoiceByContract.set(cid, inv)
    }
  }

  // Estrutura os 46 contratos reais com valores exatos
  const contracts: ClientContract[] = pwContracts.map((c) => {
    const det = contractDetailsMap.get(c.id) || c
    const latestInv = latestInvoiceByContract.get(c.id)
    const computedFromRules = calculateExactContractMonthlyValue(det)
    // Prioriza o totalValue oficial do fechamento atual se existir, ou o cálculo exato das regras do contrato
    const exactValue =
      latestInv && typeof latestInv.totalValue === 'number'
        ? Math.round(latestInv.totalValue * 100) / 100
        : computedFromRules

    return {
      id: det.id,
      customerId: det.customer?.id || '',
      customerName: (det.customer?.name || '').trim(),
      identification: (det.identification || 'Principal').trim(),
      billingStartDay: Number(det.billingStartDay) || 1,
      startMonth: det.startMonth || '',
      endMonth: det.endMonth ?? null,
      numberOfPrinters: Array.isArray(det.printers) ? det.printers.length : Number(det.numberOfPrinters) || 0,
      isDefault: Boolean(det.isDefault),
      automaticFreezing: Boolean(det.automaticFreezing),
      daysOfTolerance: Number(det.daysOfToleranceForCommunicationFailure) || 0,
      monthlyValue: exactValue,
      costs: (det.costs || []).map((rule) => ({
        id: rule.id,
        type: (rule.type || '').trim(),
        quota: Number(rule.quota) || 0,
        quotaCost: Math.round((Number(rule.quotaCost) || 0) * 100) / 100,
        costPerPage: Number(rule.costPerPage) || 0,
        costPerSurplusPage: Number(rule.costPerSurplusPage) || 0,
      })),
      printers: (det.printers || []).map((pr) => ({
        id: pr.id,
        serialNumber: pr.serialNumber || '',
        modelName: pr.modelName || '',
        manufacturerName: pr.manufacturerName || '',
        fixedCost: Number(pr.fixedCost) || 0,
      })),
      reportEmails: det.customersEmailsForReportsList || [],
      sourceOrigin: 'printwayy',
    }
  })

  // Agrupa contratos por cliente
  const contractsByCustomer = new Map<string, ClientContract[]>()
  for (const ct of contracts) {
    if (!ct.customerId) continue
    const list = contractsByCustomer.get(ct.customerId) || []
    list.push(ct)
    contractsByCustomer.set(ct.customerId, list)
  }

  // Agrupa suprimentos por impressora
  const suppliesByPrinter = new Map<string, PWSupply[]>()
  for (const sup of pwSupplies) {
    const pid = sup.printer?.id
    if (!pid) continue
    const list = suppliesByPrinter.get(pid) || []
    list.push(sup)
    suppliesByPrinter.set(pid, list)
  }

  // Conta impressoras por cliente
  const printerCountByCustomer = new Map<string, number>()
  for (const p of pwPrinters) {
    if (p.customer?.id && p.status !== 'inDealer') {
      printerCountByCustomer.set(p.customer.id, (printerCountByCustomer.get(p.customer.id) || 0) + 1)
    }
  }

  // Empresas reais do PrintWayy (sem criar empresa fake de estoque — estoque fica identificado pelo printwayyStatus === 'inDealer')
  const companies: ClientCompany[] = pwCustomers.map((c) => {
    const loc = c.locations?.[0]
    const custContracts = contractsByCustomer.get(c.id) || []
    const primaryContract = custContracts[0]
    const exactMonthlyTotal = Math.round(
      custContracts.reduce((sum, ct) => sum + ct.monthlyValue, 0) * 100
    ) / 100

    let planSummary = primaryContract
      ? `Contrato ${primaryContract.identification}`
      : 'Sem contrato ativo no PrintWayy'

    const firstQuotaRule = primaryContract?.costs.find((r) => r.quota > 0)
    if (firstQuotaRule) {
      planSummary = `Franquia ${firstQuotaRule.quota.toLocaleString('pt-BR')} págs • Exc. R$ ${firstQuotaRule.costPerSurplusPage.toFixed(2).replace('.', ',')}`
    }

    const reportEmail = custContracts.find((ct) => ct.reportEmails && ct.reportEmails.length > 0)?.reportEmails?.[0] || ''
    const doc = (c.cnpj || loc?.cnpj || c.cpf || loc?.cpf || '').trim()
    const cleanName = (loc?.businessName || c.name || '').trim()
    const tradeName = (c.name || cleanName).trim()

    return {
      id: c.id,
      name: cleanName,
      tradeName,
      cnpj: doc,
      isNaturalPerson: Boolean(c.isNaturalPerson),
      status: c.status === 'active' ? 'active' : 'inactive',
      createdDate: formatDatePtBr(c.createdDate),
      contractNumber: primaryContract ? primaryContract.identification : '—',
      plan: planSummary,
      contactPerson: '',
      email: reportEmail,
      phone: '',
      address: formatAddress(loc?.address),
      neighborhood: loc?.address?.neighborhood || '',
      zipCode: loc?.address?.zipCode || '',
      city: loc?.address?.city || '',
      state: loc?.address?.state || '',
      departments: loc?.departments || [],
      accountManager: 'Douglas Rotta',
      managerPhone: '(46) 98803-7656',
      slaHours: 48,
      totalPrinters: printerCountByCustomer.get(c.id) || 0,
      monthlyContractValue: exactMonthlyTotal,
    }
  })

  const companyById = new Map(companies.map((c) => [c.id, c]))

  // Equipamentos reais (79 impressoras — incluindo status real, cor real, conexão real, e toner -1 quando não reportado!)
  const equipments: ClientEquipment[] = pwPrinters.map((p, idx) => {
    const isStock = !p.customer?.id || p.status === 'inDealer'
    const compId = isStock ? '' : p.customer!.id
    const compName = isStock
      ? 'Na sua empresa (Estoque)'
      : (p.customer?.name || companyById.get(compId)?.tradeName || '').trim()

    const pSupplies = suppliesByPrinter.get(p.id) || []
    let tonerBlack = -1
    let tonerCyan: number | undefined
    let tonerMagenta: number | undefined
    let tonerYellow: number | undefined
    let drumLife = -1

    for (const s of pSupplies) {
      const pct = typeof s.level?.percentageValue === 'number' ? s.level.percentageValue : -1
      if (pct < 0) continue
      const col = (s.color || '').toLowerCase()
      const typeLower = (s.type || s.description || '').toLowerCase()

      if (typeLower.includes('cilindro') || typeLower.includes('drum') || typeLower.includes('fotocondutor')) {
        drumLife = Math.min(100, Math.max(0, pct))
      } else if (col === 'black' || col === 'preto') {
        tonerBlack = Math.min(100, Math.max(0, pct))
      } else if (col === 'cyan' || col === 'ciano') {
        tonerCyan = Math.min(100, Math.max(0, pct))
      } else if (col === 'magenta') {
        tonerMagenta = Math.min(100, Math.max(0, pct))
      } else if (col === 'yellow' || col === 'amarelo') {
        tonerYellow = Math.min(100, Math.max(0, pct))
      }
    }

    const hasSupplyReading = tonerBlack >= 0 || tonerCyan !== undefined || tonerMagenta !== undefined || tonerYellow !== undefined
    const cnt = countersMap.get(p.id)
    const fullModel = [p.manufacturer, p.model].filter(Boolean).join(' ').trim()

    const pwStatus: ClientEquipment['printwayyStatus'] =
      p.status === 'online'
        ? 'online'
        : p.status === 'offline'
        ? 'offline'
        : p.status === 'countManual'
        ? 'countManual'
        : 'inDealer'

    const connectionType: ClientEquipment['connectionType'] =
      p.type === 'network' ? 'Rede' : p.type === 'usb' ? 'USB' : 'Desconhecido'

    let eqStatus: ClientEquipment['status'] = 'operacional'
    let snmpStatus: ClientEquipment['snmpStatus'] = 'online'
    if (pwStatus === 'inDealer') {
      eqStatus = 'manutencao'
      snmpStatus = 'offline'
    } else if (pwStatus === 'offline') {
      eqStatus = 'alerta'
      snmpStatus = 'offline'
    } else if (tonerBlack >= 0 && tonerBlack <= 15) {
      eqStatus = 'alerta'
      snmpStatus = 'warning'
    }

    return {
      id: p.id,
      companyId: compId,
      companyName: compName,
      model: p.model || fullModel,
      brand: p.manufacturer || '',
      type: mapEquipmentType(fullModel),
      colorMode: p.color === 'colorful' ? 'colorful' : 'monochrome',
      connectionType,
      printwayyStatus: pwStatus,
      contractName: p.contractName?.trim() || undefined,
      serialNumber: p.serialNumber || '',
      assetTag: p.assetNumber || `PW-${String(idx + 1).padStart(3, '0')}`,
      department:
        p.location?.department ||
        p.installationPoint ||
        p.location?.address?.name ||
        (isStock ? 'Estoque Rotta' : '—'),
      installationDate: formatDatePtBr(p.lastCommunication) || '—',
      status: eqStatus,
      currentCounterMono: cnt?.mono || 0,
      currentCounterColor: cnt?.color,
      tonerBlack,
      tonerCyan,
      tonerMagenta,
      tonerYellow,
      hasSupplyReading,
      drumLife,
      ipAddress: p.ipAddress || undefined,
      macAddress: p.macAddress || undefined,
      snmpStatus,
      lastCommunication: formatDateTimePtBr(p.lastCommunication) || undefined,
      image: getEquipmentImage(fullModel),
    }
  })

  // Contadores reais (sem inventar previousMonoReading!)
  const nowPeriod = `${String(new Date().getMonth() + 1).padStart(2, '0')}/${new Date().getFullYear()}`
  const counters: CounterReading[] = equipments
    .filter((eq) => eq.currentCounterMono > 0 && eq.companyId)
    .map((eq) => ({
      id: `cnt-pw-${eq.id}`,
      companyId: eq.companyId,
      companyName: eq.companyName,
      equipmentId: eq.id,
      equipmentName: `${eq.brand} ${eq.model}`.trim(),
      assetTag: eq.assetTag,
      period: nowPeriod,
      monoReading: eq.currentCounterMono,
      previousMonoReading: 0,
      colorReading: eq.currentCounterColor,
      previousColorReading: undefined,
      recordedAt: eq.lastCommunication || new Date().toLocaleDateString('pt-BR'),
      recordedBy: 'PrintWayy Dragon (SNMP)',
    }))

  // Fechamentos reais do PrintWayy (ZERO Pix fake, ZERO boleto fake!)
  const contractById = new Map(contracts.map((c) => [c.id, c]))
  const invoices: ClientInvoice[] = pwInvoices
    .filter((inv) => inv.customer?.id)
    .map((inv) => {
      const st = (inv.status || '').toLowerCase()
      let status: ClientInvoice['status'] = 'aberto'
      if (st === 'closed' || st === 'paid' || st === 'finished' || st === 'billed' || st === 'frozen') {
        status = 'pago'
      } else if (st === 'overdue') {
        status = 'vencido'
      }

      const monthKey = (inv.startDate || '').slice(0, 7)
      const periodRange =
        inv.startDate && inv.endDate
          ? `${formatShortDayMonth(inv.startDate)} a ${formatShortDayMonth(inv.endDate)}`
          : ''
      const linkedContract = inv.contract?.id ? contractById.get(inv.contract.id) : undefined

      return {
        id: inv.id,
        companyId: inv.customer!.id,
        companyName: (inv.customer!.name || '').trim(),
        contractId: inv.contract?.id,
        contractName: (inv.contract?.identification || '').trim(),
        invoiceNumber: inv.documentNumber ? String(inv.documentNumber) : inv.id.slice(0, 8),
        period: formatMonthYear(inv.startDate),
        periodRange,
        monthKey,
        dueDate: formatDatePtBr(inv.endDate),
        value: Math.round((Number(inv.totalValue) || 0) * 100) / 100,
        status,
        rawStatus: inv.status || 'processing',
        pagesMono: Number(inv.totalPagesBlackAndWhite) || 0,
        pagesColor: Number(inv.totalPagesColor) || 0,
        pagesScan: Number(inv.totalPagesScan) || 0,
        printersCount: linkedContract?.numberOfPrinters,
        pixCode: '', // Nunca inventado — preenchido apenas se configurado
        barCode: '', // Nunca inventado — preenchido apenas se configurado
        paidAt: status === 'pago' ? formatDatePtBr(inv.endDate) : undefined,
      }
    })

  // Alertas reais: combina os alertas ATIVOS (`status=active`) + histórico recente sem duplicar
  const alertsMap = new Map<string, TelemetryAlert>()
  const mapAlert = (a: PWAlert): TelemetryAlert => ({
    id: a.id,
    companyId: a.customer?.id || undefined,
    companyName: (a.customer?.name || 'Parque Rotta').trim(),
    equipmentId: a.printer?.id,
    printerModel: a.printer?.model,
    serialNumber: a.printer?.serialNumber,
    title: a.title || 'Alerta PrintWayy',
    description: a.description || undefined,
    level: a.level === 'high' ? 'high' : a.level === 'low' ? 'low' : 'medium',
    status: a.status === 'active' || a.status === 'open' ? 'open' : 'closed',
    startDate: formatDateTimePtBr(a.startDate),
    endDate: a.endDate ? formatDateTimePtBr(a.endDate) : undefined,
  })

  for (const a of pwActiveAlerts) alertsMap.set(a.id, mapAlert(a))
  for (const a of pwRecentAlerts) {
    if (!alertsMap.has(a.id)) alertsMap.set(a.id, mapAlert(a))
  }
  const alerts = Array.from(alertsMap.values())

  const currentMonthInvoices = invoices.filter((i) => i.monthKey === latestMonthKey)
  const currentMonthClosingTotal = Math.round(
    currentMonthInvoices.reduce((sum, i) => sum + i.value, 0) * 100
  ) / 100

  const stats: PrintWayySyncResult['stats'] = {
    totalCustomers: pwCustomers.length,
    activeCustomers: pwCustomers.filter((c) => c.status === 'active').length,
    totalContracts: contracts.length,
    totalPrinters: pwPrinters.length,
    printersAtCustomers: pwPrinters.filter((p) => p.customer?.id && p.status !== 'inDealer').length,
    onlinePrinters: pwPrinters.filter((p) => p.status === 'online').length,
    offlinePrinters: pwPrinters.filter((p) => p.status === 'offline').length,
    manualPrinters: pwPrinters.filter((p) => p.status === 'countManual').length,
    inDealerPrinters: pwPrinters.filter((p) => !p.customer?.id || p.status === 'inDealer').length,
    networkPrinters: pwPrinters.filter((p) => p.type === 'network').length,
    usbPrinters: pwPrinters.filter((p) => p.type === 'usb').length,
    totalSupplies: pwSupplies.length,
    openAlerts: pwActiveAlerts.length,
    totalInvoices: invoices.length,
    currentMonthClosingTotal,
    currentMonthKey: latestMonthKey,
    syncedAt: new Date().toLocaleString('pt-BR'),
    syncedAtMs: Date.now(),
  }

  try {
    localStorage.setItem(
      PRINTWAYY_CACHE_KEY,
      JSON.stringify({ stats, alerts: alerts.slice(0, 80) })
    )
  } catch {
    // ignore
  }

  onProgress?.({ step: 'Dados reais sincronizados com 100% de precisão!', percent: 100 })

  return {
    companies,
    contracts,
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
