import { useState, useEffect, useMemo } from 'react'
import { Search, Users, Printer, FileCheck2, ArrowRight, X } from 'lucide-react'
import type { ClientCompany, ClientContract, ClientEquipment } from '../../../types/clientPortal'

interface AdminCommandPaletteProps {
  isOpen: boolean
  onClose: () => void
  companies: ClientCompany[]
  equipments: ClientEquipment[]
  contracts: ClientContract[]
  onSelectCompany: (company: ClientCompany) => void
  onSelectEquipment: (eq: ClientEquipment) => void
  onSelectContract: (contract: ClientContract) => void
  onNavigateSection: (section: string) => void
}

export function AdminCommandPalette({
  isOpen,
  onClose,
  companies,
  equipments,
  contracts,
  onSelectCompany,
  onSelectEquipment,
  onSelectContract,
  onNavigateSection,
}: AdminCommandPaletteProps) {
  const [query, setQuery] = useState('')

  useEffect(() => {
    if (!isOpen) setQuery('')
  }, [isOpen])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isOpen, onClose])

  const results = useMemo(() => {
    const q = query.trim().toLowerCase()
    const qNum = q.replace(/\D/g, '')

    const matchedCompanies = companies
      .filter((c) => {
        if (!q) return true
        return (
          c.tradeName.toLowerCase().includes(q) ||
          c.name.toLowerCase().includes(q) ||
          c.city.toLowerCase().includes(q) ||
          (qNum.length >= 3 && c.cnpj.replace(/\D/g, '').includes(qNum))
        )
      })
      .slice(0, 5)

    const matchedEquipments = equipments
      .filter((eq) => {
        if (!q) return false
        return (
          eq.model.toLowerCase().includes(q) ||
          eq.brand.toLowerCase().includes(q) ||
          eq.serialNumber.toLowerCase().includes(q) ||
          (eq.ipAddress || '').toLowerCase().includes(q) ||
          (eq.companyName || '').toLowerCase().includes(q)
        )
      })
      .slice(0, 5)

    const matchedContracts = contracts
      .filter((ct) => {
        if (!q) return false
        return (
          ct.customerName.toLowerCase().includes(q) ||
          ct.identification.toLowerCase().includes(q)
        )
      })
      .slice(0, 4)

    return { matchedCompanies, matchedEquipments, matchedContracts }
  }, [query, companies, equipments, contracts])

  if (!isOpen) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] px-4 bg-zinc-950/50 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-2xl bg-white border border-zinc-200 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-zinc-100">
          <Search size={17} className="text-zinc-400 shrink-0" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar cliente, CNPJ, número de série, IP, modelo ou contrato..."
            className="flex-1 text-sm text-zinc-950 placeholder:text-zinc-400 focus:outline-none bg-transparent"
          />
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        <div className="max-h-[60vh] overflow-y-auto p-2 space-y-3 text-xs">
          {!query.trim() && (
            <div className="space-y-1">
              <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                Atalhos Rápidos
              </div>
              {[
                { id: 'fechamentos', label: 'Abrir Fechamento Mensal' },
                { id: 'contratos', label: 'Ver Todos os Contratos' },
                { id: 'impressoras', label: 'Ver Parque de Máquinas' },
                { id: 'leituras', label: 'Leituras & Contadores' },
                { id: 'chamados', label: 'Ordens de Serviço (OS)' },
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onNavigateSection(item.id)
                    onClose()
                  }}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-zinc-700 hover:bg-zinc-100 font-medium cursor-pointer"
                >
                  <span>{item.label}</span>
                  <ArrowRight size={13} className="text-zinc-400" />
                </button>
              ))}
            </div>
          )}

          {results.matchedCompanies.length > 0 && (
            <div className="space-y-1">
              <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                Clientes ({results.matchedCompanies.length})
              </div>
              {results.matchedCompanies.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    onSelectCompany(c)
                    onClose()
                  }}
                  className="w-full flex items-center justify-between gap-3 px-3 py-2 rounded-xl hover:bg-zinc-100 text-left cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Users size={14} className="text-zinc-400 shrink-0" />
                    <div className="min-w-0">
                      <span className="font-semibold text-zinc-900 block truncate">{c.tradeName}</span>
                      <span className="text-[11px] text-zinc-500 font-mono">{c.cnpj || c.city}</span>
                    </div>
                  </div>
                  <span className="font-mono font-bold text-zinc-700 shrink-0">
                    {c.monthlyContractValue.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                  </span>
                </button>
              ))}
            </div>
          )}

          {results.matchedEquipments.length > 0 && (
            <div className="space-y-1">
              <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                Impressoras ({results.matchedEquipments.length})
              </div>
              {results.matchedEquipments.map((eq) => (
                <button
                  key={eq.id}
                  type="button"
                  onClick={() => {
                    onSelectEquipment(eq)
                    onClose()
                  }}
                  className="w-full flex items-center justify-between gap-3 px-3 py-2 rounded-xl hover:bg-zinc-100 text-left cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Printer size={14} className="text-zinc-400 shrink-0" />
                    <div className="min-w-0">
                      <span className="font-semibold text-zinc-900 block truncate">
                        {eq.brand} {eq.model}
                      </span>
                      <span className="text-[11px] text-zinc-500 font-mono">
                        S/N: {eq.serialNumber} • {eq.companyName}
                      </span>
                    </div>
                  </div>
                  <span className="text-[11px] font-mono text-zinc-500 shrink-0">
                    {eq.ipAddress || eq.connectionType}
                  </span>
                </button>
              ))}
            </div>
          )}

          {results.matchedContracts.length > 0 && (
            <div className="space-y-1">
              <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                Contratos ({results.matchedContracts.length})
              </div>
              {results.matchedContracts.map((ct) => (
                <button
                  key={ct.id}
                  type="button"
                  onClick={() => {
                    onSelectContract(ct)
                    onClose()
                  }}
                  className="w-full flex items-center justify-between gap-3 px-3 py-2 rounded-xl hover:bg-zinc-100 text-left cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <FileCheck2 size={14} className="text-zinc-400 shrink-0" />
                    <div className="min-w-0">
                      <span className="font-semibold text-zinc-900 block truncate">{ct.customerName}</span>
                      <span className="text-[11px] text-zinc-500">{ct.identification}</span>
                    </div>
                  </div>
                  <span className="font-mono font-bold text-zinc-900 shrink-0">
                    {ct.monthlyValue.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                  </span>
                </button>
              ))}
            </div>
          )}

          {query.trim() &&
            results.matchedCompanies.length === 0 &&
            results.matchedEquipments.length === 0 &&
            results.matchedContracts.length === 0 && (
              <div className="py-10 text-center text-zinc-400">
                Nenhum resultado encontrado para &ldquo;{query}&rdquo;.
              </div>
            )}
        </div>

        <div className="px-4 py-2.5 bg-zinc-50 border-t border-zinc-100 flex items-center justify-between text-[11px] text-zinc-400">
          <span>Busca instantânea nos dados reais da Rotta</span>
          <span className="font-mono">ESC para fechar</span>
        </div>
      </div>
    </div>
  )
}
