import { useState, useEffect, useRef } from 'react'
import {
  LayoutDashboard,
  Wrench,
  Package,
  Printer,
  DollarSign,
  FileCheck2,
  LogOut,
  ArrowLeft,
  CheckCircle2,
  Menu,
  X,
  ChevronRight,
  Plus,
  MessageCircle,
} from 'lucide-react'
import { BrandMark } from '../BrandMark'
import { ClientLogin } from './ClientLogin'
import { DirectorLogin } from './DirectorLogin'
import { ClientDashboard } from './ClientDashboard'
import { ClientContracts } from './ClientContracts'
import { ClientTickets } from './ClientTickets'
import { ClientNewTicketModal } from './ClientNewTicketModal'
import { ClientTicketDetailModal } from './ClientTicketDetailModal'
import { ClientEquipments } from './ClientEquipments'
import { ClientSupplies } from './ClientSupplies'
import { ClientNewSupplyModal } from './ClientNewSupplyModal'
import { ClientInvoices } from './ClientInvoices'

import { AdminDashboard } from './AdminDashboard'
import {
  getAllClientCompanies,
  getClientContracts,
  saveClientContracts,
  getPortalSession,
  savePortalSession,
  getClientTickets,
  saveClientTickets,
  getClientEquipments,
  saveClientEquipments,
  getClientSupplies,
  saveClientSupplies,
  getClientCounters,
  saveClientCounters,
  getClientInvoices,
  saveClientInvoices,
  saveAllClientCompanies,
  DEFAULT_CLIENT_COMPANY,
  purgeLegacyFakeStorage,
} from '../../data/mockClientData'
import {
  loadAllPortalData,
  saveAllCompanies,
  saveAllContracts,
  saveAllEquipments,
  saveTicket,
  updateTicketStatus,
  addTicketUpdate,
  saveSupplyOrder,
  updateSupplyStatus,
  saveInvoice,
  persistPrintWayySyncToSupabase,
} from '../../services/databaseService'
import {
  syncAllFromPrintWayy,
  fetchPrintWayyCountersBackground,
  getCachedPrintWayyTelemetry,
  type PrintWayySyncProgress,
  type PrintWayySyncResult,
} from '../../services/printwayyService'
import { verifySessionWithServer } from '../../utils/cryptoAuth'
import { formatCompanyName } from '../../utils/textFormatters'

import type {
  ClientCompany,
  ClientContract,
  ClientEquipment,
  ClientTicket,
  SupplyOrder,
  CounterReading,
  ClientInvoice,
  PortalSession,
  TicketStatus,
  SupplyOrderStatus,
  TelemetryAlert,
} from '../../types/clientPortal'

export type PortalTab =
  | 'dashboard'
  | 'chamados'
  | 'equipamentos'
  | 'suprimentos'
  | 'contrato'
  | 'financeiro'

interface ClientPortalPageProps {
  onNavigateHome: () => void
  initialRole?: 'client' | 'director'
}

