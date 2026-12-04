import { useState, useEffect, useMemo } from 'react'
import {
  LayoutDashboard,
  Users,
  Printer,
  Wrench,
  Package,
  Search,
  AlertTriangle,
  Eye,
  Radio,
  DollarSign,
  FileText,
  Plus,
  CheckCircle2,
  ShieldCheck,
  X,
  RefreshCw,
  Database,
  Wifi,
  WifiOff,
  Droplets,
  ChevronDown,
  ChevronRight,
  Menu,
  LogOut,
  ArrowLeft,
  Box,
  Calendar,
  FileCheck2,
  Clock,
  Building2,
} from 'lucide-react'
import type {
  ClientCompany,
  ClientContract,
  ClientEquipment,
  ClientTicket,
  SupplyOrder,
  CounterReading,
  ClientInvoice,
  TicketStatus,
  SupplyOrderStatus,
  TelemetryAlert,
} from '../../types/clientPortal'
import { BrandMark } from '../BrandMark'
import { AdminCustomerDetailModal } from './AdminCustomerDetailModal'
import { AdminInvoice2aViaModal } from './AdminInvoice2aViaModal'
import { checkSupabaseHealth } from '../../services/databaseService'
import {
  testPrintWayyConnection,
  type PrintWayySyncProgress,
  type PrintWayySyncResult,
} from '../../services/printwayyService'

type AdminSection =
  | 'painel'
  | 'clientes'
  | 'impressoras'
  | 'fechamentos'
  | 'contratos'
  | 'alertas'
  | 'suprimentos'
  | 'chamados'
  | 'telemetria'

interface AdminDashboardProps {
  companies: ClientCompany[]
  contracts?: ClientContract[]
  equipments: ClientEquipment[]
  tickets: ClientTicket[]
  supplies: SupplyOrder[]
  counters: CounterReading[]
  invoices: ClientInvoice[]
  onNavigateHome?: () => void
  onLogout?: () => void
  onImpersonateCompany: (company: ClientCompany) => void
  onUpdateTicketStatus: (ticketId: string, newStatus: TicketStatus, techNote?: string) => void
  onUpdateSupplyStatus: (orderId: string, newStatus: SupplyOrderStatus, trackingCode?: string) => void
  onShowToast: (msg: string) => void
  onUpdateContracts?: (newContracts: ClientContract[]) => void
  onUpdateEquipments?: (newEqs: ClientEquipment[]) => void
  onUpdateInvoices?: (newInvs: ClientInvoice[]) => void
  onUpdateCompanies?: (newComps: ClientCompany[]) => void
  telemetryAlerts?: TelemetryAlert[]
  printwayyStats?: PrintWayySyncResult['stats'] | null
  isSyncingPrintWayy?: boolean
  syncProgress?: PrintWayySyncProgress | null
  onSyncPrintWayy?: () => void
}

const MONTHS_SHORT = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

