import { useState, useEffect, useRef } from 'react'
import {
  LayoutDashboard,
  Wrench,
  Package,
  Printer,
  DollarSign,
  LogOut,
  ArrowLeft,
  CheckCircle2,
} from 'lucide-react'
import { BrandMark } from '../BrandMark'
import { ClientLogin } from './ClientLogin'
import { DirectorLogin } from './DirectorLogin'
import { ClientDashboard } from './ClientDashboard'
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

  // Aba ativa
  const [activeTab, setActiveTab] = useState<PortalTab>('dashboard')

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
            const s: PortalSession = { role: 'client', company: comp, adminName: 'Douglas Rotta' }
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
          <div className="fixed bottom-6 right-6 z-50">
            <div className="rounded-2xl bg-slate-900 text-white px-5 py-3 shadow-2xl border border-slate-700 flex items-center gap-3 text-xs font-semibold">
              <CheckCircle2 size={18} className="text-emerald-400 shrink-0" />
              <span>{toastMessage}</span>
            </div>
          </div>
        )}
      </div>
    )
  }

  // Filtragem dos dados específicos da empresa logada
  const clientEquipments = equipments.filter((eq) => !company || eq.companyId === company.id)
  const clientTickets = tickets.filter((t) => !company || t.companyId === company.id)
  const clientSupplies = supplies.filter((s) => !company || s.companyId === company.id)
  const clientInvoices = invoices.filter((inv) => !company || inv.companyId === company.id)

  const openTicketsCount = clientTickets.filter((t) => t.status !== 'concluido').length

  const tabs: { id: PortalTab; label: string; icon: React.ElementType; badge?: number }[] = [
    { id: 'dashboard', label: 'Visão Geral', icon: LayoutDashboard },
    { id: 'chamados', label: 'Chamados', icon: Wrench, badge: openTicketsCount },
    { id: 'equipamentos', label: 'Equipamentos', icon: Printer },
    { id: 'suprimentos', label: 'Suprimentos', icon: Package },
    { id: 'financeiro', label: 'Faturas & 2ª Via', icon: DollarSign },
  ]

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col selection:bg-blue-100 selection:text-rotta-navy pb-16">
      {/* Faixa de Retorno se Douglas Rotta estiver simulando visão do cliente */}
      {session.adminName && (
        <div className="bg-gradient-to-r from-amber-500 to-amber-600 text-slate-950 px-4 py-2 text-xs font-bold flex flex-wrap items-center justify-between gap-2 shadow-xs">
          <div className="flex items-center gap-2">
            <span className="bg-slate-900 text-amber-300 px-2 py-0.5 rounded text-[10px] uppercase font-black tracking-wider">
              Visão do Gestor
            </span>
            <span>
              Visualizando portal de: <strong>{company.name}</strong> ({session.adminName})
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              const s: PortalSession = { role: 'admin', company, adminName: 'Douglas Rotta' }
              setSession(s)
              savePortalSession(s)
            }}
            className="rounded-lg bg-slate-900 text-white hover:bg-slate-800 px-3 py-1 text-xs font-bold transition-colors cursor-pointer"
          >
            ← Voltar ao Painel Master do Douglas
          </button>
        </div>
      )}

      {/* ─── Topbar do Portal do Cliente ─── */}
      <header className="sticky top-0 z-40 bg-white border-b border-slate-200/90 shadow-2xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex h-16 sm:h-20 items-center justify-between gap-4">
            {/* Logo Rotta + Badge Área do Cliente */}
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onNavigateHome}
                className="flex items-center gap-2 group text-left"
                title="Voltar para a página principal da Rotta"
              >
                <BrandMark className="h-9 w-auto" variant="symbol" />
                <div className="hidden sm:block">
                  <div className="text-base font-black tracking-tight text-rotta-navy flex items-center gap-1.5">
                    <span>ROTTA</span>
                    <span className="text-rotta-blue font-semibold text-xs">TECNOLOGIA</span>
                  </div>
                  <span className="inline-block text-[10px] font-bold uppercase tracking-wider text-rotta-blue bg-blue-50 px-2 py-0.5 rounded-full">
                    Portal do Cliente
                  </span>
                </div>
              </button>
            </div>

            {/* Informações da Empresa Logada */}
            <div className="hidden md:flex items-center gap-3 bg-slate-50 border border-slate-200/80 px-3.5 py-1.5 rounded-2xl">
              <div className="w-8 h-8 rounded-xl bg-rotta-blue text-white flex items-center justify-center font-bold text-xs shrink-0">
                {company.name.charAt(0)}
              </div>
              <div className="text-left text-xs">
                <p className="font-bold text-slate-900 leading-tight line-clamp-1">{company.name}</p>
                <p className="text-[11px] text-slate-400 font-mono">CNPJ: {company.cnpj}</p>
              </div>
            </div>

            {/* Ações: Voltar ao site & Logout */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onNavigateHome}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-600 hover:text-rotta-blue hover:border-slate-300 transition-colors"
              >
                <ArrowLeft size={14} />
                <span className="hidden sm:inline">Site Principal</span>
              </button>

              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50/60 px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100 transition-colors"
                title="Sair da conta"
              >
                <LogOut size={14} />
                <span className="hidden sm:inline">Sair</span>
              </button>
            </div>
          </div>

          {/* Navegação por Abas Horizontal */}
          <nav className="flex items-center gap-2 overflow-x-auto no-scrollbar border-t border-slate-100 py-2.5">
            {tabs.map((tab) => {
              const Icon = tab.icon
              const isActive = activeTab === tab.id

              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold whitespace-nowrap transition-all ${
                    isActive
                      ? 'bg-rotta-blue text-white shadow-sm shadow-blue-500/20'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/80'
                  }`}
                >
                  <Icon size={15} />
                  <span>{tab.label}</span>
                  {tab.badge !== undefined && tab.badge > 0 && (
                    <span
                      className={`px-1.5 py-0.2 rounded-full text-[10px] font-extrabold ${
                        isActive ? 'bg-white text-rotta-blue' : 'bg-rose-500 text-white'
                      }`}
                    >
                      {tab.badge}
                    </span>
                  )}
                </button>
              )
            })}
          </nav>
        </div>
      </header>

      {/* ─── Conteúdo Principal da Aba ─── */}
      <main className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 pt-8 flex-1">
        {activeTab === 'dashboard' && (
          <ClientDashboard
            company={company}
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
            onNavigateTab={(tab) => setActiveTab(tab)}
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

        {activeTab === 'financeiro' && (
          <ClientInvoices company={company} invoices={clientInvoices} onShowToast={showToast} />
        )}
      </main>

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

      {/* ─── Notificação Toast Flutuante ─── */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 animate-bounce duration-300">
          <div className="rounded-2xl bg-slate-900 text-white px-5 py-3 shadow-2xl border border-slate-700 flex items-center gap-3 text-xs font-semibold">
            <CheckCircle2 size={18} className="text-emerald-400 shrink-0" />
            <span>{toastMessage}</span>
          </div>
        </div>
      )}
    </div>
  )
}