export function ClientPortalPage({ onNavigateHome, initialRole }: ClientPortalPageProps) {
  // Estado de Autenticação (Sessão do Portal)
  const [session, setSession] = useState<PortalSession | null>(() => getPortalSession())
  const company = session?.company || null

  // Modo de visualização de Login (Cliente vs Dono / Diretoria)
  const [loginView, setLoginView] = useState<'client' | 'director'>(() => {
    if (initialRole === 'director') return 'director'
    if (
      typeof window !== 'undefined' &&
      (window.location.hash === '#/diretoria' ||
        window.location.hash === '#/admin' ||
        window.location.hash === '#/gestao')
    ) {
      return 'director'
    }
    return 'client'
  })

  // Aba ativa e menu mobile (sidebar estilo Rotta Pro)
  const [activeTab, setActiveTab] = useState<PortalTab>('dashboard')
  const [clientMobileMenuOpen, setClientMobileMenuOpen] = useState(false)

  // Dados do Cliente & Gestão (ZERO dados fakes)
  const [companies, setCompanies] = useState<ClientCompany[]>(() => {
    purgeLegacyFakeStorage()
    return getAllClientCompanies()
  })
  const [contracts, setContracts] = useState<ClientContract[]>(() => getClientContracts())
  const [equipments, setEquipments] = useState<ClientEquipment[]>(() => getClientEquipments())
  const [tickets, setTickets] = useState<ClientTicket[]>(() => getClientTickets())
  const [supplies, setSupplies] = useState<SupplyOrder[]>(() => getClientSupplies())
  const [counters, setCounters] = useState<CounterReading[]>(() => getClientCounters())
  const [invoices, setInvoices] = useState<ClientInvoice[]>(() => getClientInvoices())
  const [telemetryAlerts, setTelemetryAlerts] = useState<TelemetryAlert[]>(
    () => getCachedPrintWayyTelemetry().alerts
  )
  const [printwayyStats, setPrintwayyStats] = useState<PrintWayySyncResult['stats'] | null>(
    () => getCachedPrintWayyTelemetry().stats
  )
  const [isSyncingPrintWayy, setIsSyncingPrintWayy] = useState(false)
  const [syncProgress, setSyncProgress] = useState<PrintWayySyncProgress | null>(null)
  const [autoSyncEnabled, setAutoSyncEnabled] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('rotta_printwayy_autosync_v1')
      return saved === null ? true : saved === 'true'
    } catch {
      return true
    }
  })

  const isSyncingRef = useRef(false)
  const hasLiveSyncedInSessionRef = useRef(false)
  const [cloudReady, setCloudReady] = useState(false)
  const [sessionVerified, setSessionVerified] = useState(false)
  const lastCountersSyncMsRef = useRef<number>(0)
  const companiesRef = useRef(companies)
  const contractsRef = useRef(contracts)
  const equipmentsRef = useRef(equipments)
  const lastSyncMsRef = useRef<number>(printwayyStats?.syncedAtMs || 0)

  companiesRef.current = companies
  contractsRef.current = contracts
  equipmentsRef.current = equipments

  const handleToggleAutoSync = (enabled: boolean) => {
    setAutoSyncEnabled(enabled)
    try {
      localStorage.setItem('rotta_printwayy_autosync_v1', String(enabled))
    } catch {
      // ignore
    }
    showToast(
      enabled
        ? 'Sincronização automática ativada (atualiza ao abrir e a cada 3 min).'
        : 'Sincronização automática pausada.'
    )
  }

  // Sincronização autenticada em tempo real com o servidor (/api/portal-data)
  // Executa SOMENTE após o JWT da sessão ser validado — garantindo isolamento total por cliente!
  useEffect(() => {
    if (!sessionVerified || !session?.token) {
      setCloudReady(false)
      return
    }
    let isMounted = true
    async function loadCloudData() {
      try {
        const cloud = await loadAllPortalData()
        if (isMounted && cloud.ok && !hasLiveSyncedInSessionRef.current) {
          if (cloud.companies.length > 0 || session?.role === 'client') {
            setCompanies(cloud.companies)
            companiesRef.current = cloud.companies
            saveAllClientCompanies(cloud.companies)
          }
          if (cloud.contracts.length > 0 || session?.role === 'client') {
            setContracts(cloud.contracts)
            contractsRef.current = cloud.contracts
            saveClientContracts(cloud.contracts)
          }
          if (cloud.equipments.length > 0 || session?.role === 'client') {
            // Para Diretoria, preserva impressoras em estoque (inDealer) vindas do PrintWayy
            const cloudEqIds = new Set(cloud.equipments.map((e) => e.id))
            const localStockEqs =
              session?.role === 'admin'
                ? getClientEquipments().filter(
                    (e) => (e.printwayyStatus === 'inDealer' || !e.companyId) && !cloudEqIds.has(e.id)
                  )
                : []
            const mergedInitialEqs = [...cloud.equipments, ...localStockEqs]
            setEquipments(mergedInitialEqs)
            equipmentsRef.current = mergedInitialEqs
            saveClientEquipments(mergedInitialEqs)
          }
          if (cloud.tickets.length > 0 || session?.role === 'client') {
            setTickets(cloud.tickets)
            saveClientTickets(cloud.tickets)
          }
          if (cloud.supplies.length > 0 || session?.role === 'client') {
            setSupplies(cloud.supplies)
            saveClientSupplies(cloud.supplies)
          }
          if (cloud.invoices.length > 0 || session?.role === 'client') {
            setInvoices(cloud.invoices)
            saveClientInvoices(cloud.invoices)
          }
          if (cloud.counters.length > 0 || session?.role === 'client') {
            setCounters(cloud.counters)
            saveClientCounters(cloud.counters)
          }
          setTelemetryAlerts(cloud.alerts)
        }
      } catch (err) {
        console.warn('Conexão inicial com gateway autenticado em fallback local:', err)
      } finally {
        if (isMounted) setCloudReady(true)
      }
    }
    loadCloudData()
    return () => {
      isMounted = false
    }
  }, [sessionVerified, session?.token, session?.role])

  // Sincronização ULTRA-RÁPIDA (~1s) em 2 estágios com PrintWayy Dragon:
  // Estágio 1 (~1s): 8 listagens em paralelo atualizam parque, status online/offline, toners, alertas e fechamentos na hora!
  // Estágio 2 (silencioso em segundo plano): persiste no Supabase + atualiza contadores SNMP sem travar a tela.
  const handleSyncPrintWayy = async (silent = false) => {
    if (isSyncingRef.current) return
    isSyncingRef.current = true
    setIsSyncingPrintWayy(true)
    if (!silent) {
      setSyncProgress({ step: 'Sincronizando PrintWayy em alta velocidade...', percent: 15 })
    }

    const tStart = performance.now()

    try {
      const knownContractIds = new Set(contractsRef.current.map((ct) => ct.id))
      const knownCountersByPrinterId = new Map<string, { mono: number; color?: number; capturedAt?: string }>()
      for (const eq of equipmentsRef.current) {
        if (eq.currentCounterMono > 0 || (eq.currentCounterColor && eq.currentCounterColor > 0)) {
          knownCountersByPrinterId.set(eq.id, {
            mono: eq.currentCounterMono,
            color: eq.currentCounterColor,
            capturedAt: eq.lastCommunication,
          })
        }
      }

      const result = await syncAllFromPrintWayy(
        (progress) => {
          if (!silent) setSyncProgress(progress)
        },
        {
          fastMode: true,
          knownContractIds,
          knownCountersByPrinterId,
        }
      )

      // SMART MERGE DE CLIENTES: nunca apaga clientes manuais/importados nem sobrescreve dados enriquecidos
      const existingCompMap = new Map(companiesRef.current.map((c) => [c.id, c]))
      const pwCompanyIds = new Set(result.companies.map((c) => c.id))
      const extraLocalCompanies = companiesRef.current.filter((c) => !pwCompanyIds.has(c.id))
      const mergedPwCompanies = result.companies.map((pwComp) => {
        const prev = existingCompMap.get(pwComp.id)
        if (!prev) return pwComp
        return {
          ...pwComp,
          cnpj: pwComp.cnpj || prev.cnpj || '',
          contactPerson: prev.contactPerson || pwComp.contactPerson || '',
          phone: prev.phone || pwComp.phone || '',
          email: prev.email || pwComp.email || '',
          address: prev.address || pwComp.address || '',
          neighborhood: prev.neighborhood || pwComp.neighborhood || '',
          zipCode: prev.zipCode || pwComp.zipCode || '',
          stateRegistration: prev.stateRegistration || pwComp.stateRegistration || '',
          slaHours: prev.slaHours && prev.slaHours !== 4 ? prev.slaHours : pwComp.slaHours,
          contractNumber: prev.contractNumber && prev.contractNumber !== '—' ? prev.contractNumber : pwComp.contractNumber,
        }
      })
      const mergedCompanies = [...extraLocalCompanies, ...mergedPwCompanies]

      // SMART MERGE DE CONTRATOS: preserva 100% dos campos jurídicos, custos, impressoras e PDFs anexados
      const existingContractMap = new Map(contractsRef.current.map((ct) => [ct.id, ct]))
      const pwContractIds = new Set(result.contracts.map((ct) => ct.id))
      const extraLocalContracts = contractsRef.current.filter((ct) => !pwContractIds.has(ct.id))
      const mergedPwContracts = result.contracts.map((pwCt) => {
        const prev = existingContractMap.get(pwCt.id)
        if (!prev) return pwCt
        return {
          ...pwCt,
          contractNumber: prev.contractNumber || pwCt.contractNumber,
          contractType: prev.contractType || pwCt.contractType,
          readingDay: prev.readingDay ?? pwCt.readingDay,
          dueDay: prev.dueDay ?? pwCt.dueDay,
          durationMonths: prev.durationMonths ?? pwCt.durationMonths,
          startDate: prev.startDate || pwCt.startDate,
          endDate: prev.endDate !== undefined ? prev.endDate : pwCt.endDate,
          startMonth: prev.manuallyEdited ? prev.startMonth : pwCt.startMonth || prev.startMonth,
          endMonth: prev.manuallyEdited ? prev.endMonth : prev.endDate ? prev.endDate.slice(0, 7) : pwCt.endMonth,
          franchiseModel: prev.franchiseModel || pwCt.franchiseModel,
          franchiseTotal: prev.franchiseTotal ?? pwCt.franchiseTotal,
          surplusMono: prev.surplusMono ?? pwCt.surplusMono,
          surplusColor: prev.surplusColor !== undefined ? prev.surplusColor : pwCt.surplusColor,
          billingDocumentType: prev.billingDocumentType || pwCt.billingDocumentType,
          purchaseOrderNumber: prev.purchaseOrderNumber || pwCt.purchaseOrderNumber,
          penaltyType: prev.penaltyType || pwCt.penaltyType,
          penaltyValue: prev.penaltyValue ?? pwCt.penaltyValue,
          slaHours: prev.slaHours ?? pwCt.slaHours,
          adjustmentIndex: prev.adjustmentIndex || pwCt.adjustmentIndex,
          status: prev.status || pwCt.status,
          monthlyValue: prev.manuallyEdited ? prev.monthlyValue : pwCt.monthlyValue || prev.monthlyValue,
          costs: pwCt.costs.length > 0 ? pwCt.costs : prev.costs,
          printers: pwCt.printers.length > 0 ? pwCt.printers : prev.printers,
          numberOfPrinters: pwCt.numberOfPrinters > 0 ? pwCt.numberOfPrinters : prev.numberOfPrinters,
          changeHistory: prev.changeHistory || pwCt.changeHistory,
          attachedPdfUrl: prev.attachedPdfUrl || pwCt.attachedPdfUrl,
          attachedPdfName: prev.attachedPdfName || pwCt.attachedPdfName,
          manuallyEdited: prev.manuallyEdited,
          sourceOrigin: prev.sourceOrigin || pwCt.sourceOrigin,
        }
      })
      const mergedContracts = [...extraLocalContracts, ...mergedPwContracts]

      // Preserva equipamentos adicionados manualmente fora do PrintWayy
      const pwEqIds = new Set(result.equipments.map((e) => e.id))
      const manualEquipments = equipmentsRef.current.filter(
        (e) => (e.id.startsWith('eq-ctr-') || e.id.startsWith('eq-imp-')) && !pwEqIds.has(e.id)
      )
      const mergedEquipments = [...manualEquipments, ...result.equipments]

      // Atualiza a tela IMEDIATAMENTE (sem esperar persistência em nuvem nem contadores)
      setCompanies(mergedCompanies)
      saveAllClientCompanies(mergedCompanies)

      setContracts(mergedContracts)
      saveClientContracts(mergedContracts)

      setEquipments(mergedEquipments)
      saveClientEquipments(mergedEquipments)

      if (result.invoices.length > 0) {
        setInvoices(result.invoices)
        saveClientInvoices(result.invoices)
      }

      if (result.counters.length > 0) {
        setCounters(result.counters)
        saveClientCounters(result.counters)
      }

      setTelemetryAlerts(result.alerts)
      setPrintwayyStats(result.stats)
      lastSyncMsRef.current = result.stats.syncedAtMs || Date.now()
      hasLiveSyncedInSessionRef.current = true

      const elapsedSec = ((performance.now() - tStart) / 1000).toFixed(1)
      if (!silent) {
        showToast(
          `Atualizado em ${elapsedSec}s! ${result.stats.totalPrinters} máquinas, ${result.stats.openAlerts} alertas e ${result.stats.activeCustomers} clientes.`
        )
      }

      // ESTÁGIO 2 (100% em segundo plano — ZERO espera na tela):
      // 1. Grava no Supabase sem travar a interface
      persistPrintWayySyncToSupabase({
        ...result,
        companies: mergedCompanies,
        contracts: mergedContracts,
        equipments: mergedEquipments,
      }).catch((e) => console.warn('Sync Supabase em segundo plano:', e))

      // 2. Atualiza contadores SNMP em segundo plano (se faz > 15 min ou se foi sync manual)
      const FIFTEEN_MIN_MS = 15 * 60 * 1000
      const shouldRefreshCounters =
        !silent ||
        lastCountersSyncMsRef.current === 0 ||
        Date.now() - lastCountersSyncMsRef.current > FIFTEEN_MIN_MS

      if (shouldRefreshCounters) {
        lastCountersSyncMsRef.current = Date.now()
        fetchPrintWayyCountersBackground(mergedEquipments)
          .then(({ countersByPrinterId, counters: freshCounters }) => {
            if (countersByPrinterId.size === 0) return
            setEquipments((prev) => {
              const next = prev.map((eq) => {
                const cnt = countersByPrinterId.get(eq.id)
                if (!cnt) return eq
                return {
                  ...eq,
                  currentCounterMono: cnt.mono || eq.currentCounterMono,
                  currentCounterColor: cnt.color ?? eq.currentCounterColor,
                }
              })
              saveClientEquipments(next)
              return next
            })
            if (freshCounters.length > 0) {
              setCounters(freshCounters)
              saveClientCounters(freshCounters)
            }
          })
          .catch((e) => console.warn('Contadores SNMP em segundo plano:', e))
      }
    } catch (err) {
      if (!silent) {
        const msg = err instanceof Error ? err.message : 'Erro desconhecido ao sincronizar PrintWayy'
        showToast(`Falha na sincronização PrintWayy: ${msg}`)
      } else {
        console.warn('Auto-sync PrintWayy em segundo plano falhou:', err)
      }
    } finally {
      isSyncingRef.current = false
      setIsSyncingPrintWayy(false)
      if (!silent) {
        setTimeout(() => setSyncProgress(null), 500)
      }
    }
  }

  // Verifica no servidor se o JWT salvo na sessão é autêntico e não expirou.
  // Se for um token antigo pré-migração ou expirado, encerra a sessão com segurança e pede novo login.
  useEffect(() => {
    let active = true
    if (!session) {
      setSessionVerified(false)
      return
    }
    if (!session.token) {
      setSession(null)
      savePortalSession(null)
      setSessionVerified(false)
      showToast('Sessão atualizada por segurança. Faça login novamente.')
      return
    }

    verifySessionWithServer(session.token).then((check) => {
      if (!active) return
      if (!check.valid) {
        setSession(null)
        savePortalSession(null)
        setSessionVerified(false)
        showToast('Sua sessão expirou ou foi atualizada por segurança. Faça login novamente.')
      } else {
        setSessionVerified(true)
      }
    })

    return () => {
      active = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.token])

  // AUTO-SYNC AUTOMÁTICO ULTRA-RÁPIDO (~1s, sem precisar clicar!):
  // 1) Aguarda o Supabase hidratar contratos/PDFs e a sessão JWT ser validada, depois dispara 1 sync ao vivo do PrintWayy (~1s)
  // 2) Repete silenciosamente a cada 3 minutos enquanto a aba estiver visível
  // 3) Re-sincroniza ao voltar para a aba se já passou > 2 min
  useEffect(() => {
    if (session?.role !== 'admin' || !sessionVerified || !autoSyncEnabled || !cloudReady) return

    const TWO_MINUTES_MS = 2 * 60 * 1000
    const THREE_MINUTES_MS = 3 * 60 * 1000

    // Sempre sincroniza ao abrir/recarregar o Painel Master (leva apenas ~1s e garante status real)
    handleSyncPrintWayy(companiesRef.current.length > 0)

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        handleSyncPrintWayy(true)
      }
    }, THREE_MINUTES_MS)

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        if (Date.now() - lastSyncMsRef.current > TWO_MINUTES_MS) {
          handleSyncPrintWayy(true)
        }
      }
    }
    document.addEventListener('visibilitychange', onVisibilityChange)

    return () => {
      window.clearInterval(intervalId)
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.role, sessionVerified, autoSyncEnabled, cloudReady])

  // Modais
  const [isNewTicketOpen, setIsNewTicketOpen] = useState(false)
  const [preselectedEqForTicket, setPreselectedEqForTicket] = useState<string | undefined>()

  const [selectedTicketForDetail, setSelectedTicketForDetail] = useState<ClientTicket | null>(null)

  const [isNewSupplyOpen, setIsNewSupplyOpen] = useState(false)
  const [preselectedEqForSupply, setPreselectedEqForSupply] = useState<string | undefined>()

  // Toast
  const [toastMessage, setToastMessage] = useState<string | null>(null)

  const showToast = (msg: string) => {
    setToastMessage(msg)
    setTimeout(() => {
      setToastMessage((current) => (current === msg ? null : current))
    }, 3500)
  }

  // Handlers de Login / Logout
  const handleLoginClient = (loggedCompany: ClientCompany, token?: string) => {
    const newSession: PortalSession = {
      role: 'client',
      company: loggedCompany,
      adminName: 'Douglas Rotta',
      token,
      loginTimestamp: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
    }
    setSession(newSession)
    savePortalSession(newSession)
    showToast(`Bem-vindo ao Portal do Cliente, ${loggedCompany.name}!`)
  }

  const handleLoginAdmin = (token?: string) => {
    const allComps = getAllClientCompanies()
    const newSession: PortalSession = {
      role: 'admin',
      company: allComps[0] || DEFAULT_CLIENT_COMPANY,
      adminName: 'Douglas Rotta',
      token,
      loginTimestamp: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
    }
    setSession(newSession)
    savePortalSession(newSession)
    showToast('Bem-vindo, Douglas Rotta! Painel Master ativado.')
  }

  const handleLogout = () => {
    setSession(null)
    setSessionVerified(false)
    setCloudReady(false)
    hasLiveSyncedInSessionRef.current = false
    savePortalSession(null)
    // Limpa caches locais ao sair para garantir isolamento entre usuários no mesmo computador
    setCompanies([])
    setContracts([])
    setEquipments([])
    setTickets([])
    setSupplies([])
    setCounters([])
    setInvoices([])
    setTelemetryAlerts([])
    saveAllClientCompanies([])
    saveClientContracts([])
    saveClientEquipments([])
    saveClientTickets([])
    saveClientSupplies([])
    saveClientCounters([])
    saveClientInvoices([])
  }

  // Handler de atualização de chamado pelo Douglas Rotta (Admin)
  const handleUpdateTicketStatus = (ticketId: string, newStatus: TicketStatus, techNote?: string) => {
    const nowFormatted = new Date().toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })

    const updated = tickets.map((t) => {
      if (t.id === ticketId) {
        const newUpdates = [...t.updates]
        if (techNote && techNote.trim()) {
          newUpdates.push({
            id: `up-${Date.now()}`,
            date: nowFormatted,
            author: 'Douglas Rotta (Diretor Técnico)',
            role: 'tecnico' as const,
            text: techNote.trim(),
          })
        }
        return {
          ...t,
          status: newStatus,
          updates: newUpdates,
        }
      }
      return t
    })
    setTickets(updated)
    saveClientTickets(updated)
    updateTicketStatus(ticketId, newStatus, techNote).catch((e) => console.warn(e))
    showToast('Status do chamado atualizado com sucesso!')
  }

  // Handler de atualização de pedido de suprimento pelo Douglas Rotta (Admin)
  const handleUpdateSupplyStatus = (orderId: string, newStatus: SupplyOrderStatus, trackingCode?: string) => {
    const updated = supplies.map((s) => {
      if (s.id === orderId) {
        return {
          ...s,
          status: newStatus,
          trackingCode: trackingCode || s.trackingCode,
        }
      }
      return s
    })
    setSupplies(updated)
    saveClientSupplies(updated)
    updateSupplyStatus(orderId, newStatus, trackingCode).catch((e) => console.warn(e))
    showToast('Pedido de suprimento atualizado com sucesso!')
  }

  // Handlers de Chamados
  const handleCreateTicket = (newTicket: ClientTicket) => {
    const updated = [newTicket, ...tickets]
    setTickets(updated)
    saveClientTickets(updated)
    saveTicket(newTicket).catch((e) => console.warn(e))
    showToast(`Chamado ${newTicket.protocol} registrado com sucesso!`)
  }

  const handleAddTicketMessage = (ticketId: string, message: string) => {
    const nowFormatted = new Date().toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })

    const newUpdateItem = {
      id: `up-${Date.now()}`,
      date: nowFormatted,
      author: company ? company.contactPerson : 'Cliente',
      role: 'cliente' as const,
      text: message,
    }

    const updated = tickets.map((t) => {
      if (t.id === ticketId) {
        return {
          ...t,
          updates: [...t.updates, newUpdateItem],
        }
      }
      return t
    })

    setTickets(updated)
    saveClientTickets(updated)
    addTicketUpdate(ticketId, newUpdateItem).catch((e) => console.warn(e))

    // Atualiza modal se estiver aberto
    if (selectedTicketForDetail && selectedTicketForDetail.id === ticketId) {
      setSelectedTicketForDetail(updated.find((t) => t.id === ticketId) || null)
    }

    showToast('Mensagem enviada com sucesso!')
  }

  // Handlers de Suprimentos
  const handleCreateSupplyOrder = (newOrder: SupplyOrder) => {
    const updated = [newOrder, ...supplies]
    setSupplies(updated)
    saveClientSupplies(updated)
    saveSupplyOrder(newOrder).catch((e) => console.warn(e))
    showToast(`Pedido de suprimento ${newOrder.code} gerado com sucesso!`)
  }


  // Quick action de suprimento vindo da tela de equipamentos
  const handleRequestSupplyFromEquipment = (eqId: string) => {
    setPreselectedEqForSupply(eqId)
    setIsNewSupplyOpen(true)
  }

  // Quick action de chamado vindo da tela de equipamentos
  const handleOpenTicketFromEquipment = (eqId: string) => {
    setPreselectedEqForTicket(eqId)
    setIsNewTicketOpen(true)
  }

  // Se não estiver logado, exibe tela de login (Cliente vs Diretoria)
  if (!session || !company) {
    if (loginView === 'director') {
      return (
        <DirectorLogin
          onLoginAdmin={handleLoginAdmin}
          onBackToClientLogin={() => {
            setLoginView('client')
            if (
              window.location.hash === '#/diretoria' ||
              window.location.hash === '#/admin' ||
              window.location.hash === '#/gestao'
            ) {
              window.location.hash = '#/area-cliente'
            }
          }}
          onBackToSite={onNavigateHome}
        />
      )
    }

    return (
      <ClientLogin
        onLoginClient={handleLoginClient}
        onLoginAdmin={handleLoginAdmin}
        onBackToSite={onNavigateHome}
      />
    )
  }

  // Se o perfil logado for ADMIN (Douglas Rotta), renderiza o Painel Master com Sidebar Lateral
  if (session.role === 'admin') {
    return (
      <div className="min-h-screen bg-[#F8F8F9] flex flex-col selection:bg-zinc-900 selection:text-white">
        <AdminDashboard
          companies={companies}
          contracts={contracts}
          equipments={equipments}
          tickets={tickets}
          supplies={supplies}
          counters={counters}
          invoices={invoices}
          onNavigateHome={onNavigateHome}
          onLogout={handleLogout}
          onCreateTicket={handleCreateTicket}
          onUpdateCounters={(newCounters: CounterReading[]) => {
            setCounters(newCounters)
            saveClientCounters(newCounters)
          }}
          onUpdateContracts={(newContracts: ClientContract[]) => {
            setContracts(newContracts)
            saveClientContracts(newContracts)
            saveAllContracts(newContracts).catch((e) => console.warn(e))
          }}
          onUpdateEquipments={(newEqs: ClientEquipment[]) => {
            setEquipments(newEqs)
            saveClientEquipments(newEqs)
            saveAllEquipments(newEqs).catch((e) => console.warn(e))
          }}
          onUpdateInvoices={(newInvs: ClientInvoice[]) => {
            setInvoices(newInvs)
            saveClientInvoices(newInvs)
            newInvs.forEach((inv) => saveInvoice(inv).catch((e) => console.warn(e)))
          }}
          onUpdateCompanies={(newComps: ClientCompany[]) => {
            setCompanies(newComps)
            saveAllClientCompanies(newComps)
            saveAllCompanies(newComps).catch((e) => console.warn(e))
          }}
          onImpersonateCompany={(comp) => {
            const s: PortalSession = {
              role: 'client',
              company: comp,
              adminName: 'Douglas Rotta',
              token: session.token,
              loginTimestamp: session.loginTimestamp,
            }
            setActiveTab('dashboard')
            setSession(s)
            savePortalSession(s)
            showToast(`Visualizando portal como: ${comp.name}`)
          }}
          onUpdateTicketStatus={handleUpdateTicketStatus}
          onUpdateSupplyStatus={handleUpdateSupplyStatus}
          onShowToast={showToast}
          telemetryAlerts={telemetryAlerts}
          printwayyStats={printwayyStats}
          isSyncingPrintWayy={isSyncingPrintWayy}
          syncProgress={syncProgress}
          autoSyncEnabled={autoSyncEnabled}
          onToggleAutoSync={handleToggleAutoSync}
          onSyncPrintWayy={() => handleSyncPrintWayy(false)}
        />

        {toastMessage && (
          <div className="fixed bottom-20 lg:bottom-6 left-4 right-4 sm:left-auto sm:right-6 z-50 pointer-events-none flex justify-center sm:justify-end">
            <div className="rounded-2xl bg-slate-900 text-white px-4 sm:px-5 py-3 shadow-2xl border border-slate-700 flex items-center gap-3 text-xs font-semibold max-w-md">
              <CheckCircle2 size={18} className="text-emerald-400 shrink-0" />
              <span>{toastMessage}</span>
            </div>
          </div>
        )}
      </div>
    )
  }

  // Filtragem dos dados específicos da empresa logada
  const displayCompanyName = formatCompanyName(company.name)
  const displayCompanyTrade = formatCompanyName(company.tradeName || company.name)
  const clientContracts = contracts.filter((ct) => !company || ct.customerId === company.id)
  const clientEquipments = equipments.filter((eq) => !company || eq.companyId === company.id)
  const clientTickets = tickets.filter((t) => !company || t.companyId === company.id)
  const clientSupplies = supplies.filter((s) => !company || s.companyId === company.id)
  const clientInvoices = invoices.filter((inv) => !company || inv.companyId === company.id)

  const openTicketsCount = clientTickets.filter((t) => t.status !== 'concluido').length
  const inTransitSuppliesCount = clientSupplies.filter((s) => s.status !== 'entregue').length
  const openInvoicesCount = clientInvoices.filter(
    (inv) => inv.status === 'aberto' || inv.status === 'vencido'
  ).length

  const navigateClientTab = (tab: PortalTab) => {
    setActiveTab(tab)
    setClientMobileMenuOpen(false)
  }

  const clientNavGroups: Array<{
    label: string
    items: Array<{
      id: PortalTab
      label: string
      icon: typeof LayoutDashboard
      badge?: number
      badgeTone?: 'neutral' | 'amber' | 'danger'
    }>
  }> = [
    {
      label: 'Início',
      items: [{ id: 'dashboard', label: 'Visão Geral', icon: LayoutDashboard }],
    },
    {
      label: 'Meu Parque',
      items: [
        {
          id: 'equipamentos',
          label: 'Equipamentos',
          icon: Printer,
          badge: clientEquipments.length || undefined,
          badgeTone: 'neutral',
        },
        {
          id: 'chamados',
          label: 'Chamados',
          icon: Wrench,
          badge: openTicketsCount || undefined,
          badgeTone: 'amber',
        },
        {
          id: 'suprimentos',
          label: 'Suprimentos',
          icon: Package,
          badge: inTransitSuppliesCount || undefined,
          badgeTone: 'amber',
        },
      ],
    },
    {
      label: 'Contrato & Financeiro',
      items: [
        {
          id: 'contrato',
          label: 'Meu Contrato',
          icon: FileCheck2,
          badge: clientContracts.length || undefined,
          badgeTone: 'neutral',
        },
        {
          id: 'financeiro',
          label: 'Faturas & 2ª Via',
          icon: DollarSign,
          badge: openInvoicesCount || undefined,
          badgeTone: 'amber',
        },
      ],
    },
  ]

  // ── SIDEBAR ESCURA PREMIUM (MESMO PADRÃO DO PAINEL MASTER) ──
  const renderClientSidebar = () => (
    <div className="flex flex-col h-full bg-gradient-to-b from-[#0E0920] via-[#160D33] to-[#25174E] text-white border-r border-white/10">
      {/* Logo Rotta Cliente */}
      <div className="h-16 px-4 flex items-center justify-between border-b border-white/10">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-[#1E1445] border border-[#22ECFF]/35 p-1.5 flex items-center justify-center shadow-glow shrink-0">
            <BrandMark className="h-full w-auto" variant="symbol" theme="cyan" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-black tracking-tight text-white leading-none truncate">
              ROTTA <span className="text-[#2CE3FD]">CLIENTE</span>
            </div>
            <div className="text-[10px] font-semibold text-indigo-200/75 mt-0.5 truncate">
              {displayCompanyTrade}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setClientMobileMenuOpen(false)}
          className="lg:hidden p-1.5 rounded-lg bg-white/10 text-white cursor-pointer"
        >
          <X size={16} />
        </button>
      </div>

      {/* Menu Agrupado (Somente funcionalidades do Cliente) */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {clientNavGroups.map((group) => (
          <div key={group.label} className="space-y-1">
            <div className="px-2.5 pb-1 text-[10px] font-extrabold uppercase tracking-wider text-indigo-300/60">
              {group.label}
            </div>
            {group.items.map((item) => {
              const Icon = item.icon
              const isActive = activeTab === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateClientTab(item.id)}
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

      {/* Card da Empresa + Ações de Rodapé */}
      <div className="p-3 border-t border-white/10 space-y-2 bg-black/15">
        <div className="px-3 py-2.5 rounded-xl bg-white/5 border border-white/10 flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#3568FD] to-[#2CE3FD] text-[#0E0920] font-black text-xs flex items-center justify-center shrink-0">
            {displayCompanyName.charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-bold text-white truncate leading-tight">{displayCompanyName}</p>
            <p className="text-[10px] text-indigo-200/70 font-mono truncate">
              {company.cnpj || 'Cliente Rotta'}
            </p>
          </div>
        </div>

        <a
          href={`https://api.whatsapp.com/send?phone=5546988037656&text=${encodeURIComponent(
            `Olá Rotta Tecnologia! Sou da empresa ${company.name} e preciso de atendimento.`
          )}`}
          target="_blank"
          rel="noreferrer"
          className="w-full flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/25 text-[11px] font-bold text-emerald-200 transition-colors"
        >
          <MessageCircle size={13} /> Suporte WhatsApp
        </a>

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={onNavigateHome}
            className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-[11px] font-bold text-indigo-100 cursor-pointer"
          >
            <ArrowLeft size={13} /> Site
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/20 text-[11px] font-bold text-rose-200 cursor-pointer"
          >
            <LogOut size={13} /> Sair
          </button>
        </div>
      </div>
    </div>
  )

  return (
    <div className="flex min-h-screen w-full bg-[#F8FAFC] text-slate-900">
      {/* Sidebar Desktop */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {renderClientSidebar()}
      </aside>

      {/* Sidebar Mobile Drawer */}
      {clientMobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#0E0920]/70 backdrop-blur-xs"
            onClick={() => setClientMobileMenuOpen(false)}
          />
          <div className="relative z-10 w-68 max-w-[85vw] h-full">{renderClientSidebar()}</div>
        </div>
      )}

      {/* Área Principal */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Faixa de Retorno se Douglas Rotta estiver simulando visão do cliente */}
        {session.adminName && (
          <div className="bg-gradient-to-r from-amber-500 to-amber-600 text-slate-950 px-4 sm:px-8 py-2 text-xs font-bold flex flex-wrap items-center justify-between gap-2 shadow-xs">
            <div className="flex items-center gap-2">
              <span className="bg-slate-900 text-amber-300 px-2 py-0.5 rounded text-[10px] uppercase font-black tracking-wider">
                Visão do Gestor
              </span>
              <span>
                Visualizando portal de: <strong>{displayCompanyName}</strong> ({session.adminName})
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                const s: PortalSession = {
                  role: 'admin',
                  company,
                  adminName: 'Douglas Rotta',
                  token: session.token,
                  loginTimestamp: session.loginTimestamp,
                }
                setSession(s)
                savePortalSession(s)
              }}
              className="rounded-lg bg-slate-900 text-white hover:bg-slate-800 px-3 py-1 text-xs font-bold transition-colors cursor-pointer"
            >
              ← Voltar ao Painel Master do Douglas
            </button>
          </div>
        )}

        {/* Topbar Limpa com Vidro (Padrão Rotta Pro) */}
        <header className="sticky top-0 z-30 h-16 bg-white/85 backdrop-blur-md border-b border-slate-200/80 px-4 sm:px-8 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setClientMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <Menu size={18} />
            </button>
            <div className="flex items-center gap-2 text-xs text-slate-400 truncate">
              <span className="hidden sm:inline font-semibold text-[#3568FD]">Portal do Cliente</span>
              <ChevronRight size={13} className="hidden sm:inline" />
              <span className="font-black text-[#160D33] text-sm truncate">
                {activeTab === 'dashboard' && 'Visão Geral'}
                {activeTab === 'equipamentos' && 'Meus Equipamentos'}
                {activeTab === 'chamados' && 'Central de Chamados'}
                {activeTab === 'suprimentos' && 'Suprimentos & Toners'}
                {activeTab === 'contrato' && 'Meu Contrato'}
                {activeTab === 'financeiro' && 'Faturas & 2ª Via'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setPreselectedEqForSupply(undefined)
                setIsNewSupplyOpen(true)
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-[#160D33] px-2.5 sm:px-3 py-2 text-xs font-bold transition-colors cursor-pointer"
              title="Pedir Toner / Suprimento"
            >
              <Package size={15} className="text-[#3568FD]" />
              <span className="hidden sm:inline">Pedir Toner</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setPreselectedEqForTicket(undefined)
                setIsNewTicketOpen(true)
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#25174E] to-[#3568FD] hover:opacity-95 text-white px-3 sm:px-3.5 py-2 text-xs font-bold shadow-sm transition-all cursor-pointer"
            >
              <Plus size={14} />
              <span className="hidden sm:inline">Abrir Chamado</span>
              <span className="sm:hidden">Chamado</span>
            </button>
          </div>
        </header>

        {/* Conteúdo Principal da Aba */}
        <main className="p-4 sm:p-8 pb-24 lg:pb-8 flex-1 space-y-6 max-w-[1400px] w-full mx-auto">
          {activeTab === 'dashboard' && (
            <ClientDashboard
              company={company}
              contracts={clientContracts}
              equipments={clientEquipments}
              tickets={clientTickets}
              supplies={clientSupplies}
              invoices={clientInvoices}
              onOpenNewTicket={() => {
                setPreselectedEqForTicket(undefined)
                setIsNewTicketOpen(true)
              }}
              onOpenNewSupply={() => {
                setPreselectedEqForSupply(undefined)
                setIsNewSupplyOpen(true)
              }}
              onNavigateTab={(tab) => navigateClientTab(tab)}
              onSelectTicket={(ticket) => setSelectedTicketForDetail(ticket)}
            />
          )}

          {activeTab === 'chamados' && (
            <ClientTickets
              tickets={clientTickets}
              onOpenNewTicket={() => {
                setPreselectedEqForTicket(undefined)
                setIsNewTicketOpen(true)
              }}
              onSelectTicket={(ticket) => setSelectedTicketForDetail(ticket)}
            />
          )}

          {activeTab === 'equipamentos' && (
            <ClientEquipments
              equipments={clientEquipments}
              onRequestSupplyForEquipment={handleRequestSupplyFromEquipment}
              onOpenTicketForEquipment={handleOpenTicketFromEquipment}
            />
          )}

          {activeTab === 'suprimentos' && (
            <ClientSupplies
              supplies={clientSupplies}
              onOpenNewSupply={() => {
                setPreselectedEqForSupply(undefined)
                setIsNewSupplyOpen(true)
              }}
            />
          )}

          {activeTab === 'contrato' && (
            <ClientContracts
              company={company}
              contracts={clientContracts}
              equipments={clientEquipments}
              onShowToast={showToast}
            />
          )}

          {activeTab === 'financeiro' && (
            <ClientInvoices company={company} invoices={clientInvoices} onShowToast={showToast} />
          )}
        </main>
      </div>

      {/* ─── Modais do Portal ─── */}
      <ClientNewTicketModal
        isOpen={isNewTicketOpen}
        onClose={() => setIsNewTicketOpen(false)}
        equipments={clientEquipments}
        preselectedEquipmentId={preselectedEqForTicket}
        onSubmit={handleCreateTicket}
      />

      <ClientTicketDetailModal
        ticket={selectedTicketForDetail}
        onClose={() => setSelectedTicketForDetail(null)}
        onAddMessage={handleAddTicketMessage}
      />

      <ClientNewSupplyModal
        isOpen={isNewSupplyOpen}
        onClose={() => setIsNewSupplyOpen(false)}
        company={company}
        equipments={clientEquipments}
        preselectedEquipmentId={preselectedEqForSupply}
        onSubmit={handleCreateSupplyOrder}
      />

      {/* ─── Barra de Navegação Inferior Mobile (Estilo App Nativo) ─── */}
      <nav
        aria-label="Navegação mobile do Portal do Cliente"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-lg border-t border-slate-200/90 shadow-[0_-4px_20px_rgba(15,23,42,0.06)] pb-safe"
      >
        <div className="grid grid-cols-5 h-16 max-w-lg mx-auto px-1">
          {(
            [
              { id: 'dashboard', label: 'Início', icon: LayoutDashboard },
              { id: 'equipamentos', label: 'Máquinas', icon: Printer },
              { id: 'chamados', label: 'Chamados', icon: Wrench, badge: openTicketsCount },
              { id: 'financeiro', label: 'Faturas', icon: DollarSign, badge: openInvoicesCount },
            ] as Array<{ id: PortalTab; label: string; icon: typeof LayoutDashboard; badge?: number }>
          ).map((item) => {
            const Icon = item.icon
            const isActive = activeTab === item.id
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateClientTab(item.id)}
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
                    <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-amber-500 text-white text-[9px] font-black flex items-center justify-center">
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
            onClick={() => setClientMobileMenuOpen(true)}
            className={`relative flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold transition-colors cursor-pointer ${
              activeTab === 'contrato' || activeTab === 'suprimentos'
                ? 'text-[#3568FD]'
                : 'text-slate-500 active:text-[#160D33]'
            }`}
          >
            <Menu size={20} />
            <span>Menu</span>
          </button>
        </div>
      </nav>

      {/* ─── Notificação Toast Flutuante ─── */}
      {toastMessage && (
        <div className="fixed bottom-20 lg:bottom-6 left-4 right-4 sm:left-auto sm:right-6 z-50 pointer-events-none flex justify-center sm:justify-end">
          <div className="rounded-2xl bg-slate-900 text-white px-4 sm:px-5 py-3 shadow-2xl border border-slate-700 flex items-center gap-3 text-xs font-semibold max-w-md">
            <CheckCircle2 size={18} className="text-emerald-400 shrink-0" />
            <span>{toastMessage}</span>
          </div>
        </div>
      )}
    </div>
  )
}