function formatBRL(value: number): string {
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

function getDaysUntilMonthEnd(endMonth?: string | null): number | null {
  if (!endMonth || !/^\d{4}-\d{2}$/.test(endMonth)) return null
  const [y, m] = endMonth.split('-').map(Number)
  const endDate = new Date(y, m, 0) // último dia do mês
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  return Math.ceil((endDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24))
}

export function AdminDashboard({
  companies,
  contracts = [],
  equipments,
  tickets,
  supplies,
  counters,
  invoices,
  onNavigateHome,
  onLogout,
  onImpersonateCompany,
  onUpdateTicketStatus,
  onUpdateSupplyStatus,
  onShowToast,
  onUpdateContracts,
  onUpdateEquipments,
  onUpdateInvoices,
  onUpdateCompanies,
  telemetryAlerts = [],
  printwayyStats = null,
  isSyncingPrintWayy = false,
  syncProgress = null,
  onSyncPrintWayy,
}: AdminDashboardProps) {
  const [section, setSection] = useState<AdminSection>('painel')
  const [financeExpanded, setFinanceExpanded] = useState(true)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  // Filtros
  const [clientSearch, setClientSearch] = useState('')
  const [clientStatusFilter, setClientStatusFilter] = useState<'active' | 'all'>('active')

  const [equipmentSearch, setEquipmentSearch] = useState('')
  const [equipmentFilter, setEquipmentFilter] = useState<
    'todos' | 'online' | 'offline' | 'estoque' | 'toner_baixo'
  >('todos')

  const [contractSearch, setContractSearch] = useState('')

  // Filtros de Fechamentos (Ano + Mês estilo PrintWayy)
  const availableYears = useMemo(() => {
    const years = new Set<number>()
    invoices.forEach((inv) => {
      if (inv.monthKey && /^\d{4}-\d{2}$/.test(inv.monthKey)) {
        years.add(Number(inv.monthKey.slice(0, 4)))
      }
    })
    if (years.size === 0) years.add(new Date().getFullYear())
    return Array.from(years).sort((a, b) => b - a)
  }, [invoices])

  const defaultMonthKey = useMemo(() => {
    if (printwayyStats?.currentMonthKey) return printwayyStats.currentMonthKey
    const keys = invoices
      .map((i) => i.monthKey)
      .filter((k): k is string => Boolean(k && /^\d{4}-\d{2}$/.test(k)))
      .sort()
    return keys[keys.length - 1] || new Date().toISOString().slice(0, 7)
  }, [invoices, printwayyStats?.currentMonthKey])

  const [closingYear, setClosingYear] = useState<number>(() => Number(defaultMonthKey.slice(0, 4)))
  const [closingMonth, setClosingMonth] = useState<number>(() => Number(defaultMonthKey.slice(5, 7)))
  const [closingSearch, setClosingSearch] = useState('')

  useEffect(() => {
    if (defaultMonthKey && /^\d{4}-\d{2}$/.test(defaultMonthKey)) {
      setClosingYear(Number(defaultMonthKey.slice(0, 4)))
      setClosingMonth(Number(defaultMonthKey.slice(5, 7)))
    }
  }, [defaultMonthKey])

  const [alertStatusFilter, setAlertStatusFilter] = useState<'open' | 'all' | 'closed'>('open')
  const [ticketSearch, setTicketSearch] = useState('')
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null)
  const [techNote, setTechNote] = useState('')

  const [selectedSupplyId, setSelectedSupplyId] = useState<string | null>(null)
  const [trackingInput, setTrackingInput] = useState('')

  // Modais
  const [selectedCompanyForDetail, setSelectedCompanyForDetail] = useState<ClientCompany | null>(null)
  const [viewingInvoice2aVia, setViewingInvoice2aVia] = useState<ClientInvoice | null>(null)

  // Modal: Novo Cliente (estilo Print 1 do PrintWayy)
  const [isNewClientModalOpen, setIsNewClientModalOpen] = useState(false)
  const [clType, setClType] = useState<'pj' | 'pf'>('pj')
  const [clTradeName, setClTradeName] = useState('')
  const [clLegalName, setClLegalName] = useState('')
  const [clDoc, setClDoc] = useState('')
  const [clZipCode, setClZipCode] = useState('')
  const [clStreet, setClStreet] = useState('')
  const [clNumber, setClNumber] = useState('')
  const [clComplement, setClComplement] = useState('')
  const [clNeighborhood, setClNeighborhood] = useState('')
  const [clCity, setClCity] = useState('Francisco Beltrão')
  const [clState, setClState] = useState('PR')
  const [clContactName, setClContactName] = useState('')
  const [clEmail, setClEmail] = useState('')
  const [clPhone, setClPhone] = useState('')
  const [clDepartment, setClDepartment] = useState('')

  // Modal: Novo Contrato (estilo Print 2 do PrintWayy)
  const [isNewContractModalOpen, setIsNewContractModalOpen] = useState(false)
  const [ctCustomerId, setCtCustomerId] = useState('')
  const [ctIdentification, setCtIdentification] = useState('')
  const [ctBillingDay, setCtBillingDay] = useState(1)
  const [ctStartMonth, setCtStartMonth] = useState(() => new Date().toISOString().slice(0, 7))
  const [ctEndMonth, setCtEndMonth] = useState('')
  const [ctIndefinite, setCtIndefinite] = useState(true)
  const [ctQuotaPages, setCtQuotaPages] = useState(2500)
  const [ctQuotaCost, setCtQuotaCost] = useState(150)
  const [ctSurplusCost, setCtSurplusCost] = useState(0.05)
  const [ctFixedCost, setCtFixedCost] = useState(0)

  // Saúde das integrações
  const [supabaseHealth, setSupabaseHealth] = useState<{
    ok: boolean
    code?: string
    message: string
  } | null>(null)
  const [pwHealth, setPwHealth] = useState<{
    connected: boolean
    printersCount?: number
    message: string
  } | null>(null)

  useEffect(() => {
    let active = true
    Promise.all([checkSupabaseHealth(), testPrintWayyConnection()]).then(([supa, pw]) => {
      if (!active) return
      setSupabaseHealth(supa)
      setPwHealth(pw)
    })
    return () => {
      active = false
    }
  }, [printwayyStats?.syncedAt])

  // Métricas 100% REAIS
  const activeCompanies = useMemo(
    () => companies.filter((c) => c.status !== 'inactive'),
    [companies]
  )
  const activeAlerts = useMemo(
    () => telemetryAlerts.filter((a) => a.status === 'open'),
    [telemetryAlerts]
  )
  const openTickets = useMemo(
    () => tickets.filter((t) => t.status !== 'concluido'),
    [tickets]
  )
  const pendingSupplies = useMemo(
    () => supplies.filter((s) => s.status !== 'entregue'),
    [supplies]
  )
  const printersOnline = useMemo(
    () => equipments.filter((e) => e.printwayyStatus === 'online').length,
    [equipments]
  )
  const printersOffline = useMemo(
    () => equipments.filter((e) => e.printwayyStatus === 'offline').length,
    [equipments]
  )
  const printersInDealer = useMemo(
    () => equipments.filter((e) => e.printwayyStatus === 'inDealer' || !e.companyId).length,
    [equipments]
  )
  const printersAtCustomers = equipments.length - printersInDealer
  const criticalTonerPrinters = useMemo(
    () =>
      equipments.filter(
        (e) => e.companyId && e.hasSupplyReading && e.tonerBlack >= 0 && e.tonerBlack <= 20
      ),
    [equipments]
  )

  const selectedMonthKey = `${closingYear}-${String(closingMonth).padStart(2, '0')}`
  const monthInvoices = useMemo(
    () => invoices.filter((inv) => inv.monthKey === selectedMonthKey),
    [invoices, selectedMonthKey]
  )
  const filteredMonthInvoices = useMemo(() => {
    if (!closingSearch.trim()) return monthInvoices
    const q = closingSearch.toLowerCase().trim()
    return monthInvoices.filter(
      (i) =>
        (i.companyName || '').toLowerCase().includes(q) ||
        (i.contractName || '').toLowerCase().includes(q) ||
        i.invoiceNumber.toLowerCase().includes(q)
    )
  }, [monthInvoices, closingSearch])

  const selectedMonthTotal = useMemo(
    () => Math.round(monthInvoices.reduce((sum, i) => sum + (Number(i.value) || 0), 0) * 100) / 100,
    [monthInvoices]
  )

  const currentMonthInvoices = useMemo(
    () => invoices.filter((inv) => inv.monthKey === defaultMonthKey),
    [invoices, defaultMonthKey]
  )
  const currentMonthTotal = useMemo(
    () =>
      Math.round(currentMonthInvoices.reduce((sum, i) => sum + (Number(i.value) || 0), 0) * 100) /
      100,
    [currentMonthInvoices]
  )
  const processingInvoicesCount = useMemo(
    () => invoices.filter((i) => i.rawStatus === 'processing' || i.status === 'aberto').length,
    [invoices]
  )

  // Contratos próximos de vencer (próximos 90 dias) — 100% real a partir do endMonth do PrintWayy
  const expiringContracts = useMemo(() => {
    return contracts
      .map((ct) => ({ ct, daysLeft: getDaysUntilMonthEnd(ct.endMonth) }))
      .filter((x): x is { ct: ClientContract; daysLeft: number } => x.daysLeft !== null && x.daysLeft >= 0 && x.daysLeft <= 90)
      .sort((a, b) => a.daysLeft - b.daysLeft)
  }, [contracts])

  // Handlers de criação REAL (Cliente e Contrato)
  const handleCreateClient = (e: React.FormEvent) => {
    e.preventDefault()
    if (!clTradeName.trim() || !clDoc.trim()) {
      onShowToast('Informe o nome do cliente e o CNPJ/CPF.')
      return
    }

    const addressFull = [clStreet.trim(), clNumber.trim() ? `nº ${clNumber.trim()}` : '', clComplement.trim()]
      .filter(Boolean)
      .join(', ')

    const newCompany: ClientCompany = {
      id: `cli-${Date.now()}`,
      name: (clLegalName.trim() || clTradeName.trim()),
      tradeName: clTradeName.trim(),
      cnpj: clDoc.trim(),
      isNaturalPerson: clType === 'pf',
      status: 'active',
      createdDate: new Date().toLocaleDateString('pt-BR'),
      contractNumber: '—',
      plan: 'Aguardando contrato',
      contactPerson: clContactName.trim(),
      email: clEmail.trim().toLowerCase(),
      phone: clPhone.trim(),
      address: addressFull,
      neighborhood: clNeighborhood.trim(),
      zipCode: clZipCode.trim(),
      city: clCity.trim(),
      state: clState.trim().toUpperCase(),
      departments: clDepartment.trim() ? [clDepartment.trim()] : [],
      accountManager: 'Douglas Rotta',
      managerPhone: '(46) 98803-7656',
      slaHours: 4,
      totalPrinters: 0,
      monthlyContractValue: 0,
    }

    onUpdateCompanies?.([newCompany, ...companies])
    setIsNewClientModalOpen(false)
    setClTradeName('')
    setClLegalName('')
    setClDoc('')
    setClZipCode('')
    setClStreet('')
    setClNumber('')
    setClComplement('')
    setClNeighborhood('')
    setClContactName('')
    setClEmail('')
    setClPhone('')
    setClDepartment('')
    onShowToast(`Cliente "${newCompany.tradeName}" cadastrado e salvo no Supabase!`)
  }

  const handleCreateContract = (e: React.FormEvent) => {
    e.preventDefault()
    const targetCustomer = companies.find((c) => c.id === ctCustomerId)
    if (!targetCustomer) {
      onShowToast('Selecione um cliente para vincular o contrato.')
      return
    }
    if (!ctIdentification.trim()) {
      onShowToast('Informe a identificação do contrato (ex.: Matriz, Filial).')
      return
    }

    const monthlyVal = Math.round((Number(ctQuotaCost) + Number(ctFixedCost)) * 100) / 100
    const newContract: ClientContract = {
      id: `ctr-${Date.now()}`,
      customerId: targetCustomer.id,
      customerName: targetCustomer.tradeName || targetCustomer.name,
      identification: ctIdentification.trim(),
      billingStartDay: Number(ctBillingDay) || 1,
      startMonth: ctStartMonth,
      endMonth: ctIndefinite ? null : ctEndMonth || null,
      numberOfPrinters: equipments.filter((eq) => eq.companyId === targetCustomer.id).length,
      monthlyValue: monthlyVal,
      costs: [
        {
          id: `cost-${Date.now()}`,
          type: 'quotaAndFixedCostPerSurplusPage',
          quota: Number(ctQuotaPages) || 0,
          quotaCost: Number(ctQuotaCost) || 0,
          costPerPage: 0,
          costPerSurplusPage: Number(ctSurplusCost) || 0,
        },
      ],
      printers: [],
    }

    onUpdateContracts?.([newContract, ...contracts])

    // Atualiza o resumo na empresa
    if (onUpdateCompanies) {
      const updatedCompanies = companies.map((c) =>
        c.id === targetCustomer.id
          ? {
              ...c,
              contractNumber: newContract.identification,
              plan: `Franquia ${ctQuotaPages.toLocaleString('pt-BR')} págs • Exc. R$ ${ctSurplusCost.toFixed(2).replace('.', ',')}`,
              monthlyContractValue: Math.round((c.monthlyContractValue + monthlyVal) * 100) / 100,
            }
          : c
      )
      onUpdateCompanies(updatedCompanies)
    }

    setIsNewContractModalOpen(false)
    setCtIdentification('')
    onShowToast(`Contrato "${newContract.identification}" criado para ${targetCustomer.tradeName}!`)
  }

  const handleTicketStatusChange = (ticketId: string, newStatus: TicketStatus) => {
    onUpdateTicketStatus(ticketId, newStatus, techNote || undefined)
    setTechNote('')
    setSelectedTicketId(null)
  }

  const handleSupplyStatusChange = (orderId: string, newStatus: SupplyOrderStatus) => {
    onUpdateSupplyStatus(orderId, newStatus, trackingInput || undefined)
    setTrackingInput('')
    setSelectedSupplyId(null)
  }

  const navigateTo = (target: AdminSection) => {
    setSection(target)
    setMobileMenuOpen(false)
  }

  // Contagem de meses com fechamentos pendentes no ano selecionado (para badges na barra de meses)
  const pendingByMonthIndex = useMemo(() => {
    const map: Record<number, number> = {}
    invoices.forEach((inv) => {
      if (!inv.monthKey || !inv.monthKey.startsWith(`${closingYear}-`)) return
      if (inv.rawStatus === 'processing' || inv.status === 'aberto') {
        const m = Number(inv.monthKey.slice(5, 7))
        map[m] = (map[m] || 0) + 1
      }
    })
    return map
  }, [invoices, closingYear])

  // Sidebar Content (reutilizada no Desktop fixo e no Drawer Mobile)
  const renderSidebarContent = () => (
    <div className="flex flex-col h-full bg-white border-r border-slate-200">
      {/* Cabeçalho da Sidebar com Marca Rotta */}
      <div className="bg-gradient-to-br from-slate-950 via-rotta-navy to-rotta-blue p-5 text-white">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-white/15 p-1.5 flex items-center justify-center">
              <BrandMark className="h-full w-auto" variant="symbol" />
            </div>
            <div>
              <div className="text-sm font-black tracking-tight leading-none">ROTTA</div>
              <div className="text-[10px] font-bold tracking-widest text-blue-200 uppercase">
                Gestão Master
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="lg:hidden p-1.5 rounded-lg bg-white/10 text-white"
          >
            <X size={16} />
          </button>
        </div>
        <div className="mt-3 pt-3 border-t border-white/10 flex items-center justify-between text-[11px] text-slate-300">
          <span className="truncate font-semibold">Douglas Rotta</span>
          <span
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
              pwHealth?.connected ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-200'
            }`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${pwHealth?.connected ? 'bg-emerald-400' : 'bg-amber-400'}`} />
            {pwHealth?.connected ? 'PrintWayy' : 'Offline'}
          </span>
        </div>
      </div>

      {/* Navegação por Categorias */}
      <nav className="flex-1 overflow-y-auto p-3 space-y-5 text-xs">
        {/* Categoria: Principal */}
        <div className="space-y-1">
          <div className="px-3 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
            Principal
          </div>
          <button
            type="button"
            onClick={() => navigateTo('painel')}
            className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl font-bold transition-colors cursor-pointer ${
              section === 'painel'
                ? 'bg-rotta-navy text-white shadow-xs'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            <span className="flex items-center gap-2.5">
              <LayoutDashboard size={16} />
              Painel Geral
            </span>
          </button>
        </div>

        {/* Categoria: Cadastros & Parque */}
        <div className="space-y-1">
          <div className="px-3 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
            Cadastros & Parque
          </div>
          <button
            type="button"
            onClick={() => navigateTo('clientes')}
            className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl font-bold transition-colors cursor-pointer ${
              section === 'clientes'
                ? 'bg-rotta-navy text-white shadow-xs'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            <span className="flex items-center gap-2.5">
              <Users size={16} />
              Clientes
            </span>
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                section === 'clientes' ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
              }`}
            >
              {activeCompanies.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => navigateTo('impressoras')}
            className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl font-bold transition-colors cursor-pointer ${
              section === 'impressoras'
                ? 'bg-rotta-navy text-white shadow-xs'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            <span className="flex items-center gap-2.5">
              <Printer size={16} />
              Impressoras
            </span>
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                section === 'impressoras' ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
              }`}
            >
              {equipments.length}
            </span>
          </button>
        </div>

        {/* Categoria: Financeiro (Expansível) */}
        <div className="space-y-1">
          <div className="px-3 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
            Financeiro
          </div>
          <button
            type="button"
            onClick={() => setFinanceExpanded((prev) => !prev)}
            className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl font-bold transition-colors cursor-pointer ${
              section === 'fechamentos' || section === 'contratos'
                ? 'bg-blue-50 text-rotta-navy'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            <span className="flex items-center gap-2.5">
              <DollarSign size={16} />
              Financeiro
            </span>
            {financeExpanded ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
          </button>

          {financeExpanded && (
            <div className="pl-4 space-y-1 border-l-2 border-slate-100 ml-4">
              <button
                type="button"
                onClick={() => navigateTo('fechamentos')}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-xl font-semibold transition-colors cursor-pointer ${
                  section === 'fechamentos'
                    ? 'bg-rotta-navy text-white shadow-xs'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <span className="flex items-center gap-2">
                  <Calendar size={14} />
                  Fechamentos
                </span>
                {currentMonthInvoices.length > 0 && (
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                      section === 'fechamentos' ? 'bg-white/20 text-white' : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {currentMonthInvoices.length}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => navigateTo('contratos')}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-xl font-semibold transition-colors cursor-pointer ${
                  section === 'contratos'
                    ? 'bg-rotta-navy text-white shadow-xs'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <span className="flex items-center gap-2">
                  <FileCheck2 size={14} />
                  Contratos
                </span>
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                    section === 'contratos' ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {contracts.length}
                </span>
              </button>
            </div>
          )}
        </div>

        {/* Categoria: Operação & Suporte */}
        <div className="space-y-1">
          <div className="px-3 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
            Operação & Suporte
          </div>
          <button
            type="button"
            onClick={() => navigateTo('alertas')}
            className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl font-bold transition-colors cursor-pointer ${
              section === 'alertas'
                ? 'bg-rotta-navy text-white shadow-xs'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            <span className="flex items-center gap-2.5">
              <AlertTriangle size={16} />
              Alertas
            </span>
            {activeAlerts.length > 0 && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-rose-600 text-white">
                {activeAlerts.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => navigateTo('suprimentos')}
            className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl font-bold transition-colors cursor-pointer ${
              section === 'suprimentos'
                ? 'bg-rotta-navy text-white shadow-xs'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            <span className="flex items-center gap-2.5">
              <Package size={16} />
              Suprimentos
            </span>
            {(criticalTonerPrinters.length > 0 || pendingSupplies.length > 0) && (
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                  section === 'suprimentos' ? 'bg-white/20 text-white' : 'bg-amber-100 text-amber-800'
                }`}
              >
                {criticalTonerPrinters.length + pendingSupplies.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => navigateTo('chamados')}
            className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl font-bold transition-colors cursor-pointer ${
              section === 'chamados'
                ? 'bg-rotta-navy text-white shadow-xs'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            <span className="flex items-center gap-2.5">
              <Wrench size={16} />
              Chamados
            </span>
            {openTickets.length > 0 && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-500 text-white">
                {openTickets.length}
              </span>
            )}
          </button>
        </div>

        {/* Categoria: Sistema */}
        <div className="space-y-1">
          <div className="px-3 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
            Sistema & Conexões
          </div>
          <button
            type="button"
            onClick={() => navigateTo('telemetria')}
            className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl font-bold transition-colors cursor-pointer ${
              section === 'telemetria'
                ? 'bg-rotta-navy text-white shadow-xs'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            <span className="flex items-center gap-2.5">
              <Radio size={16} />
              Conexões & Nuvem
            </span>
          </button>
        </div>
      </nav>

      {/* Rodapé da Sidebar */}
      <div className="p-3 border-t border-slate-200 space-y-1.5">
        {onNavigateHome && (
          <button
            type="button"
            onClick={onNavigateHome}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <ArrowLeft size={14} />
            Site Principal
          </button>
        )}
        {onLogout && (
          <button
            type="button"
            onClick={onLogout}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 transition-colors cursor-pointer"
          >
            <LogOut size={14} />
            Sair do Painel
          </button>
        )}
      </div>
    </div>
  )

  return (
    <div className="flex min-h-screen w-full">
      {/* Sidebar Desktop Fixa */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {renderSidebarContent()}
      </aside>

      {/* Sidebar Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-10 w-68 max-w-[85vw] h-full">
            {renderSidebarContent()}
          </div>
        </div>
      )}

      {/* Área Principal de Conteúdo */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Topbar Compacta */}
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200 px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-100"
            >
              <Menu size={18} />
            </button>
            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-black text-slate-900 truncate">
                {section === 'painel' && 'Painel Geral — Rotta Tecnologia'}
                {section === 'clientes' && 'Clientes Corporativos'}
                {section === 'impressoras' && 'Parque de Impressoras'}
                {section === 'fechamentos' && 'Financeiro › Fechamentos'}
                {section === 'contratos' && 'Financeiro › Contratos'}
                {section === 'alertas' && 'Monitoramento de Alertas'}
                {section === 'suprimentos' && 'Suprimentos & Toners'}
                {section === 'chamados' && 'Chamados Técnicos'}
                {section === 'telemetria' && 'Conexões PrintWayy & Supabase'}
              </h1>
              <p className="text-[11px] text-slate-400 truncate hidden sm:block">
                {printwayyStats
                  ? `Dados reais PrintWayy • Última sincronização: ${printwayyStats.syncedAt}`
                  : 'Clique em "Sincronizar PrintWayy" para atualizar dados em tempo real'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {onSyncPrintWayy && (
              <button
                type="button"
                onClick={onSyncPrintWayy}
                disabled={isSyncingPrintWayy}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white px-3.5 py-2 text-xs font-bold shadow-xs transition-all cursor-pointer"
              >
                <RefreshCw size={14} className={isSyncingPrintWayy ? 'animate-spin' : ''} />
                <span className="hidden sm:inline">
                  {isSyncingPrintWayy ? 'Sincronizando...' : 'Sincronizar PrintWayy'}
                </span>
              </button>
            )}
          </div>
        </header>

        {/* Barra de Progresso de Sincronização */}
        {syncProgress && (
          <div className="bg-slate-900 text-white px-6 py-2.5 border-b border-slate-800">
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="font-semibold text-emerald-300 flex items-center gap-2">
                <RefreshCw size={13} className="animate-spin" />
                {syncProgress.step}
              </span>
              <span className="font-mono font-bold">{syncProgress.percent}%</span>
            </div>
            <div className="h-1.5 rounded-full bg-white/15 overflow-hidden">
              <div
                className="h-full bg-emerald-400 transition-all duration-300"
                style={{ width: `${syncProgress.percent}%` }}
              />
            </div>
          </div>
        )}

        <main className="p-4 sm:p-6 lg:p-8 flex-1 space-y-6 max-w-[1440px] w-full mx-auto">
          {/* ════════════════════════════════════════════════════════════════ */}
          {/* 1. PAINEL GERAL (KPIs Reais estilo Print 5 + "Pra resolver hoje" Print 6) */}
          {/* ════════════════════════════════════════════════════════════════ */}
          {section === 'painel' && (
            <div className="space-y-6">
              {/* KPIs Principais (100% dados reais) */}
              <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
                <button
                  type="button"
                  onClick={() => navigateTo('clientes')}
                  className="text-left rounded-2xl bg-white p-5 border border-slate-200 hover:border-rotta-blue transition-all shadow-2xs cursor-pointer"
                >
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Clientes Ativos
                  </span>
                  <div className="text-3xl font-black text-slate-900 mt-1">
                    {activeCompanies.length}
                  </div>
                  <span className="text-[11px] text-slate-500 block mt-1">
                    {companies.length} cadastrados no total
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => navigateTo('impressoras')}
                  className="text-left rounded-2xl bg-white p-5 border border-slate-200 hover:border-rotta-blue transition-all shadow-2xs cursor-pointer"
                >
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Impressoras
                  </span>
                  <div className="text-3xl font-black text-slate-900 mt-1">
                    {equipments.length}
                  </div>
                  <span className="text-[11px] text-emerald-700 font-semibold block mt-1">
                    {printersAtCustomers} em clientes • {printersInDealer} estoque
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => navigateTo('contratos')}
                  className="text-left rounded-2xl bg-white p-5 border border-slate-200 hover:border-rotta-blue transition-all shadow-2xs cursor-pointer"
                >
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Contratos Ativos
                  </span>
                  <div className="text-3xl font-black text-slate-900 mt-1">
                    {contracts.length}
                  </div>
                  <span className="text-[11px] text-slate-500 block mt-1">
                    PrintWayy + Portal
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => navigateTo('fechamentos')}
                  className="text-left rounded-2xl bg-white p-5 border border-slate-200 hover:border-rotta-blue transition-all shadow-2xs cursor-pointer"
                >
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Fechamento Atual
                  </span>
                  <div className="text-2xl sm:text-3xl font-black text-rotta-navy mt-1">
                    {formatBRL(currentMonthTotal)}
                  </div>
                  <span className="text-[11px] text-slate-500 block mt-1">
                    {currentMonthInvoices.length} fechamentos ({defaultMonthKey})
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => navigateTo('alertas')}
                  className="col-span-2 lg:col-span-1 text-left rounded-2xl bg-white p-5 border border-slate-200 hover:border-rose-400 transition-all shadow-2xs cursor-pointer"
                >
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Alertas Ativos
                  </span>
                  <div
                    className={`text-3xl font-black mt-1 ${
                      activeAlerts.length > 0 ? 'text-rose-600' : 'text-emerald-600'
                    }`}
                  >
                    {activeAlerts.length}
                  </div>
                  <span className="text-[11px] text-slate-500 block mt-1">
                    {printersOnline} online • {printersOffline} sem comunicação
                  </span>
                </button>
              </div>

              {/* Resumo Visual do Parque (igual Print 5) */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                <div className="rounded-2xl bg-white p-5 border border-slate-200 shadow-2xs space-y-3">
                  <h3 className="font-extrabold text-slate-900 text-sm">Distribuição do Parque</h3>
                  <div className="space-y-2">
                    <div className="flex justify-between">
                      <span className="text-slate-600 flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                        Nos clientes
                      </span>
                      <span className="font-mono font-bold text-slate-900">{printersAtCustomers}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-600 flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-slate-400" />
                        Na sua empresa (Estoque)
                      </span>
                      <span className="font-mono font-bold text-slate-900">{printersInDealer}</span>
                    </div>
                  </div>
                </div>

                <div className="rounded-2xl bg-white p-5 border border-slate-200 shadow-2xs space-y-3">
                  <h3 className="font-extrabold text-slate-900 text-sm">Status de Comunicação</h3>
                  <div className="space-y-2">
                    <div className="flex justify-between">
                      <span className="text-slate-600 flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                        Comunicação OK (Online)
                      </span>
                      <span className="font-mono font-bold text-emerald-700">{printersOnline}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-600 flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
                        Falha de comunicação (Offline)
                      </span>
                      <span className="font-mono font-bold text-rose-700">{printersOffline}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-600 flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-blue-500" />
                        Contadores manuais
                      </span>
                      <span className="font-mono font-bold text-slate-900">
                        {equipments.filter((e) => e.printwayyStatus === 'countManual').length}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="rounded-2xl bg-white p-5 border border-slate-200 shadow-2xs space-y-3">
                  <h3 className="font-extrabold text-slate-900 text-sm">Tipo de Conexão</h3>
                  <div className="space-y-2">
                    <div className="flex justify-between">
                      <span className="text-slate-600 flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-rotta-blue" />
                        Rede (TCP/IP)
                      </span>
                      <span className="font-mono font-bold text-slate-900">
                        {equipments.filter((e) => e.connectionType === 'Rede').length}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-600 flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-indigo-500" />
                        USB
                      </span>
                      <span className="font-mono font-bold text-slate-900">
                        {equipments.filter((e) => e.connectionType === 'USB').length}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Bloco "Pra resolver hoje" (Estilo Print 6 — 100% baseado em dados reais!) */}
              <div className="rounded-2xl bg-white border border-slate-200 shadow-2xs overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
                  <h2 className="text-base font-black text-slate-900">Pra resolver hoje</h2>
                  <span className="text-[11px] text-slate-400">Cada linha leva direto à tela certa</span>
                </div>

                <div className="divide-y divide-slate-100">
                  {processingInvoicesCount > 0 && (
                    <div className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="border-l-4 border-slate-900 pl-3.5">
                        <p className="text-sm font-bold text-slate-900">
                          {processingInvoicesCount} fechamento(s) em processamento no PrintWayy
                        </p>
                        <p className="text-xs text-slate-500">
                          Mês atual ({defaultMonthKey}): {currentMonthInvoices.length} contratos somando{' '}
                          <strong>{formatBRL(currentMonthTotal)}</strong>.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => navigateTo('fechamentos')}
                        className="shrink-0 px-4 py-2 rounded-xl bg-slate-900 hover:bg-rotta-blue text-white text-xs font-bold transition-colors cursor-pointer"
                      >
                        Ver no Fechamento
                      </button>
                    </div>
                  )}

                  {activeAlerts.length > 0 && (
                    <div className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="border-l-4 border-rose-600 pl-3.5">
                        <p className="text-sm font-bold text-slate-900">
                          {activeAlerts.length} alerta(s) ativo(s) nas impressoras monitoradas
                        </p>
                        <p className="text-xs text-slate-500">
                          Inclui {printersOffline} impressora(s) sem comunicação com o coletor PrintWayy.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => navigateTo('alertas')}
                        className="shrink-0 px-4 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-800 text-xs font-bold transition-colors cursor-pointer"
                      >
                        Ver Alertas
                      </button>
                    </div>
                  )}

                  {criticalTonerPrinters.length > 0 && (
                    <div className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="border-l-4 border-amber-500 pl-3.5">
                        <p className="text-sm font-bold text-slate-900">
                          {criticalTonerPrinters.length} máquina(s) com toner ou tinta em nível crítico (&lt;= 20%)
                        </p>
                        <p className="text-xs text-slate-500">
                          Menor nível atual: {criticalTonerPrinters.slice().sort((a, b) => a.tonerBlack - b.tonerBlack)[0]?.companyName} ({criticalTonerPrinters.slice().sort((a, b) => a.tonerBlack - b.tonerBlack)[0]?.tonerBlack}%).
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => navigateTo('suprimentos')}
                        className="shrink-0 px-4 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-800 text-xs font-bold transition-colors cursor-pointer"
                      >
                        Ver Suprimentos
                      </button>
                    </div>
                  )}

                  {expiringContracts.slice(0, 3).map(({ ct, daysLeft }) => (
                    <div
                      key={ct.id}
                      className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="border-l-4 border-amber-400 pl-3.5">
                        <p className="text-sm font-bold text-slate-900">
                          Contrato {ct.identification} de {ct.customerName} vence em {daysLeft} dia(s)
                        </p>
                        <p className="text-xs text-slate-500">
                          Vigência cadastrada até {ct.endMonth} • Valor mensal atual: {formatBRL(ct.monthlyValue)}.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => navigateTo('contratos')}
                        className="shrink-0 px-4 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-800 text-xs font-bold transition-colors cursor-pointer"
                      >
                        Ver Contrato
                      </button>
                    </div>
                  ))}

                  {openTickets.length > 0 && (
                    <div className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="border-l-4 border-rotta-blue pl-3.5">
                        <p className="text-sm font-bold text-slate-900">
                          {openTickets.length} chamado(s) técnico(s) aguardando atendimento
                        </p>
                        <p className="text-xs text-slate-500">
                          Abertos diretamente pelos clientes no Portal.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => navigateTo('chamados')}
                        className="shrink-0 px-4 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-800 text-xs font-bold transition-colors cursor-pointer"
                      >
                        Ver Chamados
                      </button>
                    </div>
                  )}

                  {companies.length === 0 && (
                    <div className="px-6 py-8 text-center space-y-2">
                      <p className="text-sm font-bold text-slate-700">
                        Nenhum dado carregado ainda.
                      </p>
                      <p className="text-xs text-slate-500">
                        Clique em <strong>Sincronizar PrintWayy</strong> no topo para importar seus clientes, contratos, fechamentos e impressoras reais.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ════════════════════════════════════════════════════════════════ */}
          {/* 2. CLIENTES (Lista real + Botão "+ Novo Cliente" estilo Print 1) */}
          {/* ════════════════════════════════════════════════════════════════ */}
          {section === 'clientes' && (
            <div className="space-y-4">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="flex items-center gap-2 flex-wrap">
                  <div className="relative w-full sm:w-80">
                    <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={clientSearch}
                      onChange={(e) => setClientSearch(e.target.value)}
                      placeholder="Buscar por nome, razão social, CNPJ/CPF ou cidade..."
                      className="w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 py-2 text-xs text-slate-800 focus:border-rotta-blue focus:outline-none"
                    />
                  </div>
                  <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-xl p-1">
                    <button
                      type="button"
                      onClick={() => setClientStatusFilter('active')}
                      className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                        clientStatusFilter === 'active'
                          ? 'bg-rotta-navy text-white'
                          : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      Ativos ({activeCompanies.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setClientStatusFilter('all')}
                      className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                        clientStatusFilter === 'all'
                          ? 'bg-rotta-navy text-white'
                          : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      Todos ({companies.length})
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setIsNewClientModalOpen(true)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-rotta-navy hover:bg-rotta-blue text-white px-4 py-2 text-xs font-bold shadow-xs transition-colors cursor-pointer"
                >
                  <Plus size={15} />
                  <span>Novo Cliente</span>
                </button>
              </div>

              <div className="rounded-2xl bg-white border border-slate-200 shadow-2xs overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase text-slate-500">
                      <tr>
                        <th className="py-3 px-4">Cliente / Razão Social</th>
                        <th className="py-3 px-4">CNPJ / CPF</th>
                        <th className="py-3 px-4">Cidade / UF</th>
                        <th className="py-3 px-4 text-center">Impressoras</th>
                        <th className="py-3 px-4 text-right">Mensalidade</th>
                        <th className="py-3 px-4 text-right">Ações</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {companies
                        .filter((c) => (clientStatusFilter === 'active' ? c.status !== 'inactive' : true))
                        .filter((c) => {
                          if (!clientSearch.trim()) return true
                          const q = clientSearch.toLowerCase().trim()
                          const qNum = q.replace(/\D/g, '')
                          return (
                            c.tradeName.toLowerCase().includes(q) ||
                            c.name.toLowerCase().includes(q) ||
                            c.city.toLowerCase().includes(q) ||
                            (qNum.length >= 3 && c.cnpj.replace(/\D/g, '').includes(qNum))
                          )
                        })
                        .map((comp) => {
                          const compEqCount = equipments.filter((e) => e.companyId === comp.id).length
                          return (
                            <tr key={comp.id} className="hover:bg-slate-50/80 transition-colors">
                              <td className="py-3 px-4">
                                <span className="font-bold text-slate-900 block">{comp.tradeName}</span>
                                {comp.name !== comp.tradeName && (
                                  <span className="text-[11px] text-slate-500 block">{comp.name}</span>
                                )}
                              </td>
                              <td className="py-3 px-4 font-mono text-slate-700">
                                {comp.cnpj || <span className="text-slate-400">Não informado</span>}
                              </td>
                              <td className="py-3 px-4 text-slate-600">
                                {comp.city ? `${comp.city}${comp.state ? ` - ${comp.state}` : ''}` : '—'}
                              </td>
                              <td className="py-3 px-4 text-center font-bold text-rotta-navy">
                                {compEqCount}
                              </td>
                              <td className="py-3 px-4 text-right font-mono font-bold text-slate-900">
                                {formatBRL(comp.monthlyContractValue)}
                              </td>
                              <td className="py-3 px-4 text-right">
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => setSelectedCompanyForDetail(comp)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-rotta-blue font-bold text-[11px] cursor-pointer"
                                  >
                                    <FileText size={12} />
                                    Detalhes
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => onImpersonateCompany(comp)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-rotta-blue text-white font-bold text-[11px] cursor-pointer"
                                    title="Entrar no Portal como este cliente"
                                  >
                                    <Eye size={12} />
                                    Portal
                                  </button>
                                </div>
                              </td>
                            </tr>
                          )
                        })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ════════════════════════════════════════════════════════════════ */}
          {/* 3. IMPRESSORAS (Tabela limpa estilo Print 3 do PrintWayy)        */}
          {/* ════════════════════════════════════════════════════════════════ */}
          {section === 'impressoras' && (
            <div className="space-y-4">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="relative w-full sm:w-80">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={equipmentSearch}
                    onChange={(e) => setEquipmentSearch(e.target.value)}
                    placeholder="Buscar fabricante, modelo, série, IP ou cliente..."
                    className="w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 py-2 text-xs text-slate-800 focus:border-rotta-blue focus:outline-none"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: 'todos', label: `Todas (${equipments.length})` },
                      { id: 'online', label: `Online (${printersOnline})` },
                      { id: 'offline', label: `Offline (${printersOffline})` },
                      { id: 'estoque', label: `Estoque (${printersInDealer})` },
                      { id: 'toner_baixo', label: `Toner <= 20% (${criticalTonerPrinters.length})` },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setEquipmentFilter(f.id)}
                      className={`px-3 py-1.5 rounded-xl text-[11px] font-bold transition-colors cursor-pointer ${
                        equipmentFilter === f.id
                          ? 'bg-rotta-navy text-white'
                          : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl bg-white border border-slate-200 shadow-2xs overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase text-slate-500">
                      <tr>
                        <th className="py-3 px-3.5 text-center">Situação</th>
                        <th className="py-3 px-3 text-center">Cor</th>
                        <th className="py-3 px-3.5">Fabricante</th>
                        <th className="py-3 px-3.5">Modelo</th>
                        <th className="py-3 px-3.5">Número de Série</th>
                        <th className="py-3 px-3.5">Conexão</th>
                        <th className="py-3 px-3.5">Cliente</th>
                        <th className="py-3 px-3.5 text-right">Contador P&B</th>
                        <th className="py-3 px-3.5 text-center">Toner Preto</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {equipments
                        .filter((eq) => {
                          if (equipmentFilter === 'online' && eq.printwayyStatus !== 'online') return false
                          if (equipmentFilter === 'offline' && eq.printwayyStatus !== 'offline') return false
                          if (equipmentFilter === 'estoque' && eq.printwayyStatus !== 'inDealer' && eq.companyId) return false
                          if (
                            equipmentFilter === 'toner_baixo' &&
                            (!eq.hasSupplyReading || eq.tonerBlack < 0 || eq.tonerBlack > 20)
                          ) {
                            return false
                          }
                          if (!equipmentSearch.trim()) return true
                          const q = equipmentSearch.toLowerCase().trim()
                          return (
                            eq.brand.toLowerCase().includes(q) ||
                            eq.model.toLowerCase().includes(q) ||
                            eq.serialNumber.toLowerCase().includes(q) ||
                            (eq.companyName || '').toLowerCase().includes(q) ||
                            (eq.ipAddress || '').toLowerCase().includes(q)
                          )
                        })
                        .map((eq) => (
                          <tr key={eq.id} className="hover:bg-slate-50/80 transition-colors">
                            <td className="py-3 px-3.5 text-center">
                              {eq.printwayyStatus === 'online' && (
                                <span
                                  title="Online (Comunicação OK)"
                                  className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-emerald-100 text-emerald-600"
                                >
                                  <CheckCircle2 size={14} />
                                </span>
                              )}
                              {eq.printwayyStatus === 'offline' && (
                                <span
                                  title="Offline (Sem comunicação)"
                                  className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-rose-100 text-rose-600"
                                >
                                  <WifiOff size={13} />
                                </span>
                              )}
                              {eq.printwayyStatus === 'countManual' && (
                                <span
                                  title="Contagem manual"
                                  className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-blue-100 text-blue-600"
                                >
                                  <Clock size={13} />
                                </span>
                              )}
                              {(eq.printwayyStatus === 'inDealer' || !eq.printwayyStatus) && (
                                <span
                                  title="No estoque / revenda"
                                  className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-slate-200 text-slate-700"
                                >
                                  <Box size={13} />
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-3 text-center">
                              {eq.colorMode === 'colorful' ? (
                                <span
                                  title="Colorida"
                                  className="inline-flex items-center gap-0.5"
                                >
                                  <span className="w-2 h-2 rounded-full bg-cyan-400" />
                                  <span className="w-2 h-2 rounded-full bg-fuchsia-500" />
                                  <span className="w-2 h-2 rounded-full bg-yellow-400" />
                                </span>
                              ) : (
                                <span
                                  title="Monocromática (P&B)"
                                  className="inline-flex items-center gap-0.5"
                                >
                                  <span className="w-2 h-2 rounded-full bg-slate-800" />
                                  <span className="w-2 h-2 rounded-full bg-slate-400" />
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-3.5 font-semibold text-slate-700">{eq.brand || '—'}</td>
                            <td className="py-3 px-3.5 font-bold text-slate-900">{eq.model}</td>
                            <td className="py-3 px-3.5 font-mono text-slate-600">{eq.serialNumber || '—'}</td>
                            <td className="py-3 px-3.5 text-slate-600">
                              {eq.connectionType && eq.connectionType !== 'Desconhecido' ? (
                                <span>
                                  {eq.connectionType}
                                  {eq.ipAddress && (
                                    <span className="block font-mono text-[10px] text-rotta-blue">
                                      {eq.ipAddress}
                                    </span>
                                  )}
                                </span>
                              ) : (
                                <span className="text-slate-400">—</span>
                              )}
                            </td>
                            <td className="py-3 px-3.5">
                              <span
                                className={`font-semibold ${
                                  !eq.companyId ? 'text-slate-400 italic' : 'text-slate-800'
                                }`}
                              >
                                {eq.companyName || '—'}
                              </span>
                            </td>
                            <td className="py-3 px-3.5 text-right font-mono font-bold text-slate-800">
                              {eq.currentCounterMono > 0
                                ? eq.currentCounterMono.toLocaleString('pt-BR')
                                : '—'}
                            </td>
                            <td className="py-3 px-3.5 text-center">
                              {eq.hasSupplyReading && eq.tonerBlack >= 0 ? (
                                <span
                                  className={`inline-block px-2 py-0.5 rounded-full font-bold text-[11px] ${
                                    eq.tonerBlack <= 20
                                      ? 'bg-rose-100 text-rose-700'
                                      : 'bg-emerald-50 text-emerald-700'
                                  }`}
                                >
                                  {eq.tonerBlack}%
                                </span>
                              ) : (
                                <span className="text-slate-400">—</span>
                              )}
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ════════════════════════════════════════════════════════════════ */}
          {/* 4. FINANCEIRO › FECHAMENTOS (Idêntico ao Print 4 — Valores 100% Reais) */}
          {/* ════════════════════════════════════════════════════════════════ */}
          {section === 'fechamentos' && (
            <div className="space-y-4">
              {/* Barra de Ano + Meses + Resumo Total */}
              <div className="rounded-2xl bg-white p-4 border border-slate-200 shadow-2xs space-y-4">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div className="flex items-center gap-2 flex-wrap">
                    <select
                      value={closingYear}
                      onChange={(e) => setClosingYear(Number(e.target.value))}
                      className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-extrabold text-slate-800 focus:outline-none"
                    >
                      {availableYears.map((y) => (
                        <option key={y} value={y}>
                          {y}
                        </option>
                      ))}
                    </select>

                    <div className="flex items-center gap-1 flex-wrap">
                      {MONTHS_SHORT.map((mLabel, idx) => {
                        const mNum = idx + 1
                        const isActive = closingMonth === mNum
                        const pend = pendingByMonthIndex[mNum] || 0
                        return (
                          <button
                            key={mLabel}
                            type="button"
                            onClick={() => setClosingMonth(mNum)}
                            className={`relative px-2.5 py-1.5 rounded-lg text-xs font-bold uppercase transition-colors cursor-pointer ${
                              isActive
                                ? 'bg-rotta-blue text-white shadow-2xs'
                                : 'bg-slate-50 text-slate-600 hover:bg-slate-100'
                            }`}
                          >
                            {mLabel}
                            {pend > 0 && (
                              <span className="ml-1 inline-flex items-center justify-center px-1 min-w-[16px] h-4 rounded-full bg-amber-400 text-slate-950 text-[9px] font-black">
                                {pend}
                              </span>
                            )}
                          </button>
                        )
                      })}
                    </div>
                  </div>

                  <div className="relative w-full lg:w-64">
                    <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={closingSearch}
                      onChange={(e) => setClosingSearch(e.target.value)}
                      placeholder="Filtrar cliente ou contrato..."
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-8 pr-3 py-1.5 text-xs text-slate-800 focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-3 border-t border-slate-100 text-xs">
                  <span className="text-slate-600">
                    Mês selecionado: <strong className="text-slate-900">{selectedMonthKey}</strong>
                  </span>
                  <span className="font-bold text-slate-900">
                    {monthInvoices.length} fechamentos totalizando{' '}
                    <span className="text-rotta-blue font-mono text-sm">
                      {formatBRL(selectedMonthTotal)}
                    </span>
                  </span>
                </div>
              </div>

              {/* Tabela de Fechamentos Reais */}
              <div className="rounded-2xl bg-white border border-slate-200 shadow-2xs overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase text-slate-500">
                      <tr>
                        <th className="py-3 px-4">Situação</th>
                        <th className="py-3 px-4">Período</th>
                        <th className="py-3 px-4">Cliente</th>
                        <th className="py-3 px-4">Contrato</th>
                        <th className="py-3 px-4 text-right">Págs. P&B</th>
                        <th className="py-3 px-4 text-right">Págs. Cor</th>
                        <th className="py-3 px-4 text-center">Impressoras</th>
                        <th className="py-3 px-4 text-right">Valor</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredMonthInvoices.length === 0 ? (
                        <tr>
                          <td colSpan={8} className="py-10 text-center text-slate-400">
                            Nenhum fechamento encontrado para {selectedMonthKey}.
                          </td>
                        </tr>
                      ) : (
                        filteredMonthInvoices.map((inv) => (
                          <tr key={inv.id} className="hover:bg-slate-50/80 transition-colors">
                            <td className="py-3 px-4">
                              <span
                                className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                                  inv.rawStatus === 'processing'
                                    ? 'bg-amber-50 text-amber-800 border border-amber-200'
                                    : inv.status === 'pago'
                                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                    : 'bg-slate-100 text-slate-700'
                                }`}
                              >
                                {inv.rawStatus === 'processing'
                                  ? 'Em processamento'
                                  : inv.status === 'pago'
                                  ? 'Fechado'
                                  : inv.rawStatus || 'Em aberto'}
                              </span>
                            </td>
                            <td className="py-3 px-4 font-mono text-slate-600">
                              {inv.periodRange || inv.period}
                            </td>
                            <td className="py-3 px-4 font-bold text-rotta-navy">
                              {inv.companyName}
                            </td>
                            <td className="py-3 px-4 font-semibold text-slate-700">
                              {inv.contractName || '—'}
                            </td>
                            <td className="py-3 px-4 text-right font-mono text-slate-600">
                              {(inv.pagesMono ?? 0).toLocaleString('pt-BR')}
                            </td>
                            <td className="py-3 px-4 text-right font-mono text-slate-600">
                              {(inv.pagesColor ?? 0).toLocaleString('pt-BR')}
                            </td>
                            <td className="py-3 px-4 text-center font-bold text-slate-800">
                              {inv.printersCount ?? '—'}
                            </td>
                            <td className="py-3 px-4 text-right font-mono font-black text-slate-900">
                              {formatBRL(inv.value)}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ════════════════════════════════════════════════════════════════ */}
          {/* 5. FINANCEIRO › CONTRATOS (Todos os 46 contratos reais + Novo Contrato Print 2) */}
          {/* ════════════════════════════════════════════════════════════════ */}
          {section === 'contratos' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="relative w-full sm:w-80">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={contractSearch}
                    onChange={(e) => setContractSearch(e.target.value)}
                    placeholder="Buscar cliente ou identificação do contrato..."
                    className="w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 py-2 text-xs text-slate-800 focus:border-rotta-blue focus:outline-none"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => {
                    if (companies.length > 0 && !ctCustomerId) setCtCustomerId(companies[0].id)
                    setIsNewContractModalOpen(true)
                  }}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-rotta-navy hover:bg-rotta-blue text-white px-4 py-2 text-xs font-bold shadow-xs transition-colors cursor-pointer"
                >
                  <Plus size={15} />
                  <span>Novo Contrato</span>
                </button>
              </div>

              <div className="rounded-2xl bg-white border border-slate-200 shadow-2xs overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase text-slate-500">
                      <tr>
                        <th className="py-3 px-4">Cliente</th>
                        <th className="py-3 px-4">Identificação</th>
                        <th className="py-3 px-4">Vigência</th>
                        <th className="py-3 px-4 text-center">Dia Fat.</th>
                        <th className="py-3 px-4">Regras de Franquia / Excedente</th>
                        <th className="py-3 px-4 text-center">Máquinas</th>
                        <th className="py-3 px-4 text-right">Valor Mensal</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {contracts
                        .filter((ct) => {
                          if (!contractSearch.trim()) return true
                          const q = contractSearch.toLowerCase().trim()
                          return (
                            ct.customerName.toLowerCase().includes(q) ||
                            ct.identification.toLowerCase().includes(q)
                          )
                        })
                        .map((ct) => {
                          const daysLeft = getDaysUntilMonthEnd(ct.endMonth)
                          return (
                            <tr key={ct.id} className="hover:bg-slate-50/80 transition-colors">
                              <td className="py-3 px-4 font-bold text-slate-900">
                                {ct.customerName}
                              </td>
                              <td className="py-3 px-4 font-semibold text-rotta-blue">
                                {ct.identification}
                              </td>
                              <td className="py-3 px-4 font-mono text-[11px] text-slate-600">
                                {ct.startMonth || '—'} → {ct.endMonth || 'Indeterminado'}
                                {daysLeft !== null && daysLeft >= 0 && daysLeft <= 60 && (
                                  <span className="block text-[10px] font-sans font-bold text-amber-700">
                                    Vence em {daysLeft} dias
                                  </span>
                                )}
                              </td>
                              <td className="py-3 px-4 text-center font-mono text-slate-700">
                                Dia {ct.billingStartDay}
                              </td>
                              <td className="py-3 px-4 text-slate-600 max-w-xs">
                                {ct.costs.length > 0 ? (
                                  <div className="space-y-0.5 text-[11px]">
                                    {ct.costs.slice(0, 2).map((rule) => (
                                      <div key={rule.id}>
                                        {rule.quota > 0
                                          ? `${rule.quota.toLocaleString('pt-BR')} págs (${formatBRL(rule.quotaCost)}) • Exc. R$ ${rule.costPerSurplusPage.toFixed(2).replace('.', ',')}`
                                          : `Por página: R$ ${rule.costPerPage.toFixed(2).replace('.', ',')}`}
                                      </div>
                                    ))}
                                    {ct.costs.length > 2 && (
                                      <span className="text-[10px] text-slate-400">
                                        +{ct.costs.length - 2} regra(s)
                                      </span>
                                    )}
                                  </div>
                                ) : (
                                  <span className="text-slate-400">—</span>
                                )}
                              </td>
                              <td className="py-3 px-4 text-center font-bold text-slate-900">
                                {ct.numberOfPrinters}
                              </td>
                              <td className="py-3 px-4 text-right font-mono font-black text-slate-900">
                                {formatBRL(ct.monthlyValue)}
                              </td>
                            </tr>
                          )
                        })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ════════════════════════════════════════════════════════════════ */}
          {/* 6. ALERTAS (Reais do PrintWayy — ex.: 7 alertas ativos!)        */}
          {/* ════════════════════════════════════════════════════════════════ */}
          {section === 'alertas' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div className="flex items-center gap-1.5 bg-white border border-slate-200 rounded-xl p-1">
                  {(
                    [
                      { id: 'open', label: `Ativos (${activeAlerts.length})` },
                      { id: 'all', label: `Todos (${telemetryAlerts.length})` },
                      { id: 'closed', label: 'Resolvidos' },
                    ] as const
                  ).map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setAlertStatusFilter(st.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                        alertStatusFilter === st.id
                          ? 'bg-rotta-navy text-white'
                          : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl bg-white border border-slate-200 shadow-2xs divide-y divide-slate-100 overflow-hidden">
                {telemetryAlerts
                  .filter((a) => (alertStatusFilter === 'all' ? true : a.status === alertStatusFilter))
                  .map((al) => (
                    <div
                      key={al.id}
                      className="p-4 hover:bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                              al.status === 'open'
                                ? 'bg-rose-100 text-rose-700'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {al.status === 'open' ? 'Ativo' : 'Resolvido'}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                              al.level === 'high'
                                ? 'bg-rose-50 text-rose-700'
                                : al.level === 'low'
                                ? 'bg-amber-50 text-amber-700'
                                : 'bg-blue-50 text-blue-700'
                            }`}
                          >
                            Criticidade: {al.level === 'high' ? 'Alta' : al.level === 'low' ? 'Baixa' : 'Média'}
                          </span>
                          <span className="font-bold text-rotta-navy">{al.companyName}</span>
                          {al.printerModel && (
                            <span className="font-mono text-[11px] text-slate-500">
                              • {al.printerModel} {al.serialNumber ? `(${al.serialNumber})` : ''}
                            </span>
                          )}
                        </div>
                        <p className="font-bold text-slate-900">{al.title}</p>
                        {al.description && <p className="text-slate-500">{al.description}</p>}
                      </div>
                      <span className="font-mono text-[11px] text-slate-400 shrink-0">
                        {al.startDate}
                      </span>
                    </div>
                  ))}
                {telemetryAlerts.filter((a) =>
                  alertStatusFilter === 'all' ? true : a.status === alertStatusFilter
                ).length === 0 && (
                  <div className="p-10 text-center text-xs text-slate-400">
                    Nenhum alerta encontrado neste filtro.
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ════════════════════════════════════════════════════════════════ */}
          {/* 7. SUPRIMENTOS (Níveis reais PrintWayy + Pedidos reais clientes) */}
          {/* ════════════════════════════════════════════════════════════════ */}
          {section === 'suprimentos' && (
            <div className="space-y-6">
              {/* Toners / Tintas em nível baixo (PrintWayy) */}
              <div className="rounded-2xl bg-white p-6 border border-slate-200 shadow-2xs space-y-4">
                <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                  <Droplets size={17} className="text-rose-600" />
                  <span>
                    Suprimentos em Nível Baixo no PrintWayy (&lt;= 20%) — {criticalTonerPrinters.length} máquina(s)
                  </span>
                </h3>
                {criticalTonerPrinters.length === 0 ? (
                  <p className="text-xs text-slate-500 bg-slate-50 rounded-xl p-4">
                    Nenhuma impressora monitorada reportou toner ou tinta abaixo de 20%.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {criticalTonerPrinters
                      .slice()
                      .sort((a, b) => a.tonerBlack - b.tonerBlack)
                      .map((eq) => (
                        <div
                          key={eq.id}
                          className="p-4 rounded-xl bg-rose-50/70 border border-rose-200 flex items-center justify-between gap-3 text-xs"
                        >
                          <div className="min-w-0">
                            <span className="text-[10px] font-bold uppercase text-rose-700 block truncate">
                              {eq.companyName}
                            </span>
                            <span className="font-extrabold text-slate-900 block truncate">
                              {eq.brand} {eq.model}
                            </span>
                            <span className="font-mono text-[11px] text-slate-500">
                              S/N: {eq.serialNumber}
                            </span>
                          </div>
                          <span className="px-2.5 py-1 rounded-xl bg-rose-600 text-white font-black text-sm shrink-0">
                            {eq.tonerBlack}%
                          </span>
                        </div>
                      ))}
                  </div>
                )}
              </div>

              {/* Pedidos reais de suprimentos feitos pelos clientes no Portal */}
              <div className="rounded-2xl bg-white p-6 border border-slate-200 shadow-2xs space-y-4">
                <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                  <Package size={17} className="text-rotta-blue" />
                  <span>Solicitações de Suprimentos dos Clientes ({supplies.length})</span>
                </h3>

                {supplies.length === 0 ? (
                  <p className="text-xs text-slate-500 bg-slate-50 rounded-xl p-6 text-center">
                    Nenhuma solicitação de suprimento registrada pelos clientes ainda.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {supplies.map((order) => {
                      const isSelected = selectedSupplyId === order.id
                      return (
                        <div
                          key={order.id}
                          className="rounded-xl border border-slate-200 p-4 space-y-3 text-xs"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="font-mono font-bold bg-slate-100 px-2 py-0.5 rounded">
                                {order.code}
                              </span>
                              <span className="font-bold text-rotta-blue">{order.companyName}</span>
                              <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 font-bold uppercase text-[10px]">
                                {order.status}
                              </span>
                            </div>
                            <span className="text-slate-400">{order.createdAt}</span>
                          </div>

                          <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-100">
                            {order.status !== 'separacao' && (
                              <button
                                type="button"
                                onClick={() => handleSupplyStatusChange(order.id, 'separacao')}
                                className="px-3 py-1.5 rounded-lg bg-blue-50 text-blue-700 font-bold cursor-pointer"
                              >
                                Em Separação
                              </button>
                            )}
                            {order.status !== 'em_transito' && (
                              <button
                                type="button"
                                onClick={() => setSelectedSupplyId(isSelected ? null : order.id)}
                                className="px-3 py-1.5 rounded-lg bg-indigo-50 text-indigo-700 font-bold cursor-pointer"
                              >
                                Despachar / Rastreio
                              </button>
                            )}
                            {order.status !== 'entregue' && (
                              <button
                                type="button"
                                onClick={() => handleSupplyStatusChange(order.id, 'entregue')}
                                className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold cursor-pointer"
                              >
                                Confirmar Entrega
                              </button>
                            )}
                          </div>

                          {isSelected && (
                            <div className="flex gap-2 pt-2">
                              <input
                                type="text"
                                value={trackingInput}
                                onChange={(e) => setTrackingInput(e.target.value)}
                                placeholder="Código de rastreio ou portador"
                                className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-xs"
                              />
                              <button
                                type="button"
                                onClick={() => handleSupplyStatusChange(order.id, 'em_transito')}
                                className="rounded-xl bg-indigo-600 px-4 py-2 text-white font-bold cursor-pointer"
                              >
                                Salvar
                              </button>
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ════════════════════════════════════════════════════════════════ */}
          {/* 8. CHAMADOS TÉCNICOS (100% REAIS — ZERO CHAMADOS FAKES!)         */}
          {/* ════════════════════════════════════════════════════════════════ */}
          {section === 'chamados' && (
            <div className="space-y-4">
              <div className="relative w-full sm:w-80">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={ticketSearch}
                  onChange={(e) => setTicketSearch(e.target.value)}
                  placeholder="Buscar protocolo, empresa ou assunto..."
                  className="w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 py-2 text-xs text-slate-800 focus:border-rotta-blue focus:outline-none"
                />
              </div>

              {tickets.length === 0 ? (
                <div className="rounded-2xl bg-white border border-slate-200 p-12 text-center space-y-2">
                  <Wrench size={28} className="mx-auto text-slate-300" />
                  <h3 className="text-sm font-extrabold text-slate-800">
                    Nenhum chamado técnico registrado
                  </h3>
                  <p className="text-xs text-slate-500 max-w-md mx-auto">
                    Todos os chamados de teste foram removidos. Quando um cliente abrir um chamado no Portal do Cliente, ele aparecerá aqui automaticamente.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {tickets
                    .filter((t) => {
                      if (!ticketSearch.trim()) return true
                      const q = ticketSearch.toLowerCase().trim()
                      return (
                        t.protocol.toLowerCase().includes(q) ||
                        t.title.toLowerCase().includes(q) ||
                        (t.companyName || '').toLowerCase().includes(q)
                      )
                    })
                    .map((tkt) => {
                      const isSelected = selectedTicketId === tkt.id
                      return (
                        <div
                          key={tkt.id}
                          className="rounded-2xl bg-white border border-slate-200 p-5 shadow-2xs space-y-3 text-xs"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-mono font-bold bg-slate-100 px-2 py-0.5 rounded">
                                {tkt.protocol}
                              </span>
                              <span className="font-bold text-rotta-blue">{tkt.companyName}</span>
                              <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 font-bold uppercase text-[10px]">
                                {tkt.status}
                              </span>
                            </div>
                            <span className="text-slate-400">{tkt.createdAt}</span>
                          </div>
                          <h4 className="font-bold text-slate-900 text-sm">{tkt.title}</h4>
                          <p className="text-slate-600">{tkt.description}</p>

                          <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-100">
                            <button
                              type="button"
                              onClick={() => setSelectedTicketId(isSelected ? null : tkt.id)}
                              className="px-3 py-1.5 rounded-lg bg-slate-100 text-slate-700 font-bold cursor-pointer"
                            >
                              Responder / Atualizar
                            </button>
                            {tkt.status !== 'concluido' && (
                              <button
                                type="button"
                                onClick={() => handleTicketStatusChange(tkt.id, 'concluido')}
                                className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold cursor-pointer"
                              >
                                Concluir Chamado
                              </button>
                            )}
                          </div>

                          {isSelected && (
                            <div className="space-y-2 pt-2">
                              <textarea
                                rows={2}
                                value={techNote}
                                onChange={(e) => setTechNote(e.target.value)}
                                placeholder="Escreva o parecer técnico para o cliente..."
                                className="w-full rounded-xl border border-slate-200 p-2.5 text-xs"
                              />
                              <div className="flex justify-end gap-2">
                                <button
                                  type="button"
                                  onClick={() => handleTicketStatusChange(tkt.id, 'em_atendimento')}
                                  className="px-3.5 py-1.5 rounded-lg bg-rotta-blue text-white font-bold cursor-pointer"
                                >
                                  Salvar em Atendimento
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      )
                    })}
                </div>
              )}
            </div>
          )}

          {/* ════════════════════════════════════════════════════════════════ */}
          {/* 9. CONEXÕES & NUVEM (PrintWayy Proxy + Supabase Status)          */}
          {/* ════════════════════════════════════════════════════════════════ */}
          {section === 'telemetria' && (
            <div className="rounded-2xl bg-white p-6 border border-slate-200 shadow-2xs space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h3 className="text-lg font-extrabold text-slate-900">
                    Integrações Ativas (PrintWayy Dragon + Supabase)
                  </h3>
                  <p className="text-xs text-slate-500">
                    Token PrintWayy protegido exclusivamente no servidor via proxy seguro `/api/printwayy`.
                  </p>
                </div>
                {onSyncPrintWayy && (
                  <button
                    type="button"
                    onClick={onSyncPrintWayy}
                    disabled={isSyncingPrintWayy}
                    className="inline-flex items-center gap-2 rounded-xl bg-rotta-navy hover:bg-rotta-blue text-white px-4 py-2.5 text-xs font-bold cursor-pointer"
                  >
                    <RefreshCw size={14} className={isSyncingPrintWayy ? 'animate-spin' : ''} />
                    <span>Sincronizar Agora</span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div
                  className={`p-4 rounded-2xl border flex items-start gap-3 ${
                    pwHealth?.connected ? 'bg-emerald-50/70 border-emerald-200' : 'bg-amber-50/70 border-amber-200'
                  }`}
                >
                  <div className="w-10 h-10 rounded-xl bg-white flex items-center justify-center shrink-0">
                    {pwHealth?.connected ? (
                      <Wifi size={18} className="text-emerald-600" />
                    ) : (
                      <WifiOff size={18} className="text-amber-600" />
                    )}
                  </div>
                  <div>
                    <span className="font-extrabold text-slate-900 block">PrintWayy Dragon API</span>
                    <p className="text-slate-600 mt-0.5">
                      {pwHealth ? pwHealth.message : 'Verificando conexão...'}
                    </p>
                  </div>
                </div>

                <div
                  className={`p-4 rounded-2xl border flex items-start gap-3 ${
                    supabaseHealth?.ok ? 'bg-blue-50/70 border-blue-200' : 'bg-rose-50/70 border-rose-200'
                  }`}
                >
                  <div className="w-10 h-10 rounded-xl bg-white flex items-center justify-center shrink-0">
                    <Database size={18} className={supabaseHealth?.ok ? 'text-rotta-blue' : 'text-rose-600'} />
                  </div>
                  <div>
                    <span className="font-extrabold text-slate-900 block">Banco Supabase Rotta</span>
                    <p className="text-slate-600 mt-0.5">
                      {supabaseHealth ? supabaseHealth.message : 'Verificando banco...'}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* ── MODAL: RAIO-X DO CLIENTE ── */}
      {selectedCompanyForDetail && (
        <AdminCustomerDetailModal
          company={selectedCompanyForDetail}
          equipments={equipments}
          tickets={tickets}
          supplies={supplies}
          counters={counters}
          invoices={invoices}
          onClose={() => setSelectedCompanyForDetail(null)}
          onImpersonate={(comp) => {
            setSelectedCompanyForDetail(null)
            onImpersonateCompany(comp)
          }}
          onUpdateEquipments={(newEqs) => onUpdateEquipments?.(newEqs)}
          onUpdateCompany={(updatedComp) => {
            onUpdateCompanies?.(companies.map((c) => (c.id === updatedComp.id ? updatedComp : c)))
            setSelectedCompanyForDetail(updatedComp)
          }}
          onUpdateInvoices={(newInvs) => onUpdateInvoices?.(newInvs)}
          onUpdateTicketStatus={onUpdateTicketStatus}
          onUpdateSupplyStatus={onUpdateSupplyStatus}
          onView2aVia={(inv) => setViewingInvoice2aVia(inv)}
          onShowToast={onShowToast}
        />
      )}

      {/* ── MODAL: 2ª VIA DE FATURA ── */}
      {viewingInvoice2aVia && (
        <AdminInvoice2aViaModal
          invoice={viewingInvoice2aVia}
          company={companies.find((c) => c.id === viewingInvoice2aVia.companyId)}
          onClose={() => setViewingInvoice2aVia(null)}
          onShowToast={onShowToast}
        />
      )}

      {/* ── MODAL: NOVO CLIENTE (Estilo Print 1 do PrintWayy) ── */}
      {isNewClientModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs overflow-y-auto">
          <div className="w-full max-w-2xl rounded-3xl bg-white border border-slate-200 shadow-2xl overflow-hidden my-8">
            <div className="bg-gradient-to-r from-slate-900 via-rotta-navy to-rotta-blue p-5 text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center">
                  <Building2 size={18} />
                </div>
                <div>
                  <h3 className="font-extrabold text-base">Cadastrar Novo Cliente</h3>
                  <p className="text-xs text-slate-300">
                    Dados gerais, endereço principal, contato e departamento
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsNewClientModalOpen(false)}
                className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleCreateClient} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto text-xs">
              <div className="flex items-center gap-4">
                <span className="font-bold text-slate-700">Tipo:</span>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    checked={clType === 'pj'}
                    onChange={() => setClType('pj')}
                  />
                  Pessoa jurídica
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    checked={clType === 'pf'}
                    onChange={() => setClType('pf')}
                  />
                  Pessoa física
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Nome do Cliente (Fantasia) *</label>
                  <input
                    type="text"
                    required
                    value={clTradeName}
                    onChange={(e) => setClTradeName(e.target.value)}
                    placeholder="Ex: Empresa Teste Ltda"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Razão Social</label>
                  <input
                    type="text"
                    value={clLegalName}
                    onChange={(e) => setClLegalName(e.target.value)}
                    placeholder="Razão social completa"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    {clType === 'pj' ? 'CNPJ *' : 'CPF *'}
                  </label>
                  <input
                    type="text"
                    required
                    value={clDoc}
                    onChange={(e) => setClDoc(e.target.value)}
                    placeholder={clType === 'pj' ? '00.000.000/0001-00' : '000.000.000-00'}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Departamento Principal</label>
                  <input
                    type="text"
                    value={clDepartment}
                    onChange={(e) => setClDepartment(e.target.value)}
                    placeholder="Ex: Comercial, Financeiro"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="pt-2 border-t border-slate-200 space-y-3">
                <span className="font-extrabold text-slate-600 uppercase text-[11px] block">
                  Endereço Principal
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">CEP</label>
                    <input
                      type="text"
                      value={clZipCode}
                      onChange={(e) => setClZipCode(e.target.value)}
                      placeholder="85600-000"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block font-bold text-slate-700 mb-1">Rua</label>
                    <input
                      type="text"
                      value={clStreet}
                      onChange={(e) => setClStreet(e.target.value)}
                      placeholder="Nome da rua"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Número</label>
                    <input
                      type="text"
                      value={clNumber}
                      onChange={(e) => setClNumber(e.target.value)}
                      placeholder="407"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Complemento</label>
                    <input
                      type="text"
                      value={clComplement}
                      onChange={(e) => setClComplement(e.target.value)}
                      placeholder="Sala 01"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Bairro</label>
                    <input
                      type="text"
                      value={clNeighborhood}
                      onChange={(e) => setClNeighborhood(e.target.value)}
                      placeholder="Centro"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Cidade / UF</label>
                    <div className="flex gap-1">
                      <input
                        type="text"
                        value={clCity}
                        onChange={(e) => setClCity(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2 py-2 focus:bg-white focus:outline-none"
                      />
                      <input
                        type="text"
                        maxLength={2}
                        value={clState}
                        onChange={(e) => setClState(e.target.value.toUpperCase())}
                        className="w-11 text-center rounded-xl border border-slate-200 bg-slate-50 px-1 py-2 font-bold focus:bg-white focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-200 space-y-3">
                <span className="font-extrabold text-slate-600 uppercase text-[11px] block">
                  Contato Principal
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Nome do Contato</label>
                    <input
                      type="text"
                      value={clContactName}
                      onChange={(e) => setClContactName(e.target.value)}
                      placeholder="Responsável"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">E-mail</label>
                    <input
                      type="email"
                      value={clEmail}
                      onChange={(e) => setClEmail(e.target.value)}
                      placeholder="contato@empresa.com.br"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Telefone</label>
                    <input
                      type="text"
                      value={clPhone}
                      onChange={(e) => setClPhone(e.target.value)}
                      placeholder="(46) 99999-0000"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <div className="pt-3 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsNewClientModalOpen(false)}
                  className="px-4 py-2 rounded-xl font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-rotta-navy hover:bg-rotta-blue text-white font-bold cursor-pointer"
                >
                  Salvar Cliente
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── MODAL: NOVO CONTRATO (Estilo Print 2 do PrintWayy) ── */}
      {isNewContractModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs overflow-y-auto">
          <div className="w-full max-w-xl rounded-3xl bg-white border border-slate-200 shadow-2xl overflow-hidden my-8">
            <div className="bg-gradient-to-r from-slate-900 via-rotta-navy to-rotta-blue p-5 text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center">
                  <ShieldCheck size={18} />
                </div>
                <div>
                  <h3 className="font-extrabold text-base">Detalhes do Novo Contrato</h3>
                  <p className="text-xs text-slate-300">
                    Vigência, dia de faturamento e regras de franquia/excedente
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsNewContractModalOpen(false)}
                className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleCreateContract} className="p-6 space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Cliente *</label>
                <select
                  required
                  value={ctCustomerId}
                  onChange={(e) => setCtCustomerId(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 font-semibold text-slate-800 focus:bg-white focus:outline-none"
                >
                  <option value="">Selecione o cliente...</option>
                  {companies.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.tradeName} {c.cnpj ? `(${c.cnpj})` : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block font-bold text-slate-700 mb-1">Identificação *</label>
                  <input
                    type="text"
                    required
                    value={ctIdentification}
                    onChange={(e) => setCtIdentification(e.target.value)}
                    placeholder="Ex: Matriz, Filial Cascavel..."
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Dia de faturamento</label>
                  <input
                    type="number"
                    min={1}
                    max={28}
                    value={ctBillingDay}
                    onChange={(e) => setCtBillingDay(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Mês de Início</label>
                  <input
                    type="month"
                    value={ctStartMonth}
                    onChange={(e) => setCtStartMonth(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Mês de Término</label>
                  <input
                    type="month"
                    disabled={ctIndefinite}
                    value={ctEndMonth}
                    onChange={(e) => setCtEndMonth(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 disabled:opacity-40 focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <label className="inline-flex items-center gap-2 cursor-pointer font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={ctIndefinite}
                  onChange={(e) => setCtIndefinite(e.target.checked)}
                />
                Contrato por tempo indeterminado
              </label>

              <div className="pt-3 border-t border-slate-200 space-y-3">
                <span className="font-extrabold text-slate-600 uppercase text-[11px] block">
                  Regras de Custos (Franquia & Excedente)
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Franquia (págs)</label>
                    <input
                      type="number"
                      min={0}
                      value={ctQuotaPages}
                      onChange={(e) => setCtQuotaPages(Number(e.target.value))}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Valor Franquia (R$)</label>
                    <input
                      type="number"
                      step="0.01"
                      min={0}
                      value={ctQuotaCost}
                      onChange={(e) => setCtQuotaCost(Number(e.target.value))}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Excedente (R$/pág)</label>
                    <input
                      type="number"
                      step="0.01"
                      min={0}
                      value={ctSurplusCost}
                      onChange={(e) => setCtSurplusCost(Number(e.target.value))}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Custo Fixo Adic.</label>
                    <input
                      type="number"
                      step="0.01"
                      min={0}
                      value={ctFixedCost}
                      onChange={(e) => setCtFixedCost(Number(e.target.value))}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono"
                    />
                  </div>
                </div>
              </div>

              <div className="pt-3 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsNewContractModalOpen(false)}
                  className="px-4 py-2 rounded-xl font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-rotta-navy hover:bg-rotta-blue text-white font-bold cursor-pointer"
                >
                  Salvar Contrato
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
