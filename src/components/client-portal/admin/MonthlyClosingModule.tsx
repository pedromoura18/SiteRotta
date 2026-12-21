import { useState, useMemo } from 'react'
import {
  CheckCircle2,
  Clock,
  Search,
  Download,
  Calculator,
  Printer,
  ChevronDown,
  ChevronUp,
  FileSpreadsheet,
  Check,
  Receipt,
} from 'lucide-react'
import type {
  ClientCompany,
  ClientContract,
  ClientEquipment,
  CounterReading,
  ClientInvoice,
} from '../../../types/clientPortal'

interface MonthlyClosingModuleProps {
  companies: ClientCompany[]
  contracts: ClientContract[]
  equipments: ClientEquipment[]
  counters: CounterReading[]
  invoices: ClientInvoice[]
  initialYear?: number
  initialMonth?: number
  onUpdateInvoices?: (newInvs: ClientInvoice[]) => void
  onUpdateCounters?: (newCounters: CounterReading[]) => void
  onUpdateEquipments?: (newEqs: ClientEquipment[]) => void
  onOpenInvoice2aVia?: (invoice: ClientInvoice) => void
  onShowToast: (msg: string) => void
}

const MONTHS_SHORT = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez']
const MONTHS_FULL = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
]

function formatBRL(v: number) {
  return `R$ ${(Number(v) || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

interface PrinterReadingDraft {
  prevMono: number
  currMono: number
  prevColor: number
  currColor: number
}

export function MonthlyClosingModule({
  companies,
  contracts,
  equipments,
  counters,
  invoices,
  initialYear,
  initialMonth,
  onUpdateInvoices,
  onUpdateCounters,
  onUpdateEquipments,
  onOpenInvoice2aVia,
  onShowToast,
}: MonthlyClosingModuleProps) {
  const now = new Date()
  const [subTab, setSubTab] = useState<'apuracao' | 'faturas'>('apuracao')
  const [closingYear, setClosingYear] = useState(initialYear || now.getFullYear())
  const [closingMonth, setClosingMonth] = useState(initialMonth || now.getMonth() + 1)
  const [readingDayFilter, setReadingDayFilter] = useState<string>('todos')
  const [statusFilter, setStatusFilter] = useState<'todos' | 'pendentes' | 'fechados'>('todos')
  const [search, setSearch] = useState('')
  const [expandedContractId, setExpandedContractId] = useState<string | null>(null)

  // Rascunhos editáveis de leitura anterior/atual por impressora (chave: `${periodKey}:${contractId}:${printerKey}`)
  const [drafts, setDrafts] = useState<Record<string, PrinterReadingDraft>>({})

  const periodKey = `${String(closingMonth).padStart(2, '0')}/${closingYear}`
  const periodLabel = `${MONTHS_FULL[closingMonth - 1]}/${closingYear}`

  const availableYears = useMemo(() => {
    const years = new Set<number>([now.getFullYear(), now.getFullYear() - 1, now.getFullYear() + 1])
    for (const inv of invoices) {
      const m = String(inv.period || '').match(/(\d{4})/)
      if (m) years.add(Number(m[1]))
    }
    return Array.from(years).sort((a, b) => b - a)
  }, [invoices, now])

  const activeContracts = useMemo(
    () => contracts.filter((ct) => ct.status !== 'encerrado'),
    [contracts]
  )

  // Dias de leitura existentes nos contratos ativos
  const readingDaysList = useMemo(() => {
    const days = new Set<number>()
    for (const ct of activeContracts) {
      if (ct.readingDay) days.add(ct.readingDay)
    }
    return Array.from(days).sort((a, b) => a - b)
  }, [activeContracts])

  // Mapa de faturas já geradas nesta competência (match por empresa + período ou contrato + período)
  const monthInvoices = useMemo(() => {
    return invoices.filter((inv) => {
      const p = String(inv.period || '').toLowerCase()
      return (
        p.includes(periodKey.toLowerCase()) ||
        p.includes(periodLabel.toLowerCase()) ||
        (p.includes(MONTHS_SHORT[closingMonth - 1].toLowerCase()) && p.includes(String(closingYear)))
      )
    })
  }, [invoices, periodKey, periodLabel, closingMonth, closingYear])

  // Encontra equipamentos reais vinculados a um contrato
  const getContractPrinters = (ct: ClientContract) => {
    const bySerial = new Map(
      equipments
        .filter((e) => e.serialNumber)
        .map((e) => [e.serialNumber.trim().toLowerCase(), e])
    )

    if (ct.printers && ct.printers.length > 0) {
      return ct.printers.map((p, idx) => {
        const liveEq = p.serialNumber ? bySerial.get(p.serialNumber.trim().toLowerCase()) : undefined
        const eqId = liveEq?.id || p.id || `${ct.id}-p-${idx}`
        return {
          key: eqId,
          equipmentId: liveEq?.id || '',
          model: `${p.manufacturerName ? `${p.manufacturerName} ` : ''}${p.modelName}`,
          serialNumber: p.serialNumber || liveEq?.serialNumber || 'Sem S/N',
          isOnline: liveEq?.snmpStatus === 'online' || liveEq?.printwayyStatus === 'online',
          liveMono: liveEq?.currentCounterMono || 0,
          liveColor: liveEq?.currentCounterColor || 0,
          initialMono: p.initialCounterMono || 0,
          initialColor: p.initialCounterColor || 0,
          individualFranchise: p.franchise,
        }
      })
    }

    const companyEqs = equipments.filter((e) => e.companyId === ct.customerId)
    return companyEqs.map((eq) => ({
      key: eq.id,
      equipmentId: eq.id,
      model: `${eq.brand} ${eq.model}`,
      serialNumber: eq.serialNumber || 'Sem S/N',
      isOnline: eq.snmpStatus === 'online' || eq.printwayyStatus === 'online',
      liveMono: eq.currentCounterMono || 0,
      liveColor: eq.currentCounterColor || 0,
      initialMono: 0,
      initialColor: 0,
      individualFranchise: undefined,
    }))
  }

  // Última leitura gravada para um equipamento (para preencher "Anterior" automaticamente)
  const getLastSavedCounter = (equipmentId: string, companyId: string) => {
    if (!equipmentId) return null
    return (
      counters.find(
        (c) =>
          c.equipmentId === equipmentId &&
          c.companyId === companyId &&
          c.period !== periodKey &&
          c.period !== periodLabel
      ) || null
    )
  }

  const getReadingDraft = (
    ct: ClientContract,
    printer: ReturnType<typeof getContractPrinters>[number]
  ): PrinterReadingDraft => {
    const draftKey = `${periodKey}:${ct.id}:${printer.key}`
    if (drafts[draftKey]) return drafts[draftKey]

    const lastSaved = getLastSavedCounter(printer.equipmentId, ct.customerId)
    const currMono = printer.liveMono
    const prevMono = lastSaved
      ? lastSaved.monoReading
      : printer.initialMono > 0
        ? printer.initialMono
        : currMono
    const currColor = printer.liveColor
    const prevColor = lastSaved?.colorReading
      ? lastSaved.colorReading
      : printer.initialColor > 0
        ? printer.initialColor
        : currColor

    return { prevMono, currMono, prevColor, currColor }
  }

  const updateReadingDraft = (
    ct: ClientContract,
    printer: ReturnType<typeof getContractPrinters>[number],
    patch: Partial<PrinterReadingDraft>
  ) => {
    const draftKey = `${periodKey}:${ct.id}:${printer.key}`
    const current = getReadingDraft(ct, printer)
    setDrafts((prev) => ({
      ...prev,
      [draftKey]: { ...current, ...patch },
    }))
  }

  // Calcula apuração completa de cada contrato ativo para o mês selecionado
  const contractRows = useMemo(() => {
    return activeContracts.map((ct) => {
      const comp = companies.find((c) => c.id === ct.customerId)
      const printers = getContractPrinters(ct)

      const matchedInvoice = monthInvoices.find(
        (inv) =>
          inv.id === `inv-close-${ct.id}-${closingYear}-${String(closingMonth).padStart(2, '0')}` ||
          (inv.companyId === ct.customerId &&
            (!inv.contractName ||
              inv.contractName === ct.contractNumber ||
              inv.contractName === ct.identification))
      )

      const franchiseTotal =
        ct.franchiseTotal ??
        ct.costs.reduce((acc, c) => acc + (Number(c.quota) || 0), 0)
      const surplusRateMono =
        ct.surplusMono ??
        ct.costs.find((c) => Number(c.costPerSurplusPage) > 0)?.costPerSurplusPage ??
        0
      const surplusRateColor = ct.surplusColor ?? surplusRateMono

      let totalMonoPages = 0
      let totalColorPages = 0
      let hasAnyReading = false

      const printerCalcs = printers.map((p) => {
        const d = getReadingDraft(ct, p)
        const monoDiff = Math.max(0, (Number(d.currMono) || 0) - (Number(d.prevMono) || 0))
        const colorDiff = Math.max(0, (Number(d.currColor) || 0) - (Number(d.prevColor) || 0))
        if (d.currMono > 0 || d.currColor > 0) hasAnyReading = true
        totalMonoPages += monoDiff
        totalColorPages += colorDiff
        return { printer: p, draft: d, monoDiff, colorDiff }
      })

      let surplusMonoPages = 0
      let surplusColorPages = 0

      if (ct.franchiseModel === 'individual' && printerCalcs.length > 0) {
        const defaultPerPrinter =
          franchiseTotal > 0 ? Math.floor(franchiseTotal / printerCalcs.length) : 0
        for (const pc of printerCalcs) {
          const fq = pc.printer.individualFranchise ?? defaultPerPrinter
          surplusMonoPages += Math.max(0, pc.monoDiff - fq)
          surplusColorPages += pc.colorDiff
        }
      } else {
        // Franquia compartilhada (padrão da maioria dos contratos)
        const totalPages = totalMonoPages + totalColorPages
        if (franchiseTotal > 0 && totalPages > franchiseTotal) {
          const excess = totalPages - franchiseTotal
          // Aloca excesso proporcionalmente (ou mono se não houver cor)
          if (totalColorPages === 0) {
            surplusMonoPages = excess
          } else {
            surplusColorPages = Math.min(totalColorPages, excess)
            surplusMonoPages = Math.max(0, excess - surplusColorPages)
          }
        }
      }

      const surplusValue =
        Math.round((surplusMonoPages * surplusRateMono + surplusColorPages * surplusRateColor) * 100) / 100
      const baseMonthly = Number(ct.monthlyValue) || 0
      const totalValue = Math.round((baseMonthly + surplusValue) * 100) / 100

      return {
        contract: ct,
        company: comp,
        printers: printerCalcs,
        franchiseTotal,
        surplusRateMono,
        surplusRateColor,
        totalMonoPages,
        totalColorPages,
        surplusMonoPages,
        surplusColorPages,
        surplusValue,
        baseMonthly,
        totalValue,
        hasAnyReading,
        isClosed: Boolean(matchedInvoice),
        invoice: matchedInvoice,
      }
    })
  }, [activeContracts, companies, equipments, counters, monthInvoices, drafts, periodKey])

  const filteredRows = useMemo(() => {
    return contractRows.filter((row) => {
      if (readingDayFilter === 'sem_dia' && row.contract.readingDay) return false
      if (
        readingDayFilter !== 'todos' &&
        readingDayFilter !== 'sem_dia' &&
        String(row.contract.readingDay || '') !== readingDayFilter
      ) {
        return false
      }
      if (statusFilter === 'pendentes' && row.isClosed) return false
      if (statusFilter === 'fechados' && !row.isClosed) return false
      if (search.trim()) {
        const q = search.toLowerCase().trim()
        const hay = `${row.contract.customerName} ${row.contract.contractNumber || ''} ${row.contract.identification} ${row.company?.cnpj || ''}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [contractRows, readingDayFilter, statusFilter, search])

  // KPIs do fechamento do mês
  const totalActiveCount = contractRows.length
  const closedCount = contractRows.filter((r) => r.isClosed).length
  const progressPct = totalActiveCount > 0 ? Math.round((closedCount / totalActiveCount) * 100) : 0
  const predictedRevenue = contractRows.reduce((acc, r) => acc + r.totalValue, 0)
  const confirmedRevenue = contractRows
    .filter((r) => r.isClosed)
    .reduce((acc, r) => acc + (r.invoice?.value ?? r.totalValue), 0)
  const totalSurplusRevenue = contractRows.reduce((acc, r) => acc + r.surplusValue, 0)
  const totalPagesMonth = contractRows.reduce((acc, r) => acc + r.totalMonoPages + r.totalColorPages, 0)

  // Fecha 1 ou vários contratos gerando faturas + gravando leituras de contadores no Supabase
  const closeContractRows = (rowsToClose: typeof contractRows) => {
    if (rowsToClose.length === 0) return

    const newInvoicesToUpsert: ClientInvoice[] = []
    const newCountersToUpsert: CounterReading[] = []
    const updatedEqMap = new Map(equipments.map((e) => [e.id, e]))
    let eqChanged = false

    const todayBr = new Date().toLocaleDateString('pt-BR')

    for (const row of rowsToClose) {
      const ct = row.contract
      const dueDay = ct.dueDay || ct.billingStartDay || 10
      // Vencimento no mês seguinte se dia de vencimento <= dia de leitura, senão mesmo mês
      const dueDateObj = new Date(
        closingYear,
        dueDay <= (ct.readingDay || 30) ? closingMonth : closingMonth - 1,
        Math.min(28, dueDay)
      )
      const dueDateBr = dueDateObj.toLocaleDateString('pt-BR')

      const invId = `inv-close-${ct.id}-${closingYear}-${String(closingMonth).padStart(2, '0')}`
      const invNumber = `FAT-${closingYear}${String(closingMonth).padStart(2, '0')}-${(ct.contractNumber || ct.id.slice(-4)).replace(/[^a-zA-Z0-9]/g, '')}`

      const newInv: ClientInvoice = {
        id: invId,
        companyId: ct.customerId,
        companyName: ct.customerName,
        invoiceNumber: invNumber,
        period: periodLabel,
        periodRange: periodKey,
        dueDate: dueDateBr,
        value: row.totalValue,
        status: row.invoice?.status === 'pago' ? 'pago' : 'aberto',
        rawStatus: 'closed',
        pixCode: row.invoice?.pixCode || '',
        barCode: row.invoice?.barCode || '',
        paidAt: row.invoice?.paidAt,
        contractName: ct.contractNumber || ct.identification,
        pagesMono: row.totalMonoPages,
        pagesColor: row.totalColorPages,
        printersCount: row.printers.length || ct.numberOfPrinters,
      }
      newInvoicesToUpsert.push(newInv)

      for (const pc of row.printers) {
        if (!pc.printer.equipmentId) continue
        const cntId = `cnt-${pc.printer.equipmentId}-${closingYear}-${String(closingMonth).padStart(2, '0')}`
        newCountersToUpsert.push({
          id: cntId,
          companyId: ct.customerId,
          companyName: ct.customerName,
          equipmentId: pc.printer.equipmentId,
          equipmentName: pc.printer.model,
          assetTag: pc.printer.serialNumber,
          period: periodKey,
          monoReading: pc.draft.currMono,
          previousMonoReading: pc.draft.prevMono,
          colorReading: pc.draft.currColor || undefined,
          previousColorReading: pc.draft.prevColor || undefined,
          recordedAt: todayBr,
          recordedBy: pc.printer.isOnline ? 'Fechamento PrintWayy' : 'Fechamento Manual (Douglas)',
        })

        const existingEq = updatedEqMap.get(pc.printer.equipmentId)
        if (
          existingEq &&
          (pc.draft.currMono > existingEq.currentCounterMono ||
            pc.draft.currColor > (existingEq.currentCounterColor || 0))
        ) {
          updatedEqMap.set(existingEq.id, {
            ...existingEq,
            currentCounterMono: Math.max(existingEq.currentCounterMono, pc.draft.currMono),
            currentCounterColor:
              pc.draft.currColor > 0
                ? Math.max(existingEq.currentCounterColor || 0, pc.draft.currColor)
                : existingEq.currentCounterColor,
            lastCommunication: todayBr,
          })
          eqChanged = true
        }
      }
    }

    if (onUpdateInvoices && newInvoicesToUpsert.length > 0) {
      const upsertedIds = new Set(newInvoicesToUpsert.map((i) => i.id))
      const merged = [...newInvoicesToUpsert, ...invoices.filter((i) => !upsertedIds.has(i.id))]
      onUpdateInvoices(merged)
    }

    if (onUpdateCounters && newCountersToUpsert.length > 0) {
      const upsertedIds = new Set(newCountersToUpsert.map((c) => c.id))
      const merged = [...newCountersToUpsert, ...counters.filter((c) => !upsertedIds.has(c.id))]
      onUpdateCounters(merged)
    }

    if (eqChanged && onUpdateEquipments) {
      onUpdateEquipments(Array.from(updatedEqMap.values()))
    }

    onShowToast(
      rowsToClose.length === 1
        ? `Fechamento de ${rowsToClose[0].contract.customerName} concluído (${formatBRL(rowsToClose[0].totalValue)})!`
        : `${rowsToClose.length} contratos fechados e faturas geradas para ${periodLabel}!`
    )
  }

  const handleToggleInvoicePaid = (inv: ClientInvoice) => {
    if (!onUpdateInvoices) return
    const nextStatus = inv.status === 'pago' ? 'aberto' : 'pago'
    const nextPaidAt = nextStatus === 'pago' ? new Date().toLocaleDateString('pt-BR') : undefined
    const updated = invoices.map((item) =>
      item.id === inv.id ? { ...item, status: nextStatus as 'aberto' | 'pago', paidAt: nextPaidAt } : item
    )
    onUpdateInvoices(updated)
    onShowToast(
      nextStatus === 'pago'
        ? `Fatura ${inv.invoiceNumber} marcada como PAGA!`
        : `Fatura ${inv.invoiceNumber} reaberta.`
    )
  }

  const handleExportCSV = () => {
    const headers = [
      'Competencia',
      'Status',
      'Cliente',
      'Contrato',
      'Dia Leitura',
      'Mensalidade Base',
      'Franquia',
      'Paginas P&B',
      'Paginas Cor',
      'Excedente P&B',
      'Valor Excedente',
      'Total Fatura',
    ]
    const csvRows = [
      headers.join(';'),
      ...filteredRows.map((r) =>
        [
          periodKey,
          r.isClosed ? 'Fechado' : 'Pendente',
          `"${r.contract.customerName.replace(/"/g, '""')}"`,
          `"${(r.contract.contractNumber || r.contract.identification).replace(/"/g, '""')}"`,
          r.contract.readingDay || '',
          r.baseMonthly.toFixed(2).replace('.', ','),
          r.franchiseTotal,
          r.totalMonoPages,
          r.totalColorPages,
          r.surplusMonoPages,
          r.surplusValue.toFixed(2).replace('.', ','),
          r.totalValue.toFixed(2).replace('.', ','),
        ].join(';')
      ),
    ].join('\n')

    const blob = new Blob(['\uFEFF' + csvRows], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `Fechamento_Rotta_${closingYear}-${String(closingMonth).padStart(2, '0')}.csv`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
    onShowToast(`Planilha de fechamento ${periodKey} exportada!`)
  }

  const pendingFilteredRows = filteredRows.filter((r) => !r.isClosed)

  return (
    <div className="space-y-5">
      {/* KPIs do Fechamento do Mês */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-3xl bg-white border border-slate-200/80 shadow-card p-5 relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#3568FD] to-[#2CE3FD]" />
          <span className="text-[11px] font-bold uppercase text-slate-400">Previsto ({periodKey})</span>
          <div className="text-2xl font-black font-mono text-[#160D33] mt-1">{formatBRL(predictedRevenue)}</div>
          <span className="text-[11px] text-slate-500 mt-1 block">
            Inclui <strong className="text-[#3568FD]">{formatBRL(totalSurplusRevenue)}</strong> em excedentes
          </span>
        </div>

        <div className="rounded-3xl bg-white border border-slate-200/80 shadow-card p-5 relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-emerald-500 to-teal-400" />
          <span className="text-[11px] font-bold uppercase text-slate-400">Faturado / Fechado</span>
          <div className="text-2xl font-black font-mono text-emerald-700 mt-1">{formatBRL(confirmedRevenue)}</div>
          <div className="mt-2 flex items-center gap-2">
            <div className="flex-1 h-1.5 rounded-full bg-slate-100 overflow-hidden">
              <div
                className="h-full bg-emerald-500 transition-all"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <span className="text-[11px] font-extrabold text-emerald-700">
              {closedCount}/{totalActiveCount} ({progressPct}%)
            </span>
          </div>
        </div>

        <div className="rounded-3xl bg-white border border-slate-200/80 shadow-card p-5 relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-amber-400" />
          <span className="text-[11px] font-bold uppercase text-slate-400">Pendentes de Fechar</span>
          <div className="text-2xl font-black font-mono text-amber-600 mt-1">
            {totalActiveCount - closedCount}
          </div>
          <span className="text-[11px] text-slate-500 mt-1 block">
            Contratos ativos aguardando fechamento
          </span>
        </div>

        <div className="rounded-3xl bg-white border border-slate-200/80 shadow-card p-5 relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-[#25174E]" />
          <span className="text-[11px] font-bold uppercase text-slate-400">Volume Apurado</span>
          <div className="text-2xl font-black font-mono text-[#160D33] mt-1">
            {totalPagesMonth.toLocaleString('pt-BR')}
          </div>
          <span className="text-[11px] text-slate-500 mt-1 block">Páginas produzidas no ciclo</span>
        </div>
      </div>

      {/* Barra de Competência + Alternância Apuração / Faturas */}
      <div className="rounded-3xl bg-white p-4 border border-slate-200/80 shadow-card space-y-3">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          {/* Meses + Ano */}
          <div className="flex items-center gap-2 flex-wrap">
            <select
              value={closingYear}
              onChange={(e) => setClosingYear(Number(e.target.value))}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-extrabold text-[#160D33]"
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
                return (
                  <button
                    key={mLabel}
                    type="button"
                    onClick={() => setClosingMonth(mNum)}
                    className={`px-2.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                      isActive
                        ? 'bg-gradient-to-r from-[#25174E] to-[#3568FD] text-white shadow-xs'
                        : 'bg-slate-50 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {mLabel}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Sub-abas */}
          <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl self-start xl:self-auto">
            <button
              type="button"
              onClick={() => setSubTab('apuracao')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-all cursor-pointer ${
                subTab === 'apuracao' ? 'bg-white text-[#160D33] shadow-2xs' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <Calculator size={13} className="text-[#3568FD]" />
              Apuração de Contratos ({totalActiveCount})
            </button>
            <button
              type="button"
              onClick={() => setSubTab('faturas')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-all cursor-pointer ${
                subTab === 'faturas' ? 'bg-white text-[#160D33] shadow-2xs' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <Receipt size={13} className="text-emerald-600" />
              Faturas Geradas ({monthInvoices.length})
            </button>
          </div>
        </div>

        {/* Filtros por Dia de Leitura + Situação + Ações */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pt-2 border-t border-slate-100">
          <div className="flex items-center gap-1.5 flex-wrap text-xs">
            <span className="text-[11px] font-bold text-slate-400 mr-1">Dia de Leitura:</span>
            <button
              type="button"
              onClick={() => setReadingDayFilter('todos')}
              className={`px-2.5 py-1 rounded-lg font-bold cursor-pointer ${
                readingDayFilter === 'todos'
                  ? 'bg-[#160D33] text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              Todos
            </button>
            {readingDaysList.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setReadingDayFilter(String(d))}
                className={`px-2.5 py-1 rounded-lg font-bold cursor-pointer ${
                  readingDayFilter === String(d)
                    ? 'bg-[#3568FD] text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                Dia {d}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setReadingDayFilter('sem_dia')}
              className={`px-2.5 py-1 rounded-lg font-bold cursor-pointer ${
                readingDayFilter === 'sem_dia'
                  ? 'bg-slate-800 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              Sem dia
            </button>

            <span className="mx-1 text-slate-300">|</span>

            {(['todos', 'pendentes', 'fechados'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-2.5 py-1 rounded-lg font-bold capitalize cursor-pointer ${
                  statusFilter === st
                    ? 'bg-indigo-100 text-[#160D33] border border-indigo-200'
                    : 'text-slate-500 hover:bg-slate-100'
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <div className="relative flex-1 sm:w-52">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar cliente ou contrato..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-8 pr-3 py-1.5 text-xs text-slate-900 focus:bg-white focus:outline-none"
              />
            </div>

            {subTab === 'apuracao' && pendingFilteredRows.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  if (
                    window.confirm(
                      `Confirmar fechamento em lote de ${pendingFilteredRows.length} contrato(s) pendente(s) para ${periodLabel}?`
                    )
                  ) {
                    closeContractRows(pendingFilteredRows)
                  }
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-[#25174E] to-[#3568FD] hover:opacity-95 text-white text-xs font-bold shrink-0 cursor-pointer shadow-xs"
              >
                <Check size={13} />
                Fechar {pendingFilteredRows.length} Pendentes
              </button>
            )}

            <button
              type="button"
              onClick={handleExportCSV}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shrink-0 cursor-pointer"
            >
              <Download size={13} /> CSV
            </button>
          </div>
        </div>
      </div>

      {/* SUB-ABA 1: APURAÇÃO DE CONTRATOS (COM CÁLCULO DE FRANQUIA & EXCEDENTE) */}
      {subTab === 'apuracao' && (
        <div className="rounded-3xl bg-white border border-slate-200/80 shadow-card overflow-hidden">
          <div className="divide-y divide-slate-100">
            {filteredRows.length === 0 ? (
              <div className="p-12 text-center text-xs text-slate-400">
                Nenhum contrato encontrado com os filtros atuais para {periodLabel}.
              </div>
            ) : (
              filteredRows.map((row) => {
                const ct = row.contract
                const isExpanded = expandedContractId === ct.id

                return (
                  <div key={ct.id} className="transition-colors hover:bg-slate-50/60">
                    {/* Linha Resumo do Contrato */}
                    <div className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 text-xs">
                      <div className="flex items-start gap-3 min-w-0">
                        <button
                          type="button"
                          onClick={() => setExpandedContractId(isExpanded ? null : ct.id)}
                          className="mt-0.5 w-7 h-7 rounded-lg border border-slate-200 bg-white flex items-center justify-center text-slate-500 hover:text-[#3568FD] shrink-0 cursor-pointer"
                          title="Expandir leituras das impressoras"
                        >
                          {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                        </button>

                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-extrabold text-sm text-[#160D33] truncate">
                              {ct.customerName}
                            </span>
                            <span className="font-mono text-[11px] font-bold text-[#3568FD] bg-blue-50 px-2 py-0.5 rounded-md">
                              {ct.contractNumber || ct.identification}
                            </span>
                            {row.isClosed ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                <CheckCircle2 size={11} /> Fechado
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                                <Clock size={11} /> Pendente
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500 mt-1 flex items-center flex-wrap gap-x-2 gap-y-0.5">
                            <span>{row.printers.length} máq.</span>
                            <span>•</span>
                            <span>Leitura: {ct.readingDay ? `Dia ${ct.readingDay}` : 'Sem dia'}</span>
                            <span>•</span>
                            <span>
                              Franquia:{' '}
                              <strong className="text-slate-700">
                                {row.franchiseTotal > 0 ? `${row.franchiseTotal.toLocaleString('pt-BR')} págs` : '—'}
                              </strong>
                            </span>
                            <span>•</span>
                            <span>
                              Produzido:{' '}
                              <strong className="text-slate-700">
                                {(row.totalMonoPages + row.totalColorPages).toLocaleString('pt-BR')} págs
                              </strong>
                            </span>
                            {row.surplusMonoPages + row.surplusColorPages > 0 && (
                              <>
                                <span>•</span>
                                <span className="text-rose-600 font-bold">
                                  Excedente: +{(row.surplusMonoPages + row.surplusColorPages).toLocaleString('pt-BR')} págs ({formatBRL(row.surplusValue)})
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between lg:justify-end gap-4 pl-10 lg:pl-0 shrink-0">
                        <div className="text-right">
                          <span className="text-[10px] text-slate-400 block">
                            Fixo {formatBRL(row.baseMonthly)} {row.surplusValue > 0 ? `+ Exc. ${formatBRL(row.surplusValue)}` : ''}
                          </span>
                          <span className="font-mono font-black text-base text-[#160D33]">
                            {formatBRL(row.totalValue)}
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setExpandedContractId(isExpanded ? null : ct.id)}
                            className="px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-bold text-[11px] cursor-pointer"
                          >
                            {isExpanded ? 'Ocultar' : 'Leituras'}
                          </button>

                          <button
                            type="button"
                            onClick={() => closeContractRows([row])}
                            className={`px-3.5 py-2 rounded-xl font-bold text-[11px] transition-all cursor-pointer inline-flex items-center gap-1.5 ${
                              row.isClosed
                                ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200'
                                : 'bg-gradient-to-r from-[#25174E] to-[#3568FD] hover:opacity-95 text-white shadow-xs'
                            }`}
                          >
                            <CheckCircle2 size={13} />
                            {row.isClosed ? 'Recalcular' : 'Fechar Mês'}
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Detalhamento editável de contadores por impressora */}
                    {isExpanded && (
                      <div className="px-4 pb-4 pl-4 sm:pl-14">
                        <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-4 space-y-3">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                              <Printer size={13} className="text-[#3568FD]" />
                              Contadores do Ciclo ({periodLabel}) — Edite se precisar lançar leitura manual
                            </span>
                            <span className="font-mono text-slate-500">
                              Excedente P&B: R$ {row.surplusRateMono.toFixed(4).replace('.', ',')}/pág
                            </span>
                          </div>

                          {row.printers.length === 0 ? (
                            <p className="text-xs text-slate-500">
                              Nenhuma impressora vinculada ao contrato. O fechamento considerará apenas a mensalidade fixa de{' '}
                              <strong>{formatBRL(row.baseMonthly)}</strong>.
                            </p>
                          ) : (
                            <div className="overflow-x-auto">
                              <table className="w-full text-left text-xs">
                                <thead className="text-[10px] font-extrabold uppercase text-slate-400 border-b border-slate-200">
                                  <tr>
                                    <th className="py-2 pr-3">Impressora / Série</th>
                                    <th className="py-2 px-2 text-right">Leitura Anterior</th>
                                    <th className="py-2 px-2 text-right">Leitura Atual</th>
                                    <th className="py-2 px-2 text-right">Produção P&B</th>
                                    <th className="py-2 pl-2 text-right">Status</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-200/60">
                                  {row.printers.map(({ printer, draft, monoDiff }) => (
                                    <tr key={printer.key}>
                                      <td className="py-2.5 pr-3">
                                        <div className="font-bold text-[#160D33]">{printer.model}</div>
                                        <div className="font-mono text-[10px] text-slate-500">
                                          S/N: {printer.serialNumber}
                                        </div>
                                      </td>
                                      <td className="py-2.5 px-2 text-right">
                                        <input
                                          type="number"
                                          min={0}
                                          value={draft.prevMono}
                                          onChange={(e) =>
                                            updateReadingDraft(ct, printer, {
                                              prevMono: Math.max(0, Number(e.target.value) || 0),
                                            })
                                          }
                                          className="w-28 text-right font-mono rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-bold text-slate-800 focus:border-[#3568FD] focus:outline-none"
                                        />
                                      </td>
                                      <td className="py-2.5 px-2 text-right">
                                        <input
                                          type="number"
                                          min={0}
                                          value={draft.currMono}
                                          onChange={(e) =>
                                            updateReadingDraft(ct, printer, {
                                              currMono: Math.max(0, Number(e.target.value) || 0),
                                            })
                                          }
                                          className="w-28 text-right font-mono rounded-lg border border-indigo-300 bg-white px-2.5 py-1 text-xs font-black text-[#160D33] focus:border-[#3568FD] focus:outline-none"
                                        />
                                      </td>
                                      <td className="py-2.5 px-2 text-right font-mono font-extrabold text-[#3568FD]">
                                        {monoDiff.toLocaleString('pt-BR')} págs
                                      </td>
                                      <td className="py-2.5 pl-2 text-right">
                                        <span
                                          className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                            printer.isOnline
                                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                              : 'bg-amber-50 text-amber-800 border border-amber-200'
                                          }`}
                                        >
                                          {printer.isOnline ? 'PrintWayy SNMP' : 'Offline / Manual'}
                                        </span>
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )
              })
            )}
          </div>
        </div>
      )}

      {/* SUB-ABA 2: FATURAS GERADAS / HISTÓRICO DO MÊS */}
      {subTab === 'faturas' && (
        <div className="rounded-3xl bg-white border border-slate-200/80 shadow-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-extrabold uppercase text-slate-500">
                <tr>
                  <th className="py-3.5 px-4">Situação</th>
                  <th className="py-3.5 px-4">Fatura / Período</th>
                  <th className="py-3.5 px-4">Cliente</th>
                  <th className="py-3.5 px-4">Contrato</th>
                  <th className="py-3.5 px-4 text-right">Págs.</th>
                  <th className="py-3.5 px-4 text-right">Valor</th>
                  <th className="py-3.5 px-4 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {monthInvoices.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-slate-400">
                      Nenhuma fatura gerada para {periodLabel}. Use a aba "Apuração de Contratos" para fechar o mês.
                    </td>
                  </tr>
                ) : (
                  monthInvoices.map((inv) => (
                    <tr key={inv.id} className="hover:bg-indigo-50/25 transition-colors">
                      <td className="py-3 px-4">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                            inv.status === 'pago'
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : inv.status === 'vencido'
                                ? 'bg-rose-50 text-rose-700 border border-rose-200'
                                : 'bg-amber-50 text-amber-800 border border-amber-200'
                          }`}
                        >
                          {inv.status === 'pago' ? `Pago${inv.paidAt ? ` (${inv.paidAt})` : ''}` : 'Em Aberto'}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-600">
                        <div className="font-bold text-[#160D33]">{inv.invoiceNumber}</div>
                        <div className="text-[10px] text-slate-400">Venc.: {inv.dueDate}</div>
                      </td>
                      <td className="py-3 px-4 font-extrabold text-[#160D33]">{inv.companyName}</td>
                      <td className="py-3 px-4 font-semibold text-[#3568FD]">{inv.contractName || '—'}</td>
                      <td className="py-3 px-4 text-right font-mono text-slate-600">
                        {((inv.pagesMono ?? 0) + (inv.pagesColor ?? 0)).toLocaleString('pt-BR')}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-black text-[#160D33]">
                        {formatBRL(inv.value)}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {onOpenInvoice2aVia && (
                            <button
                              type="button"
                              onClick={() => onOpenInvoice2aVia(inv)}
                              className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                            >
                              <FileSpreadsheet size={12} /> 2ª Via
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleToggleInvoicePaid(inv)}
                            className={`px-2.5 py-1.5 rounded-lg font-bold text-[11px] cursor-pointer ${
                              inv.status === 'pago'
                                ? 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                                : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                            }`}
                          >
                            {inv.status === 'pago' ? 'Reabrir' : 'Confirmar Pago'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}
