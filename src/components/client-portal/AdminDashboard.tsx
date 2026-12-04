import { useState, useEffect } from 'react'
import {
  Users,
  Printer,
  Wrench,
  Package,
  Crown,
  Search,
  AlertTriangle,
  Eye,
  Radio,
  Check,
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
} from 'lucide-react'
import type {
  ClientCompany,
  ClientEquipment,
  ClientTicket,
  SupplyOrder,
  CounterReading,
  ClientInvoice,
  TicketStatus,
  SupplyOrderStatus,
  TelemetryAlert,
} from '../../types/clientPortal'
import { getEquipmentImage } from '../../data/mockClientData'
import { AdminCustomerDetailModal } from './AdminCustomerDetailModal'
import { AdminInvoice2aViaModal } from './AdminInvoice2aViaModal'
import { checkSupabaseHealth } from '../../services/databaseService'
import {
  testPrintWayyConnection,
  type PrintWayySyncProgress,
  type PrintWayySyncResult,
} from '../../services/printwayyService'

interface AdminDashboardProps {
  companies: ClientCompany[]
  equipments: ClientEquipment[]
  tickets: ClientTicket[]
  supplies: SupplyOrder[]
  counters: CounterReading[]
  invoices: ClientInvoice[]
  onImpersonateCompany: (company: ClientCompany) => void
  onUpdateTicketStatus: (ticketId: string, newStatus: TicketStatus, techNote?: string) => void
  onUpdateSupplyStatus: (orderId: string, newStatus: SupplyOrderStatus, trackingCode?: string) => void
  onShowToast: (msg: string) => void
  onUpdateEquipments?: (newEqs: ClientEquipment[]) => void
  onUpdateInvoices?: (newInvs: ClientInvoice[]) => void
  onUpdateCompanies?: (newComps: ClientCompany[]) => void
  telemetryAlerts?: TelemetryAlert[]
  printwayyStats?: PrintWayySyncResult['stats'] | null
  isSyncingPrintWayy?: boolean
  syncProgress?: PrintWayySyncProgress | null
  onSyncPrintWayy?: () => void
}

