import type {
  ClientCompany,
  ClientContract,
  ClientEquipment,
  ClientTicket,
  SupplyOrder,
  CounterReading,
  ClientInvoice,
  PortalSession,
} from '../types/clientPortal'

/**
 * =========================================================================
 * ARMAZENAMENTO LOCAL (CACHE) DO PORTAL ROTTA TECNOLOGIA
 * =========================================================================
 * ZERO DADOS FAKES: todas as empresas, contratos, impressoras, fechamentos
 * e chamados vêm exclusivamente da API oficial do PrintWayy e do Supabase.
 * =========================================================================
 */

const FAKE_IDS = new Set([
  'cli-001',
  'cli-002',
  'cli-003',
  'rotta-estoque-interno',
  'eq-1',
  'eq-2',
  'eq-3',
  'eq-4',
  'eq-5',
  'eq-6',
  'eq-7',
  'tkt-1',
  'tkt-2',
  'tkt-3',
  'sup-1',
  'sup-2',
  'sup-3',
  'cnt-1',
  'cnt-2',
  'cnt-3',
  'cnt-4',
  'inv-1',
  'inv-2',
  'inv-3',
])

export const ALL_CLIENT_COMPANIES: ClientCompany[] = []

export const DEFAULT_CLIENT_COMPANY: ClientCompany = {
  id: 'rotta-admin-context',
  name: 'Rotta Tecnologia',
  tradeName: 'Rotta Tecnologia',
  cnpj: '',
  contractNumber: 'MASTER',
  plan: 'Gestão Geral',
  contactPerson: 'Douglas Rotta',
  email: 'douglas@rottatecnologia.com.br',
  phone: '(46) 98803-7656',
  address: 'Francisco Beltrão',
  city: 'Francisco Beltrão',
  state: 'PR',
  accountManager: 'Douglas Rotta',
  managerPhone: '(46) 98803-7656',
  slaHours: 4,
  totalPrinters: 0,
  monthlyContractValue: 0,
}

export function getEquipmentImage(modelOrIdOrName?: string): string {
  if (!modelOrIdOrName) return '/products/brother-mfc-l6902dw.jpg'
  const lower = modelOrIdOrName.toLowerCase()
  if (lower.includes('kyocera') || lower.includes('3655')) return '/products/kyocera-m3655idn.png'
  if (lower.includes('hp') || lower.includes('404')) return '/products/hp-m404n.png'
  if (lower.includes('epson') || lower.includes('l3250') || lower.includes('m3180') || lower.includes('l3')) {
    return '/products/epson-ecotank-l3250.png'
  }
  if (lower.includes('8900') || lower.includes('3551') || lower.includes('t720') || lower.includes('t530') || lower.includes('t4500') || lower.includes('t830') || lower.includes('color')) {
    return '/products/brother-mfc-l8900cdw.png'
  }
  if (
    lower.includes('zebra') ||
    lower.includes('zd220') ||
    lower.includes('termica') ||
    lower.includes('térmica') ||
    lower.includes('etiquetadora')
  ) {
    return '/products/zebra-zd220.jpg'
  }
  if (lower.includes('6902') || lower.includes('5512') || lower.includes('5212')) {
    return '/products/brother-mfc-l6902dw.jpg'
  }
  if (lower.includes('5652')) return '/products/brother-dcp-l5652dn.jpg'
  return '/products/brother-mfc-l6902dw.jpg'
}

export const DEFAULT_EQUIPMENTS: ClientEquipment[] = []
export const DEFAULT_TICKETS: ClientTicket[] = []
export const DEFAULT_SUPPLY_ORDERS: SupplyOrder[] = []
export const DEFAULT_COUNTER_READINGS: CounterReading[] = []
export const DEFAULT_INVOICES: ClientInvoice[] = []

const STORAGE_KEYS = {
  SESSION: 'rotta_portal_session_v4',
  COMPANIES: 'rotta_client_companies_v4',
  CONTRACTS: 'rotta_client_contracts_v4',
  TICKETS: 'rotta_client_tickets_v4',
  EQUIPMENTS: 'rotta_client_equipments_v4',
  SUPPLIES: 'rotta_client_supplies_v4',
  COUNTERS: 'rotta_client_counters_v4',
  INVOICES: 'rotta_client_invoices_v4',
}

