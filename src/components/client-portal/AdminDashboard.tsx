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
  FileText,
  Plus,
  CheckCircle2,
  X,
  RefreshCw,
  Database,
  Wifi,
  WifiOff,
  Droplets,
  Menu,
  LogOut,
  ArrowLeft,
  Box,
  Calendar,
  FileCheck2,
  Clock,
  Download,
  Gauge,
  TrendingUp,
  TrendingDown,
  Command,
  ArrowUpRight,
  ChevronRight,
  MoreVertical,
  SlidersHorizontal,
  FileSpreadsheet,
  Sparkles,
  DollarSign,
  Calculator,
  BarChart3,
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
import { MonthlyRevenueChart, FleetHealthDonut, TopClientsRevenue } from './admin/AdminCharts'
import { FleetLiveGrid } from './admin/FleetLiveGrid'
import { MonthlyClosingModule } from './admin/MonthlyClosingModule'
import { InventoryModule } from './admin/InventoryModule'
import { PricingCalculatorModule } from './admin/PricingCalculatorModule'
import { QuotesModule } from './admin/QuotesModule'
import { FinanceModule } from './admin/FinanceModule'
import { ReportsModule } from './admin/ReportsModule'
import { AdminCommandPalette } from './admin/AdminCommandPalette'
import {
  PrinterDetailDrawer,
  ContractDetailDrawer,
  AdminNewOSModal,
} from './admin/AdminSlideOverDrawers'
import { ContractWizardModal } from './admin/ContractWizardModal'
import { ContractEditorModal } from './admin/ContractEditorModal'
import { RenewContractModal, FixEndDateModal } from './admin/ContractActionsModals'
import {
  generateContractHTML,
  generateProposalHTML,
  validateContractForDocument,
  openPrintAsPDF,
  downloadAsWordDoc,
  type ContractValidationResult,
} from '../../utils/contractDocumentGenerator'
import { checkSupabaseHealth, openProtectedContractPdf } from '../../services/databaseService'
import {
  testPrintWayyConnection,
  type PrintWayySyncProgress,
  type PrintWayySyncResult,
} from '../../services/printwayyService'

type AdminSection =
  | 'painel'
  | 'clientes'
  | 'contratos'
  | 'orcamentos'
  | 'fechamentos'
  | 'financeiro'
  | 'precificador'
  | 'relatorios'
  | 'impressoras'
  | 'leituras'
  | 'chamados'
  | 'suprimentos'
  | 'estoque'
  | 'alertas'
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
  onCreateTicket?: (ticket: ClientTicket) => void
  onUpdateCounters?: (newCounters: CounterReading[]) => void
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
  autoSyncEnabled?: boolean
  onToggleAutoSync?: (enabled: boolean) => void
  onSyncPrintWayy?: () => void
}

const MONTHS_SHORT = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez']

