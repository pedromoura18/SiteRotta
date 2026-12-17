import { useState, useMemo } from 'react'
import { ArrowUpRight, Printer } from 'lucide-react'
import type { ClientEquipment } from '../../../types/clientPortal'

type MachineBucket = 'online' | 'attention' | 'offline'

interface FleetLiveGridProps {
  equipments: ClientEquipment[]
  activeCustomersCount: number
  activeContractsCount: number
  projectedMonthlyRevenue: number
  currentMonthLabel: string
  closedInvoicesCount: number
  totalMonthInvoicesCount: number
  onSelectPrinter: (eq: ClientEquipment) => void
  onOpenFechamentos: () => void
}

function classifyEquipment(eq: ClientEquipment): {
  bucket: MachineBucket
  label: string
  detail: string
} {
  if (eq.printwayyStatus === 'offline') {
    return { bucket: 'offline', label: 'Offline', detail: 'Sem comunicação' }
  }
  const isStock = eq.printwayyStatus === 'inDealer' || !eq.companyId
  if (isStock) {
    return { bucket: 'attention', label: 'Em atenção', detail: 'Estoque Rotta (disponível)' }
  }
  if (eq.hasSupplyReading && eq.tonerBlack >= 0 && eq.tonerBlack <= 20) {
    return { bucket: 'attention', label: 'Em atenção', detail: `Toner baixo (${eq.tonerBlack}%)` }
  }
  if (eq.printwayyStatus === 'countManual') {
    return { bucket: 'attention', label: 'Em atenção', detail: 'Leitura manual' }
  }
  return { bucket: 'online', label: 'Online', detail: 'Operacional' }
}

