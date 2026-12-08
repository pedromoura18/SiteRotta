import { useMemo } from 'react'
import { BarChart3, PieChart, Trophy } from 'lucide-react'
import type { ClientCompany, ClientEquipment, ClientInvoice } from '../../../types/clientPortal'

function formatBRL(value: number): string {
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

function formatCompactBRL(value: number): string {
  if (value >= 1000) {
    return `R$ ${(value / 1000).toFixed(1).replace('.', ',')}k`
  }
  return `R$ ${Math.round(value)}`
}

const MONTH_LABELS = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez']

interface MonthlyRevenueChartProps {
  invoices: ClientInvoice[]
  onSelectMonth?: (year: number, month: number) => void
}

export function MonthlyRevenueChart({ invoices, onSelectMonth }: MonthlyRevenueChartProps) {
  const series = useMemo(() => {
    const byMonth = new Map<string, { total: number; count: number; pages: number }>()
    for (const inv of invoices) {
      if (!inv.monthKey || !/^\d{4}-\d{2}$/.test(inv.monthKey)) continue
      const cur = byMonth.get(inv.monthKey) || { total: 0, count: 0, pages: 0 }
      cur.total += Number(inv.value) || 0
      cur.count += 1
      cur.pages += (Number(inv.pagesMono) || 0) + (Number(inv.pagesColor) || 0)
      byMonth.set(inv.monthKey, cur)
    }

    return Array.from(byMonth.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-6)
      .map(([key, val]) => {
        const [y, m] = key.split('-').map(Number)
        return {
          key,
          year: y,
          month: m,
          label: `${MONTH_LABELS[m - 1] || m}/${String(y).slice(2)}`,
          total: Math.round(val.total * 100) / 100,
          count: val.count,
          pages: val.pages,
        }
      })
  }, [invoices])

  const maxVal = useMemo(() => Math.max(...series.map((s) => s.total), 1), [series])

  return (
    <div className="rounded-3xl bg-white border border-slate-200/80 shadow-card p-6 flex flex-col justify-between">
      <div className="flex items-start justify-between gap-2 mb-6">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-blue-50 text-[#3568FD] flex items-center justify-center">
            <BarChart3 size={18} />
          </div>
          <div>
            <h3 className="text-sm font-extrabold text-[#160D33]">Evolução de Fechamentos</h3>
            <p className="text-[11px] text-slate-500">Últimos meses reais • clique para abrir</p>
          </div>
        </div>
        <span className="text-[10px] font-bold uppercase tracking-wider text-[#3568FD] bg-blue-50 border border-blue-100 px-2.5 py-1 rounded-full">
          PrintWayy
        </span>
      </div>

      {series.length === 0 ? (
        <div className="py-12 text-center text-xs text-slate-400">
          Sincronize o PrintWayy para visualizar a evolução mensal real.
        </div>
      ) : (
        <div className="grid grid-cols-6 gap-2 sm:gap-3 items-end h-44 pt-6">
          {series.map((item, idx) => {
            const heightPct = Math.max(12, Math.round((item.total / maxVal) * 100))
            const isLatest = idx === series.length - 1
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => onSelectMonth?.(item.year, item.month)}
                className="group flex flex-col items-center justify-end h-full gap-1.5 cursor-pointer focus:outline-none"
                title={`${item.label}: ${formatBRL(item.total)} (${item.count} contratos)`}
              >
                <span className="text-[10px] font-mono font-bold text-slate-600 group-hover:text-[#3568FD] transition-colors">
                  {formatCompactBRL(item.total)}
                </span>
                <div className="w-full max-w-[42px] flex-1 flex items-end">
                  <div
                    className={`w-full rounded-t-xl transition-all duration-300 ${
                      isLatest
                        ? 'bg-gradient-to-t from-[#25174E] via-[#3568FD] to-[#2CE3FD] shadow-md'
                        : 'bg-gradient-to-t from-indigo-100 to-blue-200 group-hover:from-[#25174E] group-hover:to-[#3568FD]'
                    }`}
                    style={{ height: `${heightPct}%` }}
                  />
                </div>
                <span
                  className={`text-[11px] font-bold ${
                    isLatest ? 'text-[#25174E]' : 'text-slate-500'
                  }`}
                >
                  {item.label}
                </span>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

interface FleetHealthDonutProps {
  equipments: ClientEquipment[]
  onSelectFilter?: (filter: 'online' | 'offline' | 'estoque') => void
}

export function FleetHealthDonut({ equipments, onSelectFilter }: FleetHealthDonutProps) {
  const total = equipments.length
  const online = equipments.filter((e) => e.printwayyStatus === 'online').length
  const offline = equipments.filter((e) => e.printwayyStatus === 'offline').length
  const manual = equipments.filter((e) => e.printwayyStatus === 'countManual').length
  const stock = equipments.filter((e) => e.printwayyStatus === 'inDealer' || !e.companyId).length

  const brands = useMemo(() => {
    const counts = new Map<string, number>()
    for (const eq of equipments) {
      const b = (eq.brand || 'Outros').trim()
      counts.set(b, (counts.get(b) || 0) + 1)
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
  }, [equipments])

  const radius = 42
  const circumference = 2 * Math.PI * radius
  const safeTotal = total || 1
  const onlineLen = (online / safeTotal) * circumference
  const offlineLen = (offline / safeTotal) * circumference
  const stockLen = ((stock + manual) / safeTotal) * circumference
  const occupancyPct = total > 0 ? Math.round(((total - stock) / total) * 100) : 0

  return (
    <div className="rounded-3xl bg-white border border-slate-200/80 shadow-card p-6 flex flex-col justify-between space-y-5">
      <div className="flex items-center gap-2.5">
        <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
          <PieChart size={18} />
        </div>
        <div>
          <h3 className="text-sm font-extrabold text-[#160D33]">Saúde & Ocupação do Parque</h3>
          <p className="text-[11px] text-slate-500">Monitoramento SNMP em tempo real</p>
        </div>
      </div>

      <div className="flex items-center gap-5">
        <div className="relative w-28 h-28 shrink-0">
          <svg viewBox="0 0 110 110" className="w-full h-full -rotate-90">
            <circle cx="55" cy="55" r={radius} fill="none" stroke="#eef2ff" strokeWidth="12" />
            {total > 0 && (
              <>
                <circle
                  cx="55"
                  cy="55"
                  r={radius}
                  fill="none"
                  stroke="#10b981"
                  strokeWidth="12"
                  strokeLinecap="round"
                  strokeDasharray={`${onlineLen} ${circumference}`}
                  strokeDashoffset={0}
                />
                <circle
                  cx="55"
                  cy="55"
                  r={radius}
                  fill="none"
                  stroke="#f43f5e"
                  strokeWidth="12"
                  strokeDasharray={`${offlineLen} ${circumference}`}
                  strokeDashoffset={-onlineLen}
                />
                <circle
                  cx="55"
                  cy="55"
                  r={radius}
                  fill="none"
                  stroke="#6366f1"
                  strokeWidth="12"
                  strokeDasharray={`${stockLen} ${circumference}`}
                  strokeDashoffset={-(onlineLen + offlineLen)}
                />
              </>
            )}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="text-xl font-black text-[#160D33] leading-none">{occupancyPct}%</span>
            <span className="text-[10px] font-bold text-slate-400 mt-0.5">locado</span>
          </div>
        </div>

        <div className="flex-1 space-y-2 text-xs">
          <button
            type="button"
            onClick={() => onSelectFilter?.('online')}
            className="w-full flex items-center justify-between hover:bg-emerald-50/70 px-2.5 py-1.5 rounded-xl transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-2 text-slate-700 font-semibold">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
              Online
            </span>
            <span className="font-mono font-extrabold text-emerald-700">{online}</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectFilter?.('offline')}
            className="w-full flex items-center justify-between hover:bg-rose-50/70 px-2.5 py-1.5 rounded-xl transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-2 text-slate-700 font-semibold">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
              Offline
            </span>
            <span className="font-mono font-extrabold text-rose-600">{offline}</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectFilter?.('estoque')}
            className="w-full flex items-center justify-between hover:bg-indigo-50/70 px-2.5 py-1.5 rounded-xl transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-2 text-slate-700 font-semibold">
              <span className="w-2.5 h-2.5 rounded-full bg-indigo-500" />
              Estoque
            </span>
            <span className="font-mono font-extrabold text-indigo-700">{stock}</span>
          </button>
        </div>
      </div>

      {brands.length > 0 && (
        <div className="pt-3 border-t border-slate-100 flex items-center flex-wrap gap-1.5">
          {brands.map(([brand, count]) => (
            <span
              key={brand}
              className="text-[11px] font-semibold text-indigo-900 bg-indigo-50/80 border border-indigo-100 px-2.5 py-0.5 rounded-lg"
            >
              {brand}: <strong>{count}</strong>
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

interface TopClientsRevenueProps {
  companies: ClientCompany[]
  onSelectCompany?: (company: ClientCompany) => void
}

export function TopClientsRevenue({ companies, onSelectCompany }: TopClientsRevenueProps) {
  const topClients = useMemo(() => {
    return companies
      .filter((c) => c.monthlyContractValue > 0)
      .slice()
      .sort((a, b) => b.monthlyContractValue - a.monthlyContractValue)
      .slice(0, 6)
  }, [companies])

  const maxVal = topClients[0]?.monthlyContractValue || 1

  return (
    <div className="rounded-3xl bg-white border border-slate-200/80 shadow-card p-6 flex flex-col justify-between space-y-4">
      <div className="flex items-center gap-2.5">
        <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
          <Trophy size={18} />
        </div>
        <div>
          <h3 className="text-sm font-extrabold text-[#160D33]">Maiores Contratos Ativos</h3>
          <p className="text-[11px] text-slate-500">Ranking real por mensalidade</p>
        </div>
      </div>

      {topClients.length === 0 ? (
        <div className="py-10 text-center text-xs text-slate-400">
          Nenhum contrato com valor mensal carregado.
        </div>
      ) : (
        <div className="space-y-3">
          {topClients.map((comp, idx) => {
            const pct = Math.max(10, Math.round((comp.monthlyContractValue / maxVal) * 100))
            return (
              <button
                key={comp.id}
                type="button"
                onClick={() => onSelectCompany?.(comp)}
                className="w-full text-left group space-y-1 cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-slate-800 group-hover:text-[#3568FD] truncate flex items-center gap-1.5">
                    <span className="text-[10px] font-mono text-slate-400">#{idx + 1}</span>
                    <span className="truncate">{comp.tradeName}</span>
                  </span>
                  <span className="font-mono font-black text-[#160D33] shrink-0">
                    {formatBRL(comp.monthlyContractValue)}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#25174E] via-[#3568FD] to-[#2CE3FD] transition-all"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