export function AdminDashboard({
  companies,
  equipments,
  tickets,
  supplies,
  counters,
  invoices,
  onImpersonateCompany,
  onUpdateTicketStatus,
  onUpdateSupplyStatus,
  onShowToast,
  onUpdateEquipments,
  onUpdateInvoices,
  onUpdateCompanies,
  telemetryAlerts = [],
  printwayyStats = null,
  isSyncingPrintWayy = false,
  syncProgress = null,
  onSyncPrintWayy,
}: AdminDashboardProps) {
  const [adminTab, setAdminTab] = useState<
    'visao-geral' | 'financeiro' | 'chamados' | 'suprimentos' | 'equipamentos' | 'telemetria'
  >('visao-geral')

  // Buscas e filtros para grandes carteiras (50+ clientes, 79+ máquinas PrintWayy)
  const [clientSearch, setClientSearch] = useState('')
  const [equipmentSearch, setEquipmentSearch] = useState('')
  const [equipmentFilter, setEquipmentFilter] = useState<
    'todos' | 'online' | 'alerta' | 'toner_baixo' | 'estoque'
  >('todos')
  const [alertStatusFilter, setAlertStatusFilter] = useState<'todos' | 'open' | 'closed'>('todos')

  // Status de saúde das integrações (PrintWayy Proxy + Supabase)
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

  const [ticketSearch, setTicketSearch] = useState('')
  const [ticketCompanyFilter, setTicketCompanyFilter] = useState('todos')
  const [ticketStatusFilter, setTicketStatusFilter] = useState('todos')

  // Estado para nota técnica ao atualizar chamado
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null)
  const [techNote, setTechNote] = useState('')

  // Estado para envio de rastreio de toner
  const [selectedSupplyId, setSelectedSupplyId] = useState<string | null>(null)
  const [trackingInput, setTrackingInput] = useState('')

  // Estado para visualização 360º de Detalhes do Cliente
  const [selectedCompanyForDetail, setSelectedCompanyForDetail] = useState<ClientCompany | null>(null)

  // Estado para visualização de 2ª Via de Fatura & Boleto
  const [viewingInvoice2aVia, setViewingInvoice2aVia] = useState<ClientInvoice | null>(null)

  // Filtros da aba geral Financeiro & Contratos
  const [finSearch, setFinSearch] = useState('')
  const [finCompanyFilter, setFinCompanyFilter] = useState('todos')
  const [finStatusFilter, setFinStatusFilter] = useState('todos')

  // Modal para emissão de nova fatura na aba geral Financeiro
  const [isGeneralInvoiceModalOpen, setIsGeneralInvoiceModalOpen] = useState(false)
  const [genInvCompanyId, setGenInvCompanyId] = useState(companies[0]?.id || '')
  const [genInvPeriod, setGenInvPeriod] = useState('Novembro / 2026')
  const [genInvDueDate, setGenInvDueDate] = useState('20/11/2026')
  const [genInvValue, setGenInvValue] = useState(690)

  // Modal para geração de novo contrato de outsourcing
  const [isNewContractModalOpen, setIsNewContractModalOpen] = useState(false)
  const [ncName, setNcName] = useState('')
  const [ncTradeName, setNcTradeName] = useState('')
  const [ncCnpj, setNcCnpj] = useState('')
  const [ncNumber, setNcNumber] = useState('')
  const [ncPlan, setNcPlan] = useState('Outsourcing Corporativo + Manutenção & Suprimentos')
  const [ncContact, setNcContact] = useState('')
  const [ncEmail, setNcEmail] = useState('')
  const [ncPhone, setNcPhone] = useState('')
  const [ncAddress, setNcAddress] = useState('')
  const [ncCity, setNcCity] = useState('Francisco Beltrão')
  const [ncState, setNcState] = useState('PR')
  const [ncSla, setNcSla] = useState(4)
  const [ncValue, setNcValue] = useState(2400)

  const handleCreateContract = (e: React.FormEvent) => {
    e.preventDefault()
    if (!ncName.trim() || !ncCnpj.trim()) {
      onShowToast('Por favor informe a Razão Social e o CNPJ/CPF da empresa.')
      return
    }

    const newCompany: ClientCompany = {
      id: `cli-${Date.now()}`,
      name: ncName.trim(),
      tradeName: ncTradeName.trim() || ncName.trim(),
      cnpj: ncCnpj.trim(),
      contractNumber: ncNumber.trim() || `ROT-2026-${Math.floor(1000 + Math.random() * 9000)}`,
      plan: ncPlan,
      contactPerson: ncContact.trim() || 'Gestor Responsável',
      email: ncEmail.trim() || 'contato@empresa.com.br',
      phone: ncPhone.trim() || '(46) 3524-0000',
      address: ncAddress.trim() || 'Endereço Comercial',
      city: ncCity.trim() || 'Francisco Beltrão',
      state: ncState.trim() || 'PR',
      accountManager: 'Douglas Rotta',
      managerPhone: '(46) 98803-7656',
      slaHours: Number(ncSla) || 4,
      totalPrinters: 0,
      monthlyContractValue: Number(ncValue) || 0,
    }

    const updated = [newCompany, ...companies]
    if (onUpdateCompanies) {
      onUpdateCompanies(updated)
    }

    setIsNewContractModalOpen(false)
    setNcName('')
    setNcTradeName('')
    setNcCnpj('')
    setNcContact('')
    setNcEmail('')
    setNcPhone('')
    setNcAddress('')
    onShowToast(`Contrato ${newCompany.contractNumber} (${newCompany.tradeName}) ativado com sucesso!`)
  }

  // Handlers Financeiros
  const handleToggleInvoice = (invId: string) => {
    const updated = invoices.map((inv) => {
      if (inv.id === invId) {
        const nextStatus = inv.status === 'pago' ? ('aberto' as const) : ('pago' as const)
        return {
          ...inv,
          status: nextStatus,
          paidAt: nextStatus === 'pago' ? new Date().toLocaleDateString('pt-BR') : undefined,
        }
      }
      return inv
    })
    if (onUpdateInvoices) {
      onUpdateInvoices(updated)
    }
    onShowToast('Status da fatura atualizado com sucesso!')
  }

  const handleCreateGeneralInvoice = (e: React.FormEvent) => {
    e.preventDefault()
    const targetComp = companies.find((c) => c.id === genInvCompanyId) || companies[0]
    if (!targetComp) return

    const year = new Date().getFullYear()
    const newInv: ClientInvoice = {
      id: `inv-${Date.now()}`,
      companyId: targetComp.id,
      companyName: targetComp.name,
      invoiceNumber: `FAT-${year}-${Math.floor(1000 + Math.random() * 9000)}`,
      period: genInvPeriod.trim(),
      dueDate: genInvDueDate.trim(),
      value: Number(genInvValue) || targetComp.monthlyContractValue || 690,
      status: 'aberto',
      pixCode: `00020126580014br.gov.bcb.pix0136rotta-pix-${targetComp.id}`,
      barCode: '34191.79001 01043.289148 32001.092201 1 98450000069000',
    }

    const updated = [newInv, ...invoices]
    if (onUpdateInvoices) {
      onUpdateInvoices(updated)
    }
    setIsGeneralInvoiceModalOpen(false)
    onShowToast(`Fatura gerada com sucesso para ${targetComp.name}!`)
  }

  // Métricas gerais
  const openTickets = tickets.filter((t) => t.status !== 'concluido')
  const pendingSupplies = supplies.filter((s) => s.status !== 'entregue')
  const totalMonthlyRevenue = companies.reduce((acc, c) => acc + c.monthlyContractValue, 0)

  // Filtragem de chamados
  const filteredTickets = tickets.filter((t) => {
    const matchesSearch =
      t.protocol.toLowerCase().includes(ticketSearch.toLowerCase()) ||
      t.title.toLowerCase().includes(ticketSearch.toLowerCase()) ||
      t.equipmentName.toLowerCase().includes(ticketSearch.toLowerCase()) ||
      (t.companyName && t.companyName.toLowerCase().includes(ticketSearch.toLowerCase()))

    const matchesCompany =
      ticketCompanyFilter === 'todos' || t.companyId === ticketCompanyFilter

    const matchesStatus =
      ticketStatusFilter === 'todos' || t.status === ticketStatusFilter

    return matchesSearch && matchesCompany && matchesStatus
  })

  const handleStatusChange = (ticketId: string, newStatus: TicketStatus) => {
    onUpdateTicketStatus(ticketId, newStatus, techNote ? techNote : undefined)
    setTechNote('')
    setSelectedTicketId(null)
    onShowToast(`Status do chamado atualizado para ${newStatus.toUpperCase()}!`)
  }

  const handleSupplyStatusChange = (orderId: string, newStatus: SupplyOrderStatus) => {
    onUpdateSupplyStatus(
      orderId,
      newStatus,
      trackingInput ? trackingInput : undefined
    )
    setTrackingInput('')
    setSelectedSupplyId(null)
    onShowToast(`Status do pedido de suprimento atualizado!`)
  }

  return (
    <div className="space-y-6">
      {/* ── Topo do Painel do Douglas ── */}
      <div className="rounded-3xl bg-gradient-to-r from-slate-900 via-rotta-navy to-rotta-blue p-6 sm:p-8 text-white shadow-xl relative overflow-hidden">
        <div className="absolute right-0 top-0 -mt-10 -mr-10 w-80 h-80 rounded-full bg-amber-400/10 blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/10 backdrop-blur-md px-3.5 py-1 text-xs font-bold text-amber-300 border border-white/15">
              <Crown size={14} />
              <span>Painel Master do Dono • Douglas Rotta</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
              Central de Gestão Geral da Rotta Tecnologia
            </h1>
            <p className="text-sm text-slate-300 max-w-2xl">
              Supervisione todos os clientes corporativos, atenda chamados em aberto, despache consumíveis e acompanhe o parque total de locação.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
            {onSyncPrintWayy && (
              <button
                type="button"
                onClick={onSyncPrintWayy}
                disabled={isSyncingPrintWayy}
                className="inline-flex items-center justify-center gap-2 rounded-2xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-slate-950 font-black text-xs px-4 py-3.5 shadow-lg transition-all cursor-pointer"
                title="Sincronizar clientes, contratos, impressoras, toners e faturas direto do PrintWayy para o Supabase"
              >
                <RefreshCw size={16} className={isSyncingPrintWayy ? 'animate-spin' : ''} />
                <div className="text-left">
                  <span className="block leading-tight">
                    {isSyncingPrintWayy ? 'Sincronizando...' : 'Sincronizar PrintWayy'}
                  </span>
                  <span className="block text-[10px] font-bold text-emerald-950/80">
                    {printwayyStats ? `Última: ${printwayyStats.syncedAt}` : 'Tempo real + Supabase'}
                  </span>
                </div>
              </button>
            )}

            <div className="rounded-2xl bg-white/10 backdrop-blur-md p-4 border border-white/15 text-xs text-right shrink-0">
              <span className="text-slate-300 block">Faturamento Mensal em Contratos:</span>
              <span className="text-2xl font-extrabold text-amber-300 block">
                R$ {totalMonthlyRevenue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
              </span>
              <span className="text-[11px] text-emerald-300">
                {companies.length} clientes corporativos ativos
              </span>
            </div>
          </div>
        </div>

        {/* Barra de progresso ao vivo da sincronização PrintWayy */}
        {syncProgress && (
          <div className="relative z-10 mt-5 rounded-2xl bg-slate-950/45 border border-white/15 p-3.5 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-emerald-300 flex items-center gap-2">
                <RefreshCw size={13} className="animate-spin" />
                {syncProgress.step}
              </span>
              <span className="font-mono font-bold text-white">{syncProgress.percent}%</span>
            </div>
            <div className="h-2 rounded-full bg-white/15 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-emerald-400 to-cyan-300 transition-all duration-300"
                style={{ width: `${syncProgress.percent}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* ── Métricas Principais da Carteira ── */}
      <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
        <div className="rounded-2xl bg-white p-4 sm:p-5 border border-slate-200/90 shadow-2xs">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Clientes Ativos
          </span>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-black text-slate-900">{companies.length}</span>
            <span className="text-xs text-slate-400">empresas</span>
          </div>
        </div>

        <div className="rounded-2xl bg-white p-4 sm:p-5 border border-slate-200/90 shadow-2xs">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Parque Locado
          </span>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-black text-slate-900">{equipments.length}</span>
            <span className="text-xs text-slate-400">máquinas</span>
          </div>
        </div>

        <div className="rounded-2xl bg-white p-4 sm:p-5 border border-slate-200/90 shadow-2xs">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Chamados Abertos
          </span>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-black text-amber-600">{openTickets.length}</span>
            <span className="text-xs text-slate-400">pendentes</span>
          </div>
        </div>

        <div className="rounded-2xl bg-white p-4 sm:p-5 border border-slate-200/90 shadow-2xs">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Pedidos de Toner
          </span>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-black text-indigo-600">{pendingSupplies.length}</span>
            <span className="text-xs text-slate-400">a despachar</span>
          </div>
        </div>

        <div className="col-span-2 lg:col-span-1 rounded-2xl bg-white p-4 sm:p-5 border border-slate-200/90 shadow-2xs">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Status do Portal
          </span>
          <div className="mt-2 flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
            <span className="text-sm font-bold text-slate-800">100% Operacional</span>
          </div>
          <span className="text-[10px] text-slate-400 block mt-0.5 truncate">Ambiente Master Ativo</span>
        </div>
      </div>

      {/* ── Navegação de Abas do Douglas ── */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 border-b border-slate-200">
        {[
          { id: 'visao-geral', label: 'Visão Geral & Clientes', icon: Users },
          { id: 'financeiro', label: 'Financeiro & Contratos', icon: DollarSign },
          { id: 'chamados', label: `Todos os Chamados (${openTickets.length})`, icon: Wrench },
          { id: 'suprimentos', label: `Pedidos de Suprimentos (${pendingSupplies.length})`, icon: Package },
          { id: 'equipamentos', label: `Parque de Máquinas (${equipments.length})`, icon: Printer },
          { id: 'telemetria', label: 'Telemetria PrintWayy (Ao Vivo)', icon: Radio },
        ].map((tab) => {
          const Icon = tab.icon
          const isActive = adminTab === tab.id

          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setAdminTab(tab.id as any)}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-bold whitespace-nowrap transition-all ${
                isActive
                  ? 'bg-rotta-navy text-white shadow-sm'
                  : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Icon size={16} />
              <span>{tab.label}</span>
            </button>
          )
        })}
      </div>

      {/* ── ABA 1: VISÃO GERAL & LISTA DE CLIENTES ── */}
      {adminTab === 'visao-geral' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-lg font-bold text-slate-900">
                Clientes Corporativos Cadastrados ({companies.length})
              </h3>
              <span className="text-xs text-slate-500">
                Clique em "Visualizar como Cliente" para acessar a visão da empresa
              </span>
            </div>

            <div className="relative w-full sm:w-80">
              <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={clientSearch}
                onChange={(e) => setClientSearch(e.target.value)}
                placeholder="Buscar por empresa, CNPJ/CPF ou cidade..."
                className="w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 py-2 text-xs text-slate-800 focus:border-rotta-blue focus:outline-none shadow-2xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {companies
              .filter((comp) => {
                if (!clientSearch.trim()) return true
                const q = clientSearch.toLowerCase().trim()
                const qNum = q.replace(/\D/g, '')
                return (
                  comp.name.toLowerCase().includes(q) ||
                  comp.tradeName.toLowerCase().includes(q) ||
                  comp.city.toLowerCase().includes(q) ||
                  comp.contractNumber.toLowerCase().includes(q) ||
                  (qNum.length >= 3 && comp.cnpj.replace(/\D/g, '').includes(qNum))
                )
              })
              .map((comp) => {
              const compEquipments = equipments.filter((e) => e.companyId === comp.id)
              const compTickets = tickets.filter(
                (t) => t.companyId === comp.id && t.status !== 'concluido'
              )

              return (
                <div
                  key={comp.id}
                  className="rounded-3xl bg-white border border-slate-200 p-6 shadow-2xs hover:shadow-md transition-all flex flex-col justify-between space-y-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <span className="text-[10px] font-mono font-bold bg-slate-100 text-slate-700 px-2 py-0.5 rounded">
                          {comp.contractNumber}
                        </span>
                        <h4 className="text-base font-extrabold text-slate-900 mt-1">
                          {comp.name}
                        </h4>
                        <p className="text-xs text-slate-400 font-mono">CNPJ: {comp.cnpj}</p>
                      </div>

                      <div className="w-10 h-10 rounded-xl bg-blue-100 text-rotta-blue flex items-center justify-center font-black text-sm shrink-0">
                        {comp.name.charAt(0)}
                      </div>
                    </div>

                    <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100 space-y-1.5 text-xs text-slate-600">
                      <div className="flex justify-between">
                        <span className="text-slate-400">Contato:</span>
                        <span className="font-semibold">{comp.contactPerson}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">Cidade:</span>
                        <span className="font-semibold">
                          {comp.city} - {comp.state}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">SLA Contratual:</span>
                        <span className="font-bold text-emerald-700">Até {comp.slaHours}h úteis</span>
                      </div>
                      <div className="flex justify-between pt-1 border-t border-slate-200/60">
                        <span className="text-slate-400">Mensalidade:</span>
                        <span className="font-extrabold text-slate-900">
                          R$ {comp.monthlyContractValue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 text-xs">
                      <span className="bg-blue-50 text-rotta-blue px-2.5 py-1 rounded-lg font-bold">
                        {compEquipments.length} máquinas
                      </span>
                      {compTickets.length > 0 ? (
                        <span className="bg-amber-50 text-amber-800 px-2.5 py-1 rounded-lg font-bold">
                          {compTickets.length} chamado(s) aberto(s)
                        </span>
                      ) : (
                        <span className="bg-emerald-50 text-emerald-800 px-2.5 py-1 rounded-lg font-bold">
                          Nenhum chamado pendente
                        </span>
                      )}
                    </div>
                  </div>

                    <div className="space-y-2 pt-2 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={() => onImpersonateCompany(comp)}
                        className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 hover:bg-rotta-blue text-white py-2.5 text-xs font-bold transition-colors shadow-2xs cursor-pointer"
                      >
                        <Eye size={14} />
                        <span>Visualizar como {comp.name.split(' ')[0]}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setSelectedCompanyForDetail(comp)}
                        className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-blue-50 hover:bg-blue-100 text-rotta-blue border border-blue-200/80 py-2.5 text-xs font-bold transition-colors cursor-pointer"
                      >
                        <FileText size={14} />
                        <span>Ver Detalhes do Cliente (Raio-X 360º)</span>
                      </button>
                    </div>
                  </div>
              )
            })}
          </div>
        </div>
      )}

      {/* ── ABA: FINANCEIRO & CONTRATOS ── */}
      {adminTab === 'financeiro' && (
        <div className="space-y-6">
          {/* Header & KPIs Financeiros */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-2xl bg-white p-5 border border-slate-200/90 shadow-2xs">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Faturamento Mensal em Contratos
              </span>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl font-black text-rotta-navy font-mono">
                  R$ {totalMonthlyRevenue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                </span>
              </div>
              <span className="text-xs text-slate-400 mt-1 block">Receita recorrente contratada</span>
            </div>

            <div className="rounded-2xl bg-white p-5 border border-slate-200/90 shadow-2xs">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Faturas em Aberto este Mês
              </span>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl font-black text-amber-600 font-mono">
                  R${' '}
                  {invoices
                    .filter((i) => i.status === 'aberto')
                    .reduce((acc, i) => acc + i.value, 0)
                    .toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                </span>
                <span className="text-xs text-slate-400">
                  ({invoices.filter((i) => i.status === 'aberto').length} faturas)
                </span>
              </div>
              <span className="text-xs text-amber-700 mt-1 block font-semibold">Aguardando liquidação</span>
            </div>

            <div className="rounded-2xl bg-white p-5 border border-slate-200/90 shadow-2xs">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Faturas Já Liquidadas
              </span>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl font-black text-emerald-700 font-mono">
                  R${' '}
                  {invoices
                    .filter((i) => i.status === 'pago')
                    .reduce((acc, i) => acc + i.value, 0)
                    .toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                </span>
                <span className="text-xs text-slate-400">
                  ({invoices.filter((i) => i.status === 'pago').length} faturas)
                </span>
              </div>
              <span className="text-xs text-emerald-700 mt-1 block font-semibold">Pagamentos confirmados</span>
            </div>

            <div className="rounded-2xl bg-white p-5 border border-slate-200/90 shadow-2xs">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Carteira de Clientes
              </span>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl font-black text-slate-900">{companies.length}</span>
                <span className="text-xs text-slate-400">contratos ativos</span>
              </div>
              <span className="text-xs text-slate-500 mt-1 block">Inadimplência sob controle</span>
            </div>
          </div>

          {/* Seção 1: Central de Cobranças & 2ª Via de Todos os Clientes */}
          <div className="rounded-3xl bg-white p-6 border border-slate-200/90 shadow-2xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                  <DollarSign size={18} className="text-emerald-600" />
                  <span>Central de Cobranças, Boletos & 2ª Via ({invoices.length} faturas)</span>
                </h3>
                <p className="text-xs text-slate-500">
                  Consulte mensalidades, copie linhas digitáveis ou Pix e emita 2ª via imediata.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setIsGeneralInvoiceModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 text-xs font-bold transition-colors shadow-xs cursor-pointer self-start sm:self-auto"
              >
                <Plus size={14} />
                <span>+ Emitir Nova Fatura / Cobrança</span>
              </button>
            </div>

            {/* Barra de Filtros */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
              <div className="relative flex-1">
                <Search size={15} className="absolute left-3.5 top-2.5 text-slate-400" />
                <input
                  type="text"
                  value={finSearch}
                  onChange={(e) => setFinSearch(e.target.value)}
                  placeholder="Pesquisar por cliente, número da fatura ou mês..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-9 pr-3 py-2 text-xs text-slate-900 focus:bg-white focus:outline-none"
                />
              </div>

              <select
                value={finCompanyFilter}
                onChange={(e) => setFinCompanyFilter(e.target.value)}
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 focus:outline-none"
              >
                <option value="todos">Todos os Clientes</option>
                {companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>

              <select
                value={finStatusFilter}
                onChange={(e) => setFinStatusFilter(e.target.value)}
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 focus:outline-none"
              >
                <option value="todos">Todos os Status</option>
                <option value="aberto">Apenas Aberto</option>
                <option value="pago">Apenas Pago</option>
                <option value="vencido">Apenas Vencido</option>
              </select>
            </div>

            {/* Tabela de Faturas */}
            <div className="rounded-2xl border border-slate-200 overflow-hidden bg-white shadow-2xs">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-100 text-[11px] font-bold text-slate-600 uppercase border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-3.5">Cliente / Sacado</th>
                    <th className="py-3 px-3.5">Fatura Nº</th>
                    <th className="py-3 px-3.5">Competência</th>
                    <th className="py-3 px-3.5">Vencimento</th>
                    <th className="py-3 px-3.5 text-right">Valor</th>
                    <th className="py-3 px-3.5 text-center">Status</th>
                    <th className="py-3 px-3.5 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {invoices
                    .filter((inv) => {
                      const matchSearch =
                        inv.invoiceNumber.toLowerCase().includes(finSearch.toLowerCase()) ||
                        inv.period.toLowerCase().includes(finSearch.toLowerCase()) ||
                        (inv.companyName && inv.companyName.toLowerCase().includes(finSearch.toLowerCase()))
                      const matchCompany = finCompanyFilter === 'todos' || inv.companyId === finCompanyFilter
                      const matchStatus = finStatusFilter === 'todos' || inv.status === finStatusFilter
                      return matchSearch && matchCompany && matchStatus
                    })
                    .map((inv) => {
                      const isPaid = inv.status === 'pago'
                      const comp = companies.find((c) => c.id === inv.companyId)

                      return (
                        <tr key={inv.id} className="hover:bg-slate-50/80 transition-colors">
                          <td className="py-3 px-3.5">
                            <span className="font-bold text-slate-900 block">{comp?.name || inv.companyName}</span>
                            <span className="font-mono text-[10px] text-slate-400">CNPJ: {comp?.cnpj || 'N/A'}</span>
                          </td>
                          <td className="py-3 px-3.5 font-mono font-bold text-slate-800">{inv.invoiceNumber}</td>
                          <td className="py-3 px-3.5 font-semibold text-slate-700">{inv.period}</td>
                          <td className="py-3 px-3.5 font-mono text-slate-600">{inv.dueDate}</td>
                          <td className="py-3 px-3.5 text-right font-mono font-black text-slate-900">
                            R$ {inv.value.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                          </td>
                          <td className="py-3 px-3.5 text-center">
                            <span
                              className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                isPaid ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              {isPaid ? <CheckCircle2 size={11} /> : <AlertTriangle size={11} />}
                              <span>{isPaid ? 'Pago' : 'Aberto'}</span>
                            </span>
                          </td>
                          <td className="py-3 px-3.5 text-right space-x-1.5">
                            <button
                              type="button"
                              onClick={() => setViewingInvoice2aVia(inv)}
                              className="inline-flex items-center gap-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-rotta-blue px-2.5 py-1 text-[11px] font-bold transition-colors cursor-pointer"
                              title="Visualizar 2ª Via do Documento"
                            >
                              <FileText size={12} />
                              <span>2ª Via</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleInvoice(inv.id)}
                              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors cursor-pointer ${
                                isPaid
                                  ? 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                                  : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700'
                              }`}
                            >
                              <Check size={12} />
                              <span>{isPaid ? 'Reabrir' : 'Dar Baixa'}</span>
                            </button>
                          </td>
                        </tr>
                      )
                    })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Seção 2: Contratos Vigentes */}
          <div className="rounded-3xl bg-white p-6 border border-slate-200/90 shadow-2xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                <ShieldCheck size={18} className="text-rotta-blue" />
                <span>Contratos de Outsourcing Vigentes ({companies.length})</span>
              </h3>
              <button
                type="button"
                onClick={() => {
                  setNcNumber(`ROT-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`)
                  setIsNewContractModalOpen(true)
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-rotta-navy hover:bg-rotta-navy/90 text-white px-3.5 py-2 text-xs font-bold transition-all shadow-2xs hover:shadow cursor-pointer"
              >
                <Plus size={15} />
                <span>Gerar Novo Contrato</span>
              </button>
            </div>

            <div className="rounded-2xl border border-slate-200 overflow-hidden bg-white shadow-2xs">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-100 text-[11px] font-bold text-slate-600 uppercase border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-3.5">Contrato Nº</th>
                    <th className="py-3 px-3.5">Empresa / Cliente</th>
                    <th className="py-3 px-3.5">Escopo do Plano</th>
                    <th className="py-3 px-3.5 text-center">SLA</th>
                    <th className="py-3 px-3.5 text-center">Máquinas</th>
                    <th className="py-3 px-3.5 text-right">Mensalidade</th>
                    <th className="py-3 px-3.5 text-right">Ação</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {companies.map((c) => {
                    const cEquips = equipments.filter((e) => e.companyId === c.id)

                    return (
                      <tr key={c.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3 px-3.5 font-mono font-bold text-rotta-blue">{c.contractNumber}</td>
                        <td className="py-3 px-3.5">
                          <span className="font-bold text-slate-900 block">{c.name}</span>
                          <span className="text-[11px] text-slate-500">
                            {c.city} - {c.state} • A/C: {c.contactPerson}
                          </span>
                        </td>
                        <td className="py-3 px-3.5 text-slate-600 max-w-xs truncate">{c.plan}</td>
                        <td className="py-3 px-3.5 text-center font-bold text-emerald-700">Até {c.slaHours}h úteis</td>
                        <td className="py-3 px-3.5 text-center font-bold text-rotta-navy">{cEquips.length} máq.</td>
                        <td className="py-3 px-3.5 text-right font-mono font-black text-slate-900">
                          R$ {c.monthlyContractValue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                        </td>
                        <td className="py-3 px-3.5 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedCompanyForDetail(c)
                            }}
                            className="inline-flex items-center gap-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-rotta-blue px-2.5 py-1 text-[11px] font-bold transition-colors cursor-pointer"
                          >
                            <FileText size={12} />
                            <span>Ver Raio-X</span>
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
      )}



      {/* ── ABA 2: CENTRAL DE TODOS OS CHAMADOS (Douglas pode atualizar e responder) ── */}
      {adminTab === 'chamados' && (
        <div className="space-y-4">
          <div className="rounded-2xl bg-white p-4 border border-slate-200 space-y-3">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="relative flex-1">
                <Search size={16} className="absolute left-3.5 top-3 text-slate-400" />
                <input
                  type="text"
                  value={ticketSearch}
                  onChange={(e) => setTicketSearch(e.target.value)}
                  placeholder="Pesquisar por protocolo, problema, cliente ou equipamento..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/50 pl-10 pr-4 py-2 text-xs text-slate-900 focus:outline-none focus:border-rotta-blue"
                />
              </div>

              <div className="flex items-center gap-2">
                <select
                  value={ticketCompanyFilter}
                  onChange={(e) => setTicketCompanyFilter(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 focus:outline-none"
                >
                  <option value="todos">Todos os Clientes</option>
                  {companies.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>

                <select
                  value={ticketStatusFilter}
                  onChange={(e) => setTicketStatusFilter(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 focus:outline-none"
                >
                  <option value="todos">Todos os Status</option>
                  <option value="aberto">Aberto</option>
                  <option value="em_atendimento">Em Atendimento</option>
                  <option value="aguardando_peca">Aguardando Peça</option>
                  <option value="concluido">Concluído</option>
                </select>
              </div>
            </div>
          </div>

          {filteredTickets.map((ticket) => {
            const isSelected = selectedTicketId === ticket.id

            return (
              <div
                key={ticket.id}
                className="rounded-3xl bg-white border border-slate-200 p-6 shadow-2xs space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-xs font-bold bg-slate-100 px-2 py-0.5 rounded">
                      {ticket.protocol}
                    </span>
                    <span className="text-xs font-bold text-rotta-blue bg-blue-50 px-2.5 py-0.5 rounded-full">
                      Cliente: {ticket.companyName || 'Alpha Logística'}
                    </span>
                    <span className="text-xs font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-full">
                      Status Atual: {ticket.status.toUpperCase()}
                    </span>
                  </div>
                  <span className="text-xs text-slate-400">{ticket.createdAt}</span>
                </div>

                <div className="space-y-1">
                  <h4 className="text-base font-bold text-slate-900">{ticket.title}</h4>
                  <p className="text-xs text-slate-600">{ticket.description}</p>
                  <p className="text-xs text-slate-400 pt-1">
                    Equipamento: <strong>{ticket.equipmentName}</strong> ({ticket.assetTag}) • Local: {ticket.department}
                  </p>
                  <p className="text-xs text-slate-400">
                    Solicitante: {ticket.requesterName} ({ticket.requesterPhone})
                  </p>
                </div>

                {/* Histórico Recente de Notas */}
                <div className="bg-slate-50 p-3 rounded-2xl border border-slate-100 text-xs space-y-1.5">
                  <span className="font-bold text-slate-700 text-[11px] uppercase tracking-wider block">
                    Última Atualização Registrada:
                  </span>
                  <p className="text-slate-600">
                    {ticket.updates[ticket.updates.length - 1]?.text || 'Nenhuma atualização'}
                  </p>
                </div>

                {/* Controles de Ação do Douglas */}
                <div className="pt-2 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setSelectedTicketId(isSelected ? null : ticket.id)}
                    className="text-xs font-bold text-rotta-blue hover:underline text-left"
                  >
                    {isSelected ? 'Ocultar opções de atendimento' : 'Gerenciar / Atualizar Status deste Chamado'}
                  </button>

                  <div className="flex items-center gap-2 flex-wrap">
                    {ticket.status !== 'em_atendimento' && (
                      <button
                        type="button"
                        onClick={() => handleStatusChange(ticket.id, 'em_atendimento')}
                        className="px-3 py-1.5 rounded-xl bg-blue-50 text-blue-700 font-bold text-xs hover:bg-blue-100"
                      >
                        Iniciar Atendimento
                      </button>
                    )}

                    {ticket.status !== 'aguardando_peca' && (
                      <button
                        type="button"
                        onClick={() => handleStatusChange(ticket.id, 'aguardando_peca')}
                        className="px-3 py-1.5 rounded-xl bg-purple-50 text-purple-700 font-bold text-xs hover:bg-purple-100"
                      >
                        Aguardando Peça
                      </button>
                    )}

                    {ticket.status !== 'concluido' && (
                      <button
                        type="button"
                        onClick={() => handleStatusChange(ticket.id, 'concluido')}
                        className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white font-bold text-xs hover:bg-emerald-700"
                      >
                        Finalizar / Concluir
                      </button>
                    )}
                  </div>
                </div>

                {/* Campo para o Douglas adicionar nota técnica */}
                {isSelected && (
                  <div className="mt-3 p-4 rounded-2xl bg-blue-50/60 border border-blue-200/80 space-y-2">
                    <label className="block text-xs font-bold text-slate-800">
                      Adicionar Parecer Técnico de Douglas Rotta (o cliente verá no portal):
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={techNote}
                        onChange={(e) => setTechNote(e.target.value)}
                        placeholder="Ex: Peça separada no laboratório. Técnico agendado para amanhã às 09h."
                        className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (techNote.trim()) {
                            onUpdateTicketStatus(ticket.id, ticket.status, techNote.trim())
                            setTechNote('')
                            onShowToast('Mensagem técnica enviada com sucesso!')
                          }
                        }}
                        className="rounded-xl bg-rotta-blue px-4 py-2 text-xs font-bold text-white hover:bg-rotta-blue-dark shrink-0"
                      >
                        Gravar Nota
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {/* ── ABA 3: PEDIDOS DE SUPRIMENTOS (Despacho de Toners) ── */}
      {adminTab === 'suprimentos' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-slate-900">
              Solicitações de Consumíveis ({supplies.length})
            </h3>
            <span className="text-xs text-slate-500">
              Atualize o status da entrega para que o cliente rastreie no portal
            </span>
          </div>

          {supplies.map((order) => {
            const isSelected = selectedSupplyId === order.id

            return (
              <div
                key={order.id}
                className="rounded-3xl bg-white border border-slate-200 p-6 shadow-2xs space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-xs font-bold bg-slate-100 px-2 py-0.5 rounded">
                      {order.code}
                    </span>
                    <span className="text-xs font-bold text-rotta-blue bg-blue-50 px-2.5 py-0.5 rounded-full">
                      Cliente: {order.companyName || 'Alpha Logística'}
                    </span>
                    <span className="text-xs font-bold text-indigo-700 bg-indigo-50 px-2.5 py-0.5 rounded-full">
                      Status: {order.status.toUpperCase()}
                    </span>
                  </div>
                  <span className="text-xs text-slate-400">{order.createdAt}</span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                  <div>
                    <h5 className="font-bold text-slate-700 mb-1">Itens Solicitados:</h5>
                    <div className="space-y-1">
                      {order.items.map((it, idx) => (
                        <div key={idx} className="p-2 rounded-xl bg-slate-50 flex justify-between">
                          <span className="font-semibold text-slate-800">{it.itemName}</span>
                          <span className="font-bold text-rotta-blue">Qtd: {it.quantity}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div>
                    <h5 className="font-bold text-slate-700 mb-1">Destino:</h5>
                    <div className="p-2.5 rounded-xl bg-slate-50 space-y-1 text-slate-600">
                      <p><strong>Equipamento:</strong> {order.equipmentName}</p>
                      <p><strong>Endereço:</strong> {order.deliveryAddress}</p>
                      {order.trackingCode && (
                        <p className="text-indigo-700 font-mono font-bold">
                          Rastreio: {order.trackingCode}
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                {/* Ações de Despacho */}
                <div className="pt-2 border-t border-slate-100 flex items-center justify-end gap-2 flex-wrap">
                  {order.status !== 'separacao' && (
                    <button
                      type="button"
                      onClick={() => handleSupplyStatusChange(order.id, 'separacao')}
                      className="px-3 py-1.5 rounded-xl bg-blue-50 text-blue-700 font-bold text-xs hover:bg-blue-100"
                    >
                      Marcar em Separação
                    </button>
                  )}

                  {order.status !== 'em_transito' && (
                    <button
                      type="button"
                      onClick={() => setSelectedSupplyId(isSelected ? null : order.id)}
                      className="px-3 py-1.5 rounded-xl bg-indigo-50 text-indigo-700 font-bold text-xs hover:bg-indigo-100"
                    >
                      Despachar / Rastreio
                    </button>
                  )}

                  {order.status !== 'entregue' && (
                    <button
                      type="button"
                      onClick={() => handleSupplyStatusChange(order.id, 'entregue')}
                      className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white font-bold text-xs hover:bg-emerald-700"
                    >
                      Confirmar Entrega
                    </button>
                  )}
                </div>

                {isSelected && (
                  <div className="p-4 rounded-2xl bg-indigo-50/70 border border-indigo-200 text-xs space-y-2">
                    <label className="block font-bold text-slate-800">
                      Informe o código de rastreio ou veículo de entrega:
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={trackingInput}
                        onChange={(e) => setTrackingInput(e.target.value)}
                        placeholder="Ex: ROT-EXP-9921 (Motoboy / Jadlog)"
                        className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => handleSupplyStatusChange(order.id, 'em_transito')}
                        className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-700 shrink-0"
                      >
                        Enviar em Trânsito
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {/* ── ABA 4: PARQUE GERAL DE MÁQUINAS ── */}
      {adminTab === 'equipamentos' && (
        <div className="space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Todos os Equipamentos Monitorados ({equipments.length})
              </h3>
              <span className="text-xs text-slate-500">
                Inventário completo integrado ao PrintWayy Dragon (SNMP) e Supabase
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-full sm:w-64">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={equipmentSearch}
                  onChange={(e) => setEquipmentSearch(e.target.value)}
                  placeholder="Modelo, série, IP ou cliente..."
                  className="w-full rounded-xl border border-slate-200 bg-white pl-8 pr-3 py-1.5 text-xs text-slate-800 focus:border-rotta-blue focus:outline-none"
                />
              </div>

              {(
                [
                  { id: 'todos', label: 'Todos' },
                  { id: 'online', label: 'Online' },
                  { id: 'alerta', label: 'Alerta / Offline' },
                  { id: 'toner_baixo', label: 'Toner <= 20%' },
                  { id: 'estoque', label: 'Estoque Rotta' },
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

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {equipments
              .filter((eq) => {
                if (equipmentFilter === 'online' && eq.snmpStatus !== 'online') return false
                if (equipmentFilter === 'alerta' && eq.status !== 'alerta') return false
                if (equipmentFilter === 'toner_baixo' && eq.tonerBlack > 20) return false
                if (equipmentFilter === 'estoque' && eq.companyId !== 'rotta-estoque-interno') return false

                if (!equipmentSearch.trim()) return true
                const q = equipmentSearch.toLowerCase().trim()
                return (
                  eq.model.toLowerCase().includes(q) ||
                  eq.serialNumber.toLowerCase().includes(q) ||
                  (eq.companyName || '').toLowerCase().includes(q) ||
                  (eq.ipAddress || '').toLowerCase().includes(q) ||
                  eq.assetTag.toLowerCase().includes(q)
                )
              })
              .map((eq) => (
              <div
                key={eq.id}
                className="rounded-2xl bg-white border border-slate-200 p-5 shadow-2xs space-y-3 text-xs"
              >
                <div className="flex items-center gap-3">
                  <div className="w-14 h-14 rounded-xl bg-slate-50 p-1 border border-slate-200 shrink-0 flex items-center justify-center overflow-hidden">
                    <img
                      src={eq.image || getEquipmentImage(eq.model || eq.id)}
                      alt={eq.model}
                      className="w-full h-full object-contain"
                      onError={(e) => {
                        ;(e.currentTarget as HTMLImageElement).src = '/products/brother-mfc-l6902dw.jpg'
                      }}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <span
                        className={`inline-flex items-center gap-1 font-mono text-[10px] font-bold px-2 py-0.5 rounded ${
                          eq.snmpStatus === 'online'
                            ? 'bg-emerald-50 text-emerald-700'
                            : eq.snmpStatus === 'warning'
                            ? 'bg-amber-50 text-amber-700'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            eq.snmpStatus === 'online'
                              ? 'bg-emerald-500'
                              : eq.snmpStatus === 'warning'
                              ? 'bg-amber-500'
                              : 'bg-slate-400'
                          }`}
                        />
                        {eq.assetTag}
                      </span>
                      <span className="rounded-md bg-blue-50 text-rotta-blue font-bold px-2 py-0.5 text-[10px] truncate max-w-[130px]">
                        {eq.companyName || 'Cliente Rotta'}
                      </span>
                    </div>
                    <h4 className="font-bold text-slate-900 text-sm mt-1 truncate">{eq.model}</h4>
                    <p className="text-slate-400 font-mono text-[11px]">S/N: {eq.serialNumber}</p>
                  </div>
                </div>

                <div className="p-2.5 rounded-xl bg-slate-50 space-y-1 text-slate-600">
                  <div className="flex justify-between">
                    <span className="text-slate-400">Setor / Ponto:</span>
                    <span className="font-semibold truncate max-w-[160px]">{eq.department}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Contador P&B:</span>
                    <span className="font-mono font-bold">{eq.currentCounterMono.toLocaleString('pt-BR')} págs</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Toner / Tinta Preto:</span>
                    <span className={`font-bold ${eq.tonerBlack <= 20 ? 'text-rose-600' : 'text-slate-800'}`}>
                      {eq.tonerBlack}%
                    </span>
                  </div>
                  {eq.ipAddress && (
                    <div className="flex justify-between font-mono text-[11px] pt-1 border-t border-slate-200/60">
                      <span className="text-slate-400">IP na Rede:</span>
                      <span className="text-rotta-blue">{eq.ipAddress}</span>
                    </div>
                  )}
                  {eq.lastCommunication && (
                    <div className="flex justify-between text-[10px] text-slate-400 pt-0.5">
                      <span>Última leitura:</span>
                      <span>{eq.lastCommunication}</span>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── ABA 5: TELEMETRIA PRINTWAYY (AO VIVO) & SUPABASE ── */}
      {adminTab === 'telemetria' && (
        <div className="space-y-6">
          {/* Status de Conexão Segura (PrintWayy Proxy + Supabase Cloud) */}
          <div className="rounded-3xl bg-white p-6 border border-slate-200 shadow-2xs space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700 border border-emerald-200">
                  <Radio size={14} className="animate-pulse" />
                  <span>PrintWayy Dragon API • Proxy Seguro Ativo</span>
                </div>
                <h3 className="text-xl font-extrabold text-slate-900">
                  Central de Telemetria em Tempo Real & Nuvem
                </h3>
                <p className="text-xs text-slate-500">
                  O token do PrintWayy permanece protegido no servidor (nunca exposto no navegador) e os dados são persistidos no Supabase.
                </p>
              </div>

              {onSyncPrintWayy && (
                <button
                  type="button"
                  onClick={onSyncPrintWayy}
                  disabled={isSyncingPrintWayy}
                  className="inline-flex items-center justify-center gap-2 rounded-2xl bg-rotta-navy hover:bg-rotta-blue disabled:opacity-60 text-white px-5 py-3 text-xs font-bold shadow-md transition-all cursor-pointer shrink-0"
                >
                  <RefreshCw size={15} className={isSyncingPrintWayy ? 'animate-spin' : ''} />
                  <span>
                    {isSyncingPrintWayy ? 'Sincronizando PrintWayy...' : 'Atualizar Tudo do PrintWayy'}
                  </span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div
                className={`p-4 rounded-2xl border flex items-start gap-3 ${
                  pwHealth?.connected
                    ? 'bg-emerald-50/70 border-emerald-200'
                    : 'bg-amber-50/70 border-amber-200'
                }`}
              >
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                    pwHealth?.connected ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'
                  }`}
                >
                  {pwHealth?.connected ? <Wifi size={18} /> : <WifiOff size={18} />}
                </div>
                <div className="min-w-0">
                  <span className="font-extrabold text-slate-900 block">
                    API PrintWayy Dragon (Via Proxy /api/printwayy)
                  </span>
                  <p className="text-slate-600 mt-0.5">
                    {pwHealth ? pwHealth.message : 'Verificando conexão com o PrintWayy...'}
                  </p>
                  {printwayyStats && (
                    <span className="text-[11px] font-semibold text-emerald-700 block mt-1">
                      Última sincronização completa: {printwayyStats.syncedAt}
                    </span>
                  )}
                </div>
              </div>

              <div
                className={`p-4 rounded-2xl border flex items-start gap-3 ${
                  supabaseHealth?.ok
                    ? 'bg-blue-50/70 border-blue-200'
                    : 'bg-rose-50/70 border-rose-200'
                }`}
              >
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                    supabaseHealth?.ok ? 'bg-blue-100 text-rotta-blue' : 'bg-rose-100 text-rose-700'
                  }`}
                >
                  <Database size={18} />
                </div>
                <div className="min-w-0">
                  <span className="font-extrabold text-slate-900 block">
                    Banco de Dados Supabase (Rotta Tecnologia)
                  </span>
                  <p className="text-slate-600 mt-0.5">
                    {supabaseHealth ? supabaseHealth.message : 'Verificando tabelas na nuvem...'}
                  </p>
                  {supabaseHealth && !supabaseHealth.ok && supabaseHealth.code === '42501' && (
                    <span className="text-[11px] font-bold text-rose-700 block mt-1">
                      Execute os comandos GRANT do arquivo supabase/schema.sql no SQL Editor do Supabase.
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* KPIs da Telemetria */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
                <span className="text-[11px] font-bold uppercase text-slate-500">Máquinas Online</span>
                <p className="text-2xl font-black text-emerald-600 mt-1">
                  {equipments.filter((e) => e.snmpStatus === 'online').length}
                </p>
              </div>
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
                <span className="text-[11px] font-bold uppercase text-slate-500">Offline / Alerta</span>
                <p className="text-2xl font-black text-amber-600 mt-1">
                  {equipments.filter((e) => e.status === 'alerta').length}
                </p>
              </div>
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
                <span className="text-[11px] font-bold uppercase text-slate-500">Toner Crítico (&lt;=20%)</span>
                <p className="text-2xl font-black text-rose-600 mt-1">
                  {equipments.filter((e) => e.companyId !== 'rotta-estoque-interno' && e.tonerBlack <= 20).length}
                </p>
              </div>
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
                <span className="text-[11px] font-bold uppercase text-slate-500">Em Estoque / Swap</span>
                <p className="text-2xl font-black text-slate-700 mt-1">
                  {equipments.filter((e) => e.companyId === 'rotta-estoque-interno').length}
                </p>
              </div>
            </div>
          </div>

          {/* Suprimentos em Nível Crítico */}
          <div className="rounded-3xl bg-white p-6 border border-slate-200 shadow-2xs space-y-4">
            <h4 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
              <Droplets size={18} className="text-rose-600" />
              <span>
                Suprimentos em Nível Crítico (&lt;= 20%) —{' '}
                {equipments.filter((e) => e.companyId !== 'rotta-estoque-interno' && e.tonerBlack <= 20).length}{' '}
                equipamento(s)
              </span>
            </h4>

            {equipments.filter((e) => e.companyId !== 'rotta-estoque-interno' && e.tonerBlack <= 20).length === 0 ? (
              <p className="text-xs text-slate-500 bg-slate-50 rounded-2xl p-4 border border-slate-100">
                Nenhum equipamento em cliente com nível crítico de toner/tinta no momento. Clique em <strong>Atualizar Tudo do PrintWayy</strong> para consultar a telemetria mais recente.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {equipments
                  .filter((e) => e.companyId !== 'rotta-estoque-interno' && e.tonerBlack <= 20)
                  .sort((a, b) => a.tonerBlack - b.tonerBlack)
                  .map((eq) => (
                    <div
                      key={eq.id}
                      className="p-4 rounded-2xl bg-rose-50/60 border border-rose-200 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <span className="text-[10px] font-bold uppercase text-rose-700 block truncate">
                          {eq.companyName}
                        </span>
                        <span className="font-extrabold text-slate-900 block truncate">{eq.model}</span>
                        <span className="font-mono text-[11px] text-slate-500">S/N: {eq.serialNumber}</span>
                      </div>
                      <div className="shrink-0 text-right">
                        <span className="inline-block px-2.5 py-1 rounded-xl bg-rose-600 text-white font-black text-sm">
                          {eq.tonerBlack}%
                        </span>
                        <span className="block text-[10px] text-rose-700 font-bold mt-0.5">Repor Toner</span>
                      </div>
                    </div>
                  ))}
              </div>
            )}
          </div>

          {/* Alertas do PrintWayy */}
          <div className="rounded-3xl bg-white p-6 border border-slate-200 shadow-2xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h4 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                <AlertTriangle size={18} className="text-amber-600" />
                <span>Alertas Monitorados do PrintWayy ({telemetryAlerts.length})</span>
              </h4>

              <div className="flex items-center gap-1.5">
                {(
                  [
                    { id: 'todos', label: 'Todos' },
                    { id: 'open', label: 'Abertos' },
                    { id: 'closed', label: 'Resolvidos' },
                  ] as const
                ).map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setAlertStatusFilter(st.id)}
                    className={`px-3 py-1.5 rounded-xl text-[11px] font-bold cursor-pointer ${
                      alertStatusFilter === st.id
                        ? 'bg-rotta-navy text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
            </div>

            {telemetryAlerts.length === 0 ? (
              <p className="text-xs text-slate-500 bg-slate-50 rounded-2xl p-4 border border-slate-100">
                Clique em <strong>Atualizar Tudo do PrintWayy</strong> para carregar os alertas em tempo real do seu parque.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200 overflow-hidden">
                {telemetryAlerts
                  .filter((a) => (alertStatusFilter === 'todos' ? true : a.status === alertStatusFilter))
                  .slice(0, 25)
                  .map((al) => (
                    <div key={al.id} className="p-3.5 bg-white hover:bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                              al.status === 'open'
                                ? 'bg-rose-100 text-rose-700'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {al.status === 'open' ? 'Aberto' : 'Resolvido'}
                          </span>
                          <span className="font-bold text-rotta-blue">{al.companyName}</span>
                          {al.printerModel && (
                            <span className="text-slate-500 font-mono text-[11px]">
                              • {al.printerModel} {al.serialNumber ? `(${al.serialNumber})` : ''}
                            </span>
                          )}
                        </div>
                        <p className="font-semibold text-slate-900">{al.title}</p>
                        {al.description && <p className="text-slate-500 text-[11px]">{al.description}</p>}
                      </div>
                      <span className="text-[11px] text-slate-400 shrink-0 font-mono">{al.startDate}</span>
                    </div>
                  ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── MODAL: RAIO-X 360º DE DETALHES DO CLIENTE ── */}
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
          onUpdateEquipments={(newEqs) => {
            if (onUpdateEquipments) {
              onUpdateEquipments(newEqs)
            }
          }}
          onUpdateCompany={(updatedComp) => {
            if (onUpdateCompanies) {
              onUpdateCompanies(companies.map((c) => (c.id === updatedComp.id ? updatedComp : c)))
            }
            setSelectedCompanyForDetail(updatedComp)
          }}
          onUpdateInvoices={(newInvs) => {
            if (onUpdateInvoices) {
              onUpdateInvoices(newInvs)
            }
          }}
          onUpdateTicketStatus={onUpdateTicketStatus}
          onUpdateSupplyStatus={onUpdateSupplyStatus}
          onView2aVia={(inv) => setViewingInvoice2aVia(inv)}
          onShowToast={onShowToast}
        />
      )}

      {/* ── MODAL: 2ª VIA DE FATURA E BOLETO ── */}
      {viewingInvoice2aVia && (
        <AdminInvoice2aViaModal
          invoice={viewingInvoice2aVia}
          company={companies.find((c) => c.id === viewingInvoice2aVia.companyId)}
          onClose={() => setViewingInvoice2aVia(null)}
          onShowToast={onShowToast}
        />
      )}

      {/* ── MODAL: EMISSÃO DE NOVA FATURA GERAL ── */}
      {isGeneralInvoiceModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-3xl bg-white border border-slate-200 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="bg-gradient-to-r from-slate-900 via-rotta-navy to-rotta-blue p-5 text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center text-amber-300">
                  <DollarSign size={20} />
                </div>
                <div>
                  <h3 className="font-extrabold text-base">Emitir Fatura de Locação / Cobrança</h3>
                  <p className="text-xs text-slate-300">Geração imediata com Pix e Boleto bancário</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsGeneralInvoiceModalOpen(false)}
                className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleCreateGeneralInvoice} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Cliente / Empresa Destinatária:
                </label>
                <select
                  value={genInvCompanyId}
                  onChange={(e) => setGenInvCompanyId(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-bold text-slate-800 focus:bg-white focus:outline-none"
                >
                  {companies.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} — Contrato: {c.contractNumber}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Mês de Competência:
                  </label>
                  <input
                    type="text"
                    required
                    value={genInvPeriod}
                    onChange={(e) => setGenInvPeriod(e.target.value)}
                    placeholder="Ex: Novembro / 2026"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-800 focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Data de Vencimento:
                  </label>
                  <input
                    type="text"
                    required
                    value={genInvDueDate}
                    onChange={(e) => setGenInvDueDate(e.target.value)}
                    placeholder="Ex: 20/11/2026"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-800 focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Valor Total da Cobrança (R$):
                </label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={genInvValue}
                  onChange={(e) => setGenInvValue(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-mono font-bold text-slate-900 focus:bg-white focus:outline-none"
                />
              </div>

              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-600 space-y-1">
                <span className="font-bold text-slate-700 block">Automação de Faturamento:</span>
                <p>
                  O sistema gerará automaticamente o QR Code Pix com chave oficial e a linha digitável do boleto para visualização imediata do cliente.
                </p>
              </div>

              <div className="pt-2 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsGeneralInvoiceModalOpen(false)}
                  className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl transition-colors shadow-sm cursor-pointer"
                >
                  <Plus size={14} />
                  <span>Confirmar & Emitir Fatura</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── MODAL: GERAR NOVO CONTRATO & CLIENTE ── */}
      {isNewContractModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs overflow-y-auto">
          <div className="w-full max-w-2xl rounded-3xl bg-white border border-slate-200 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150 my-8">
            <div className="bg-gradient-to-r from-slate-900 via-rotta-navy to-rotta-blue p-5 text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center text-amber-300">
                  <ShieldCheck size={22} />
                </div>
                <div>
                  <h3 className="font-extrabold text-base">Gerar Novo Contrato de Outsourcing</h3>
                  <p className="text-xs text-slate-300">
                    Cadastra cliente, termo contratual, SLA e habilita Primeiro Acesso no Portal
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsNewContractModalOpen(false)}
                className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleCreateContract} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Razão Social da Empresa *:
                  </label>
                  <input
                    type="text"
                    required
                    value={ncName}
                    onChange={(e) => setNcName(e.target.value)}
                    placeholder="Ex: Delta Distribuidora de Alimentos Ltda"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-800 focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Nome Fantasia:
                  </label>
                  <input
                    type="text"
                    value={ncTradeName}
                    onChange={(e) => setNcTradeName(e.target.value)}
                    placeholder="Ex: Delta Express"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-800 focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    CNPJ ou CPF do Cliente *:
                  </label>
                  <input
                    type="text"
                    required
                    value={ncCnpj}
                    onChange={(e) => setNcCnpj(e.target.value)}
                    placeholder="00.000.000/0001-00"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-mono font-bold text-slate-900 focus:bg-white focus:outline-none"
                  />
                  <span className="text-[10px] text-slate-400 mt-0.5 block">
                    Usado pelo cliente para ativar a conta no Primeiro Acesso
                  </span>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Número do Contrato:
                  </label>
                  <input
                    type="text"
                    required
                    value={ncNumber}
                    onChange={(e) => setNcNumber(e.target.value)}
                    placeholder="Ex: ROT-2026-1088"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-mono font-bold text-rotta-blue focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Escopo / Plano Contratual:
                  </label>
                  <select
                    value={ncPlan}
                    onChange={(e) => setNcPlan(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-bold text-slate-800 focus:bg-white focus:outline-none"
                  >
                    <option value="Outsourcing Corporativo + Manutenção & Suprimentos">
                      Outsourcing Corporativo + Manutenção & Suprimentos
                    </option>
                    <option value="Locação Industrial + Etiquetas Zebra & Coletores">
                      Locação Industrial + Etiquetas Zebra & Coletores
                    </option>
                    <option value="Outsourcing Hospitalar de Alta Disponibilidade (SLA Crítico)">
                      Outsourcing Hospitalar de Alta Disponibilidade (SLA Crítico)
                    </option>
                    <option value="Locação Escolar / Institucional de Alto Volume">
                      Locação Escolar / Institucional de Alto Volume
                    </option>
                    <option value="Contrato Customizado de Impressão Gerenciada">
                      Contrato Customizado de Impressão Gerenciada
                    </option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    SLA de Atendimento:
                  </label>
                  <select
                    value={ncSla}
                    onChange={(e) => setNcSla(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-bold text-slate-800 focus:bg-white focus:outline-none"
                  >
                    <option value={2}>Até 2h úteis (Crítico)</option>
                    <option value={3}>Até 3h úteis (Alta Prioridade)</option>
                    <option value={4}>Até 4h úteis (Padrão Corporativo)</option>
                    <option value={8}>Até 8h úteis (Comercial)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Mensalidade Contratual (R$):
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={ncValue}
                    onChange={(e) => setNcValue(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-mono font-bold text-slate-900 focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Gerente de Conta Responsável:
                  </label>
                  <input
                    type="text"
                    disabled
                    value="Douglas Rotta (Diretor Rotta Tecnologia)"
                    className="w-full rounded-xl border border-slate-200 bg-slate-100 px-3.5 py-2.5 text-xs text-slate-600 font-semibold"
                  />
                </div>
              </div>

              <div className="border-t border-slate-200 pt-3">
                <span className="text-xs font-black uppercase text-slate-500 tracking-wider block mb-2.5">
                  Dados de Contato & Localização da Empresa
                </span>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Responsável / Gestor:
                    </label>
                    <input
                      type="text"
                      value={ncContact}
                      onChange={(e) => setNcContact(e.target.value)}
                      placeholder="Ex: Roberto Silveira"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-800 focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      E-mail Corporativo:
                    </label>
                    <input
                      type="email"
                      value={ncEmail}
                      onChange={(e) => setNcEmail(e.target.value)}
                      placeholder="ti@empresa.com.br"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-800 focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Telefone / WhatsApp:
                    </label>
                    <input
                      type="text"
                      value={ncPhone}
                      onChange={(e) => setNcPhone(e.target.value)}
                      placeholder="(46) 99999-0000"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-800 focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-3">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Endereço da Unidade / Entrega:
                    </label>
                    <input
                      type="text"
                      value={ncAddress}
                      onChange={(e) => setNcAddress(e.target.value)}
                      placeholder="Ex: Av. Júlio Assis Cavalheiro, 500 - Centro"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-800 focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Cidade / UF:
                    </label>
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        value={ncCity}
                        onChange={(e) => setNcCity(e.target.value)}
                        placeholder="Cidade"
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 focus:bg-white focus:outline-none"
                      />
                      <input
                        type="text"
                        maxLength={2}
                        value={ncState}
                        onChange={(e) => setNcState(e.target.value.toUpperCase())}
                        placeholder="UF"
                        className="w-14 text-center rounded-xl border border-slate-200 bg-slate-50 px-2 py-2 text-xs font-bold text-slate-800 focus:bg-white focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-blue-50/70 border border-blue-200 text-xs text-slate-700 flex items-start gap-2.5">
                <ShieldCheck size={18} className="text-rotta-blue shrink-0 mt-0.5" />
                <p>
                  <strong>Sincronização em Nuvem:</strong> Ao confirmar, o novo contrato será gravado no <strong>Supabase</strong> e aparecerá imediatamente tanto no Painel Master do Douglas quanto para o cliente ativar o acesso utilizando o CNPJ/CPF cadastrado.
                </p>
              </div>

              <div className="pt-2 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsNewContractModalOpen(false)}
                  className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-6 py-2.5 text-xs font-bold text-white bg-rotta-navy hover:bg-rotta-navy/90 rounded-xl transition-colors shadow-md cursor-pointer"
                >
                  <Plus size={15} />
                  <span>Ativar & Gerar Contrato</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