function formatBRL(v: number): string {
  return (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

export function FleetLiveGrid({
  equipments,
  activeCustomersCount,
  activeContractsCount,
  projectedMonthlyRevenue,
  currentMonthLabel,
  closedInvoicesCount,
  totalMonthInvoicesCount,
  onSelectPrinter,
  onOpenFechamentos,
}: FleetLiveGridProps) {
  const [hoveredId, setHoveredId] = useState<string | null>(null)
  const [filterBucket, setFilterBucket] = useState<MachineBucket | null>(null)

  const classified = useMemo(
    () =>
      equipments.map((eq) => ({
        eq,
        meta: classifyEquipment(eq),
      })),
    [equipments]
  )

  const counts = useMemo(() => {
    let online = 0
    let attention = 0
    let offline = 0
    for (const item of classified) {
      if (item.meta.bucket === 'online') online++
      else if (item.meta.bucket === 'attention') attention++
      else offline++
    }
    return { online, attention, offline }
  }, [classified])

  const activePreview = useMemo(() => {
    if (hoveredId) {
      const found = classified.find((c) => c.eq.id === hoveredId)
      if (found) return found
    }
    if (filterBucket) {
      const firstFiltered = classified.find((c) => c.meta.bucket === filterBucket)
      if (firstFiltered) return firstFiltered
    }
    // Prioriza mostrar a primeira máquina em atenção/offline ou a primeira da lista
    return (
      classified.find((c) => c.meta.bucket === 'offline') ||
      classified.find((c) => c.meta.bucket === 'attention') ||
      classified[0] ||
      null
    )
  }, [classified, hoveredId, filterBucket])

  const closedPct =
    totalMonthInvoicesCount > 0
      ? Math.round((closedInvoicesCount / totalMonthInvoicesCount) * 100)
      : 0
  const ringCircumference = 2 * Math.PI * 22
  const ringOffset = ringCircumference - (closedPct / 100) * ringCircumference

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
      {/* ── ESQUERDA: SEU PARQUE AGORA (MATRIZ INTERATIVA DE MÁQUINAS) ── */}
      <div className="lg:col-span-8 rounded-3xl bg-white border border-slate-200/80 shadow-card p-5 sm:p-6 flex flex-col justify-between gap-4">
        <div className="space-y-4">
          {/* Cabeçalho */}
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="text-base font-black text-[#160D33] leading-tight">Seu parque agora</h2>
              <p className="text-xs text-slate-400 mt-0.5 font-medium">
                {activeCustomersCount} clientes • {equipments.length} máquinas
              </p>
            </div>
            <span className="text-[11px] font-medium text-slate-400">
              Cada quadrado é uma impressora sua
            </span>
          </div>

          {/* Matriz de Quadrados Interativa */}
          {classified.length === 0 ? (
            <div className="rounded-2xl bg-slate-50 border border-dashed border-slate-200 p-8 text-center text-xs text-slate-400">
              Nenhuma impressora sincronizada ainda. Clique em atualizar PrintWayy para carregar seu parque.
            </div>
          ) : (
            <div className="flex flex-wrap gap-1.5 sm:gap-2 py-1">
              {classified.map(({ eq, meta }) => {
                const isHovered = activePreview?.eq.id === eq.id
                const isDimmed = filterBucket !== null && meta.bucket !== filterBucket

                const colorClass =
                  meta.bucket === 'offline'
                    ? 'bg-rose-500 hover:bg-rose-600'
                    : meta.bucket === 'attention'
                    ? 'bg-amber-400 hover:bg-amber-500'
                    : 'bg-[#1E293B] hover:bg-[#0F172A]'

                return (
                  <button
                    key={eq.id}
                    type="button"
                    onMouseEnter={() => setHoveredId(eq.id)}
                    onFocus={() => setHoveredId(eq.id)}
                    onClick={() => onSelectPrinter(eq)}
                    title={`${eq.brand} ${eq.model} • ${eq.companyName || 'Estoque Rotta'} (${meta.detail})`}
                    aria-label={`${eq.brand} ${eq.model} - ${meta.label}`}
                    className={`w-5 h-5 sm:w-[22px] sm:h-[22px] rounded-[5px] transition-all duration-150 cursor-pointer ${colorClass} ${
                      isHovered ? 'scale-125 ring-2 ring-[#3568FD] ring-offset-1 z-10 shadow-sm' : ''
                    } ${isDimmed ? 'opacity-20' : 'opacity-100'}`}
                  />
                )
              })}
            </div>
          )}

          {/* Barra Inspetora da Máquina em Foco */}
          {activePreview && (
            <div
              onClick={() => onSelectPrinter(activePreview.eq)}
              className="rounded-2xl bg-slate-50/90 hover:bg-indigo-50/40 border border-slate-200/80 px-4 py-3 flex flex-wrap items-center justify-between gap-3 cursor-pointer transition-colors group"
            >
              <div className="min-w-0">
                <div className="text-xs sm:text-sm font-black text-[#160D33] flex items-center gap-2 flex-wrap">
                  <span>
                    {activePreview.eq.model} • {activePreview.eq.brand}
                  </span>
                  {activePreview.eq.serialNumber && (
                    <span className="font-mono text-[10px] font-semibold text-slate-400">
                      S/N {activePreview.eq.serialNumber}
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1.5 flex-wrap">
                  <span className="font-medium text-slate-600">
                    {activePreview.eq.companyId
                      ? activePreview.eq.companyName
                      : 'Sem cliente vinculado (Estoque Rotta)'}
                  </span>
                  <span>•</span>
                  <span
                    className={`font-bold ${
                      activePreview.meta.bucket === 'offline'
                        ? 'text-rose-600'
                        : activePreview.meta.bucket === 'attention'
                        ? 'text-amber-600'
                        : 'text-emerald-600'
                    }`}
                  >
                    {activePreview.meta.detail}
                  </span>
                  {activePreview.eq.currentCounterMono > 0 && (
                    <>
                      <span>•</span>
                      <span className="font-mono text-slate-500">
                        {activePreview.eq.currentCounterMono.toLocaleString('pt-BR')} págs
                      </span>
                    </>
                  )}
                </div>
              </div>

              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#3568FD] group-hover:translate-x-0.5 transition-transform shrink-0">
                <Printer size={12} />
                <span>Abrir ficha</span>
                <ArrowUpRight size={12} />
              </span>
            </div>
          )}
        </div>

        {/* Legenda Interativa (clicar filtra/destaca o status na matriz) */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px]">
          <div className="flex flex-wrap items-center gap-3 sm:gap-4">
            <button
              type="button"
              onClick={() => setFilterBucket((b) => (b === 'online' ? null : 'online'))}
              className={`inline-flex items-center gap-1.5 font-semibold cursor-pointer px-2 py-1 rounded-lg transition-colors ${
                filterBucket === 'online' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <span className="w-2.5 h-2.5 rounded-[3px] bg-[#1E293B]" />
              <span>{counts.online} online</span>
            </button>

            <button
              type="button"
              onClick={() => setFilterBucket((b) => (b === 'attention' ? null : 'attention'))}
              className={`inline-flex items-center gap-1.5 font-semibold cursor-pointer px-2 py-1 rounded-lg transition-colors ${
                filterBucket === 'attention' ? 'bg-amber-500 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <span className="w-2.5 h-2.5 rounded-[3px] bg-amber-400" />
              <span>{counts.attention} em atenção</span>
            </button>

            <button
              type="button"
              onClick={() => setFilterBucket((b) => (b === 'offline' ? null : 'offline'))}
              className={`inline-flex items-center gap-1.5 font-semibold cursor-pointer px-2 py-1 rounded-lg transition-colors ${
                filterBucket === 'offline' ? 'bg-rose-600 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <span className="w-2.5 h-2.5 rounded-[3px] bg-rose-500" />
              <span>{counts.offline} offline</span>
            </button>
          </div>

          {filterBucket && (
            <button
              type="button"
              onClick={() => setFilterBucket(null)}
              className="text-[11px] font-bold text-[#3568FD] hover:underline cursor-pointer"
            >
              Mostrar todas
            </button>
          )}
        </div>
      </div>

      {/* ── DIREITA: FATURAMENTO PREVISTO + FECHAMENTO DO MÊS ── */}
      <div className="lg:col-span-4 flex flex-col gap-4">
        <button
          type="button"
          onClick={onOpenFechamentos}
          className="text-left rounded-3xl bg-[#0F172A] hover:bg-[#161E35] text-white p-6 shadow-card transition-all cursor-pointer flex-1 flex flex-col justify-between group relative overflow-hidden"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-slate-400">
              FATURAMENTO PREVISTO • {currentMonthLabel}
            </span>
            <ArrowUpRight
              size={15}
              className="text-slate-400 group-hover:text-[#2CE3FD] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all"
            />
          </div>

          <div className="my-3">
            <div className="text-3xl font-black tracking-tight font-mono text-white">
              {formatBRL(projectedMonthlyRevenue)}
            </div>
            <p className="text-xs text-slate-400 mt-1.5">
              Mensalidades de {activeContractsCount} contratos ativos.
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={onOpenFechamentos}
          className="text-left rounded-3xl bg-white hover:border-[#3568FD]/40 border border-slate-200/80 shadow-card p-5 transition-all cursor-pointer flex items-center gap-4"
        >
          <div className="relative w-14 h-14 shrink-0 flex items-center justify-center">
            <svg className="w-14 h-14 -rotate-90" viewBox="0 0 56 56">
              <circle cx="28" cy="28" r="22" fill="none" stroke="#e2e8f0" strokeWidth="5" />
              <circle
                cx="28"
                cy="28"
                r="22"
                fill="none"
                stroke="#3568FD"
                strokeWidth="5"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringOffset}
              />
            </svg>
            <span className="absolute text-xs font-black text-[#160D33] font-mono">{closedPct}%</span>
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-black text-[#160D33] capitalize">
              Fechamento de {currentMonthLabel.toLowerCase()}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {closedInvoicesCount} de {totalMonthInvoicesCount} fechamentos confirmados.
            </p>
          </div>
        </button>
      </div>
    </div>
  )
}
