import { useState, useEffect } from 'react'
import { X, RefreshCw, Calendar, CheckCircle2 } from 'lucide-react'
import type { ClientContract } from '../../../types/clientPortal'

function formatBRL(v: number): string {
  return (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

function addMonthsToMonthStr(baseMonth: string, months: number): string {
  const clean = /^\d{4}-\d{2}$/.test(baseMonth) ? baseMonth : new Date().toISOString().slice(0, 7)
  const [y, m] = clean.split('-').map(Number)
  const dt = new Date(y, m - 1 + months, 1)
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`
}

interface RenewContractModalProps {
  contract: ClientContract | null
  onClose: () => void
  onConfirmRenew: (updated: ClientContract) => void
}

export function RenewContractModal({ contract, onClose, onConfirmRenew }: RenewContractModalProps) {
  const [addMonths, setAddMonths] = useState(12)
  const [adjustmentPct, setAdjustmentPct] = useState(0)

  useEffect(() => {
    if (contract) {
      setAddMonths(contract.durationMonths || 12)
      setAdjustmentPct(0)
    }
  }, [contract])

  if (!contract) return null

  const baseMonth = contract.endMonth || new Date().toISOString().slice(0, 7)
  const newEndMonth = addMonthsToMonthStr(baseMonth, addMonths)
  const newValue = Math.round(contract.monthlyValue * (1 + adjustmentPct / 100) * 100) / 100

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const currentDay =
      contract.endDate && /^\d{4}-\d{2}-\d{2}$/.test(contract.endDate)
        ? contract.endDate.slice(8, 10)
        : null
    onConfirmRenew({
      ...contract,
      endMonth: newEndMonth,
      endDate: currentDay ? `${newEndMonth}-${currentDay}` : null,
      durationMonths: (contract.durationMonths || 0) + addMonths,
      monthlyValue: newValue,
      status: 'ativo',
      manuallyEdited: true,
    })
    onClose()
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0E0920]/70 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-3xl bg-white border border-indigo-200/50 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-gradient-to-r from-[#160D33] via-[#25174E] to-[#3568FD] px-5 py-4 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <RefreshCw size={18} className="text-[#2CE3FD]" />
            <div>
              <h3 className="font-black text-sm">Renovar Contrato / Revisar Reajuste</h3>
              <p className="text-[11px] text-blue-100/80 truncate max-w-[260px]">
                {contract.customerName} • {contract.contractNumber || contract.identification}
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer">
            <X size={15} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 text-xs">
          <div>
            <label className="block font-bold text-slate-700 mb-1.5">Estender vigência por:</label>
            <div className="grid grid-cols-4 gap-2">
              {[6, 12, 24, 36].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setAddMonths(m)}
                  className={`py-2 rounded-xl font-bold border-2 cursor-pointer ${
                    addMonths === m
                      ? 'border-[#3568FD] bg-blue-50 text-[#25174E]'
                      : 'border-slate-200 bg-white text-slate-600'
                  }`}
                >
                  +{m} meses
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">
              Percentual de Reajuste Anual (% — ex.: IGPM / IPCA)
            </label>
            <input
              type="number"
              step="0.1"
              value={adjustmentPct}
              onChange={(e) => setAdjustmentPct(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono font-bold text-slate-900 focus:bg-white focus:border-[#3568FD] focus:outline-none"
            />
          </div>

          <div className="rounded-2xl bg-indigo-50/70 border border-indigo-200/70 p-4 space-y-1.5">
            <div className="flex justify-between">
              <span className="text-slate-600">Valor atual:</span>
              <span className="font-mono font-semibold text-slate-700">{formatBRL(contract.monthlyValue)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">Novo valor mensal:</span>
              <span className="font-mono font-black text-emerald-700 text-sm">{formatBRL(newValue)}</span>
            </div>
            <div className="flex justify-between pt-1 border-t border-indigo-200/60">
              <span className="text-slate-600">Novo término:</span>
              <span className="font-mono font-bold text-[#25174E]">{newEndMonth}</span>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 bg-white font-bold text-slate-600 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-gradient-to-r from-[#25174E] to-[#3568FD] text-white font-bold shadow-sm cursor-pointer"
            >
              <CheckCircle2 size={14} /> Confirmar Renovação
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

interface FixEndDateModalProps {
  contract: ClientContract | null
  onClose: () => void
  onConfirmFix: (updated: ClientContract) => void
}

export function FixEndDateModal({ contract, onClose, onConfirmFix }: FixEndDateModalProps) {
  const [endDate, setEndDate] = useState('')
  const [indefinite, setIndefinite] = useState(false)

  useEffect(() => {
    if (contract) {
      setEndDate(contract.endDate || (contract.endMonth ? `${contract.endMonth}-01` : ''))
      setIndefinite(!contract.endDate && !contract.endMonth)
    }
  }, [contract])

  if (!contract) return null

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    onConfirmFix({
      ...contract,
      endMonth: indefinite ? null : endDate ? endDate.slice(0, 7) : null,
      endDate: indefinite ? null : endDate || null,
      manuallyEdited: true,
    })
    onClose()
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0E0920]/70 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-3xl bg-white border border-indigo-200/50 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-gradient-to-r from-[#160D33] via-[#25174E] to-[#3568FD] px-5 py-4 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Calendar size={18} className="text-[#2CE3FD]" />
            <div>
              <h3 className="font-black text-sm">Corrigir Data de Término</h3>
              <p className="text-[11px] text-blue-100/80 truncate max-w-[260px]">
                {contract.customerName}
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer">
            <X size={15} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 text-xs">
          <div>
            <label className="block font-bold text-slate-700 mb-1">Data Exata de Término do Contrato</label>
            <input
              type="date"
              disabled={indefinite}
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 font-mono font-bold text-slate-900 disabled:opacity-40"
            />
          </div>

          <label className="inline-flex items-center gap-2 font-semibold text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={indefinite}
              onChange={(e) => setIndefinite(e.target.checked)}
            />
            Definir como prazo indeterminado
          </label>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 bg-white font-bold text-slate-600 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-gradient-to-r from-[#25174E] to-[#3568FD] text-white font-bold shadow-sm cursor-pointer"
            >
              Salvar Término
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