function stripFakeRecords<T extends { id: string }>(items: T[]): T[] {
  return items.filter((item) => item && !FAKE_IDS.has(item.id))
}

export function purgeLegacyFakeStorage(): void {
  try {
    const legacyKeys = [
      'rotta_client_companies_v2',
      'rotta_client_companies_v3',
      'rotta_client_tickets_v3',
      'rotta_client_equipments_v3',
      'rotta_client_supplies_v3',
      'rotta_client_counters_v3',
      'rotta_client_invoices_v3',
    ]
    legacyKeys.forEach((k) => localStorage.removeItem(k))
  } catch {
    // ignore
  }
}

export function getAllClientCompanies(): ClientCompany[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.COMPANIES)
    if (raw) {
      const list: ClientCompany[] = JSON.parse(raw)
      return stripFakeRecords(list)
    }
  } catch (e) {
    console.warn('Erro ao ler empresas:', e)
  }
  return []
}

export function saveClientCompany(company: ClientCompany): void {
  try {
    const list = getAllClientCompanies()
    const updated = [...list.filter((c) => c.id !== company.id), company]
    localStorage.setItem(STORAGE_KEYS.COMPANIES, JSON.stringify(updated))
  } catch (e) {
    console.warn('Erro ao salvar empresa:', e)
  }
}

export function saveAllClientCompanies(companies: ClientCompany[]) {
  try {
    localStorage.setItem(STORAGE_KEYS.COMPANIES, JSON.stringify(stripFakeRecords(companies)))
  } catch (e) {
    console.warn('Erro ao salvar lista de empresas:', e)
  }
}

export function getClientContracts(): ClientContract[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.CONTRACTS)
    if (raw) return JSON.parse(raw)
  } catch (e) {
    console.warn('Erro ao ler contratos:', e)
  }
  return []
}

export function saveClientContracts(contracts: ClientContract[]) {
  try {
    localStorage.setItem(STORAGE_KEYS.CONTRACTS, JSON.stringify(contracts))
  } catch (e) {
    console.warn('Erro ao salvar contratos:', e)
  }
}

export interface RegisterCompanyInput {
  name: string
  tradeName?: string
  cnpj: string
  contactPerson: string
  email: string
  phone: string
  address?: string
  city?: string
  state?: string
}

export function registerNewCompanyAndSetup(input: RegisterCompanyInput): {
  company: ClientCompany
  invoice?: ClientInvoice
} {
  const companyId = `cli-${Date.now()}`
  const contractYear = new Date().getFullYear()
  const contractNum = `ROT-${contractYear}-${Math.floor(1000 + Math.random() * 9000)}`

  const newCompany: ClientCompany = {
    id: companyId,
    name: input.name.trim(),
    tradeName: input.tradeName?.trim() || input.name.trim(),
    cnpj: input.cnpj.trim(),
    status: 'active',
    createdDate: new Date().toLocaleDateString('pt-BR'),
    contractNumber: contractNum,
    plan: 'Aguardando definição contratual',
    contactPerson: input.contactPerson.trim(),
    email: input.email.trim().toLowerCase(),
    phone: input.phone.trim(),
    address: input.address?.trim() || '',
    city: input.city?.trim() || 'Francisco Beltrão',
    state: input.state?.trim() || 'PR',
    accountManager: 'Douglas Rotta',
    managerPhone: '(46) 98803-7656',
    slaHours: 4,
    totalPrinters: 0,
    monthlyContractValue: 0,
  }

  saveClientCompany(newCompany)
  return { company: newCompany }
}