function formatBRL(value: number): string {
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

function getGreeting(): string {
  const hour = new Date().getHours()
  if (hour < 12) return 'Bom dia'
  if (hour < 18) return 'Boa tarde'
  return 'Boa noite'
}

function getDaysUntilMonthEnd(endMonth?: string | null): number | null {
  if (!endMonth || !/^\d{4}-\d{2}$/.test(endMonth)) return null
  const [y, m] = endMonth.split('-').map(Number)
  const endDate = new Date(y, m, 0)
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  return Math.ceil((endDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24))
}

function formatEndMonthDisplay(endMonth?: string | null, endDate?: string | null): {
  dateLabel: string
  remainingLabel: string
  isSoon: boolean
} {
  if (!endMonth && !endDate) {
    return { dateLabel: 'Indeterminado', remainingLabel: 'Prazo contínuo', isSoon: false }
  }
  const days = getDaysUntilMonthEnd(endMonth || (endDate ? endDate.slice(0, 7) : null))
  let dateLabel = endMonth || ''
  if (endDate && /^\d{4}-\d{2}-\d{2}$/.test(endDate)) {
    const [y, m, d] = endDate.split('-')
    dateLabel = `${d}/${m}/${y}`
  } else if (endMonth && /^\d{4}-\d{2}$/.test(endMonth)) {
    const [y, m] = endMonth.split('-')
    dateLabel = `${m}/${y}`
  }

  if (days === null) return { dateLabel, remainingLabel: '', isSoon: false }
  if (days < 0) return { dateLabel, remainingLabel: 'Vencido', isSoon: true }
  if (days <= 45) {
    const months = Math.max(1, Math.round(days / 30))
    return { dateLabel, remainingLabel: days < 30 ? `faltam ${days} dias` : `falta ${months} mês`, isSoon: true }
  }
  const months = Math.round(days / 30)
  return { dateLabel, remainingLabel: `faltam ${months} meses`, isSoon: false }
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
  onCreateTicket,
  onUpdateCounters,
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
  autoSyncEnabled = true,
  onToggleAutoSync,
  onSyncPrintWayy,
}: AdminDashboardProps) {
  const [section, setSection] = useState<AdminSection>('painel')
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [commandOpen, setCommandOpen] = useState(false)

  // Atalho global Ctrl+K
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setCommandOpen((prev) => !prev)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  // Filtros
  const [clientSearch, setClientSearch] = useState('')
  const [clientStatusFilter, setClientStatusFilter] = useState<'active' | 'all'>('active')

  const [equipmentSearch, setEquipmentSearch] = useState('')
  const [equipmentFilter, setEquipmentFilter] = useState<
    'todos' | 'online' | 'offline' | 'estoque' | 'toner_baixo'
  >('todos')

  // Filtros & Seleção do Gerenciador de Contratos
  const [contractSearch, setContractSearch] = useState('')
  const [contractStatusFilter, setContractStatusFilter] = useState<'todos' | 'ativos' | 'vencendo'>('todos')
  const [selectedContractIds, setSelectedContractIds] = useState<Set<string>>(new Set())
  const [openContractMenuId, setOpenContractMenuId] = useState<string | null>(null)

  const [counterSearch, setCounterSearch] = useState('')
  const [counterStatusFilter, setCounterStatusFilter] = useState<'todos' | 'capturadas' | 'pendentes'>('todos')
  const [closingTarget, setClosingTarget] = useState<{ year?: number; month?: number }>({})
  const [alertStatusFilter, setAlertStatusFilter] = useState<'open' | 'all' | 'closed'>('open')
  const [ticketSearch, setTicketSearch] = useState('')
  const [ticketStatusFilter, setTicketStatusFilter] = useState<'todos' | TicketStatus>('todos')
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null)
  const [techNote, setTechNote] = useState('')
  const [selectedSupplyId, setSelectedSupplyId] = useState<string | null>(null)
  const [trackingInput, setTrackingInput] = useState('')

  // Fecha menu de ações de contrato ao clicar fora
  useEffect(() => {
    const closeMenu = () => setOpenContractMenuId(null)
    if (openContractMenuId) {
      window.addEventListener('click', closeMenu)
      return () => window.removeEventListener('click', closeMenu)
    }
  }, [openContractMenuId])

  // Meses disponíveis para métricas da Visão Geral
  const sortedMonthKeys = useMemo(() => {
    const set = new Set<string>()
    invoices.forEach((i) => {
      if (i.monthKey && /^\d{4}-\d{2}$/.test(i.monthKey)) set.add(i.monthKey)
    })
    return Array.from(set).sort()
  }, [invoices])

  const defaultMonthKey = useMemo(() => {
    if (printwayyStats?.currentMonthKey) return printwayyStats.currentMonthKey
    return sortedMonthKeys[sortedMonthKeys.length - 1] || new Date().toISOString().slice(0, 7)
  }, [sortedMonthKeys, printwayyStats?.currentMonthKey])

  const previousMonthKey = useMemo(() => {
    const idx = sortedMonthKeys.indexOf(defaultMonthKey)
    return idx > 0 ? sortedMonthKeys[idx - 1] : null
  }, [sortedMonthKeys, defaultMonthKey])

  // Drawers & Modais
  const [selectedCompanyForDetail, setSelectedCompanyForDetail] = useState<ClientCompany | null>(null)
  const [selectedPrinterDrawer, setSelectedPrinterDrawer] = useState<ClientEquipment | null>(null)
  const [selectedContractDrawer, setSelectedContractDrawer] = useState<ClientContract | null>(null)
  const [editingContractId, setEditingContractId] = useState<string | null>(null)
  const [renewingContract, setRenewingContract] = useState<ClientContract | null>(null)
  const [fixingEndContract, setFixingEndContract] = useState<ClientContract | null>(null)
  const [viewingInvoice2aVia, setViewingInvoice2aVia] = useState<ClientInvoice | null>(null)
  const [isNewOSOpen, setIsNewOSOpen] = useState(false)
  const [preselectedOsEq, setPreselectedOsEq] = useState<ClientEquipment | null>(null)
  const [isWizardContractOpen, setIsWizardContractOpen] = useState(false)
  const [pendingDocValidation, setPendingDocValidation] = useState<{
    contract: ClientContract
    type: 'contrato_pdf' | 'contrato_word'
    validation: ContractValidationResult
  } | null>(null)

  // Modal: Leitura Manual
  const [manualReadingEq, setManualReadingEq] = useState<ClientEquipment | null>(null)
  const [manualMonoVal, setManualMonoVal] = useState('')
  const [manualColorVal, setManualColorVal] = useState('')

  // Modal: Novo Cliente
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

  // ── Métricas Reais ──
  const activeCompanies = useMemo(() => companies.filter((c) => c.status !== 'inactive'), [companies])
  const activeAlerts = useMemo(() => telemetryAlerts.filter((a) => a.status === 'open'), [telemetryAlerts])
  const openTickets = useMemo(() => tickets.filter((t) => t.status !== 'concluido'), [tickets])
  const pendingSupplies = useMemo(() => supplies.filter((s) => s.status !== 'entregue'), [supplies])

  const printersOnline = useMemo(() => equipments.filter((e) => e.printwayyStatus === 'online').length, [equipments])
  const printersOffline = useMemo(() => equipments.filter((e) => e.printwayyStatus === 'offline').length, [equipments])
  const printersInDealer = useMemo(
    () => equipments.filter((e) => e.printwayyStatus === 'inDealer' || !e.companyId).length,
    [equipments]
  )
  const printersAtCustomers = equipments.length - printersInDealer
  const occupancyPct = equipments.length > 0 ? Math.round((printersAtCustomers / equipments.length) * 100) : 0

  const criticalTonerPrinters = useMemo(
    () =>
      equipments.filter(
        (e) => e.companyId && e.hasSupplyReading && e.tonerBlack >= 0 && e.tonerBlack <= 20
      ),
    [equipments]
  )

  const currentMonthInvoices = useMemo(
    () => invoices.filter((inv) => inv.monthKey === defaultMonthKey),
    [invoices, defaultMonthKey]
  )
  const currentMonthTotal = useMemo(
    () =>
      Math.round(currentMonthInvoices.reduce((sum, i) => sum + (Number(i.value) || 0), 0) * 100) / 100,
    [currentMonthInvoices]
  )
  const prevMonthTotal = useMemo(() => {
    if (!previousMonthKey) return null
    const list = invoices.filter((inv) => inv.monthKey === previousMonthKey)
    if (list.length === 0) return null
    return Math.round(list.reduce((sum, i) => sum + (Number(i.value) || 0), 0) * 100) / 100
  }, [invoices, previousMonthKey])

  const revenueDeltaPct = useMemo(() => {
    if (!prevMonthTotal || prevMonthTotal === 0) return null
    return Math.round(((currentMonthTotal - prevMonthTotal) / prevMonthTotal) * 1000) / 10
  }, [currentMonthTotal, prevMonthTotal])

  const avgTicketPerContract = useMemo(() => {
    if (contracts.length === 0) return 0
    const sum = contracts.reduce((acc, c) => acc + c.monthlyValue, 0)
    return Math.round((sum / contracts.length) * 100) / 100
  }, [contracts])

  const processingInvoicesCount = useMemo(
    () => invoices.filter((i) => i.rawStatus === 'processing' || i.status === 'aberto').length,
    [invoices]
  )

  const expiringContracts = useMemo(() => {
    return contracts
      .map((ct) => ({ ct, daysLeft: getDaysUntilMonthEnd(ct.endMonth) }))
      .filter((x): x is { ct: ClientContract; daysLeft: number } => x.daysLeft !== null && x.daysLeft >= 0 && x.daysLeft <= 90)
      .sort((a, b) => a.daysLeft - b.daysLeft)
  }, [contracts])

  // Contratos filtrados no Gerenciador
  const companyMap = useMemo(() => new Map(companies.map((c) => [c.id, c])), [companies])

  const filteredContracts = useMemo(() => {
    return contracts.filter((ct) => {
      if (contractStatusFilter === 'ativos' && ct.status === 'encerrado') return false
      if (contractStatusFilter === 'vencendo') {
        const days = getDaysUntilMonthEnd(ct.endMonth)
        if (days === null || days > 90) return false
      }
      if (!contractSearch.trim()) return true
      const q = contractSearch.toLowerCase().trim()
      const qNum = q.replace(/\D/g, '')
      const comp = companyMap.get(ct.customerId)
      return (
        ct.customerName.toLowerCase().includes(q) ||
        ct.identification.toLowerCase().includes(q) ||
        (ct.contractNumber || '').toLowerCase().includes(q) ||
        (qNum.length >= 3 && (comp?.cnpj || '').replace(/\D/g, '').includes(qNum))
      )
    })
  }, [contracts, contractStatusFilter, contractSearch, companyMap])

  // ── Geração de Documentos Oficiais (PDF & Word) com Trava de Validação ──
  const executeGenerateDocument = (
    contract: ClientContract,
    type:
      | 'contrato_pdf'
      | 'contrato_word'
      | 'proposta_completa_pdf'
      | 'proposta_completa_word'
      | 'proposta_resumida_pdf'
      | 'proposta_resumida_word'
  ) => {
    const comp = companyMap.get(contract.customerId)
    const slug = (contract.customerName || 'cliente')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '')

    if (type === 'contrato_pdf') {
      const html = generateContractHTML(contract, comp, equipments)
      const ok = openPrintAsPDF(html)
      onShowToast(
        ok
          ? `Contrato oficial de ${contract.customerName} pronto para salvar em PDF!`
          : 'Permita pop-ups no navegador para abrir o PDF.'
      )
    } else if (type === 'contrato_word') {
      const html = generateContractHTML(contract, comp, equipments)
      downloadAsWordDoc(html, `contrato-rotta-${slug}.doc`)
      onShowToast(`Contrato Word (.doc) de ${contract.customerName} baixado!`)
    } else if (type === 'proposta_completa_pdf') {
      const html = generateProposalHTML(contract, comp, equipments, 'completa')
      openPrintAsPDF(html)
      onShowToast(`Proposta Completa em PDF de ${contract.customerName} aberta!`)
    } else if (type === 'proposta_completa_word') {
      const html = generateProposalHTML(contract, comp, equipments, 'completa')
      downloadAsWordDoc(html, `proposta-completa-${slug}.doc`)
      onShowToast(`Proposta Completa (.doc) de ${contract.customerName} baixada!`)
    } else if (type === 'proposta_resumida_pdf') {
      const html = generateProposalHTML(contract, comp, equipments, 'resumida')
      openPrintAsPDF(html)
      onShowToast(`Proposta Resumida em PDF de ${contract.customerName} aberta!`)
    } else if (type === 'proposta_resumida_word') {
      const html = generateProposalHTML(contract, comp, equipments, 'resumida')
      downloadAsWordDoc(html, `proposta-resumida-${slug}.doc`)
      onShowToast(`Proposta Resumida (.doc) de ${contract.customerName} baixada!`)
    }
    setOpenContractMenuId(null)
  }

  const handleGenerateDocument = (
    contract: ClientContract,
    type:
      | 'contrato_pdf'
      | 'contrato_word'
      | 'proposta_completa_pdf'
      | 'proposta_completa_word'
      | 'proposta_resumida_pdf'
      | 'proposta_resumida_word'
  ) => {
    if (type === 'contrato_pdf' || type === 'contrato_word') {
      const comp = companyMap.get(contract.customerId)
      const validation = validateContractForDocument(contract, comp)
      if (!validation.isComplete) {
        setOpenContractMenuId(null)
        setPendingDocValidation({ contract, type, validation })
        return
      }
    }
    executeGenerateDocument(contract, type)
  }

  // ── Salvar Novo Contrato do Wizard 5 Etapas ──
  const handleSaveWizardContract = (newContract: ClientContract, newlyCreatedEquipments: ClientEquipment[]) => {
    onUpdateContracts?.([newContract, ...contracts])

    // Aloca equipamentos do estoque ou adiciona novos ao parque
    const usedStockIds = new Set(newContract.printers.map((p) => p.id))
    let updatedEqs = equipments.map((eq) =>
      usedStockIds.has(eq.id) && !eq.companyId
        ? {
            ...eq,
            companyId: newContract.customerId,
            companyName: newContract.customerName,
            contractName: newContract.identification,
            printwayyStatus: eq.printwayyStatus === 'inDealer' ? ('countManual' as const) : eq.printwayyStatus,
          }
        : eq
    )
    if (newlyCreatedEquipments.length > 0) {
      updatedEqs = [...newlyCreatedEquipments, ...updatedEqs]
    }
    onUpdateEquipments?.(updatedEqs)

    if (onUpdateCompanies) {
      onUpdateCompanies(
        companies.map((c) =>
          c.id === newContract.customerId
            ? {
                ...c,
                contractNumber: newContract.contractNumber || newContract.identification,
                plan: `Franquia ${(newContract.franchiseTotal || 0).toLocaleString('pt-BR')} págs • ${newContract.franchiseModel || 'individual'}`,
                monthlyContractValue: Math.round((c.monthlyContractValue + newContract.monthlyValue) * 100) / 100,
              }
            : c
        )
      )
    }

    onShowToast(`Contrato ${newContract.contractNumber || newContract.identification} salvo! Já pode gerar o PDF/Word.`)
    setSection('contratos')
    setEditingContractId(newContract.id)
  }

  // ── Atualizar Contrato (Renovar / Corrigir Término) ──
  const handleUpdateSingleContract = (updated: ClientContract, toastMsg: string) => {
    const nextList = contracts.map((c) => (c.id === updated.id ? updated : c))
    onUpdateContracts?.(nextList)
    onShowToast(toastMsg)
  }

  // ── Lançar Leitura Manual ──
  const handleSaveManualReading = (e: React.FormEvent) => {
    e.preventDefault()
    if (!manualReadingEq) return
    const mono = parseInt(manualMonoVal, 10)
    if (Number.isNaN(mono) || mono < 0) {
      onShowToast('Informe um valor válido para o contador P&B.')
      return
    }
    const color = manualColorVal.trim() ? parseInt(manualColorVal, 10) : manualReadingEq.currentCounterColor

    onUpdateEquipments?.(
      equipments.map((eq) =>
        eq.id === manualReadingEq.id
          ? {
              ...eq,
              currentCounterMono: mono,
              currentCounterColor: color,
              lastCommunication: new Date().toLocaleString('pt-BR', {
                day: '2-digit',
                month: '2-digit',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
              }),
            }
          : eq
      )
    )

    const newReading: CounterReading = {
      id: `cnt-man-${Date.now()}`,
      companyId: manualReadingEq.companyId,
      companyName: manualReadingEq.companyName,
      equipmentId: manualReadingEq.id,
      equipmentName: `${manualReadingEq.brand} ${manualReadingEq.model}`.trim(),
      assetTag: manualReadingEq.assetTag,
      period: `${String(new Date().getMonth() + 1).padStart(2, '0')}/${new Date().getFullYear()}`,
      monoReading: mono,
      previousMonoReading: manualReadingEq.currentCounterMono,
      colorReading: color,
      previousColorReading: manualReadingEq.currentCounterColor,
      recordedAt: new Date().toLocaleString('pt-BR'),
      recordedBy: 'Douglas Rotta (Manual)',
    }
    onUpdateCounters?.([newReading, ...counters])

    setManualReadingEq(null)
    setManualMonoVal('')
    setManualColorVal('')
    onShowToast(`Leitura de ${manualReadingEq.model} atualizada!`)
  }

  // ── Criar Novo Cliente ──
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
      name: clLegalName.trim() || clTradeName.trim(),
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
      slaHours: 48,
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
    onShowToast(`Cliente "${newCompany.tradeName}" cadastrado com sucesso!`)
  }

  const navigateTo = (target: AdminSection) => {
    setSection(target)
    setMobileMenuOpen(false)
  }

  const navGroups: Array<{
    label: string
    items: Array<{
      id: AdminSection
      label: string
      icon: typeof LayoutDashboard
      badge?: number
      badgeTone?: 'neutral' | 'danger' | 'amber'
    }>
  }> = [
    {
      label: 'Início',
      items: [{ id: 'painel', label: 'Visão Geral', icon: LayoutDashboard }],
    },
    {
      label: 'Comercial & Locação',
      items: [
        { id: 'clientes', label: 'Clientes', icon: Users, badge: activeCompanies.length, badgeTone: 'neutral' },
        { id: 'contratos', label: 'Contratos', icon: FileCheck2, badge: contracts.length, badgeTone: 'neutral' },
        { id: 'orcamentos', label: 'Orçamentos', icon: FileText },
        {
          id: 'fechamentos',
          label: 'Fechamento Mensal',
          icon: Calendar,
          badge: currentMonthInvoices.length || undefined,
          badgeTone: 'amber',
        },
        { id: 'financeiro', label: 'Financeiro', icon: DollarSign },
        {
          id: 'precificador',
          label: 'Precificador',
          icon: Calculator,
        },
        { id: 'relatorios', label: 'Relatórios', icon: BarChart3 },
      ],
    },
    {
      label: 'Operação & Parque',
      items: [
        { id: 'impressoras', label: 'Parque de Máquinas', icon: Printer, badge: equipments.length, badgeTone: 'neutral' },
        { id: 'leituras', label: 'Leituras & Contadores', icon: Gauge },
        {
          id: 'chamados',
          label: 'Ordens de Serviço',
          icon: Wrench,
          badge: openTickets.length || undefined,
          badgeTone: 'amber',
        },
        {
          id: 'suprimentos',
          label: 'Suprimentos & Toners',
          icon: Package,
          badge: criticalTonerPrinters.length + pendingSupplies.length || undefined,
          badgeTone: 'amber',
        },
        {
          id: 'estoque',
          label: 'Estoque',
          icon: Box,
          badge: printersInDealer || undefined,
          badgeTone: 'neutral',
        },
        {
          id: 'alertas',
          label: 'Alertas PrintWayy',
          icon: AlertTriangle,
          badge: activeAlerts.length || undefined,
          badgeTone: 'danger',
        },
      ],
    },
    {
      label: 'Sistema',
      items: [{ id: 'telemetria', label: 'Integrações & Nuvem', icon: Radio }],
    },
  ]

  // ── SIDEBAR ESCURA PREMIUM ROTTA TECNOLOGIA ──
  const renderSidebar = () => (
    <div className="flex flex-col h-full bg-gradient-to-b from-[#0E0920] via-[#160D33] to-[#25174E] text-white border-r border-white/10">
      {/* Logo Rotta */}
      <div className="h-16 px-4 flex items-center justify-between border-b border-white/10">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-[#1E1445] border border-[#22ECFF]/35 p-1.5 flex items-center justify-center shadow-glow shrink-0">
            <BrandMark className="h-full w-auto" variant="symbol" theme="cyan" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-black tracking-tight text-white leading-none truncate">
              ROTTA <span className="text-[#2CE3FD]">PRO</span>
            </div>
            <div className="text-[10px] font-semibold text-indigo-200/75 mt-0.5 truncate">
              Douglas Rotta • Gestão Master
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

      {/* Busca Global Ctrl+K */}
      <div className="px-3 pt-3.5 pb-1">
        <button
          type="button"
          onClick={() => setCommandOpen(true)}
          className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 text-xs text-indigo-100/80 transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-2">
            <Search size={13} className="text-[#2CE3FD]" />
            <span>Busca rápida...</span>
          </span>
          <kbd className="hidden sm:inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-white/10 text-[10px] font-mono text-indigo-200">
            <Command size={9} />K
          </kbd>
        </button>
      </div>

      {/* Menu Agrupado */}
      <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-5">
        {navGroups.map((group) => (
          <div key={group.label} className="space-y-1">
            <div className="px-2.5 pb-1 text-[10px] font-extrabold uppercase tracking-wider text-indigo-300/60">
              {group.label}
            </div>
            {group.items.map((item) => {
              const Icon = item.icon
              const isActive = section === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateTo(item.id)}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    isActive
                      ? 'bg-gradient-to-r from-[#3568FD] to-[#244acc] text-white shadow-glow-blue'
                      : 'text-indigo-100/75 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    <Icon size={15} className={isActive ? 'text-[#2CE3FD]' : 'text-indigo-300/70'} />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span
                      className={`px-1.5 py-0.5 rounded-md text-[10px] font-extrabold tabular-nums shrink-0 ${
                        isActive
                          ? 'bg-white/20 text-white'
                          : item.badgeTone === 'danger'
                          ? 'bg-rose-500 text-white'
                          : item.badgeTone === 'amber'
                          ? 'bg-amber-400/20 text-amber-300 border border-amber-400/30'
                          : 'bg-white/10 text-indigo-100'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              )
            })}
          </div>
        ))}
      </nav>

      {/* Status + Rodapé */}
      <div className="p-3 border-t border-white/10 space-y-2 bg-black/15">
        <div className="px-3 py-2 rounded-xl bg-white/5 border border-white/10 flex items-center justify-between text-[11px]">
          <span className="flex items-center gap-1.5 font-semibold text-indigo-100">
            <span className={`w-2 h-2 rounded-full ${pwHealth?.connected ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]' : 'bg-amber-400'}`} />
            PrintWayy
          </span>
          <span className="flex items-center gap-1.5 font-semibold text-indigo-100">
            <span className={`w-2 h-2 rounded-full ${supabaseHealth?.ok ? 'bg-[#2CE3FD] shadow-[0_0_8px_#2CE3FD]' : 'bg-rose-400'}`} />
            Supabase
          </span>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          {onNavigateHome && (
            <button
              type="button"
              onClick={onNavigateHome}
              className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-[11px] font-bold text-indigo-100 cursor-pointer"
            >
              <ArrowLeft size={13} /> Site
            </button>
          )}
          {onLogout && (
            <button
              type="button"
              onClick={onLogout}
              className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/20 text-[11px] font-bold text-rose-200 cursor-pointer"
            >
              <LogOut size={13} /> Sair
            </button>
          )}
        </div>
      </div>
    </div>
  )

  return (
    <div className="flex min-h-screen w-full bg-gradient-to-br from-slate-100 via-indigo-50/40 to-sky-50/50 text-slate-900">
      {/* Sidebar Desktop */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {renderSidebar()}
      </aside>

      {/* Sidebar Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#0E0920]/70 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-10 w-68 max-w-[85vw] h-full">{renderSidebar()}</div>
        </div>
      )}

      {/* Área Principal */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Topbar com Brilho Sutil */}
        <header className="sticky top-0 z-30 h-16 bg-white/85 backdrop-blur-md border-b border-slate-200/80 px-4 sm:px-8 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50"
            >
              <Menu size={18} />
            </button>
            <div className="flex items-center gap-2 text-xs text-slate-400 truncate">
              <span className="hidden sm:inline font-semibold text-[#3568FD]">Rotta Pro</span>
              <ChevronRight size={13} className="hidden sm:inline" />
              <span className="font-black text-[#160D33] text-sm truncate">
                {section === 'painel' && 'Visão Geral'}
                {section === 'clientes' && 'Clientes'}
                {section === 'contratos' && 'Gerenciador de Contratos'}
                {section === 'orcamentos' && 'Orçamentos & Propostas Comerciais'}
                {section === 'fechamentos' && 'Fechamento Mensal'}
                {section === 'financeiro' && 'Financeiro • Fluxo de Caixa'}
                {section === 'precificador' && 'Precifica Rotta • Calculadora'}
                {section === 'relatorios' && 'Relatórios Gerenciais'}
                {section === 'impressoras' && 'Parque de Máquinas'}
                {section === 'leituras' && 'Leituras & Contadores'}
                {section === 'chamados' && 'Ordens de Serviço (OS)'}
                {section === 'suprimentos' && 'Suprimentos & Toners'}
                {section === 'estoque' && 'Estoque de Toners, Peças & Máquinas'}
                {section === 'alertas' && 'Alertas PrintWayy'}
                {section === 'telemetria' && 'Integrações & Nuvem'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setIsWizardContractOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#25174E] to-[#3568FD] hover:opacity-95 text-white px-2.5 sm:px-3.5 py-2 text-xs font-bold shadow-sm transition-all cursor-pointer"
              title="Criar Novo Contrato"
            >
              <Plus size={14} />
              <span className="hidden md:inline">Novo Contrato</span>
              <span className="md:hidden">Contrato</span>
            </button>

            {onSyncPrintWayy && (
              <div className="inline-flex items-center rounded-xl border border-emerald-200 bg-emerald-50/70 overflow-hidden">
                <button
                  type="button"
                  onClick={() => navigateTo('telemetria')}
                  className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-[11px] font-bold text-emerald-800 hover:bg-emerald-100/70 transition-colors cursor-pointer"
                  title="Sincronização automática configurada (abre + a cada 10 min + cron diário na nuvem)"
                >
                  <span
                    className={`w-2 h-2 rounded-full ${
                      isSyncingPrintWayy
                        ? 'bg-emerald-500 animate-ping'
                        : autoSyncEnabled
                        ? 'bg-emerald-500'
                        : 'bg-slate-400'
                    }`}
                  />
                  <span>
                    {isSyncingPrintWayy
                      ? 'Atualizando...'
                      : autoSyncEnabled
                      ? 'Auto-sync ativo'
                      : 'Auto-sync pausado'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={onSyncPrintWayy}
                  disabled={isSyncingPrintWayy}
                  className="inline-flex items-center justify-center px-2.5 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white transition-colors cursor-pointer"
                  title="Forçar atualização imediata do PrintWayy agora"
                >
                  <RefreshCw size={13} className={isSyncingPrintWayy ? 'animate-spin' : ''} />
                </button>
              </div>
            )}
          </div>
        </header>

        {/* Barra de Progresso */}
        {syncProgress && (
          <div className="bg-[#160D33] text-white px-6 sm:px-8 py-2.5 border-b border-indigo-900">
            <div className="flex items-center justify-between text-xs mb-1.5 max-w-[1400px] mx-auto">
              <span className="font-semibold text-[#2CE3FD] flex items-center gap-2">
                <RefreshCw size={12} className="animate-spin" />
                {syncProgress.step}
              </span>
              <span className="font-mono font-bold">{syncProgress.percent}%</span>
            </div>
            <div className="h-1.5 rounded-full bg-white/15 overflow-hidden max-w-[1400px] mx-auto">
              <div
                className="h-full bg-gradient-to-r from-[#3568FD] to-[#2CE3FD] transition-all duration-300"
                style={{ width: `${syncProgress.percent}%` }}
              />
            </div>
          </div>
        )}

        <main className="p-4 sm:p-8 pb-24 lg:pb-8 flex-1 space-y-6 max-w-[1400px] w-full mx-auto">
          {/* ════════════════════════════════════════════════════════════════ */}
          {/* 1. VISÃO GERAL (BANNER ROTTA + KPIs COLORIDOS + PRA RESOLVER + GRÁFICOS) */}
          {/* ════════════════════════════════════════════════════════════════ */}
          {section === 'painel' && (
            <div className="space-y-6">
              {/* Hero Banner Executivo Rotta */}
              <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#160D33] via-[#25174E] to-[#3568FD] p-6 sm:p-8 text-white shadow-xl">
                <div className="absolute -right-16 -top-16 w-72 h-72 rounded-full bg-[#2CE3FD]/20 blur-3xl pointer-events-none" />
                <div className="absolute right-40 -bottom-20 w-56 h-56 rounded-full bg-indigo-400/20 blur-3xl pointer-events-none" />

                <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
                  <div className="space-y-1.5">
                    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] font-bold text-[#2CE3FD]">
                      <Sparkles size={12} />
                      <span>Central de Locação & Outsourcing • Tempo Real</span>
                    </div>
                    <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
                      {getGreeting()}, Douglas
                    </h1>
                    <p className="text-xs sm:text-sm text-blue-100/85">
                      {new Date().toLocaleDateString('pt-BR', {
                        weekday: 'long',
                        day: '2-digit',
                        month: 'long',
                        year: 'numeric',
                      })}
                      {printwayyStats ? ` • Última leitura PrintWayy: ${printwayyStats.syncedAt}` : ''}
                    </p>
                  </div>

                  <div className="flex items-center gap-2.5 flex-wrap">
                    <button
                      type="button"
                      onClick={() => setIsNewClientModalOpen(true)}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-xs font-bold text-white backdrop-blur-md transition-all cursor-pointer"
                    >
                      <Plus size={14} /> Novo Cliente
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPreselectedOsEq(null)
                        setIsNewOSOpen(true)
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-xs font-bold text-white backdrop-blur-md transition-all cursor-pointer"
                    >
                      <Wrench size={14} /> Nova OS
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsWizardContractOpen(true)}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#2CE3FD] to-[#608afd] hover:opacity-95 text-[#0E0920] text-xs font-black shadow-lg transition-all cursor-pointer"
                    >
                      <FileCheck2 size={15} /> Criar Contrato
                    </button>
                  </div>
                </div>
              </div>

              {/* 4 KPIs Executivos com Acentos Coloridos */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                <button
                  type="button"
                  onClick={() => navigateTo('fechamentos')}
                  className="text-left rounded-3xl bg-white border border-slate-200/80 shadow-card hover:shadow-card-hover p-5 transition-all cursor-pointer group relative overflow-hidden"
                >
                  <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#3568FD] to-[#2CE3FD]" />
                  <div className="flex items-center justify-between">
                    <div className="w-10 h-10 rounded-2xl bg-blue-50 text-[#3568FD] flex items-center justify-center">
                      <DollarSign size={19} />
                    </div>
                    <ArrowUpRight size={15} className="text-slate-300 group-hover:text-[#3568FD] transition-colors" />
                  </div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mt-3">
                    Fechamento ({defaultMonthKey})
                  </div>
                  <div className="text-2xl font-black text-[#160D33] mt-1 font-mono">
                    {formatBRL(currentMonthTotal)}
                  </div>
                  <div className="mt-2 flex items-center gap-2 text-[11px]">
                    {revenueDeltaPct !== null ? (
                      <span
                        className={`inline-flex items-center gap-0.5 font-bold ${
                          revenueDeltaPct >= 0 ? 'text-emerald-600' : 'text-amber-600'
                        }`}
                      >
                        {revenueDeltaPct >= 0 ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
                        {revenueDeltaPct > 0 ? `+${revenueDeltaPct}%` : `${revenueDeltaPct}%`} vs {previousMonthKey}
                      </span>
                    ) : (
                      <span className="text-slate-500">{currentMonthInvoices.length} contratos</span>
                    )}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => navigateTo('impressoras')}
                  className="text-left rounded-3xl bg-white border border-slate-200/80 shadow-card hover:shadow-card-hover p-5 transition-all cursor-pointer group relative overflow-hidden"
                >
                  <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-emerald-500 to-teal-400" />
                  <div className="flex items-center justify-between">
                    <div className="w-10 h-10 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                      <Printer size={19} />
                    </div>
                    <ArrowUpRight size={15} className="text-slate-300 group-hover:text-emerald-600 transition-colors" />
                  </div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mt-3">
                    Parque de Máquinas
                  </div>
                  <div className="flex items-baseline gap-2 mt-1">
                    <span className="text-2xl font-black text-[#160D33] font-mono">{printersAtCustomers}</span>
                    <span className="text-xs font-bold text-slate-400">/ {equipments.length} total</span>
                  </div>
                  <div className="mt-2 space-y-1">
                    <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 rounded-full"
                        style={{ width: `${occupancyPct}%` }}
                      />
                    </div>
                    <span className="text-[11px] text-slate-500 block">
                      {occupancyPct}% locadas • {printersInDealer} estoque
                    </span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => navigateTo('contratos')}
                  className="text-left rounded-3xl bg-white border border-slate-200/80 shadow-card hover:shadow-card-hover p-5 transition-all cursor-pointer group relative overflow-hidden"
                >
                  <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#25174E] to-violet-500" />
                  <div className="flex items-center justify-between">
                    <div className="w-10 h-10 rounded-2xl bg-violet-50 text-violet-700 flex items-center justify-center">
                      <FileCheck2 size={19} />
                    </div>
                    <ArrowUpRight size={15} className="text-slate-300 group-hover:text-violet-700 transition-colors" />
                  </div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mt-3">
                    Contratos Ativos
                  </div>
                  <div className="text-2xl font-black text-[#160D33] mt-1 font-mono">{contracts.length}</div>
                  <span className="text-[11px] text-slate-500 block mt-2">
                    {activeCompanies.length} clientes • Ticket {formatBRL(avgTicketPerContract)}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => navigateTo('alertas')}
                  className="text-left rounded-3xl bg-white border border-slate-200/80 shadow-card hover:shadow-card-hover p-5 transition-all cursor-pointer group relative overflow-hidden"
                >
                  <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-rose-500 to-amber-400" />
                  <div className="flex items-center justify-between">
                    <div className="w-10 h-10 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center">
                      <AlertTriangle size={19} />
                    </div>
                    <ArrowUpRight size={15} className="text-slate-300 group-hover:text-rose-600 transition-colors" />
                  </div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mt-3">
                    Alertas & OS
                  </div>
                  <div className="flex items-baseline gap-2 mt-1">
                    <span className={`text-2xl font-black font-mono ${activeAlerts.length > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                      {activeAlerts.length}
                    </span>
                    <span className="text-xs font-bold text-slate-400">ativos</span>
                  </div>
                  <span className="text-[11px] text-slate-500 block mt-2">
                    {printersOnline} online • {printersOffline} offline • {openTickets.length} OS
                  </span>
                </button>
              </div>

              {/* Mapa Visual Interativo: "Seu parque agora" + Faturamento Previsto */}
              <FleetLiveGrid
                equipments={equipments}
                activeCustomersCount={activeCompanies.length}
                activeContractsCount={contracts.filter((c) => c.status !== 'encerrado').length}
                projectedMonthlyRevenue={Math.round(
                  contracts
                    .filter((c) => c.status !== 'encerrado')
                    .reduce((sum, c) => sum + (Number(c.monthlyValue) || 0), 0) * 100
                ) / 100}
                currentMonthLabel={
                  MONTHS_SHORT[Math.max(0, Number(defaultMonthKey.slice(5, 7)) - 1)] || 'Mês'
                }
                closedInvoicesCount={
                  currentMonthInvoices.filter((i) => i.status === 'pago' && i.rawStatus !== 'processing').length
                }
                totalMonthInvoicesCount={currentMonthInvoices.length}
                onSelectPrinter={(eq) => setSelectedPrinterDrawer(eq)}
                onOpenFechamentos={() => navigateTo('fechamentos')}
              />

              {/* Bloco "Pra resolver hoje" com acabamento Rotta */}
              <div className="rounded-3xl bg-white border border-slate-200/80 shadow-card overflow-hidden">
                <div className="px-6 py-4 bg-gradient-to-r from-slate-50 to-indigo-50/40 border-b border-slate-200/70 flex items-center justify-between">
                  <h2 className="text-base font-black text-[#160D33]">Pra resolver hoje</h2>
                  <span className="text-xs font-semibold text-slate-400">Cada linha leva direto à tela certa</span>
                </div>

                <div className="divide-y divide-slate-100">
                  {activeAlerts.length > 0 && (
                    <div className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-indigo-50/20 transition-colors">
                      <div className="flex items-stretch gap-3.5">
                        <span className="w-1.5 rounded-full bg-rose-500 shrink-0" />
                        <div>
                          <p className="text-sm font-bold text-slate-900">
                            {activeAlerts.length} alerta(s) ativo(s) no PrintWayy, {printersOffline} impressora(s) sem comunicação
                          </p>
                          <p className="text-xs text-slate-500 mt-0.5">
                            Verifique máquinas desconectadas da rede ou com erro de hardware no cliente.
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => navigateTo('alertas')}
                        className="shrink-0 px-4 py-2 rounded-xl border border-slate-200 bg-white hover:border-rose-300 hover:text-rose-700 text-slate-800 text-xs font-bold transition-colors cursor-pointer"
                      >
                        Ver alertas
                      </button>
                    </div>
                  )}

                  {processingInvoicesCount > 0 && (
                    <div className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-indigo-50/20 transition-colors">
                      <div className="flex items-stretch gap-3.5">
                        <span className="w-1.5 rounded-full bg-[#3568FD] shrink-0" />
                        <div>
                          <p className="text-sm font-bold text-slate-900">
                            Fechamento {defaultMonthKey} em processamento: {currentMonthInvoices.length} contratos ({formatBRL(currentMonthTotal)})
                          </p>
                          <p className="text-xs text-slate-500 mt-0.5">
                            Confira os contadores apurados e exporte a planilha de faturamento em 1 clique.
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => navigateTo('fechamentos')}
                        className="shrink-0 px-4 py-2 rounded-xl bg-gradient-to-r from-[#25174E] to-[#3568FD] hover:opacity-95 text-white text-xs font-bold shadow-xs transition-all cursor-pointer"
                      >
                        Abrir fechamento
                      </button>
                    </div>
                  )}

                  {criticalTonerPrinters.length > 0 && (
                    <div className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-indigo-50/20 transition-colors">
                      <div className="flex items-stretch gap-3.5">
                        <span className="w-1.5 rounded-full bg-amber-500 shrink-0" />
                        <div>
                          <p className="text-sm font-bold text-slate-900">
                            {criticalTonerPrinters.length} equipamento(s) com nível de toner ou tinta abaixo de 20%
                          </p>
                          <p className="text-xs text-slate-500 mt-0.5">
                            Envie suprimento preventivo antes de interromper a impressão do cliente.
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => navigateTo('suprimentos')}
                        className="shrink-0 px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-xs font-bold cursor-pointer"
                      >
                        Ver suprimentos
                      </button>
                    </div>
                  )}

                  {expiringContracts.slice(0, 3).map(({ ct, daysLeft }) => (
                    <div
                      key={ct.id}
                      className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-indigo-50/20 transition-colors"
                    >
                      <div className="flex items-stretch gap-3.5">
                        <span className="w-1.5 rounded-full bg-violet-600 shrink-0" />
                        <div>
                          <p className="text-sm font-bold text-slate-900">
                            Contrato {ct.contractNumber || ct.identification} de {ct.customerName} vence em {daysLeft} dia(s)
                          </p>
                          <p className="text-xs text-slate-500 mt-0.5">
                            Renovar com reajuste leva dois cliques. Mensalidade atual: {formatBRL(ct.monthlyValue)}.
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setRenewingContract(ct)}
                        className="shrink-0 px-4 py-2 rounded-xl border border-indigo-200 bg-indigo-50/60 hover:bg-indigo-100 text-[#25174E] text-xs font-bold cursor-pointer"
                      >
                        Renovar
                      </button>
                    </div>
                  ))}

                  {openTickets.length > 0 && (
                    <div className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-indigo-50/20 transition-colors">
                      <div className="flex items-stretch gap-3.5">
                        <span className="w-1.5 rounded-full bg-emerald-500 shrink-0" />
                        <div>
                          <p className="text-sm font-bold text-slate-900">
                            {openTickets.length} ordem(ns) de serviço aguardando atendimento
                          </p>
                          <p className="text-xs text-slate-500 mt-0.5">
                            Acompanhe prazos e registre o parecer técnico para o cliente.
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => navigateTo('chamados')}
                        className="shrink-0 px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-xs font-bold cursor-pointer"
                      >
                        Ver OS
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* 3 Gráficos Analíticos Reais */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                <MonthlyRevenueChart
                  invoices={invoices}
                  onSelectMonth={(year, month) => {
                    setClosingTarget({ year, month })
                    navigateTo('fechamentos')
                  }}
                />
                <FleetHealthDonut
                  equipments={equipments}
                  onSelectFilter={(filter) => {
                    setEquipmentFilter(filter)
                    navigateTo('impressoras')
                  }}
                />
                <TopClientsRevenue
                  companies={companies}
                  onSelectCompany={(comp) => setSelectedCompanyForDetail(comp)}
                />
              </div>
            </div>
          )}

          {/* ════════════════════════════════════════════════════════════════ */}
          {/* 2. GERENCIADOR DE CONTRATOS (ESTILO PRINT + MENU PDF/WORD/RENOVAR) */}
          {/* ════════════════════════════════════════════════════════════════ */}
          {section === 'contratos' && (
            <div className="space-y-4">
              {/* Barra Superior */}
              <div className="rounded-3xl bg-white border border-slate-200/80 shadow-card p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 flex-wrap flex-1">
                  <div className="relative flex-1 min-w-[240px] max-w-md">
                    <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={contractSearch}
                      onChange={(e) => setContractSearch(e.target.value)}
                      placeholder="Buscar por cliente, CNPJ ou número do contrato..."
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 py-2 text-xs text-slate-900 focus:bg-white focus:border-[#3568FD] focus:outline-none"
                    />
                  </div>

                  <select
                    value={contractStatusFilter}
                    onChange={(e) => setContractStatusFilter(e.target.value as 'todos' | 'ativos' | 'vencendo')}
                    className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700 focus:outline-none"
                  >
                    <option value="todos">Todos os status ({contracts.length})</option>
                    <option value="ativos">Ativos</option>
                    <option value="vencendo">Vencendo em 90 dias ({expiringContracts.length})</option>
                  </select>
                </div>

                <button
                  type="button"
                  onClick={() => setIsWizardContractOpen(true)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#25174E] to-[#3568FD] hover:opacity-95 text-white px-4 py-2.5 text-xs font-bold shadow-sm cursor-pointer shrink-0"
                >
                  <Plus size={15} /> Novo Contrato
                </button>
              </div>

              {/* Checkbox Selecionar Todos */}
              <div className="flex items-center justify-between px-2 text-xs">
                <label className="inline-flex items-center gap-2 font-semibold text-slate-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={
                      filteredContracts.length > 0 &&
                      filteredContracts.every((c) => selectedContractIds.has(c.id))
                    }
                    onChange={(e) => {
                      if (e.target.checked) {
                        setSelectedContractIds(new Set(filteredContracts.map((c) => c.id)))
                      } else {
                        setSelectedContractIds(new Set())
                      }
                    }}
                    className="rounded border-slate-300"
                  />
                  <span>Selecionar os {filteredContracts.length} contratos desta lista</span>
                </label>

                {selectedContractIds.size > 0 && (
                  <span className="font-bold text-[#3568FD]">
                    {selectedContractIds.size} contrato(s) selecionado(s)
                  </span>
                )}
              </div>

              {/* Lista Rica de Contratos (Estilo Gerenciador de Contratos) */}
              <div className="rounded-3xl bg-white border border-slate-200/80 shadow-card divide-y divide-slate-100">
                {filteredContracts.length === 0 ? (
                  <div className="p-12 text-center text-xs text-slate-400">
                    Nenhum contrato encontrado para este filtro.
                  </div>
                ) : (
                  filteredContracts.map((ct) => {
                    const comp = companyMap.get(ct.customerId)
                    const totalFranchise =
                      ct.franchiseTotal ??
                      ct.costs.reduce((s, r) => s + (Number(r.quota) || 0), 0)
                    const endInfo = formatEndMonthDisplay(ct.endMonth, ct.endDate)
                    const menuOpen = openContractMenuId === ct.id

                    return (
                      <div
                        key={ct.id}
                        className="px-4 sm:px-6 py-4 hover:bg-indigo-50/25 transition-colors flex flex-col lg:flex-row lg:items-center justify-between gap-4 relative"
                      >
                        {/* Esquerda: Checkbox + Info do Cliente/Contrato */}
                        <div className="flex items-start gap-3.5 min-w-0 flex-1">
                          <input
                            type="checkbox"
                            checked={selectedContractIds.has(ct.id)}
                            onChange={(e) => {
                              const next = new Set(selectedContractIds)
                              if (e.target.checked) next.add(ct.id)
                              else next.delete(ct.id)
                              setSelectedContractIds(next)
                            }}
                            className="mt-1 rounded border-slate-300 cursor-pointer"
                          />
                          <div
                            className="min-w-0 cursor-pointer"
                            onClick={() => setEditingContractId(ct.id)}
                          >
                            <h4 className="text-sm font-extrabold text-[#160D33] hover:text-[#3568FD] transition-colors truncate flex items-center gap-2">
                              <span className="truncate">{ct.customerName}</span>
                              {ct.attachedPdfUrl && (
                                <button
                                  type="button"
                                  onClick={async (e) => {
                                    e.stopPropagation()
                                    const res = await openProtectedContractPdf(ct.id)
                                    if (!res.ok) onShowToast(res.error || 'Não foi possível abrir o PDF.')
                                  }}
                                  className="shrink-0 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 cursor-pointer"
                                  title={ct.attachedPdfName || 'Abrir PDF original anexado'}
                                >
                                  PDF Anexado
                                </button>
                              )}
                            </h4>
                            <p className="text-[11px] text-slate-500 mt-0.5 flex items-center flex-wrap gap-x-1.5 gap-y-0.5">
                              <span className="font-mono font-bold text-[#3568FD]">
                                {ct.contractNumber || ct.identification}
                              </span>
                              {comp?.cnpj && (
                                <>
                                  <span>•</span>
                                  <span className="font-mono">{comp.cnpj}</span>
                                </>
                              )}
                              <span>•</span>
                              <span className="capitalize">{ct.contractType || 'Impressoras'}</span>
                              <span>•</span>
                              <span>
                                {ct.numberOfPrinters} {ct.numberOfPrinters === 1 ? 'impressora' : 'impressoras'}
                              </span>
                              {totalFranchise > 0 && (
                                <>
                                  <span>•</span>
                                  <span>{totalFranchise.toLocaleString('pt-BR')} págs/mês</span>
                                </>
                              )}
                            </p>
                          </div>
                        </div>

                        {/* Direita: Valor, Término, Status, Revisar Reajuste & Menu 3 pontinhos */}
                        <div className="flex items-center justify-between lg:justify-end gap-4 sm:gap-6 shrink-0 pl-7 lg:pl-0">
                          <div className="text-right">
                            <span className="font-mono font-black text-sm text-[#160D33] block">
                              {formatBRL(ct.monthlyValue)}
                            </span>
                            <span className="text-[10px] text-slate-400">Dia {ct.billingStartDay}</span>
                          </div>

                          <div className="text-right min-w-[92px]">
                            <span className="font-mono font-semibold text-xs text-slate-800 block">
                              {endInfo.dateLabel}
                            </span>
                            <span
                              className={`text-[10px] font-bold block ${
                                endInfo.isSoon ? 'text-amber-600' : 'text-slate-400'
                              }`}
                            >
                              {endInfo.remainingLabel}
                            </span>
                          </div>

                          <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200/70">
                            Ativo
                          </span>

                          {endInfo.isSoon && (
                            <button
                              type="button"
                              onClick={() => setRenewingContract(ct)}
                              className="hidden sm:inline-flex px-3 py-1.5 rounded-xl border border-indigo-200 bg-indigo-50/70 hover:bg-indigo-100 text-[#25174E] text-xs font-bold cursor-pointer"
                            >
                              Revisar reajuste
                            </button>
                          )}

                          {/* Menu Dropdown "..." */}
                          <div className="relative" onClick={(e) => e.stopPropagation()}>
                            <button
                              type="button"
                              onClick={() => setOpenContractMenuId(menuOpen ? null : ct.id)}
                              className={`w-8 h-8 rounded-xl border flex items-center justify-center transition-colors cursor-pointer ${
                                menuOpen
                                  ? 'border-[#3568FD] bg-blue-50 text-[#3568FD]'
                                  : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-600'
                              }`}
                              title="Opções do contrato e geração de documentos"
                            >
                              <MoreVertical size={15} />
                            </button>

                            {menuOpen && (
                              <div className="absolute right-0 mt-2 w-60 rounded-2xl bg-white border border-slate-200 shadow-2xl py-1.5 z-40 text-xs">
                                {ct.attachedPdfUrl && (
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      setOpenContractMenuId(null)
                                      const res = await openProtectedContractPdf(ct.id)
                                      if (!res.ok) onShowToast(res.error || 'Não foi possível abrir o PDF.')
                                    }}
                                    className="w-full px-4 py-2 text-left flex items-center gap-2.5 text-emerald-700 hover:bg-emerald-50 font-extrabold cursor-pointer"
                                  >
                                    <Download size={14} className="text-emerald-600" />
                                    Abrir PDF Anexado
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenContractMenuId(null)
                                    setEditingContractId(ct.id)
                                  }}
                                  className="w-full px-4 py-2 text-left flex items-center gap-2.5 text-slate-700 hover:bg-indigo-50 hover:text-[#25174E] font-semibold cursor-pointer"
                                >
                                  <SlidersHorizontal size={14} className="text-slate-400" />
                                  Gerenciar (Editor Completo)
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenContractMenuId(null)
                                    setRenewingContract(ct)
                                  }}
                                  className="w-full px-4 py-2 text-left flex items-center gap-2.5 text-slate-700 hover:bg-indigo-50 hover:text-[#25174E] font-semibold cursor-pointer"
                                >
                                  <RefreshCw size={14} className="text-slate-400" />
                                  Renovar contrato
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenContractMenuId(null)
                                    setFixingEndContract(ct)
                                  }}
                                  className="w-full px-4 py-2 text-left flex items-center gap-2.5 text-slate-700 hover:bg-indigo-50 hover:text-[#25174E] font-semibold cursor-pointer"
                                >
                                  <Calendar size={14} className="text-slate-400" />
                                  Corrigir término
                                </button>

                                <div className="my-1.5 border-t border-slate-100" />
                                <div className="px-4 py-1 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                                  Gerar Documento
                                </div>

                                <button
                                  type="button"
                                  onClick={() => handleGenerateDocument(ct, 'contrato_word')}
                                  className="w-full px-4 py-2 text-left flex items-center gap-2.5 text-slate-700 hover:bg-blue-50 hover:text-[#3568FD] font-semibold cursor-pointer"
                                >
                                  <FileText size={14} className="text-blue-500" />
                                  Contrato em Word
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleGenerateDocument(ct, 'contrato_pdf')}
                                  className="w-full px-4 py-2 text-left flex items-center gap-2.5 text-slate-700 hover:bg-rose-50 hover:text-rose-700 font-semibold cursor-pointer"
                                >
                                  <FileSpreadsheet size={14} className="text-rose-500" />
                                  Contrato em PDF
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleGenerateDocument(ct, 'proposta_completa_word')}
                                  className="w-full px-4 py-2 text-left flex items-center gap-2.5 text-slate-700 hover:bg-blue-50 hover:text-[#3568FD] font-semibold cursor-pointer"
                                >
                                  <FileText size={14} className="text-indigo-500" />
                                  Proposta completa em Word
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleGenerateDocument(ct, 'proposta_completa_pdf')}
                                  className="w-full px-4 py-2 text-left flex items-center gap-2.5 text-slate-700 hover:bg-rose-50 hover:text-rose-700 font-semibold cursor-pointer"
                                >
                                  <FileSpreadsheet size={14} className="text-indigo-500" />
                                  Proposta completa em PDF
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleGenerateDocument(ct, 'proposta_resumida_word')}
                                  className="w-full px-4 py-2 text-left flex items-center gap-2.5 text-slate-700 hover:bg-blue-50 hover:text-[#3568FD] font-semibold cursor-pointer"
                                >
                                  <FileText size={14} className="text-emerald-500" />
                                  Proposta resumida em Word
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleGenerateDocument(ct, 'proposta_resumida_pdf')}
                                  className="w-full px-4 py-2 text-left flex items-center gap-2.5 text-slate-700 hover:bg-rose-50 hover:text-rose-700 font-semibold cursor-pointer"
                                >
                                  <FileSpreadsheet size={14} className="text-emerald-500" />
                                  Proposta resumida em PDF
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    )
                  })
                )}
              </div>
            </div>
          )}

          {/* ════════════════════════════════════════════════════════════════ */}
          {/* 3. CLIENTES                                                      */}
          {/* ════════════════════════════════════════════════════════════════ */}
          {section === 'clientes' && (
            <div className="space-y-4">
              <div className="rounded-3xl bg-white border border-slate-200/80 shadow-card p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="flex items-center gap-2 flex-wrap">
                  <div className="relative w-full sm:w-80">
                    <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={clientSearch}
                      onChange={(e) => setClientSearch(e.target.value)}
                      placeholder="Buscar por nome, razão social, CNPJ/CPF ou cidade..."
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 py-2 text-xs text-slate-900 focus:bg-white focus:border-[#3568FD] focus:outline-none"
                    />
                  </div>
                  <div className="flex items-center gap-1 bg-slate-100 rounded-xl p-1">
                    <button
                      type="button"
                      onClick={() => setClientStatusFilter('active')}
                      className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                        clientStatusFilter === 'active' ? 'bg-[#25174E] text-white shadow-2xs' : 'text-slate-600'
                      }`}
                    >
                      Ativos ({activeCompanies.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setClientStatusFilter('all')}
                      className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                        clientStatusFilter === 'all' ? 'bg-[#25174E] text-white shadow-2xs' : 'text-slate-600'
                      }`}
                    >
                      Todos ({companies.length})
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setIsNewClientModalOpen(true)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#25174E] to-[#3568FD] text-white px-4 py-2 text-xs font-bold shadow-sm cursor-pointer"
                >
                  <Plus size={14} /> Novo Cliente
                </button>
              </div>

              {(() => {
                const visibleCompanies = companies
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

                return (
                  <div className="rounded-3xl bg-white border border-slate-200/80 shadow-card overflow-hidden">
                    {/* Visão Cards Mobile (< md) */}
                    <div className="md:hidden divide-y divide-slate-100">
                      {visibleCompanies.length === 0 ? (
                        <div className="p-8 text-center text-xs text-slate-400">
                          Nenhum cliente encontrado neste filtro.
                        </div>
                      ) : (
                        visibleCompanies.map((comp) => {
                          const compEqCount = equipments.filter((e) => e.companyId === comp.id).length
                          return (
                            <div key={comp.id} className="p-4 space-y-3">
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <h4 className="font-extrabold text-sm text-[#160D33] leading-snug">
                                    {comp.tradeName}
                                  </h4>
                                  {comp.name !== comp.tradeName && (
                                    <p className="text-[11px] text-slate-500 truncate">{comp.name}</p>
                                  )}
                                </div>
                                <span className="font-mono font-black text-sm text-[#160D33] shrink-0">
                                  {formatBRL(comp.monthlyContractValue)}
                                </span>
                              </div>

                              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500">
                                {comp.cnpj && <span className="font-mono">{comp.cnpj}</span>}
                                {comp.city && (
                                  <span>
                                    {comp.city}
                                    {comp.state ? ` - ${comp.state}` : ''}
                                  </span>
                                )}
                                <span className="font-bold text-[#25174E]">
                                  {compEqCount} {compEqCount === 1 ? 'máquina' : 'máquinas'}
                                </span>
                              </div>

                              <div className="grid grid-cols-2 gap-2 pt-1">
                                <button
                                  type="button"
                                  onClick={() => setSelectedCompanyForDetail(comp)}
                                  className="inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-blue-50 active:bg-blue-100 text-[#3568FD] font-bold text-xs cursor-pointer"
                                >
                                  <FileText size={14} /> Ficha
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onImpersonateCompany(comp)}
                                  className="inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-[#25174E] active:bg-[#3568FD] text-white font-bold text-xs cursor-pointer"
                                >
                                  <Eye size={14} /> Ver Portal
                                </button>
                              </div>
                            </div>
                          )
                        })
                      )}
                    </div>

                    {/* Visão Tabela Desktop (md+) */}
                    <div className="hidden md:block overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-extrabold uppercase text-slate-500">
                          <tr>
                            <th className="py-3.5 px-4">Cliente / Razão Social</th>
                            <th className="py-3.5 px-4">CNPJ / CPF</th>
                            <th className="py-3.5 px-4">Cidade / UF</th>
                            <th className="py-3.5 px-4 text-center">Máquinas</th>
                            <th className="py-3.5 px-4 text-right">Mensalidade</th>
                            <th className="py-3.5 px-4 text-right">Ações</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {visibleCompanies.map((comp) => {
                            const compEqCount = equipments.filter((e) => e.companyId === comp.id).length
                            return (
                              <tr key={comp.id} className="hover:bg-indigo-50/25 transition-colors">
                                <td className="py-3 px-4">
                                  <span className="font-extrabold text-[#160D33] block">{comp.tradeName}</span>
                                  {comp.name !== comp.tradeName && (
                                    <span className="text-[11px] text-slate-500 block">{comp.name}</span>
                                  )}
                                </td>
                                <td className="py-3 px-4 font-mono text-slate-700">
                                  {comp.cnpj || <span className="text-slate-400">—</span>}
                                </td>
                                <td className="py-3 px-4 text-slate-600">
                                  {comp.city ? `${comp.city}${comp.state ? ` - ${comp.state}` : ''}` : '—'}
                                </td>
                                <td className="py-3 px-4 text-center font-mono font-bold text-[#25174E]">
                                  {compEqCount}
                                </td>
                                <td className="py-3 px-4 text-right font-mono font-black text-[#160D33]">
                                  {formatBRL(comp.monthlyContractValue)}
                                </td>
                                <td className="py-3 px-4 text-right">
                                  <div className="inline-flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => setSelectedCompanyForDetail(comp)}
                                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-[#3568FD] font-bold text-[11px] cursor-pointer"
                                    >
                                      <FileText size={12} /> Ficha
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => onImpersonateCompany(comp)}
                                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#25174E] hover:bg-[#3568FD] text-white font-bold text-[11px] cursor-pointer"
                                    >
                                      <Eye size={12} /> Portal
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
                )
              })()}
            </div>
          )}

          {/* ════════════════════════════════════════════════════════════════ */}
          {/* 3B. ORÇAMENTOS / PROPOSTAS COMERCIAIS                            */}
          {/* ════════════════════════════════════════════════════════════════ */}
          {section === 'orcamentos' && (
            <QuotesModule
              companies={companies}
              onConvertToContract={(quote) => {
                onShowToast(`Orçamento ${quote.number} aprovado! Selecione o cliente e finalize o contrato.`)
                setIsWizardContractOpen(true)
              }}
              onConvertToOS={(ticket) => {
                onCreateTicket?.(ticket)
                onShowToast(`OS ${ticket.protocol} aberta a partir do orçamento!`)
                navigateTo('chamados')
              }}
              onShowToast={onShowToast}
            />
          )}

          {/* ════════════════════════════════════════════════════════════════ */}
          {/* 4. FECHAMENTO MENSAL (COM APURAÇÃO REAL DE FRANQUIA & EXCEDENTE) */}
          {/* ════════════════════════════════════════════════════════════════ */}
          {section === 'fechamentos' && (
            <MonthlyClosingModule
              companies={companies}
              contracts={contracts}
              equipments={equipments}
              counters={counters}
              invoices={invoices}
              initialYear={closingTarget.year}
              initialMonth={closingTarget.month}
              onUpdateInvoices={onUpdateInvoices}
              onUpdateCounters={onUpdateCounters}
              onUpdateEquipments={onUpdateEquipments}
              onOpenInvoice2aVia={(inv) => setViewingInvoice2aVia(inv)}
              onShowToast={onShowToast}
            />
          )}

          {/* ════════════════════════════════════════════════════════════════ */}
          {/* 4A. FINANCEIRO COMPLETO (RECEBER + PAGAR + LUCRO REAL)           */}
          {/* ════════════════════════════════════════════════════════════════ */}
          {section === 'financeiro' && (
            <FinanceModule
              companies={companies}
              invoices={invoices}
              onOpenInvoice2aVia={(inv) => setViewingInvoice2aVia(inv)}
              onShowToast={onShowToast}
            />
          )}

          {/* ════════════════════════════════════════════════════════════════ */}
          {/* 4B. PRECIFICADOR DE CONTRATOS (PRECIFICA ROTTA)                  */}
          {/* ════════════════════════════════════════════════════════════════ */}
          {section === 'precificador' && (
            <PricingCalculatorModule
              equipments={equipments}
              onStartContract={() => setIsWizardContractOpen(true)}
              onShowToast={onShowToast}
            />
          )}

          {/* ════════════════════════════════════════════════════════════════ */}
          {/* 4C. RELATÓRIOS GERENCIAIS (RENTABILIDADE, VENCIMENTOS, CONSUMO)  */}
          {/* ════════════════════════════════════════════════════════════════ */}
          {section === 'relatorios' && (
            <ReportsModule
              companies={companies}
              contracts={contracts}
              equipments={equipments}
              onOpenContractEditor={(contractId) => {
                navigateTo('contratos')
                setEditingContractId(contractId)
              }}
              onShowToast={onShowToast}
            />
          )}

          {/* ════════════════════════════════════════════════════════════════ */}
          {/* 5. PARQUE DE MÁQUINAS                                            */}
          {/* ════════════════════════════════════════════════════════════════ */}
          {section === 'impressoras' && (
            <div className="space-y-4">
              <div className="rounded-3xl bg-white border border-slate-200/80 shadow-card p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="relative w-full sm:w-80">
                  <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={equipmentSearch}
                    onChange={(e) => setEquipmentSearch(e.target.value)}
                    placeholder="Buscar fabricante, modelo, série, IP ou cliente..."
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 py-2 text-xs text-slate-900 focus:bg-white focus:border-[#3568FD] focus:outline-none"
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
                      className={`px-3 py-1.5 rounded-xl text-[11px] font-bold transition-all cursor-pointer ${
                        equipmentFilter === f.id
                          ? 'bg-gradient-to-r from-[#25174E] to-[#3568FD] text-white shadow-xs'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              {(() => {
                const visibleEquipments = equipments.filter((eq) => {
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

                return (
                  <div className="rounded-3xl bg-white border border-slate-200/80 shadow-card overflow-hidden">
                    {/* Visão Cards Mobile (< md) */}
                    <div className="md:hidden divide-y divide-slate-100">
                      {visibleEquipments.length === 0 ? (
                        <div className="p-8 text-center text-xs text-slate-400">
                          Nenhuma impressora encontrada neste filtro.
                        </div>
                      ) : (
                        visibleEquipments.map((eq) => (
                          <button
                            key={eq.id}
                            type="button"
                            onClick={() => setSelectedPrinterDrawer(eq)}
                            className="w-full text-left p-4 hover:bg-indigo-50/30 active:bg-indigo-50/60 transition-colors space-y-2.5 cursor-pointer"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <span
                                    className={`w-2 h-2 rounded-full shrink-0 ${
                                      eq.printwayyStatus === 'online'
                                        ? 'bg-emerald-500'
                                        : eq.printwayyStatus === 'offline'
                                          ? 'bg-rose-500'
                                          : 'bg-indigo-500'
                                    }`}
                                  />
                                  <span className="font-extrabold text-sm text-[#160D33] truncate">
                                    {eq.model}
                                  </span>
                                </div>
                                <p className="text-[11px] text-slate-500 mt-0.5">
                                  {eq.brand} • S/N <span className="font-mono">{eq.serialNumber || '—'}</span>
                                </p>
                              </div>
                              {eq.hasSupplyReading && eq.tonerBlack >= 0 && (
                                <span
                                  className={`shrink-0 px-2 py-0.5 rounded-full font-mono font-bold text-[11px] ${
                                    eq.tonerBlack <= 20
                                      ? 'bg-rose-100 text-rose-700'
                                      : 'bg-emerald-50 text-emerald-700'
                                  }`}
                                >
                                  Toner {eq.tonerBlack}%
                                </span>
                              )}
                            </div>

                            <div className="flex items-center justify-between gap-2 text-[11px]">
                              <span className="font-bold text-slate-700 truncate">
                                {!eq.companyId ? (
                                  <span className="text-indigo-500 italic">Estoque Rotta</span>
                                ) : (
                                  eq.companyName
                                )}
                              </span>
                              <span className="font-mono font-bold text-[#160D33] shrink-0">
                                {eq.currentCounterMono > 0
                                  ? `${eq.currentCounterMono.toLocaleString('pt-BR')} págs`
                                  : 'Sem contador'}
                              </span>
                            </div>
                          </button>
                        ))
                      )}
                    </div>

                    {/* Visão Tabela Desktop (md+) */}
                    <div className="hidden md:block overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-extrabold uppercase text-slate-500">
                          <tr>
                            <th className="py-3.5 px-3.5 text-center">Situação</th>
                            <th className="py-3.5 px-3 text-center">Cor</th>
                            <th className="py-3.5 px-3.5">Fabricante / Modelo</th>
                            <th className="py-3.5 px-3.5">Número de Série</th>
                            <th className="py-3.5 px-3.5">Conexão</th>
                            <th className="py-3.5 px-3.5">Cliente</th>
                            <th className="py-3.5 px-3.5 text-right">Contador P&B</th>
                            <th className="py-3.5 px-3.5 text-center">Toner</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {visibleEquipments.map((eq) => (
                            <tr
                              key={eq.id}
                              onClick={() => setSelectedPrinterDrawer(eq)}
                              className="hover:bg-indigo-50/30 transition-colors cursor-pointer"
                            >
                              <td className="py-3 px-3.5 text-center">
                                {eq.printwayyStatus === 'online' && (
                                  <span title="Online" className="inline-flex w-6 h-6 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
                                    <CheckCircle2 size={14} />
                                  </span>
                                )}
                                {eq.printwayyStatus === 'offline' && (
                                  <span title="Sem comunicação" className="inline-flex w-6 h-6 items-center justify-center rounded-full bg-rose-100 text-rose-600">
                                    <WifiOff size={13} />
                                  </span>
                                )}
                                {eq.printwayyStatus === 'countManual' && (
                                  <span title="Manual" className="inline-flex w-6 h-6 items-center justify-center rounded-full bg-blue-100 text-blue-600">
                                    <Clock size={13} />
                                  </span>
                                )}
                                {(eq.printwayyStatus === 'inDealer' || !eq.printwayyStatus) && (
                                  <span title="Estoque" className="inline-flex w-6 h-6 items-center justify-center rounded-full bg-indigo-100 text-indigo-700">
                                    <Box size={13} />
                                  </span>
                                )}
                              </td>
                              <td className="py-3 px-3 text-center">
                                {eq.colorMode === 'colorful' ? (
                                  <span className="inline-flex items-center gap-0.5" title="Colorida">
                                    <span className="w-2 h-2 rounded-full bg-cyan-400" />
                                    <span className="w-2 h-2 rounded-full bg-fuchsia-500" />
                                    <span className="w-2 h-2 rounded-full bg-amber-400" />
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-0.5" title="Monocromática">
                                    <span className="w-2 h-2 rounded-full bg-slate-800" />
                                    <span className="w-2 h-2 rounded-full bg-slate-400" />
                                  </span>
                                )}
                              </td>
                              <td className="py-3 px-3.5">
                                <span className="font-extrabold text-[#160D33] block">{eq.model}</span>
                                <span className="text-[11px] text-slate-500">{eq.brand}</span>
                              </td>
                              <td className="py-3 px-3.5 font-mono text-slate-600">{eq.serialNumber || '—'}</td>
                              <td className="py-3 px-3.5 text-slate-600">
                                {eq.connectionType && eq.connectionType !== 'Desconhecido' ? (
                                  <>
                                    <span>{eq.connectionType}</span>
                                    {eq.ipAddress && (
                                      <span className="block font-mono text-[10px] text-[#3568FD]">{eq.ipAddress}</span>
                                    )}
                                  </>
                                ) : (
                                  <span className="text-slate-400">—</span>
                                )}
                              </td>
                              <td className="py-3 px-3.5 font-bold text-slate-800">
                                {!eq.companyId ? (
                                  <span className="text-indigo-500 italic font-semibold">Estoque Rotta</span>
                                ) : (
                                  eq.companyName
                                )}
                              </td>
                              <td className="py-3 px-3.5 text-right font-mono font-bold text-[#160D33]">
                                {eq.currentCounterMono > 0 ? eq.currentCounterMono.toLocaleString('pt-BR') : '—'}
                              </td>
                              <td className="py-3 px-3.5 text-center">
                                {eq.hasSupplyReading && eq.tonerBlack >= 0 ? (
                                  <span
                                    className={`inline-block px-2 py-0.5 rounded-full font-mono font-bold text-[11px] ${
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
                )
              })()}
            </div>
          )}

          {/* ════════════════════════════════════════════════════════════════ */}
          {/* 6. LEITURAS & CONTADORES (STATUS DE CAPTURA + LANÇAMENTO MANUAL) */}
          {/* ════════════════════════════════════════════════════════════════ */}
          {section === 'leituras' && (() => {
            const customerEqs = equipments.filter((e) => Boolean(e.companyId))
            const capturedEqs = customerEqs.filter(
              (e) => e.currentCounterMono > 0 && e.printwayyStatus !== 'offline' && e.snmpStatus !== 'offline'
            )
            const pendingEqs = customerEqs.filter(
              (e) => e.currentCounterMono <= 0 || e.printwayyStatus === 'offline' || e.snmpStatus === 'offline'
            )
            const visibleEqs = customerEqs
              .filter((e) => {
                if (counterStatusFilter === 'capturadas') {
                  return e.currentCounterMono > 0 && e.printwayyStatus !== 'offline' && e.snmpStatus !== 'offline'
                }
                if (counterStatusFilter === 'pendentes') {
                  return e.currentCounterMono <= 0 || e.printwayyStatus === 'offline' || e.snmpStatus === 'offline'
                }
                return true
              })
              .filter((e) => {
                if (!counterSearch.trim()) return true
                const q = counterSearch.toLowerCase().trim()
                return (
                  (e.companyName || '').toLowerCase().includes(q) ||
                  e.model.toLowerCase().includes(q) ||
                  e.serialNumber.toLowerCase().includes(q)
                )
              })

            return (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <button
                    type="button"
                    onClick={() => setCounterStatusFilter('todos')}
                    className={`text-left rounded-3xl bg-white p-5 border shadow-card transition-all cursor-pointer ${
                      counterStatusFilter === 'todos' ? 'border-[#3568FD] ring-2 ring-[#3568FD]/15' : 'border-slate-200/80'
                    }`}
                  >
                    <span className="text-[11px] font-bold uppercase text-slate-400">Parque em Clientes</span>
                    <div className="text-2xl font-black font-mono text-[#160D33] mt-1">{customerEqs.length}</div>
                    <span className="text-[11px] text-slate-500">Todas as máquinas alocadas</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setCounterStatusFilter('capturadas')}
                    className={`text-left rounded-3xl bg-white p-5 border shadow-card transition-all cursor-pointer ${
                      counterStatusFilter === 'capturadas'
                        ? 'border-emerald-500 ring-2 ring-emerald-500/15'
                        : 'border-slate-200/80'
                    }`}
                  >
                    <span className="text-[11px] font-bold uppercase text-emerald-600">Capturadas (PrintWayy Online)</span>
                    <div className="text-2xl font-black font-mono text-emerald-700 mt-1">{capturedEqs.length}</div>
                    <span className="text-[11px] text-slate-500">Contador atualizado via SNMP</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setCounterStatusFilter('pendentes')}
                    className={`text-left rounded-3xl bg-white p-5 border shadow-card transition-all cursor-pointer ${
                      counterStatusFilter === 'pendentes'
                        ? 'border-amber-500 ring-2 ring-amber-500/15'
                        : 'border-slate-200/80'
                    }`}
                  >
                    <span className="text-[11px] font-bold uppercase text-amber-600">Pendentes / Offline</span>
                    <div className="text-2xl font-black font-mono text-amber-600 mt-1">{pendingEqs.length}</div>
                    <span className="text-[11px] text-slate-500">Sem leitura automática ou offline</span>
                  </button>
                </div>

                <div className="rounded-3xl bg-white border border-slate-200/80 shadow-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="relative w-full sm:w-80">
                    <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={counterSearch}
                      onChange={(e) => setCounterSearch(e.target.value)}
                      placeholder="Buscar cliente, modelo ou série..."
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 py-2 text-xs text-slate-900 focus:bg-white focus:border-[#3568FD] focus:outline-none"
                    />
                  </div>
                  <span className="text-xs font-semibold text-slate-500">
                    Exibindo <strong>{visibleEqs.length}</strong> equipamento(s)
                  </span>
                </div>

                <div className="rounded-3xl bg-white border border-slate-200/80 shadow-card overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-extrabold uppercase text-slate-500">
                        <tr>
                          <th className="py-3.5 px-4">Situação</th>
                          <th className="py-3.5 px-4">Cliente</th>
                          <th className="py-3.5 px-4">Equipamento</th>
                          <th className="py-3.5 px-4">Série</th>
                          <th className="py-3.5 px-4 text-right">Contador P&B</th>
                          <th className="py-3.5 px-4 text-right">Contador Cor</th>
                          <th className="py-3.5 px-4">Última Captura</th>
                          <th className="py-3.5 px-4 text-right">Ação</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {visibleEqs.map((eq) => {
                          const isPending =
                            eq.currentCounterMono <= 0 ||
                            eq.printwayyStatus === 'offline' ||
                            eq.snmpStatus === 'offline'
                          return (
                            <tr key={eq.id} className="hover:bg-indigo-50/25 transition-colors">
                              <td className="py-3 px-4">
                                <span
                                  className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                                    isPending
                                      ? 'bg-amber-50 text-amber-800 border border-amber-200'
                                      : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                  }`}
                                >
                                  {isPending ? 'Pendente / Offline' : 'Capturada SNMP'}
                                </span>
                              </td>
                              <td className="py-3 px-4 font-extrabold text-[#160D33]">{eq.companyName}</td>
                              <td className="py-3 px-4 text-slate-700 font-semibold">
                                {eq.brand} {eq.model}
                              </td>
                              <td className="py-3 px-4 font-mono text-slate-500">{eq.serialNumber}</td>
                              <td className="py-3 px-4 text-right font-mono font-bold text-[#160D33]">
                                {eq.currentCounterMono > 0 ? eq.currentCounterMono.toLocaleString('pt-BR') : '—'}
                              </td>
                              <td className="py-3 px-4 text-right font-mono text-slate-700">
                                {eq.currentCounterColor ? eq.currentCounterColor.toLocaleString('pt-BR') : '—'}
                              </td>
                              <td className="py-3 px-4 font-mono text-[11px] text-slate-500">
                                {eq.lastCommunication || '—'}
                              </td>
                              <td className="py-3 px-4 text-right">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setManualReadingEq(eq)
                                    setManualMonoVal(String(eq.currentCounterMono || ''))
                                    setManualColorVal(eq.currentCounterColor ? String(eq.currentCounterColor) : '')
                                  }}
                                  className="px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-[#3568FD] text-[11px] font-bold cursor-pointer"
                                >
                                  Lançar manual
                                </button>
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )
          })()}

          {/* ════════════════════════════════════════════════════════════════ */}
          {/* 7. ORDENS DE SERVIÇO (OS) / CHAMADOS                             */}
          {/* ════════════════════════════════════════════════════════════════ */}
          {section === 'chamados' && (
            <div className="space-y-4">
              <div className="rounded-3xl bg-white border border-slate-200/80 shadow-card p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="flex items-center gap-2 flex-wrap">
                  <div className="relative w-full sm:w-72">
                    <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={ticketSearch}
                      onChange={(e) => setTicketSearch(e.target.value)}
                      placeholder="Buscar protocolo, cliente ou assunto..."
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 py-2 text-xs text-slate-900 focus:bg-white focus:border-[#3568FD] focus:outline-none"
                    />
                  </div>
                  <div className="flex items-center gap-1 bg-slate-100 rounded-xl p-1">
                    {(
                      [
                        { id: 'todos', label: 'Todas' },
                        { id: 'aberto', label: 'Abertas' },
                        { id: 'em_atendimento', label: 'Em Atendimento' },
                        { id: 'concluido', label: 'Concluídas' },
                      ] as const
                    ).map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => setTicketStatusFilter(st.id)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                          ticketStatusFilter === st.id ? 'bg-[#25174E] text-white' : 'text-slate-600'
                        }`}
                      >
                        {st.label}
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setPreselectedOsEq(null)
                    setIsNewOSOpen(true)
                  }}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#25174E] to-[#3568FD] text-white px-4 py-2 text-xs font-bold shadow-sm cursor-pointer"
                >
                  <Plus size={14} /> Abrir Nova OS
                </button>
              </div>

              {tickets.length === 0 ? (
                <div className="rounded-3xl bg-white border border-slate-200/80 shadow-card p-14 text-center space-y-3">
                  <div className="w-14 h-14 mx-auto rounded-2xl bg-indigo-50 text-[#3568FD] flex items-center justify-center">
                    <Wrench size={26} />
                  </div>
                  <h3 className="text-sm font-extrabold text-[#160D33]">Nenhuma Ordem de Serviço registrada</h3>
                  <p className="text-xs text-slate-500 max-w-md mx-auto">
                    Quando um cliente abrir um chamado pelo Portal ou você abrir uma OS interna, ela aparecerá aqui com histórico completo salvo no Supabase.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setPreselectedOsEq(null)
                      setIsNewOSOpen(true)
                    }}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#25174E] to-[#3568FD] text-white text-xs font-bold shadow-sm cursor-pointer"
                  >
                    <Plus size={14} /> Abrir primeira OS
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  {tickets
                    .filter((t) => (ticketStatusFilter === 'todos' ? true : t.status === ticketStatusFilter))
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
                          className="rounded-3xl bg-white border border-slate-200/80 shadow-card p-5 space-y-3 text-xs"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-mono font-bold bg-indigo-50 text-[#25174E] px-2.5 py-0.5 rounded-lg">
                                {tkt.protocol}
                              </span>
                              <span className="font-extrabold text-[#160D33]">{tkt.companyName}</span>
                              <span className="text-slate-500">• {tkt.equipmentName}</span>
                              <span
                                className={`px-2.5 py-0.5 rounded-full font-bold uppercase text-[10px] ${
                                  tkt.status === 'concluido'
                                    ? 'bg-emerald-50 text-emerald-700'
                                    : tkt.status === 'em_atendimento'
                                    ? 'bg-blue-50 text-[#3568FD]'
                                    : 'bg-amber-50 text-amber-800'
                                }`}
                              >
                                {tkt.status.replace('_', ' ')}
                              </span>
                            </div>
                            <span className="text-slate-400 font-mono text-[11px]">{tkt.createdAt}</span>
                          </div>
                          <div>
                            <h4 className="font-extrabold text-slate-900 text-sm">{tkt.title}</h4>
                            <p className="text-slate-600 mt-0.5">{tkt.description}</p>
                          </div>
                          <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-100">
                            <button
                              type="button"
                              onClick={() => setSelectedTicketId(isSelected ? null : tkt.id)}
                              className="px-3.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold cursor-pointer"
                            >
                              Registrar parecer
                            </button>
                            {tkt.status !== 'concluido' && (
                              <button
                                type="button"
                                onClick={() => {
                                  onUpdateTicketStatus(tkt.id, 'concluido', techNote || undefined)
                                  setTechNote('')
                                  setSelectedTicketId(null)
                                }}
                                className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer"
                              >
                                Concluir OS
                              </button>
                            )}
                          </div>
                          {isSelected && (
                            <div className="space-y-2 pt-2">
                              <textarea
                                rows={2}
                                value={techNote}
                                onChange={(e) => setTechNote(e.target.value)}
                                placeholder="Descreva a ação técnica realizada..."
                                className="w-full rounded-xl border border-slate-200 p-2.5 text-xs focus:border-[#3568FD] focus:outline-none"
                              />
                              <div className="flex justify-end">
                                <button
                                  type="button"
                                  onClick={() => {
                                    onUpdateTicketStatus(tkt.id, 'em_atendimento', techNote || undefined)
                                    setTechNote('')
                                    setSelectedTicketId(null)
                                  }}
                                  className="px-4 py-1.5 rounded-xl bg-[#3568FD] text-white font-bold cursor-pointer"
                                >
                                  Salvar em atendimento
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
          {/* 8. SUPRIMENTOS & TONERS                                          */}
          {/* ════════════════════════════════════════════════════════════════ */}
          {section === 'suprimentos' && (
            <div className="space-y-6">
              <div className="rounded-3xl bg-white p-6 border border-slate-200/80 shadow-card space-y-4">
                <h3 className="text-sm font-extrabold text-[#160D33] flex items-center gap-2">
                  <Droplets size={17} className="text-rose-500" />
                  Nível Crítico no PrintWayy (&lt;= 20%) — {criticalTonerPrinters.length} máquina(s)
                </h3>

                {criticalTonerPrinters.length === 0 ? (
                  <p className="text-xs text-slate-500 bg-slate-50 rounded-2xl p-4">
                    Nenhuma máquina com toner/tinta abaixo de 20% reportado no momento.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {criticalTonerPrinters
                      .slice()
                      .sort((a, b) => a.tonerBlack - b.tonerBlack)
                      .map((eq) => (
                        <button
                          key={eq.id}
                          type="button"
                          onClick={() => setSelectedPrinterDrawer(eq)}
                          className="text-left p-4 rounded-2xl border border-rose-200 bg-rose-50/50 hover:bg-rose-50 flex items-center justify-between gap-3 text-xs transition-colors cursor-pointer"
                        >
                          <div className="min-w-0">
                            <span className="text-[10px] font-extrabold uppercase text-rose-700 block truncate">
                              {eq.companyName}
                            </span>
                            <span className="font-bold text-slate-900 block truncate">
                              {eq.brand} {eq.model}
                            </span>
                            <span className="font-mono text-[11px] text-slate-500">S/N: {eq.serialNumber}</span>
                          </div>
                          <span className="px-2.5 py-1 rounded-xl bg-rose-600 text-white font-mono font-black text-sm shrink-0">
                            {eq.tonerBlack}%
                          </span>
                        </button>
                      ))}
                  </div>
                )}
              </div>

              <div className="rounded-3xl bg-white p-6 border border-slate-200/80 shadow-card space-y-4">
                <h3 className="text-sm font-extrabold text-[#160D33]">
                  Pedidos de Suprimentos pelos Clientes ({supplies.length})
                </h3>
                {supplies.length === 0 ? (
                  <p className="text-xs text-slate-400 bg-slate-50 rounded-2xl p-6 text-center">
                    Nenhuma solicitação de suprimento aberta pelos clientes no momento.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {supplies.map((order) => {
                      const isSelected = selectedSupplyId === order.id
                      return (
                        <div key={order.id} className="rounded-2xl border border-slate-200 p-4 space-y-3 text-xs">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="font-mono font-bold bg-indigo-50 text-[#25174E] px-2 py-0.5 rounded">
                                {order.code}
                              </span>
                              <span className="font-bold text-slate-900">{order.companyName}</span>
                              <span className="px-2 py-0.5 rounded-full bg-blue-50 text-[#3568FD] font-bold uppercase text-[10px]">
                                {order.status}
                              </span>
                            </div>
                            <span className="text-slate-400">{order.createdAt}</span>
                          </div>
                          <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-100">
                            {order.status !== 'separacao' && (
                              <button
                                type="button"
                                onClick={() => onUpdateSupplyStatus(order.id, 'separacao')}
                                className="px-3 py-1.5 rounded-xl bg-blue-50 text-[#3568FD] font-bold cursor-pointer"
                              >
                                Separar
                              </button>
                            )}
                            {order.status !== 'em_transito' && (
                              <button
                                type="button"
                                onClick={() => setSelectedSupplyId(isSelected ? null : order.id)}
                                className="px-3 py-1.5 rounded-xl bg-indigo-50 text-indigo-700 font-bold cursor-pointer"
                              >
                                Despachar
                              </button>
                            )}
                            {order.status !== 'entregue' && (
                              <button
                                type="button"
                                onClick={() => onUpdateSupplyStatus(order.id, 'entregue')}
                                className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white font-bold cursor-pointer"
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
                                placeholder="Rastreio ou portador"
                                className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-xs"
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  onUpdateSupplyStatus(order.id, 'em_transito', trackingInput || undefined)
                                  setTrackingInput('')
                                  setSelectedSupplyId(null)
                                }}
                                className="rounded-xl bg-[#25174E] px-4 py-2 text-white font-bold cursor-pointer"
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
          {/* 8B. ESTOQUE DE TONERS, PEÇAS & MÁQUINAS                          */}
          {/* ════════════════════════════════════════════════════════════════ */}
          {section === 'estoque' && (
            <InventoryModule
              companies={companies}
              equipments={equipments}
              onOpenNewContract={() => setIsWizardContractOpen(true)}
              onShowToast={onShowToast}
            />
          )}

          {/* ════════════════════════════════════════════════════════════════ */}
          {/* 9. ALERTAS PRINTWAYY                                             */}
          {/* ════════════════════════════════════════════════════════════════ */}
          {section === 'alertas' && (
            <div className="space-y-4">
              <div className="flex items-center gap-1.5 bg-white border border-slate-200 rounded-2xl p-1.5 w-fit shadow-2xs">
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
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                      alertStatusFilter === st.id
                        ? 'bg-gradient-to-r from-[#25174E] to-[#3568FD] text-white'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>

              <div className="rounded-3xl bg-white border border-slate-200/80 shadow-card divide-y divide-slate-100 overflow-hidden">
                {telemetryAlerts
                  .filter((a) => (alertStatusFilter === 'all' ? true : a.status === alertStatusFilter))
                  .map((al) => (
                    <div
                      key={al.id}
                      className="px-6 py-4 hover:bg-indigo-50/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                    >
                      <div className="flex items-stretch gap-3 min-w-0">
                        <span
                          className={`w-1.5 rounded-full shrink-0 ${
                            al.status === 'open' ? 'bg-rose-500' : 'bg-slate-300'
                          }`}
                        />
                        <div className="space-y-0.5 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-extrabold text-[#160D33]">{al.companyName}</span>
                            {al.printerModel && (
                              <span className="font-mono text-[11px] text-slate-500">
                                {al.printerModel} {al.serialNumber ? `(${al.serialNumber})` : ''}
                              </span>
                            )}
                          </div>
                          <p className="font-bold text-slate-800">{al.title}</p>
                          {al.description && <p className="text-slate-500">{al.description}</p>}
                        </div>
                      </div>
                      <span className="font-mono text-[11px] text-slate-400 shrink-0">{al.startDate}</span>
                    </div>
                  ))}
              </div>
            </div>
          )}

          {/* ════════════════════════════════════════════════════════════════ */}
          {/* 10. INTEGRAÇÕES & NUVEM                                          */}
          {/* ════════════════════════════════════════════════════════════════ */}
          {section === 'telemetria' && (
            <div className="rounded-3xl bg-white p-6 border border-slate-200/80 shadow-card space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h3 className="text-base font-black text-[#160D33]">Integrações & Segurança em Nuvem</h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Proxy PrintWayy no servidor (`/api/printwayy`) + Banco PostgreSQL Supabase.
                  </p>
                </div>
                {onSyncPrintWayy && (
                  <button
                    type="button"
                    onClick={onSyncPrintWayy}
                    disabled={isSyncingPrintWayy}
                    className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#25174E] to-[#3568FD] text-white px-4 py-2.5 text-xs font-bold shadow-sm cursor-pointer"
                  >
                    <RefreshCw size={13} className={isSyncingPrintWayy ? 'animate-spin' : ''} />
                    Sincronizar Tudo Agora
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="p-4 rounded-2xl bg-emerald-50/50 border border-emerald-200/80 flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-white shadow-2xs flex items-center justify-center shrink-0">
                    {pwHealth?.connected ? (
                      <Wifi size={18} className="text-emerald-600" />
                    ) : (
                      <WifiOff size={18} className="text-amber-600" />
                    )}
                  </div>
                  <div>
                    <span className="font-extrabold text-[#160D33] block">PrintWayy Dragon API</span>
                    <p className="text-slate-600 mt-0.5">{pwHealth ? pwHealth.message : 'Verificando...'}</p>
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-blue-50/50 border border-blue-200/80 flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-white shadow-2xs flex items-center justify-center shrink-0">
                    <Database size={18} className={supabaseHealth?.ok ? 'text-[#3568FD]' : 'text-rose-500'} />
                  </div>
                  <div>
                    <span className="font-extrabold text-[#160D33] block">Supabase Cloud (Rotta)</span>
                    <p className="text-slate-600 mt-0.5">{supabaseHealth ? supabaseHealth.message : 'Verificando...'}</p>
                  </div>
                </div>
              </div>

              {/* Controle de Sincronização Automática */}
              <div className="p-5 rounded-2xl bg-gradient-to-r from-indigo-50/70 to-blue-50/60 border border-indigo-200/70 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
                <div className="space-y-1">
                  <span className="font-extrabold text-[#160D33] text-sm flex items-center gap-2">
                    <RefreshCw size={15} className="text-[#3568FD]" />
                    Sincronização Automática com o PrintWayy
                  </span>
                  <p className="text-slate-600 leading-relaxed max-w-2xl">
                    <strong>No painel:</strong> atualiza silenciosamente ao abrir o sistema, a cada <strong>10 minutos</strong> enquanto estiver aberto e ao voltar para a aba.{' '}
                    <strong>Na nuvem (Vercel Cron):</strong> rotina automática diária às <strong>06:00 (BRT)</strong> mantém o Supabase atualizado mesmo com o computador desligado.
                  </p>
                  {printwayyStats && (
                    <span className="text-[11px] font-bold text-emerald-700 block pt-0.5">
                      Última atualização concluída: {printwayyStats.syncedAt}
                    </span>
                  )}
                </div>

                {onToggleAutoSync && (
                  <button
                    type="button"
                    onClick={() => onToggleAutoSync(!autoSyncEnabled)}
                    className={`shrink-0 px-4 py-2.5 rounded-xl font-bold text-xs transition-all cursor-pointer ${
                      autoSyncEnabled
                        ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs'
                        : 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {autoSyncEnabled ? 'Auto-sync: ATIVADO' : 'Auto-sync: PAUSADO'}
                  </button>
                )}
              </div>
            </div>
          )}
        </main>
      </div>

      {/* ── BUSCA GLOBAL CTRL+K ── */}
      <AdminCommandPalette
        isOpen={commandOpen}
        onClose={() => setCommandOpen(false)}
        companies={companies}
        equipments={equipments}
        contracts={contracts}
        onSelectCompany={(c) => setSelectedCompanyForDetail(c)}
        onSelectEquipment={(eq) => setSelectedPrinterDrawer(eq)}
        onSelectContract={(ct) => setSelectedContractDrawer(ct)}
        onNavigateSection={(sec) => navigateTo(sec as AdminSection)}
      />

      {/* ── WIZARD 5 ETAPAS: NOVO CONTRATO ── */}
      <ContractWizardModal
        isOpen={isWizardContractOpen}
        onClose={() => setIsWizardContractOpen(false)}
        companies={companies}
        equipments={equipments}
        contracts={contracts}
        existingContractsCount={contracts.length}
        onSaveContract={handleSaveWizardContract}
      />

      {/* ── MODAIS DE AÇÃO DO CONTRATO (RENOVAR / CORRIGIR TÉRMINO) ── */}
      <RenewContractModal
        contract={renewingContract}
        onClose={() => setRenewingContract(null)}
        onConfirmRenew={(updated) =>
          handleUpdateSingleContract(
            updated,
            `Contrato de ${updated.customerName} renovado até ${updated.endMonth} (${formatBRL(updated.monthlyValue)})!`
          )
        }
      />

      <FixEndDateModal
        contract={fixingEndContract}
        onClose={() => setFixingEndContract(null)}
        onConfirmFix={(updated) =>
          handleUpdateSingleContract(
            updated,
            `Término do contrato de ${updated.customerName} atualizado para ${updated.endMonth || 'Indeterminado'}!`
          )
        }
      />

      {/* ── DRAWERS LATERAIS ── */}
      <PrinterDetailDrawer
        equipment={selectedPrinterDrawer}
        tickets={tickets}
        supplies={supplies}
        counters={counters}
        onClose={() => setSelectedPrinterDrawer(null)}
        onOpenOS={(eq) => {
          setPreselectedOsEq(eq)
          setIsNewOSOpen(true)
        }}
      />

      <ContractDetailDrawer
        contract={selectedContractDrawer}
        onClose={() => setSelectedContractDrawer(null)}
        onGenerateDoc={(ct, docType) => handleGenerateDocument(ct, docType)}
        onRenew={(ct) => setRenewingContract(ct)}
      />

      {/* ── EDITOR COMPLETO DO CONTRATO ── */}
      <ContractEditorModal
        contract={editingContractId ? contracts.find((c) => c.id === editingContractId) || null : null}
        company={
          editingContractId
            ? companyMap.get(contracts.find((c) => c.id === editingContractId)?.customerId || '')
            : undefined
        }
        allCompanies={companies}
        allContracts={contracts}
        allEquipments={equipments}
        allInvoices={invoices}
        onClose={() => setEditingContractId(null)}
        onUpdateContract={(updated, msg) => handleUpdateSingleContract(updated, msg)}
        onUpdateCompany={(updatedComp, msg) => {
          onUpdateCompanies?.(companies.map((c) => (c.id === updatedComp.id ? updatedComp : c)))
          onShowToast(msg)
        }}
        onUpdateEquipments={(newEqs) => onUpdateEquipments?.(newEqs)}
        onOpenPrinterDrawer={(eq) => setSelectedPrinterDrawer(eq)}
        onGenerateDoc={(ct, docType) => handleGenerateDocument(ct, docType)}
      />

      <AdminNewOSModal
        isOpen={isNewOSOpen}
        onClose={() => setIsNewOSOpen(false)}
        companies={companies}
        equipments={equipments}
        preselectedEquipment={preselectedOsEq}
        onCreateTicket={(ticket) => {
          onCreateTicket?.(ticket)
          navigateTo('chamados')
        }}
      />

      {/* ── MODAL: LANÇAR LEITURA MANUAL ── */}
      {manualReadingEq && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0E0920]/65 backdrop-blur-xs"
          onClick={() => setManualReadingEq(null)}
        >
          <div
            className="w-full max-w-md rounded-3xl bg-white border border-indigo-200/50 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-gradient-to-r from-[#160D33] via-[#25174E] to-[#3568FD] px-6 py-4 text-white flex items-center justify-between">
              <div>
                <h3 className="text-sm font-black">Lançar Leitura Manual</h3>
                <p className="text-xs text-blue-100/80">
                  {manualReadingEq.brand} {manualReadingEq.model} • {manualReadingEq.companyName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setManualReadingEq(null)}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleSaveManualReading} className="p-6 space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Contador P&B Atual *</label>
                <input
                  type="number"
                  required
                  min={0}
                  value={manualMonoVal}
                  onChange={(e) => setManualMonoVal(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono font-bold text-slate-900 focus:bg-white focus:border-[#3568FD] focus:outline-none"
                />
              </div>
              {manualReadingEq.colorMode === 'colorful' && (
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Contador Colorido Atual</label>
                  <input
                    type="number"
                    min={0}
                    value={manualColorVal}
                    onChange={(e) => setManualColorVal(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono font-bold text-slate-900 focus:bg-white focus:border-[#3568FD] focus:outline-none"
                  />
                </div>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setManualReadingEq(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 bg-white font-bold text-slate-600 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-gradient-to-r from-[#25174E] to-[#3568FD] text-white font-bold cursor-pointer"
                >
                  Salvar Leitura
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── MODAL: FICHA DO CLIENTE ── */}
      {selectedCompanyForDetail && (
        <AdminCustomerDetailModal
          company={selectedCompanyForDetail}
          contracts={contracts}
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
          onOpenContractEditor={(contractId) => setEditingContractId(contractId)}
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

      {viewingInvoice2aVia && (
        <AdminInvoice2aViaModal
          invoice={viewingInvoice2aVia}
          company={companies.find((c) => c.id === viewingInvoice2aVia.companyId)}
          onClose={() => setViewingInvoice2aVia(null)}
          onShowToast={onShowToast}
        />
      )}

      {/* ── MODAL: NOVO CLIENTE ── */}
      {isNewClientModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0E0920]/70 backdrop-blur-sm overflow-y-auto"
          onClick={() => setIsNewClientModalOpen(false)}
        >
          <div
            className="w-full max-w-2xl rounded-3xl bg-white border border-indigo-200/40 shadow-2xl overflow-hidden my-8"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-gradient-to-r from-[#160D33] via-[#25174E] to-[#3568FD] px-6 py-4 text-white flex items-center justify-between">
              <div>
                <h3 className="text-base font-black">Cadastrar Novo Cliente</h3>
                <p className="text-xs text-blue-100/80">Salvo no banco Supabase e liberado para Primeiro Acesso</p>
              </div>
              <button
                type="button"
                onClick={() => setIsNewClientModalOpen(false)}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleCreateClient} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto text-xs">
              <div className="flex items-center gap-4">
                <span className="font-bold text-slate-700">Tipo:</span>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input type="radio" checked={clType === 'pj'} onChange={() => setClType('pj')} />
                  Pessoa jurídica
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input type="radio" checked={clType === 'pf'} onChange={() => setClType('pf')} />
                  Pessoa física
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Nome Fantasia *</label>
                  <input
                    type="text"
                    required
                    value={clTradeName}
                    onChange={(e) => setClTradeName(e.target.value)}
                    placeholder="Ex: Minha Empresa Teste"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 focus:bg-white focus:border-[#3568FD] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Razão Social</label>
                  <input
                    type="text"
                    value={clLegalName}
                    onChange={(e) => setClLegalName(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 focus:bg-white focus:border-[#3568FD] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{clType === 'pj' ? 'CNPJ *' : 'CPF *'}</label>
                  <input
                    type="text"
                    required
                    value={clDoc}
                    onChange={(e) => setClDoc(e.target.value)}
                    placeholder={clType === 'pj' ? '00.000.000/0001-00' : '000.000.000-00'}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono focus:bg-white focus:border-[#3568FD] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Departamento</label>
                  <input
                    type="text"
                    value={clDepartment}
                    onChange={(e) => setClDepartment(e.target.value)}
                    placeholder="Ex: Comercial"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 focus:bg-white focus:border-[#3568FD] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-100">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">CEP</label>
                  <input
                    type="text"
                    value={clZipCode}
                    onChange={(e) => setClZipCode(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 focus:bg-white focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-bold text-slate-700 mb-1">Rua</label>
                  <input
                    type="text"
                    value={clStreet}
                    onChange={(e) => setClStreet(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Número</label>
                  <input
                    type="text"
                    value={clNumber}
                    onChange={(e) => setClNumber(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Bairro</label>
                  <input
                    type="text"
                    value={clNeighborhood}
                    onChange={(e) => setClNeighborhood(e.target.value)}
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
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 focus:bg-white focus:outline-none"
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

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-100">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Contato</label>
                  <input
                    type="text"
                    value={clContactName}
                    onChange={(e) => setClContactName(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">E-mail</label>
                  <input
                    type="email"
                    value={clEmail}
                    onChange={(e) => setClEmail(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Telefone</label>
                  <input
                    type="text"
                    value={clPhone}
                    onChange={(e) => setClPhone(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsNewClientModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 bg-white font-bold text-slate-600 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-gradient-to-r from-[#25174E] to-[#3568FD] text-white font-bold shadow-sm cursor-pointer"
                >
                  Salvar Cliente
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal de Validação Pré-PDF/Word (Transparência Total — Zero Dados Inventados) */}
      {pendingDocValidation && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0E0920]/70 backdrop-blur-sm"
          onClick={() => setPendingDocValidation(null)}
        >
          <div
            className="w-full max-w-lg rounded-3xl bg-white border border-amber-200 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-gradient-to-r from-amber-600 to-orange-600 px-5 py-4 text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <AlertTriangle size={18} />
                <div>
                  <h3 className="font-black text-sm">Verificação Antes de Gerar Contrato</h3>
                  <p className="text-[11px] text-amber-100 truncate max-w-[340px]">
                    {pendingDocValidation.contract.customerName}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPendingDocValidation(null)}
                className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25 cursor-pointer"
              >
                <X size={15} />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              <p className="text-slate-600 leading-relaxed">
                Para garantir <strong>100% de precisão jurídica</strong>, o portal não inventa campos ausentes.
                Verifique os pontos abaixo antes de emitir o documento:
              </p>

              {pendingDocValidation.validation.criticalIssues.length > 0 && (
                <div className="rounded-2xl bg-rose-50 border border-rose-200 p-3.5 space-y-1.5">
                  <div className="font-extrabold text-rose-800 uppercase text-[10px] tracking-wider">
                    Pendências Críticas ({pendingDocValidation.validation.criticalIssues.length})
                  </div>
                  <ul className="list-disc pl-4 space-y-1 text-rose-900">
                    {pendingDocValidation.validation.criticalIssues.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}

              {pendingDocValidation.validation.warnings.length > 0 && (
                <div className="rounded-2xl bg-amber-50 border border-amber-200 p-3.5 space-y-1.5">
                  <div className="font-extrabold text-amber-800 uppercase text-[10px] tracking-wider">
                    Avisos / Campos Opcionais ({pendingDocValidation.validation.warnings.length})
                  </div>
                  <ul className="list-disc pl-4 space-y-1 text-amber-900">
                    {pendingDocValidation.validation.warnings.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="pt-2 flex flex-wrap justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setPendingDocValidation(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 font-bold text-slate-700 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const targetId = pendingDocValidation.contract.id
                    setPendingDocValidation(null)
                    setEditingContractId(targetId)
                  }}
                  className="px-4 py-2 rounded-xl bg-[#25174E] hover:bg-[#3568FD] text-white font-bold shadow-sm cursor-pointer"
                >
                  Abrir Editor do Contrato
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const { contract, type } = pendingDocValidation
                    setPendingDocValidation(null)
                    executeGenerateDocument(contract, type)
                  }}
                  className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold shadow-sm cursor-pointer"
                >
                  Gerar Rascunho Mesmo Assim
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      {/* ─── Barra de Navegação Inferior Mobile (Painel Master — Estilo App) ─── */}
      <nav
        aria-label="Navegação mobile do Painel Master"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-lg border-t border-slate-200/90 shadow-[0_-4px_20px_rgba(15,23,42,0.06)] pb-safe"
      >
        <div className="grid grid-cols-5 h-16 max-w-lg mx-auto px-1">
          {(
            [
              { id: 'painel', label: 'Painel', icon: LayoutDashboard },
              { id: 'impressoras', label: 'Máquinas', icon: Printer },
              { id: 'chamados', label: 'Chamados', icon: Wrench, badge: openTickets.length },
              { id: 'clientes', label: 'Clientes', icon: Users },
            ] as Array<{ id: AdminSection; label: string; icon: typeof LayoutDashboard; badge?: number }>
          ).map((item) => {
            const Icon = item.icon
            const isActive = section === item.id
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateTo(item.id)}
                className={`relative flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold transition-colors cursor-pointer ${
                  isActive ? 'text-[#3568FD]' : 'text-slate-500 active:text-[#160D33]'
                }`}
              >
                {isActive && (
                  <span className="absolute top-0 w-8 h-0.5 rounded-full bg-[#3568FD]" />
                )}
                <div className="relative">
                  <Icon size={20} strokeWidth={isActive ? 2.4 : 2} />
                  {item.badge !== undefined && item.badge > 0 && (
                    <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-white text-[9px] font-black flex items-center justify-center">
                      {item.badge > 9 ? '9+' : item.badge}
                    </span>
                  )}
                </div>
                <span className="truncate max-w-full px-0.5">{item.label}</span>
              </button>
            )
          })}

          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className={`relative flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold transition-colors cursor-pointer ${
              !['painel', 'impressoras', 'chamados', 'clientes'].includes(section)
                ? 'text-[#3568FD]'
                : 'text-slate-500 active:text-[#160D33]'
            }`}
          >
            <Menu size={20} />
            <span>Menu</span>
          </button>
        </div>
      </nav>
    </div>
  )
}
