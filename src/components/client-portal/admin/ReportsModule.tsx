import { useState, useMemo, useEffect } from 'react'
import {
  BarChart3,
  Download,
  FileText,
  Calendar,
  Printer,
  TrendingUp,
  AlertTriangle,
} from 'lucide-react'
import type {
  ClientCompany,
  ClientContract,
  ClientEquipment,
  FinancialExpense,
  InventoryItem,
  InventoryMovement,
} from '../../../types/clientPortal'
import {
  getCloudExpenses,
  getLocalExpenses,
  getCloudInventory,
  getLocalInventory,
} from '../../../services/databaseService'
import { openPrintAsPDF } from '../../../utils/contractDocumentGenerator'

interface ReportsModuleProps {
  companies: ClientCompany[]
  contracts: ClientContract[]
  equipments: ClientEquipment[]
  onOpenContractEditor?: (contractId: string) => void
  onShowToast: (msg: string) => void
}

function formatBRL(v: number) {
  return `R$ ${(Number(v) || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

function daysUntilDate(raw?: string | null): number | null {
  if (!raw) return null
  let target: Date | null = null
  if (/^\d{4}-\d{2}-\d{2}/.test(raw)) {
    const [y, m, d] = raw.slice(0, 10).split('-').map(Number)
    target = new Date(y, m - 1, d)
  } else if (/^\d{4}-\d{2}$/.test(raw)) {
    const [y, m] = raw.split('-').map(Number)
    target = new Date(y, m, 0)
  }
  if (!target || Number.isNaN(target.getTime())) return null
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  return Math.ceil((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24))
}

export function ReportsModule({
  companies,
  contracts,
  equipments,
  onOpenContractEditor,
  onShowToast,
}: ReportsModuleProps) {
  const [reportTab, setReportTab] = useState<'rentabilidade' | 'vencimentos' | 'consumo'>('rentabilidade')
  const [expWindowDays, setExpWindowDays] = useState<30 | 60 | 90 | 365>(90)
  const [expenses, setExpenses] = useState<FinancialExpense[]>(() => getLocalExpenses())
  const [invItems, setInvItems] = useState<InventoryItem[]>(() => getLocalInventory().items)
  const [invMovs, setInvMovs] = useState<InventoryMovement[]>(() => getLocalInventory().movements)

  useEffect(() => {
    let active = true
    Promise.all([getCloudExpenses(), getCloudInventory()]).then(([expRes, invRes]) => {
      if (!active) return
      if (expRes.ok) setExpenses(expRes.data)
      if (invRes.ok) {
        setInvItems(invRes.items)
        setInvMovs(invRes.movements)
      }
    })
    return () => {
      active = false
    }
  }, [])

  // 1. RENTABILIDADE POR CLIENTE (Receita mensal contratada vs custos lançados para o cliente)
  const profitabilityRows = useMemo(() => {
    const itemCostMap = new Map(invItems.map((i) => [i.id, i.unitCost]))

    return companies
      .filter((c) => c.status !== 'inactive')
      .map((comp) => {
        const compContracts = contracts.filter((ct) => ct.customerId === comp.id && ct.status !== 'encerrado')
        const monthlyRevenue = compContracts.reduce((acc, ct) => acc + (Number(ct.monthlyValue) || 0), 0)
        const compEqs = equipments.filter((e) => e.companyId === comp.id)

        const directExpenses = expenses
          .filter((e) => e.companyId === comp.id)
          .reduce((acc, e) => acc + (Number(e.value) || 0), 0)

        const stockDispatchCost = invMovs
          .filter((m) => m.type === 'saida' && m.companyId === comp.id)
          .reduce((acc, m) => acc + m.quantity * (itemCostMap.get(m.itemId) || 0), 0)

        const totalTrackedCosts = Math.round((directExpenses + stockDispatchCost) * 100) / 100
        const netResult = Math.round((monthlyRevenue - totalTrackedCosts) * 100) / 100
        const marginPct = monthlyRevenue > 0 ? Math.round((netResult / monthlyRevenue) * 100) : 0

        return {
          company: comp,
          contractsCount: compContracts.length,
          printersCount: compEqs.length,
          monthlyRevenue,
          totalTrackedCosts,
          netResult,
          marginPct,
        }
      })
      .filter((r) => r.monthlyRevenue > 0 || r.printersCount > 0)
      .sort((a, b) => b.monthlyRevenue - a.monthlyRevenue)
  }, [companies, contracts, equipments, expenses, invItems, invMovs])

  // 2. CONTRATOS A VENCER / REAJUSTAR
  const expiringRows = useMemo(() => {
    return contracts
      .filter((ct) => ct.status !== 'encerrado')
      .map((ct) => {
        const daysLeft = daysUntilDate(ct.endDate || ct.endMonth)
        return { contract: ct, daysLeft }
      })
      .filter((r) => r.daysLeft !== null && r.daysLeft <= expWindowDays)
      .sort((a, b) => (a.daysLeft ?? 9999) - (b.daysLeft ?? 9999))
  }, [contracts, expWindowDays])

  // 3. RANKING DE CONSUMO DE PÁGINAS POR EQUIPAMENTO
  const usageRankingRows = useMemo(() => {
    return equipments
      .filter((e) => Boolean(e.companyId))
      .map((eq) => ({
        eq,
        totalPages: (Number(eq.currentCounterMono) || 0) + (Number(eq.currentCounterColor) || 0),
      }))
      .sort((a, b) => b.totalPages - a.totalPages)
  }, [equipments])

  const totalMonthlyRecurring = profitabilityRows.reduce((acc, r) => acc + r.monthlyRevenue, 0)
  const totalPagesFleet = usageRankingRows.reduce((acc, r) => acc + r.totalPages, 0)

  const handleExportCSV = () => {
    let csv = ''
    let filename = 'relatorio-rotta.csv'

    if (reportTab === 'rentabilidade') {
      filename = 'Relatorio_Rentabilidade_Clientes_Rotta.csv'
      csv = [
        ['Cliente', 'CNPJ', 'Contratos', 'Impressoras', 'Receita_Mensal', 'Custos_Vinculados', 'Resultado_Liquido', 'Margem_%'].join(';'),
        ...profitabilityRows.map((r) =>
          [
            `"${r.company.name.replace(/"/g, '""')}"`,
            `"${r.company.cnpj || ''}"`,
            r.contractsCount,
            r.printersCount,
            r.monthlyRevenue.toFixed(2).replace('.', ','),
            r.totalTrackedCosts.toFixed(2).replace('.', ','),
            r.netResult.toFixed(2).replace('.', ','),
            `${r.marginPct}%`,
          ].join(';')
        ),
      ].join('\n')
    } else if (reportTab === 'vencimentos') {
      filename = `Relatorio_Vencimentos_${expWindowDays}d_Rotta.csv`
      csv = [
        ['Cliente', 'Contrato', 'Mensalidade', 'Termino', 'Dias_Restantes', 'Indice_Reajuste'].join(';'),
        ...expiringRows.map((r) =>
          [
            `"${r.contract.customerName.replace(/"/g, '""')}"`,
            `"${r.contract.contractNumber || r.contract.identification}"`,
            r.contract.monthlyValue.toFixed(2).replace('.', ','),
            r.contract.endDate || r.contract.endMonth || '',
            r.daysLeft ?? '',
            r.contract.adjustmentIndex || 'IGPM-FGV',
          ].join(';')
        ),
      ].join('\n')
    } else {
      filename = 'Relatorio_Ranking_Consumo_Paginas_Rotta.csv'
      csv = [
        ['Posicao', 'Cliente', 'Equipamento', 'Serie', 'Contador_PB', 'Contador_Cor', 'Total_Paginas'].join(';'),
        ...usageRankingRows.map((r, idx) =>
          [
            idx + 1,
            `"${(r.eq.companyName || '').replace(/"/g, '""')}"`,
            `"${r.eq.brand} ${r.eq.model}"`,
            r.eq.serialNumber || '',
            r.eq.currentCounterMono || 0,
            r.eq.currentCounterColor || 0,
            r.totalPages,
          ].join(';')
        ),
      ].join('\n')
    }

    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
    onShowToast(`Planilha ${filename} exportada!`)
  }

  const handlePrintReportPdf = () => {
    const title =
      reportTab === 'rentabilidade'
        ? 'Relatório de Rentabilidade por Cliente'
        : reportTab === 'vencimentos'
          ? `Contratos a Vencer / Reajustar (${expWindowDays} dias)`
          : 'Ranking de Consumo de Páginas do Parque'

    const bodyHtml =
      reportTab === 'rentabilidade'
        ? `<table><thead><tr><th>Cliente</th><th class="r">Máq.</th><th class="r">Receita/Mês</th><th class="r">Custos</th><th class="r">Margem</th></tr></thead><tbody>${profitabilityRows
            .map(
              (r) =>
                `<tr><td>${r.company.name}</td><td class="r">${r.printersCount}</td><td class="r">${formatBRL(r.monthlyRevenue)}</td><td class="r">${formatBRL(r.totalTrackedCosts)}</td><td class="r"><strong>${r.marginPct}%</strong></td></tr>`
            )
            .join('')}</tbody></table>`
        : reportTab === 'vencimentos'
          ? `<table><thead><tr><th>Cliente</th><th>Contrato</th><th>Término</th><th class="r">Dias</th><th class="r">Mensalidade</th></tr></thead><tbody>${expiringRows
              .map(
                (r) =>
                  `<tr><td>${r.contract.customerName}</td><td>${r.contract.contractNumber || r.contract.identification}</td><td>${r.contract.endDate || r.contract.endMonth || '—'}</td><td class="r">${r.daysLeft}d</td><td class="r">${formatBRL(r.contract.monthlyValue)}</td></tr>`
              )
              .join('')}</tbody></table>`
          : `<table><thead><tr><th>#</th><th>Cliente</th><th>Equipamento</th><th>Série</th><th class="r">Total Págs</th></tr></thead><tbody>${usageRankingRows
              .map(
                (r, idx) =>
                  `<tr><td>${idx + 1}</td><td>${r.eq.companyName || '—'}</td><td>${r.eq.brand} ${r.eq.model}</td><td>${r.eq.serialNumber || '—'}</td><td class="r"><strong>${r.totalPages.toLocaleString('pt-BR')}</strong></td></tr>`
              )
              .join('')}</tbody></table>`

    const html = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"/><title>${title}</title><style>@page{size:A4;margin:14mm;}body{font-family:Arial,sans-serif;color:#0f172a;font-size:11px;}h1{color:#160D33;margin:0 0 4px;}p{color:#64748b;margin:0 0 16px;}table{width:100%;border-collapse:collapse;}th{background:#160D33;color:#fff;padding:8px;text-align:left;font-size:10px;text-transform:uppercase;}td{padding:7px 8px;border-bottom:1px solid #e2e8f0;}.r{text-align:right;}</style></head><body><h1>ROTTA TECNOLOGIA — ${title}</h1><p>CNPJ 26.601.571/0001-75 • Gerado em ${new Date().toLocaleString('pt-BR')}</p>${bodyHtml}</body></html>`
    openPrintAsPDF(html)
  }

  return (
    <div className="space-y-5">
      {/* KPIs Gerenciais */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-3xl bg-white border border-slate-200/80 shadow-card p-5 relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#3568FD] to-[#2CE3FD]" />
          <span className="text-[11px] font-bold uppercase text-slate-400">Receita Recorrente Ativa</span>
          <div className="text-2xl font-black font-mono text-[#160D33] mt-1">{formatBRL(totalMonthlyRecurring)}</div>
          <span className="text-[11px] text-slate-500">{profitabilityRows.length} clientes ativos em carteira</span>
        </div>

        <div className="rounded-3xl bg-white border border-slate-200/80 shadow-card p-5 relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-amber-400" />
          <span className="text-[11px] font-bold uppercase text-slate-400">Vencendo em até {expWindowDays} dias</span>
          <div className="text-2xl font-black font-mono text-amber-600 mt-1">{expiringRows.length}</div>
          <span className="text-[11px] text-slate-500">Contratos para renovar ou reajustar</span>
        </div>

        <div className="rounded-3xl bg-white border border-slate-200/80 shadow-card p-5 relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-emerald-500" />
          <span className="text-[11px] font-bold uppercase text-slate-400">Contadores Acumulados</span>
          <div className="text-2xl font-black font-mono text-emerald-700 mt-1">
            {totalPagesFleet.toLocaleString('pt-BR')}
          </div>
          <span className="text-[11px] text-slate-500">Páginas no parque monitorado</span>
        </div>
      </div>

      {/* Sub-abas + Exportações */}
      <div className="rounded-3xl bg-white p-4 border border-slate-200/80 shadow-card flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl self-start flex-wrap">
          <button
            type="button"
            onClick={() => setReportTab('rentabilidade')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
              reportTab === 'rentabilidade' ? 'bg-white text-[#160D33] shadow-2xs' : 'text-slate-500'
            }`}
          >
            <TrendingUp size={13} className="text-emerald-600" />
            Rentabilidade por Cliente
          </button>
          <button
            type="button"
            onClick={() => setReportTab('vencimentos')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
              reportTab === 'vencimentos' ? 'bg-white text-[#160D33] shadow-2xs' : 'text-slate-500'
            }`}
          >
            <Calendar size={13} className="text-amber-600" />
            Vencimentos & Reajustes ({expiringRows.length})
          </button>
          <button
            type="button"
            onClick={() => setReportTab('consumo')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
              reportTab === 'consumo' ? 'bg-white text-[#160D33] shadow-2xs' : 'text-slate-500'
            }`}
          >
            <Printer size={13} className="text-[#3568FD]" />
            Ranking de Consumo
          </button>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {reportTab === 'vencimentos' && (
            <div className="flex items-center gap-1">
              {([30, 60, 90, 365] as const).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setExpWindowDays(d)}
                  className={`px-2.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                    expWindowDays === d ? 'bg-[#160D33] text-white' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {d === 365 ? '12 meses' : `${d}d`}
                </button>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={handlePrintReportPdf}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold cursor-pointer"
          >
            <FileText size={13} className="text-rose-600" /> Imprimir PDF
          </button>
          <button
            type="button"
            onClick={handleExportCSV}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
          >
            <Download size={13} /> Exportar CSV
          </button>
        </div>
      </div>

      {/* TAB 1: RENTABILIDADE POR CLIENTE */}
      {reportTab === 'rentabilidade' && (
        <div className="rounded-3xl bg-white border border-slate-200/80 shadow-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-extrabold uppercase text-slate-500">
                <tr>
                  <th className="py-3.5 px-4">Cliente</th>
                  <th className="py-3.5 px-4 text-center">Contratos</th>
                  <th className="py-3.5 px-4 text-center">Máquinas</th>
                  <th className="py-3.5 px-4 text-right">Receita Mensal</th>
                  <th className="py-3.5 px-4 text-right">Custos Vinculados</th>
                  <th className="py-3.5 px-4 text-right">Resultado</th>
                  <th className="py-3.5 px-4 text-right">Margem</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {profitabilityRows.map((r) => (
                  <tr key={r.company.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <div className="font-extrabold text-[#160D33]">{r.company.name}</div>
                      {r.company.cnpj && <div className="font-mono text-[10px] text-slate-400">{r.company.cnpj}</div>}
                    </td>
                    <td className="py-3 px-4 text-center font-mono font-bold">{r.contractsCount}</td>
                    <td className="py-3 px-4 text-center font-mono font-bold">{r.printersCount}</td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-[#160D33]">
                      {formatBRL(r.monthlyRevenue)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-rose-600">
                      {r.totalTrackedCosts > 0 ? `− ${formatBRL(r.totalTrackedCosts)}` : 'R$ 0,00'}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-black text-emerald-700">
                      {formatBRL(r.netResult)}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                          r.marginPct >= 70
                            ? 'bg-emerald-50 text-emerald-700'
                            : r.marginPct >= 40
                              ? 'bg-blue-50 text-[#3568FD]'
                              : 'bg-amber-50 text-amber-800'
                        }`}
                      >
                        {r.marginPct}%
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: CONTRATOS A VENCER & REAJUSTES */}
      {reportTab === 'vencimentos' && (
        <div className="rounded-3xl bg-white border border-slate-200/80 shadow-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-extrabold uppercase text-slate-500">
                <tr>
                  <th className="py-3.5 px-4">Cliente / Contrato</th>
                  <th className="py-3.5 px-4">Término</th>
                  <th className="py-3.5 px-4">Prazo Restante</th>
                  <th className="py-3.5 px-4">Reajuste</th>
                  <th className="py-3.5 px-4 text-right">Mensalidade</th>
                  <th className="py-3.5 px-4 text-right">Ação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {expiringRows.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-slate-400">
                      Nenhum contrato vencendo nos próximos {expWindowDays} dias.
                    </td>
                  </tr>
                ) : (
                  expiringRows.map(({ contract: ct, daysLeft }) => {
                    const isExpired = (daysLeft ?? 0) < 0
                    return (
                      <tr key={ct.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4">
                          <div className="font-extrabold text-[#160D33]">{ct.customerName}</div>
                          <div className="font-mono text-[10px] text-[#3568FD]">
                            {ct.contractNumber || ct.identification}
                          </div>
                        </td>
                        <td className="py-3 px-4 font-mono text-slate-700">{ct.endDate || ct.endMonth || '—'}</td>
                        <td className="py-3 px-4">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                              isExpired
                                ? 'bg-rose-50 text-rose-700 border border-rose-200'
                                : (daysLeft ?? 99) <= 30
                                  ? 'bg-amber-50 text-amber-800 border border-amber-200'
                                  : 'bg-blue-50 text-[#3568FD] border border-blue-200'
                            }`}
                          >
                            {isExpired && <AlertTriangle size={10} />}
                            {isExpired ? `Vencido há ${Math.abs(daysLeft || 0)}d` : `Faltam ${daysLeft} dias`}
                          </span>
                        </td>
                        <td className="py-3 px-4 font-semibold text-slate-600">
                          {ct.adjustmentIndex || 'IGPM-FGV'}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-black text-[#160D33]">
                          {formatBRL(ct.monthlyValue)}
                        </td>
                        <td className="py-3 px-4 text-right">
                          {onOpenContractEditor && (
                            <button
                              type="button"
                              onClick={() => onOpenContractEditor(ct.id)}
                              className="px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-[#25174E] font-bold text-[11px] cursor-pointer"
                            >
                              Gerenciar / Renovar
                            </button>
                          )}
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: RANKING DE CONSUMO DE PÁGINAS */}
      {reportTab === 'consumo' && (
        <div className="rounded-3xl bg-white border border-slate-200/80 shadow-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-extrabold uppercase text-slate-500">
                <tr>
                  <th className="py-3.5 px-4 w-12">#</th>
                  <th className="py-3.5 px-4">Cliente</th>
                  <th className="py-3.5 px-4">Equipamento</th>
                  <th className="py-3.5 px-4">Série</th>
                  <th className="py-3.5 px-4 text-right">P&B</th>
                  <th className="py-3.5 px-4 text-right">Cor</th>
                  <th className="py-3.5 px-4 text-right">Total Acumulado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {usageRankingRows.map((row, idx) => (
                  <tr key={row.eq.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono font-black text-slate-400">
                      <span className="inline-flex items-center gap-1">
                        <BarChart3 size={12} className={idx < 3 ? 'text-[#3568FD]' : 'text-slate-300'} />
                        {idx + 1}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-extrabold text-[#160D33]">{row.eq.companyName}</td>
                    <td className="py-3 px-4 font-semibold text-slate-700">
                      {row.eq.brand} {row.eq.model}
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-500">{row.eq.serialNumber || '—'}</td>
                    <td className="py-3 px-4 text-right font-mono text-slate-700">
                      {(row.eq.currentCounterMono || 0).toLocaleString('pt-BR')}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-slate-500">
                      {(row.eq.currentCounterColor || 0).toLocaleString('pt-BR')}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-black text-[#160D33]">
                      {row.totalPages.toLocaleString('pt-BR')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}