export function getPortalSession(): PortalSession | null {
  try {
    const raw =
      localStorage.getItem(STORAGE_KEYS.SESSION) ||
      localStorage.getItem('rotta_portal_session_v3')
    if (raw) {
      const parsed = JSON.parse(raw)
      if (parsed?.role === 'admin') {
        return {
          ...parsed,
          company: parsed.company && !FAKE_IDS.has(parsed.company.id) ? parsed.company : DEFAULT_CLIENT_COMPANY,
          adminName: 'Douglas Rotta',
        }
      }
      if (parsed?.company && FAKE_IDS.has(parsed.company.id)) {
        return null
      }
      return parsed
    }
  } catch (e) {
    console.warn('Erro ao ler sessão do portal:', e)
  }
  return null
}

export function savePortalSession(session: PortalSession | null) {
  try {
    if (session) {
      localStorage.setItem(STORAGE_KEYS.SESSION, JSON.stringify(session))
    } else {
      localStorage.removeItem(STORAGE_KEYS.SESSION)
      localStorage.removeItem('rotta_portal_session_v3')
    }
  } catch (e) {
    console.warn('Erro ao salvar sessão do portal:', e)
  }
}

export function getClientSession(): ClientCompany | null {
  const session = getPortalSession()
  return session?.company || null
}

export function saveClientSession(company: ClientCompany | null) {
  if (!company) {
    savePortalSession(null)
  } else {
    savePortalSession({ role: 'client', company, adminName: 'Douglas Rotta' })
  }
}

export function getClientTickets(): ClientTicket[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.TICKETS)
    if (raw) return stripFakeRecords(JSON.parse(raw))
  } catch (e) {
    console.warn('Erro ao ler chamados:', e)
  }
  return []
}

export function saveClientTickets(tickets: ClientTicket[]) {
  try {
    localStorage.setItem(STORAGE_KEYS.TICKETS, JSON.stringify(stripFakeRecords(tickets)))
  } catch (e) {
    console.warn('Erro ao salvar chamados:', e)
  }
}

export function getClientEquipments(): ClientEquipment[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.EQUIPMENTS)
    if (raw) {
      const items: ClientEquipment[] = stripFakeRecords(JSON.parse(raw))
      return items.map((eq) => ({
        ...eq,
        image: getEquipmentImage(eq.model || eq.id),
      }))
    }
  } catch (e) {
    console.warn('Erro ao ler equipamentos:', e)
  }
  return []
}

export function saveClientEquipments(equipments: ClientEquipment[]) {
  try {
    localStorage.setItem(STORAGE_KEYS.EQUIPMENTS, JSON.stringify(stripFakeRecords(equipments)))
  } catch (e) {
    console.warn('Erro ao salvar equipamentos:', e)
  }
}

export function getClientSupplies(): SupplyOrder[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.SUPPLIES)
    if (raw) return stripFakeRecords(JSON.parse(raw))
  } catch (e) {
    console.warn('Erro ao ler pedidos de suprimentos:', e)
  }
  return []
}

export function saveClientSupplies(orders: SupplyOrder[]) {
  try {
    localStorage.setItem(STORAGE_KEYS.SUPPLIES, JSON.stringify(stripFakeRecords(orders)))
  } catch (e) {
    console.warn('Erro ao salvar pedidos de suprimentos:', e)
  }
}

export function getClientCounters(): CounterReading[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.COUNTERS)
    if (raw) return stripFakeRecords(JSON.parse(raw))
  } catch (e) {
    console.warn('Erro ao ler contadores:', e)
  }
  return []
}

export function saveClientCounters(counters: CounterReading[]) {
  try {
    localStorage.setItem(STORAGE_KEYS.COUNTERS, JSON.stringify(stripFakeRecords(counters)))
  } catch (e) {
    console.warn('Erro ao salvar contadores:', e)
  }
}

export function getClientInvoices(): ClientInvoice[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.INVOICES)
    if (raw) return stripFakeRecords(JSON.parse(raw))
  } catch (e) {
    console.warn('Erro ao ler faturas:', e)
  }
  return []
}

export function saveClientInvoices(invoices: ClientInvoice[]) {
  try {
    localStorage.setItem(STORAGE_KEYS.INVOICES, JSON.stringify(stripFakeRecords(invoices)))
  } catch (e) {
    console.warn('Erro ao salvar faturas:', e)
  }
}
