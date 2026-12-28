import { useState } from 'react'
import {
  X,
  Printer,
  Wifi,
  WifiOff,
  Box,
  Clock,
  FileCheck2,
  Wrench,
  Calendar,
  Hash,
  Network,
  Building2,
  CheckCircle2,
  History,
  Package,
  Gauge,
} from 'lucide-react'
import type {
  ClientCompany,
  ClientContract,
  ClientEquipment,
  ClientTicket,
  SupplyOrder,
  CounterReading,
  TicketCategory,
  TicketPriority,
} from '../../../types/clientPortal'
import { getLocalInventory } from '../../../services/databaseService'

function formatBRL(v: number): string {
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

/* ── DRAWER 1: DETALHES COMPLETOS + PRONTUÁRIO TÉCNICO DA IMPRESSORA ── */
interface PrinterDetailDrawerProps {
  equipment: ClientEquipment | null
  tickets?: ClientTicket[]
  supplies?: SupplyOrder[]
  counters?: CounterReading[]
  onClose: () => void
  onOpenOS?: (eq: ClientEquipment) => void
}

export function PrinterDetailDrawer({
  equipment,
  tickets = [],
  supplies = [],
  counters = [],
  onClose,
  onOpenOS,
}: PrinterDetailDrawerProps) {
  const [drawerTab, setDrawerTab] = useState<'resumo' | 'prontuario'>('resumo')

  if (!equipment) return null

  const eqTickets = tickets.filter(
    (t) =>
      t.equipmentId === equipment.id ||
      (equipment.serialNumber && (t.equipmentName || '').includes(equipment.serialNumber))
  )
  const eqSupplies = supplies.filter((s) => s.equipmentId === equipment.id)
  const eqCounters = counters.filter((c) => c.equipmentId === equipment.id)
  const stockMovs = getLocalInventory().movements.filter(
    (m) => m.type === 'saida' && equipment.companyId && m.companyId === equipment.companyId
  )
  const totalHistoryCount = eqTickets.length + eqSupplies.length + eqCounters.length + stockMovs.length

  const suppliesBars = [
    { label: 'Preto (K)', value: equipment.tonerBlack, color: 'bg-zinc-900' },
    ...(equipment.tonerCyan !== undefined ? [{ label: 'Ciano (C)', value: equipment.tonerCyan, color: 'bg-cyan-500' }] : []),
    ...(equipment.tonerMagenta !== undefined ? [{ label: 'Magenta (M)', value: equipment.tonerMagenta, color: 'bg-fuchsia-500' }] : []),
    ...(equipment.tonerYellow !== undefined ? [{ label: 'Amarelo (Y)', value: equipment.tonerYellow, color: 'bg-amber-400' }] : []),
    ...(equipment.drumLife >= 0 ? [{ label: 'Cilindro / Unidade', value: equipment.drumLife, color: 'bg-indigo-500' }] : []),
  ]

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-zinc-950/40 backdrop-blur-xs" onClick={onClose}>
      <div
        className="w-full max-w-lg bg-white h-full shadow-2xl border-l border-zinc-200 flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 pt-5 pb-3 border-b border-zinc-100 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2 mb-1">
                {equipment.printwayyStatus === 'online' && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-bold">
                    <Wifi size={11} /> Online
                  </span>
                )}
                {equipment.printwayyStatus === 'offline' && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-50 text-red-700 text-[11px] font-bold">
                    <WifiOff size={11} /> Sem comunicação
                  </span>
                )}
                {equipment.printwayyStatus === 'inDealer' && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-zinc-100 text-zinc-700 text-[11px] font-bold">
                    <Box size={11} /> Estoque Rotta
                  </span>
                )}
                {equipment.printwayyStatus === 'countManual' && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 text-[11px] font-bold">
                    <Clock size={11} /> Contagem Manual
                  </span>
                )}
                <span className="text-[11px] font-mono text-zinc-400">{equipment.assetTag}</span>
              </div>
              <h3 className="text-base font-black text-zinc-950 truncate">
                {equipment.brand} {equipment.model}
              </h3>
              <p className="text-xs font-mono text-zinc-500">S/N: {equipment.serialNumber || '—'}</p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-zinc-400 hover:bg-zinc-100 hover:text-zinc-800 cursor-pointer"
            >
              <X size={17} />
            </button>
          </div>

          {/* Abas internas: Telemetria vs Prontuário Técnico */}
          <div className="flex items-center gap-1.5 bg-zinc-100 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => setDrawerTab('resumo')}
              className={`flex-1 py-1.5 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                drawerTab === 'resumo' ? 'bg-white text-zinc-950 shadow-2xs' : 'text-zinc-500 hover:text-zinc-800'
              }`}
            >
              <Printer size={13} /> Telemetria & Ficha
            </button>
            <button
              type="button"
              onClick={() => setDrawerTab('prontuario')}
              className={`flex-1 py-1.5 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                drawerTab === 'prontuario' ? 'bg-white text-zinc-950 shadow-2xs' : 'text-zinc-500 hover:text-zinc-800'
              }`}
            >
              <History size={13} /> Prontuário Técnico ({totalHistoryCount})
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6 text-xs">
          {drawerTab === 'resumo' ? (
            <>
              {/* Cliente & Localização */}
              <div className="rounded-xl border border-zinc-200 p-4 space-y-2.5">
                <div className="flex items-center gap-2 text-zinc-900 font-bold">
                  <Building2 size={14} className="text-zinc-400" />
                  <span>Alocação Atual</span>
                </div>
                <div className="grid grid-cols-2 gap-y-2 text-zinc-600">
                  <span className="text-zinc-400">Cliente:</span>
                  <span className="font-semibold text-zinc-900 text-right">{equipment.companyName || '—'}</span>
                  <span className="text-zinc-400">Contrato:</span>
                  <span className="font-semibold text-zinc-900 text-right">{equipment.contractName || '—'}</span>
                  <span className="text-zinc-400">Setor / Ponto:</span>
                  <span className="font-semibold text-zinc-900 text-right truncate">{equipment.department || '—'}</span>
                </div>
              </div>

              {/* Telemetria & Rede */}
              <div className="rounded-xl border border-zinc-200 p-4 space-y-2.5">
                <div className="flex items-center gap-2 text-zinc-900 font-bold">
                  <Network size={14} className="text-zinc-400" />
                  <span>Rede & Contadores</span>
                </div>
                <div className="grid grid-cols-2 gap-y-2 text-zinc-600">
                  <span className="text-zinc-400">Tipo de Conexão:</span>
                  <span className="font-semibold text-zinc-900 text-right">{equipment.connectionType || '—'}</span>
                  <span className="text-zinc-400">Endereço IP:</span>
                  <span className="font-mono font-semibold text-zinc-900 text-right">{equipment.ipAddress || '—'}</span>
                  <span className="text-zinc-400">MAC Address:</span>
                  <span className="font-mono text-zinc-700 text-right">{equipment.macAddress || '—'}</span>
                  <span className="text-zinc-400">Cor:</span>
                  <span className="font-semibold text-zinc-900 text-right">
                    {equipment.colorMode === 'colorful' ? 'Colorida (CMYK)' : 'Monocromática (P&B)'}
                  </span>
                  <span className="text-zinc-400">Contador P&B:</span>
                  <span className="font-mono font-bold text-zinc-950 text-right">
                    {equipment.currentCounterMono > 0 ? equipment.currentCounterMono.toLocaleString('pt-BR') : '—'}
                  </span>
                  {equipment.currentCounterColor !== undefined && equipment.currentCounterColor > 0 && (
                    <>
                      <span className="text-zinc-400">Contador Cor:</span>
                      <span className="font-mono font-bold text-zinc-950 text-right">
                        {equipment.currentCounterColor.toLocaleString('pt-BR')}
                      </span>
                    </>
                  )}
                  <span className="text-zinc-400">Última leitura:</span>
                  <span className="font-mono text-zinc-700 text-right">{equipment.lastCommunication || '—'}</span>
                </div>
              </div>

              {/* Níveis de Suprimentos */}
              <div className="rounded-xl border border-zinc-200 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-zinc-900">Níveis de Suprimentos (PrintWayy)</span>
                  {!equipment.hasSupplyReading && (
                    <span className="text-[10px] text-zinc-400">Sem leitura SNMP</span>
                  )}
                </div>
                {equipment.hasSupplyReading ? (
                  <div className="space-y-3">
                    {suppliesBars
                      .filter((b) => b.value >= 0)
                      .map((bar) => (
                        <div key={bar.label} className="space-y-1">
                          <div className="flex justify-between text-[11px]">
                            <span className="font-semibold text-zinc-700">{bar.label}</span>
                            <span
                              className={`font-mono font-bold ${
                                bar.value <= 20 ? 'text-red-600' : 'text-zinc-900'
                              }`}
                            >
                              {bar.value}%
                            </span>
                          </div>
                          <div className="h-2 rounded-full bg-zinc-100 overflow-hidden">
                            <div
                              className={`h-full rounded-full ${bar.value <= 20 ? 'bg-red-500' : bar.color}`}
                              style={{ width: `${Math.min(100, Math.max(0, bar.value))}%` }}
                            />
                          </div>
                        </div>
                      ))}
                  </div>
                ) : (
                  <p className="text-zinc-400 text-[11px]">
                    Esta impressora não reportou porcentagem de toner/tinta via PrintWayy.
                  </p>
                )}
              </div>
            </>
          ) : (
            <div className="space-y-4">
              {/* Mini resumo do Prontuário */}
              <div className="grid grid-cols-3 gap-2">
                <div className="p-3 rounded-xl bg-blue-50/70 border border-blue-200/70 text-center">
                  <div className="text-lg font-black text-blue-900">{eqTickets.length}</div>
                  <div className="text-[10px] font-bold text-blue-700">OS / Manutenções</div>
                </div>
                <div className="p-3 rounded-xl bg-indigo-50/70 border border-indigo-200/70 text-center">
                  <div className="text-lg font-black text-indigo-900">{eqSupplies.length + stockMovs.length}</div>
                  <div className="text-[10px] font-bold text-indigo-700">Toners / Peças</div>
                </div>
                <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200/70 text-center">
                  <div className="text-lg font-black text-emerald-900">{eqCounters.length}</div>
                  <div className="text-[10px] font-bold text-emerald-700">Leituras Salvas</div>
                </div>
              </div>

              {/* Ordens de Serviço da Máquina */}
              <div className="space-y-2">
                <div className="font-extrabold text-zinc-900 flex items-center gap-1.5">
                  <Wrench size={13} className="text-blue-600" />
                  Ordens de Serviço / Manutenções ({eqTickets.length})
                </div>
                {eqTickets.length === 0 ? (
                  <p className="text-[11px] text-zinc-400 bg-zinc-50 border border-zinc-200/70 rounded-xl p-3">
                    Nenhuma OS registrada para esta impressora até o momento.
                  </p>
                ) : (
                  eqTickets.map((tk) => (
                    <div key={tk.id} className="p-3 rounded-xl border border-zinc-200 bg-white space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono font-bold text-blue-700">{tk.protocol}</span>
                        <span className="text-[10px] text-zinc-400">{tk.createdAt}</span>
                      </div>
                      <p className="font-bold text-zinc-900">{tk.title}</p>
                      <p className="text-[11px] text-zinc-600 line-clamp-2">{tk.description}</p>
                    </div>
                  ))
                )}
              </div>

              {/* Suprimentos & Peças enviadas */}
              <div className="space-y-2">
                <div className="font-extrabold text-zinc-900 flex items-center gap-1.5">
                  <Package size={13} className="text-indigo-600" />
                  Suprimentos & Peças ({eqSupplies.length + stockMovs.length})
                </div>
                {eqSupplies.length === 0 && stockMovs.length === 0 ? (
                  <p className="text-[11px] text-zinc-400 bg-zinc-50 border border-zinc-200/70 rounded-xl p-3">
                    Nenhum envio de toner ou peça registrado ainda.
                  </p>
                ) : (
                  <>
                    {eqSupplies.map((s) => (
                      <div key={s.id} className="p-3 rounded-xl border border-zinc-200 bg-white flex justify-between gap-2">
                        <div>
                          <div className="font-bold text-zinc-900">{s.code}</div>
                          <div className="text-[11px] text-zinc-500">
                            {s.items.map((i) => `${i.quantity}x ${i.itemName}`).join(', ')}
                          </div>
                        </div>
                        <span className="text-[10px] font-bold uppercase text-indigo-700">{s.status}</span>
                      </div>
                    ))}
                    {stockMovs.slice(0, 10).map((m) => (
                      <div key={m.id} className="p-3 rounded-xl border border-amber-200/80 bg-amber-50/40 flex justify-between gap-2">
                        <div>
                          <div className="font-bold text-zinc-900">
                            −{m.quantity}x {m.itemName} (Estoque)
                          </div>
                          <div className="text-[11px] text-zinc-500">{m.reason}</div>
                        </div>
                        <span className="text-[10px] font-mono text-zinc-500">{m.createdAt}</span>
                      </div>
                    ))}
                  </>
                )}
              </div>

              {/* Histórico de Contadores */}
              <div className="space-y-2">
                <div className="font-extrabold text-zinc-900 flex items-center gap-1.5">
                  <Gauge size={13} className="text-emerald-600" />
                  Evolução de Contadores ({eqCounters.length})
                </div>
                {eqCounters.length === 0 ? (
                  <p className="text-[11px] text-zinc-400 bg-zinc-50 border border-zinc-200/70 rounded-xl p-3">
                    Nenhuma leitura histórica fechada ainda. Ao fechar o mês ou lançar leitura manual, o histórico aparecerá aqui.
                  </p>
                ) : (
                  eqCounters.slice(0, 12).map((cnt) => {
                    const delta = Math.max(0, cnt.monoReading - cnt.previousMonoReading)
                    return (
                      <div key={cnt.id} className="p-3 rounded-xl border border-zinc-200 bg-white flex items-center justify-between">
                        <div>
                          <div className="font-bold text-zinc-900">{cnt.period}</div>
                          <div className="text-[10px] text-zinc-400">{cnt.recordedBy} • {cnt.recordedAt}</div>
                        </div>
                        <div className="text-right font-mono">
                          <div className="font-black text-zinc-900">{cnt.monoReading.toLocaleString('pt-BR')}</div>
                          <div className="text-[10px] text-emerald-700 font-bold">+{delta.toLocaleString('pt-BR')} págs</div>
                        </div>
                      </div>
                    )
                  })
                )}
              </div>
            </div>
          )}
        </div>

        <div className="p-4 border-t border-zinc-100 bg-zinc-50 flex items-center justify-end gap-2">
          {onOpenOS && equipment.companyId && (
            <button
              type="button"
              onClick={() => {
                onClose()
                onOpenOS(equipment)
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white text-xs font-bold cursor-pointer"
            >
              <Wrench size={13} />
              Abrir OS para esta máquina
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-zinc-200 bg-white hover:bg-zinc-50 text-zinc-700 text-xs font-bold cursor-pointer"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  )
}

/* ── DRAWER 2: DETALHES DO CONTRATO ── */
interface ContractDetailDrawerProps {
  contract: ClientContract | null
  onClose: () => void
  onGenerateDoc?: (
    contract: ClientContract,
    docType: 'contrato_pdf' | 'contrato_word' | 'proposta_completa_pdf' | 'proposta_resumida_pdf'
  ) => void
  onRenew?: (contract: ClientContract) => void
}

export function ContractDetailDrawer({
  contract,
  onClose,
  onGenerateDoc,
  onRenew,
}: ContractDetailDrawerProps) {
  if (!contract) return null

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-[#0E0920]/55 backdrop-blur-xs" onClick={onClose}>
      <div
        className="w-full max-w-lg bg-white h-full shadow-2xl border-l border-indigo-200/40 flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-gradient-to-r from-[#160D33] via-[#25174E] to-[#3568FD] px-6 py-5 text-white flex items-start justify-between gap-3">
          <div className="min-w-0">
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#2CE3FD] bg-white/10 border border-white/15 px-2.5 py-0.5 rounded-full mb-1.5">
              <FileCheck2 size={12} /> {contract.contractNumber || contract.identification}
            </span>
            <h3 className="text-base font-black truncate">{contract.customerName}</h3>
            <p className="text-xs text-blue-100/90 mt-0.5">
              Mensalidade base: <strong className="text-white font-mono">{formatBRL(contract.monthlyValue)}</strong>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
          >
            <X size={17} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5 text-xs">
          {/* Ações Rápidas de Documentos */}
          {onGenerateDoc && (
            <div className="rounded-2xl bg-indigo-50/70 border border-indigo-200/70 p-4 space-y-2.5">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#25174E] block">
                Gerar Documentos Oficiais Rotta Tecnologia
              </span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onGenerateDoc(contract, 'contrato_pdf')}
                  className="px-3 py-2 rounded-xl bg-[#25174E] hover:bg-[#3568FD] text-white font-bold transition-colors cursor-pointer"
                >
                  Contrato em PDF
                </button>
                <button
                  type="button"
                  onClick={() => onGenerateDoc(contract, 'contrato_word')}
                  className="px-3 py-2 rounded-xl bg-white border border-indigo-200 hover:bg-indigo-50 text-[#25174E] font-bold transition-colors cursor-pointer"
                >
                  Contrato em Word (.doc)
                </button>
                <button
                  type="button"
                  onClick={() => onGenerateDoc(contract, 'proposta_completa_pdf')}
                  className="px-3 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold transition-colors cursor-pointer"
                >
                  Proposta Completa PDF
                </button>
                <button
                  type="button"
                  onClick={() => onGenerateDoc(contract, 'proposta_resumida_pdf')}
                  className="px-3 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold transition-colors cursor-pointer"
                >
                  Proposta Resumida PDF
                </button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3">
              <span className="text-[10px] font-bold uppercase text-slate-400 flex items-center gap-1">
                <Calendar size={11} /> Início
              </span>
              <p className="font-mono font-bold text-slate-900 mt-1">{contract.startMonth || '—'}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3">
              <span className="text-[10px] font-bold uppercase text-slate-400 flex items-center gap-1">
                <Calendar size={11} /> Término
              </span>
              <p className="font-mono font-bold text-slate-900 mt-1">{contract.endMonth || 'Indeterminado'}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3">
              <span className="text-[10px] font-bold uppercase text-slate-400 flex items-center gap-1">
                <Hash size={11} /> Dia Fat.
              </span>
              <p className="font-mono font-bold text-slate-900 mt-1">Dia {contract.billingStartDay}</p>
            </div>
          </div>

          {/* Regras de Custos */}
          <div className="space-y-2">
            <h4 className="font-extrabold text-[#160D33]">Regras de Franquia & Cobrança ({contract.costs.length})</h4>
            {contract.costs.length === 0 ? (
              <p className="text-slate-400">Nenhuma regra de custo cadastrada.</p>
            ) : (
              <div className="space-y-2">
                {contract.costs.map((rule) => (
                  <div key={rule.id} className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-900">
                        {rule.type.toLowerCase().includes('shared') ? 'Franquia Compartilhada' : 'Franquia Individual'}
                      </span>
                      <span className="font-mono font-black text-[#25174E]">{formatBRL(rule.quotaCost)}</span>
                    </div>
                    <div className="flex items-center justify-between text-slate-600 text-[11px]">
                      <span>Franquia: {rule.quota.toLocaleString('pt-BR')} páginas</span>
                      <span>Excedente: R$ {rule.costPerSurplusPage.toFixed(2).replace('.', ',')}/pág</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Máquinas Vinculadas */}
          <div className="space-y-2">
            <h4 className="font-extrabold text-[#160D33]">
              Impressoras Vinculadas ({contract.printers.length || contract.numberOfPrinters})
            </h4>
            {contract.printers.length === 0 ? (
              <p className="text-slate-400">Detalhes de máquinas não listados neste contrato.</p>
            ) : (
              <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 overflow-hidden">
                {contract.printers.map((pr) => (
                  <div key={pr.id} className="px-3.5 py-2.5 flex items-center justify-between bg-white">
                    <div className="flex items-center gap-2 min-w-0">
                      <Printer size={13} className="text-[#3568FD] shrink-0" />
                      <div className="min-w-0">
                        <span className="font-bold text-slate-900 block truncate">
                          {pr.manufacturerName} {pr.modelName}
                        </span>
                        <span className="font-mono text-[11px] text-slate-500">S/N: {pr.serialNumber}</span>
                      </div>
                    </div>
                    {pr.fixedCost > 0 && (
                      <span className="font-mono font-bold text-slate-700 shrink-0">
                        Fixo: {formatBRL(pr.fixedCost)}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="p-4 border-t border-slate-100 bg-slate-50 flex items-center justify-between gap-2">
          {onRenew ? (
            <button
              type="button"
              onClick={() => {
                onClose()
                onRenew(contract)
              }}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#25174E] to-[#3568FD] text-white text-xs font-bold cursor-pointer"
            >
              Renovar / Reajustar
            </button>
          ) : (
            <span />
          )}
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold cursor-pointer"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  )
}

/* ── MODAL 3: ABRIR ORDEM DE SERVIÇO (OS) MANUAL PELO MASTER ── */
interface AdminNewOSModalProps {
  isOpen: boolean
  onClose: () => void
  companies: ClientCompany[]
  equipments: ClientEquipment[]
  preselectedEquipment?: ClientEquipment | null
  onCreateTicket: (ticket: ClientTicket) => void
}

export function AdminNewOSModal({
  isOpen,
  onClose,
  companies,
  equipments,
  preselectedEquipment,
  onCreateTicket,
}: AdminNewOSModalProps) {
  const [companyId, setCompanyId] = useState(preselectedEquipment?.companyId || companies[0]?.id || '')
  const [equipmentId, setEquipmentId] = useState(preselectedEquipment?.id || '')
  const [category, setCategory] = useState<TicketCategory>('defeito')
  const [priority, setPriority] = useState<TicketPriority>('normal')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [requesterName, setRequesterName] = useState('')

  if (!isOpen) return null

  const effectiveCompanyId = preselectedEquipment?.companyId || companyId
  const companyEquipments = equipments.filter((e) => e.companyId === effectiveCompanyId)

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const comp = companies.find((c) => c.id === effectiveCompanyId)
    if (!comp || !title.trim()) return

    const eq = equipments.find((item) => item.id === (preselectedEquipment?.id || equipmentId))
    const nowStr = new Date().toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })

    const newTicket: ClientTicket = {
      id: `os-${Date.now()}`,
      companyId: comp.id,
      companyName: comp.tradeName || comp.name,
      protocol: `OS-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`,
      createdAt: nowStr,
      equipmentId: eq?.id || '',
      equipmentName: eq ? `${eq.brand} ${eq.model}` : 'Atendimento Geral',
      assetTag: eq?.assetTag || '—',
      department: eq?.department || '—',
      category,
      priority,
      status: 'aberto',
      title: title.trim(),
      description: description.trim() || title.trim(),
      requesterName: requesterName.trim() || comp.contactPerson || 'Abertura Interna (Douglas)',
      requesterPhone: comp.phone || '',
      assignedTech: 'Douglas Rotta',
      updates: [
        {
          id: `up-${Date.now()}`,
          date: nowStr,
          author: 'Douglas Rotta (Gestão)',
          role: 'tecnico',
          text: 'Ordem de Serviço registrada no Painel Master.',
        },
      ],
    }

    onCreateTicket(newTicket)
    setTitle('')
    setDescription('')
    setRequesterName('')
    onClose()
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/50 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl bg-white border border-zinc-200 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-zinc-100 flex items-center justify-between">
          <div>
            <h3 className="text-base font-black text-zinc-950">Nova Ordem de Serviço (OS)</h3>
            <p className="text-xs text-zinc-500">Registre atendimento corretivo ou preventivo salvo no Supabase</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:bg-zinc-100 cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 text-xs">
          <div>
            <label className="block font-bold text-zinc-700 mb-1">Cliente *</label>
            <select
              required
              value={effectiveCompanyId}
              onChange={(e) => {
                setCompanyId(e.target.value)
                setEquipmentId('')
              }}
              className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2.5 font-semibold text-zinc-900 focus:bg-white focus:outline-none"
            >
              <option value="">Selecione o cliente...</option>
              {companies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.tradeName}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-zinc-700 mb-1">Equipamento</label>
              <select
                value={preselectedEquipment?.id || equipmentId}
                onChange={(e) => setEquipmentId(e.target.value)}
                className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-zinc-900 focus:bg-white focus:outline-none"
              >
                <option value="">Geral / Sem equipamento específico</option>
                {companyEquipments.map((eq) => (
                  <option key={eq.id} value={eq.id}>
                    {eq.brand} {eq.model} ({eq.serialNumber})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-bold text-zinc-700 mb-1">Prioridade</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as TicketPriority)}
                className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 font-semibold text-zinc-900 focus:bg-white focus:outline-none"
              >
                <option value="baixa">Baixa</option>
                <option value="normal">Normal</option>
                <option value="alta">Alta</option>
                <option value="critica">Crítica (Máquina Parada)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-zinc-700 mb-1">Categoria</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as TicketCategory)}
                className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-zinc-900 focus:bg-white focus:outline-none"
              >
                <option value="defeito">Defeito / Manutenção</option>
                <option value="qualidade">Qualidade de Impressão</option>
                <option value="atolamento">Atolamento de Papel</option>
                <option value="rede">Rede / Digitalização</option>
                <option value="suprimento">Suprimento / Toner</option>
                <option value="outro">Outro</option>
              </select>
            </div>
            <div>
              <label className="block font-bold text-zinc-700 mb-1">Solicitante</label>
              <input
                type="text"
                value={requesterName}
                onChange={(e) => setRequesterName(e.target.value)}
                placeholder="Nome de quem solicitou"
                className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block font-bold text-zinc-700 mb-1">Resumo / Problema *</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ex: Troca de rolete puxador / Manutenção preventiva"
              className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label className="block font-bold text-zinc-700 mb-1">Detalhes Técnicos</label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Observações técnicas, peças necessárias ou agendamento..."
              className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 focus:bg-white focus:outline-none"
            />
          </div>

          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-zinc-200 bg-white hover:bg-zinc-50 font-bold text-zinc-700 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white font-bold cursor-pointer"
            >
              <CheckCircle2 size={14} />
              Criar Ordem de Serviço
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
