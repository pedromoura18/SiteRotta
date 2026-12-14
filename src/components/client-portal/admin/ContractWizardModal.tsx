import { useState, useMemo } from 'react'
import {
  X,
  Check,
  Printer,
  Monitor,
  Wrench,
  Zap,
  Droplets,
  Plus,
  Trash2,
  ArrowLeft,
  ArrowRight,
  FileCheck2,
  Search,
  Box,
  Sparkles,
} from 'lucide-react'
import type { ClientCompany, ClientContract, ClientEquipment } from '../../../types/clientPortal'
import { buildRottaEquipmentCatalog, type CatalogModelEntry } from '../../../utils/equipmentCatalog'

interface WizardEquipmentDraft {
  uid: string
  mode: 'catalogo' | 'nova'
  stockEquipmentId: string
  selectedCatalogKey: string
  fromStockBadge?: boolean
  technology: 'Laser' | 'Jato de Tinta'
  colorMode: 'monochrome' | 'colorful'
  brand: string
  model: string
  serialNumber: string
  assetTag: string
  franchise: number
}

interface ContractWizardModalProps {
  isOpen: boolean
  onClose: () => void
  companies: ClientCompany[]
  equipments: ClientEquipment[]
  contracts?: ClientContract[]
  existingContractsCount: number
  onSaveContract: (contract: ClientContract, newlyCreatedEquipments: ClientEquipment[]) => void
}

function formatBRL(v: number): string {
  return (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

function addMonthsToDate(isoDate: string, months: number): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return ''
  const [y, m, d] = isoDate.split('-').map(Number)
  const dt = new Date(y, m - 1 + months, d)
  const yy = dt.getFullYear()
  const mm = String(dt.getMonth() + 1).padStart(2, '0')
  const dd = String(dt.getDate()).padStart(2, '0')
  return `${yy}-${mm}-${dd}`
}

function formatDateBr(iso?: string): string {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return '—'
  const [y, m, d] = iso.split('-')
  return `${d}/${m}/${y}`
}

const STEPS = [
  { num: 1, label: 'Cliente' },
  { num: 2, label: 'Equipamentos' },
  { num: 3, label: 'Valores' },
  { num: 4, label: 'Multa' },
  { num: 5, label: 'Resumo' },
] as const

export function ContractWizardModal({
  isOpen,
  onClose,
  companies,
  equipments,
  contracts = [],
  existingContractsCount,
  onSaveContract,
}: ContractWizardModalProps) {
  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(1)

  // Etapa 1: Cliente & Prazo
  const [contractType, setContractType] = useState<'impressoras' | 'equipamentos' | 'servicos'>('impressoras')
  const [clientQuery, setClientQuery] = useState('')
  const [customerId, setCustomerId] = useState('')
  const [durationMonths, setDurationMonths] = useState<number>(24)
  const [startDate, setStartDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [contractNumber, setContractNumber] = useState('')
  const [identification, setIdentification] = useState('')
  const [readingDay, setReadingDay] = useState('10')
  const [dueDay, setDueDay] = useState('10')
  const [franchiseModel, setFranchiseModel] = useState<'compartilhada' | 'individual'>('individual')

  // Etapa 2: Equipamentos (Catálogo completo do parque Rotta + Unidades em Estoque)
  const { stockUnits, catalogModels } = useMemo(
    () => buildRottaEquipmentCatalog(equipments, contracts),
    [equipments, contracts]
  )
  const [eqSearch, setEqSearch] = useState('')

  const [eqDrafts, setEqDrafts] = useState<WizardEquipmentDraft[]>([
    {
      uid: 'draft-1',
      mode: 'catalogo',
      stockEquipmentId: '',
      selectedCatalogKey: '',
      technology: 'Laser',
      colorMode: 'monochrome',
      brand: '',
      model: '',
      serialNumber: '',
      assetTag: '',
      franchise: 2000,
    },
  ])

  // Etapa 3: Valores
  const [franchiseTotal, setFranchiseTotal] = useState<number>(2000)
  const [monthlyValue, setMonthlyValue] = useState<number>(150)
  const [surplusMono, setSurplusMono] = useState<number>(0.08)
  const [surplusColor, setSurplusColor] = useState<string>('')
  const [billingDocumentType, setBillingDocumentType] = useState<'fatura' | 'nfse'>('fatura')
  const [slaHours, setSlaHours] = useState<number>(48)
  const [adjustmentIndex, setAdjustmentIndex] = useState<'IGPM-FGV' | 'IPCA' | 'Sem reajuste'>('IGPM-FGV')

  // Etapa 4: Multa
  const [penaltyType, setPenaltyType] = useState<
    'multiplo' | 'aviso_previo' | 'valor_fixo' | 'decrescente' | 'sem_multa'
  >('multiplo')
  const [penaltyValue, setPenaltyValue] = useState<number>(3)

  const filteredCompanies = useMemo(() => {
    const q = clientQuery.trim().toLowerCase()
    const qNum = q.replace(/\D/g, '')
    if (!q) return companies
    return companies.filter(
      (c) =>
        c.tradeName.toLowerCase().includes(q) ||
        c.name.toLowerCase().includes(q) ||
        (qNum.length >= 3 && c.cnpj.replace(/\D/g, '').includes(qNum))
    )
  }, [companies, clientQuery])

  const selectedCustomer = companies.find((c) => c.id === customerId)
  const endDate = startDate ? addMonthsToDate(startDate, durationMonths) : ''

  if (!isOpen) return null

  const handleAddDraft = () => {
    setEqDrafts((prev) => [
      ...prev,
      {
        uid: `draft-${Date.now()}`,
        mode: 'catalogo',
        stockEquipmentId: '',
        selectedCatalogKey: '',
        technology: 'Laser',
        colorMode: 'monochrome',
        brand: '',
        model: '',
        serialNumber: '',
        assetTag: '',
        franchise: 2000,
      },
    ])
  }

  const handleSelectStockUnit = (uid: string, eq: ClientEquipment) => {
    updateDraft(uid, {
      mode: 'catalogo',
      stockEquipmentId: eq.id,
      selectedCatalogKey: '',
      fromStockBadge: true,
      brand: eq.brand,
      model: eq.model,
      serialNumber: eq.serialNumber,
      assetTag: eq.assetTag,
      colorMode: eq.colorMode === 'colorful' ? 'colorful' : 'monochrome',
    })
  }

  const handleSelectCatalogModel = (uid: string, entry: CatalogModelEntry) => {
    // Se tiver unidade disponível no estoque desse modelo, já sugere a primeira unidade em estoque;
    // se não tiver em estoque, seleciona o modelo sob encomenda sem bloquear o contrato!
    const availableUnit = entry.stockUnits.find(
      (u) => !eqDrafts.some((d) => d.uid !== uid && d.stockEquipmentId === u.id)
    )
    updateDraft(uid, {
      mode: 'catalogo',
      stockEquipmentId: availableUnit ? availableUnit.id : '',
      selectedCatalogKey: entry.key,
      fromStockBadge: Boolean(availableUnit),
      brand: entry.brand,
      model: entry.model,
      colorMode: entry.colorMode,
      technology: entry.technology,
      serialNumber: availableUnit ? availableUnit.serialNumber : '',
      assetTag: availableUnit ? availableUnit.assetTag : '',
    })
  }

  const updateDraft = (uid: string, patch: Partial<WizardEquipmentDraft>) => {
    setEqDrafts((prev) => prev.map((d) => (d.uid === uid ? { ...d, ...patch } : d)))
  }

  const removeDraft = (uid: string) => {
    setEqDrafts((prev) => (prev.length > 1 ? prev.filter((d) => d.uid !== uid) : prev))
  }

  const handleNext = () => {
    if (step === 1 && !customerId) return
    if (step < 5) setStep((s) => (s + 1) as 1 | 2 | 3 | 4 | 5)
  }

  const handleFinish = () => {
    if (!selectedCustomer) return
    const year = new Date().getFullYear()
    const autoNum = `${String(existingContractsCount + 1).padStart(3, '0')}/${year}`
    const finalNumber = contractNumber.trim() || autoNum
    const finalIdent = identification.trim() || finalNumber

    const newlyCreatedEquipments: ClientEquipment[] = []
    const contractPrinters = eqDrafts
      .map((d, idx) => {
        if (d.stockEquipmentId) {
          const found = equipments.find((e) => e.id === d.stockEquipmentId)
          if (found) {
            return {
              id: found.id,
              serialNumber: found.serialNumber,
              modelName: found.model,
              manufacturerName: found.brand,
              assetTag: found.assetTag,
              colorMode: found.colorMode,
              technology: d.technology,
              franchise: franchiseModel === 'individual' ? d.franchise : franchiseTotal,
              fixedCost: 0,
            }
          }
        }
        if (d.model.trim() || d.serialNumber.trim()) {
          const newEqId = `eq-ctr-${Date.now()}-${idx}`
          newlyCreatedEquipments.push({
            id: newEqId,
            companyId: selectedCustomer.id,
            companyName: selectedCustomer.tradeName,
            model: d.model.trim() || 'Equipamento Locado',
            brand: d.brand.trim() || 'Brother',
            type: 'multifuncional',
            colorMode: d.colorMode,
            connectionType: 'Rede',
            printwayyStatus: 'countManual',
            contractName: finalIdent,
            serialNumber: d.serialNumber.trim() || 'A definir',
            assetTag: d.assetTag.trim() || '-',
            department: 'Unidade Principal',
            installationDate: formatDateBr(startDate),
            status: 'operacional',
            currentCounterMono: 0,
            tonerBlack: -1,
            hasSupplyReading: false,
            drumLife: -1,
          })
          return {
            id: newEqId,
            serialNumber: d.serialNumber.trim() || 'A definir',
            modelName: d.model.trim() || 'Equipamento Locado',
            manufacturerName: d.brand.trim() || 'Brother',
            assetTag: d.assetTag.trim() || '-',
            colorMode: d.colorMode,
            technology: d.technology,
            franchise: franchiseModel === 'individual' ? d.franchise : franchiseTotal,
            fixedCost: 0,
          }
        }
        return null
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)

    const parsedSurplusColor = surplusColor.trim() ? Number(surplusColor.replace(',', '.')) : null

    const newContract: ClientContract = {
      id: `ctr-${Date.now()}`,
      customerId: selectedCustomer.id,
      customerName: selectedCustomer.tradeName || selectedCustomer.name,
      contractNumber: finalNumber,
      contractType,
      identification: finalIdent,
      billingStartDay: Number(readingDay) || 1,
      readingDay: Number(readingDay) || undefined,
      dueDay: Number(dueDay) || undefined,
      durationMonths,
      startMonth: startDate ? startDate.slice(0, 7) : new Date().toISOString().slice(0, 7),
      endMonth: endDate ? endDate.slice(0, 7) : null,
      startDate,
      endDate: endDate || null,
      franchiseModel,
      franchiseTotal,
      surplusMono,
      surplusColor: parsedSurplusColor,
      billingDocumentType,
      penaltyType,
      penaltyValue,
      slaHours,
      adjustmentIndex,
      status: 'ativo',
      numberOfPrinters: contractPrinters.length || 1,
      monthlyValue: Math.round((Number(monthlyValue) || 0) * 100) / 100,
      costs: [
        {
          id: `cost-${Date.now()}`,
          type:
            franchiseModel === 'compartilhada'
              ? 'sharedQuotaAndFixedCostPerSurplusPage'
              : 'quotaAndFixedCostPerSurplusPage',
          quota: franchiseTotal,
          quotaCost: Number(monthlyValue) || 0,
          costPerPage: 0,
          costPerSurplusPage: Number(surplusMono) || 0,
        },
      ],
      printers: contractPrinters,
      manuallyEdited: true,
      sourceOrigin: 'manual',
    }

    onSaveContract(newContract, newlyCreatedEquipments)
    setStep(1)
    setCustomerId('')
    setClientQuery('')
    setContractNumber('')
    setIdentification('')
    onClose()
  }

  const totalProjectedRevenue = Math.round((Number(monthlyValue) || 0) * durationMonths * 100) / 100

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-[#0E0920]/75 backdrop-blur-sm overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl rounded-3xl bg-white border border-indigo-200/40 shadow-2xl overflow-hidden my-auto flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Rotta Premium */}
        <div className="bg-gradient-to-r from-[#160D33] via-[#25174E] to-[#3568FD] px-6 py-5 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/15 border border-white/20 flex items-center justify-center text-[#2CE3FD]">
              <FileCheck2 size={20} />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-black tracking-tight">Novo Contrato de Locação</h2>
              <p className="text-xs text-blue-100/80">
                Assistente guiado em 5 etapas • Pronto para gerar PDF e Word oficial da Rotta
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        {/* Stepper Visual */}
        <div className="bg-slate-50 border-b border-slate-200 px-6 py-3">
          <div className="grid grid-cols-5 gap-2">
            {STEPS.map((s) => {
              const isCurrent = step === s.num
              const isDone = step > s.num
              return (
                <button
                  key={s.num}
                  type="button"
                  onClick={() => {
                    if (s.num === 1 || customerId) setStep(s.num)
                  }}
                  className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    isCurrent
                      ? 'bg-[#25174E] text-white shadow-sm ring-2 ring-[#3568FD]/30'
                      : isDone
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : 'bg-white text-slate-400 border border-slate-200'
                  }`}
                >
                  {isDone ? <Check size={13} /> : <span className="font-mono text-[11px]">{s.num}.</span>}
                  <span className="hidden sm:inline">{s.label}</span>
                </button>
              )
            })}
          </div>
        </div>

        {/* Corpo do Passo Ativo */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5 text-xs bg-white">
          {/* ── PASSO 1: CLIENTE E PRAZO ── */}
          {step === 1 && (
            <div className="space-y-5">
              <div>
                <h3 className="text-sm font-black text-slate-900 mb-2">Que tipo de contrato é este? *</h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {(
                    [
                      {
                        id: 'impressoras',
                        label: 'Impressoras',
                        desc: 'Cobrança por página, com contador, franquia e excedente.',
                        icon: Printer,
                      },
                      {
                        id: 'equipamentos',
                        label: 'Equipamentos',
                        desc: 'Notebooks, monitores, roteadores. Valor mensal fixo.',
                        icon: Monitor,
                      },
                      {
                        id: 'servicos',
                        label: 'Serviços',
                        desc: 'Suporte, e-mail, backup e serviços de TI. Valor fixo.',
                        icon: Wrench,
                      },
                    ] as const
                  ).map((opt) => {
                    const Icon = opt.icon
                    const active = contractType === opt.id
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setContractType(opt.id)}
                        className={`text-left p-4 rounded-2xl border-2 transition-all cursor-pointer ${
                          active
                            ? 'border-[#3568FD] bg-blue-50/50 shadow-xs'
                            : 'border-slate-200 bg-white hover:border-slate-300'
                        }`}
                      >
                        <div className="flex items-center gap-2 font-extrabold text-slate-900">
                          <Icon size={15} className={active ? 'text-[#3568FD]' : 'text-slate-400'} />
                          {opt.label}
                        </div>
                        <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">{opt.desc}</p>
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* Seleção do Cliente */}
              <div className="space-y-2">
                <label className="block font-extrabold text-slate-800">Cliente *</label>
                <div className="relative">
                  <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={clientQuery}
                    onChange={(e) => setClientQuery(e.target.value)}
                    placeholder="Digite para buscar o cliente por nome ou CNPJ..."
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 py-2.5 text-xs focus:bg-white focus:border-[#3568FD] focus:outline-none"
                  />
                </div>
                <select
                  required
                  value={customerId}
                  onChange={(e) => setCustomerId(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 font-semibold text-slate-900 focus:border-[#3568FD] focus:outline-none"
                >
                  <option value="">Selecione o cliente ({filteredCompanies.length} disponíveis)...</option>
                  {filteredCompanies.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.tradeName} {c.cnpj ? `• ${c.cnpj}` : ''} {c.city ? `(${c.city})` : ''}
                    </option>
                  ))}
                </select>
              </div>

              {/* Prazo & Data de Início */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="block font-extrabold text-slate-800">Prazo (meses)</label>
                  <div className="flex items-center gap-2 flex-wrap">
                    <input
                      type="number"
                      min={1}
                      max={120}
                      value={durationMonths}
                      onChange={(e) => setDurationMonths(Math.max(1, Number(e.target.value)))}
                      className="w-20 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono font-bold text-slate-900"
                    />
                    {[3, 6, 12, 24, 36].map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setDurationMonths(m)}
                        className={`px-3 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                          durationMonths === m
                            ? 'bg-[#25174E] text-white'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        {m}m
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="block font-extrabold text-slate-800">Data de início</label>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-slate-900 focus:bg-white focus:border-[#3568FD] focus:outline-none"
                  />
                  {endDate && (
                    <span className="text-[11px] text-slate-500 block">
                      Término calculado: <strong className="text-slate-800">{formatDateBr(endDate)}</strong>
                    </span>
                  )}
                </div>
              </div>

              {/* Número, Identificação, Leitura e Vencimento */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Nº Contrato (opcional)</label>
                  <input
                    type="text"
                    value={contractNumber}
                    onChange={(e) => setContractNumber(e.target.value)}
                    placeholder={`Auto: ${String(existingContractsCount + 1).padStart(3, '0')}/${new Date().getFullYear()}`}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Identificação / Local</label>
                  <input
                    type="text"
                    value={identification}
                    onChange={(e) => setIdentification(e.target.value)}
                    placeholder="Ex: Matriz, Cascavel"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Dia da leitura</label>
                  <input
                    type="number"
                    min={1}
                    max={31}
                    value={readingDay}
                    onChange={(e) => setReadingDay(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Dia do vencimento</label>
                  <input
                    type="number"
                    min={1}
                    max={31}
                    value={dueDay}
                    onChange={(e) => setDueDay(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono"
                  />
                </div>
              </div>

              {/* Modelo de Franquia */}
              <div className="space-y-2">
                <label className="block font-extrabold text-slate-800">Modelo de franquia</label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setFranchiseModel('compartilhada')}
                    className={`text-left p-3.5 rounded-2xl border-2 cursor-pointer transition-all ${
                      franchiseModel === 'compartilhada'
                        ? 'border-[#3568FD] bg-blue-50/50'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="font-bold text-slate-900">Compartilhada entre os equipamentos</div>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Uma franquia única para o contrato inteiro. A sobra de um cobre o excesso do outro.
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setFranchiseModel('individual')}
                    className={`text-left p-3.5 rounded-2xl border-2 cursor-pointer transition-all ${
                      franchiseModel === 'individual'
                        ? 'border-[#3568FD] bg-blue-50/50'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="font-bold text-slate-900">Individual por equipamento</div>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Cada equipamento tem sua franquia própria. A sobra de um não compensa outro.
                    </p>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ── PASSO 2: EQUIPAMENTOS ── */}
          {step === 2 && (
            <div className="space-y-4">
              {eqDrafts.map((draft, idx) => (
                <div
                  key={draft.uid}
                  className="rounded-2xl border border-slate-200 bg-slate-50/60 p-5 space-y-4"
                >
                  <div className="flex items-center justify-between">
                    <h4 className="font-black text-slate-900 text-sm">Equipamento {idx + 1}</h4>
                    {eqDrafts.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeDraft(draft.uid)}
                        className="inline-flex items-center gap-1 text-rose-600 hover:text-rose-800 font-bold cursor-pointer"
                      >
                        <Trash2 size={13} /> Remover
                      </button>
                    )}
                  </div>

                  {/* Escolher do Parque / Estoque Rotta vs Digitar modelo manualmente */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => updateDraft(draft.uid, { mode: 'catalogo' })}
                      className={`text-left p-3.5 rounded-xl border-2 cursor-pointer transition-all ${
                        draft.mode === 'catalogo'
                          ? 'border-[#3568FD] bg-white shadow-2xs'
                          : 'border-slate-200 bg-white/60'
                      }`}
                    >
                      <div className="font-bold text-slate-900 flex items-center gap-1.5 flex-wrap">
                        <Box size={13} className="text-[#3568FD]" />
                        <span>Modelos & Estoque Rotta</span>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          {stockUnits.length} em estoque
                        </span>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-[#25174E] border border-indigo-200">
                          {catalogModels.length} modelos
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Escolha do estoque pronta entrega ou qualquer modelo já locado pela Rotta (sob encomenda).
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateDraft(draft.uid, {
                          mode: 'nova',
                          stockEquipmentId: '',
                          selectedCatalogKey: '',
                          fromStockBadge: false,
                        })
                      }
                      className={`text-left p-3.5 rounded-xl border-2 cursor-pointer transition-all ${
                        draft.mode === 'nova'
                          ? 'border-[#3568FD] bg-white shadow-2xs'
                          : 'border-slate-200 bg-white/60'
                      }`}
                    >
                      <div className="font-bold text-slate-900">Digitar outro modelo manualmente</div>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Use para um equipamento novo que ainda não existe no parque da Rotta.
                      </p>
                    </button>
                  </div>

                  {draft.mode === 'catalogo' ? (
                    <div className="space-y-3">
                      {/* Busca rápida de modelos e séries */}
                      <div className="relative">
                        <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                          type="text"
                          value={eqSearch}
                          onChange={(e) => setEqSearch(e.target.value)}
                          placeholder="Buscar por marca, modelo (ex: DCP-L5652DN, Epson L6190) ou série..."
                          className="w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 py-2 text-xs focus:border-[#3568FD] focus:outline-none"
                        />
                      </div>

                      {/* Lista unificada: Todos os modelos do parque + status de Estoque */}
                      <div className="max-h-60 overflow-y-auto rounded-xl border border-slate-200 bg-white divide-y divide-slate-100">
                        {(() => {
                          const q = eqSearch.trim().toLowerCase()
                          const matchingModels = catalogModels.filter(
                            (m) =>
                              !q ||
                              m.brand.toLowerCase().includes(q) ||
                              m.model.toLowerCase().includes(q) ||
                              m.stockUnits.some((u) => (u.serialNumber || '').toLowerCase().includes(q))
                          )
                          if (matchingModels.length === 0) {
                            return (
                              <div className="p-5 text-center text-slate-400 text-xs">
                                Nenhum modelo encontrado para "{eqSearch}". Use "Digitar outro modelo manualmente" acima.
                              </div>
                            )
                          }
                          return matchingModels.map((entry) => {
                            const isSelected =
                              draft.selectedCatalogKey === entry.key ||
                              (draft.brand === entry.brand && draft.model === entry.model)
                            const hasStock = entry.inStockCount > 0

                            return (
                              <div key={entry.key} className="p-2.5 hover:bg-indigo-50/30 transition-colors">
                                <button
                                  type="button"
                                  onClick={() => handleSelectCatalogModel(draft.uid, entry)}
                                  className={`w-full text-left flex items-center justify-between gap-2 p-2 rounded-lg cursor-pointer transition-all ${
                                    isSelected
                                      ? 'bg-blue-50 ring-2 ring-[#3568FD]'
                                      : 'hover:bg-slate-50'
                                  }`}
                                >
                                  <div className="min-w-0">
                                    <div className="font-extrabold text-slate-900 flex items-center gap-2 flex-wrap">
                                      <span>
                                        {entry.brand} {entry.model}
                                      </span>
                                      <span className="text-[10px] font-semibold text-slate-500">
                                        ({entry.colorMode === 'colorful' ? 'Colorida' : 'Mono'} • {entry.technology})
                                      </span>
                                    </div>
                                    <div className="text-[10px] text-slate-500 mt-0.5">
                                      {entry.inUseCount > 0
                                        ? `${entry.inUseCount} unidade(s) locada(s) em clientes`
                                        : 'Disponível exclusivamente no estoque'}
                                    </div>
                                  </div>

                                  <div className="shrink-0 flex items-center gap-1.5">
                                    {hasStock ? (
                                      <span className="px-2.5 py-1 rounded-full text-[10px] font-extrabold bg-emerald-100 text-emerald-800 border border-emerald-300">
                                        ✓ EM ESTOQUE ({entry.inStockCount})
                                      </span>
                                    ) : (
                                      <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                                        Em uso • Sob encomenda
                                      </span>
                                    )}
                                  </div>
                                </button>

                                {/* Se este modelo tiver unidades físicas em estoque e estiver selecionado, permite escolher o S/N exato */}
                                {isSelected && entry.stockUnits.length > 0 && (
                                  <div className="mt-2 ml-2 pl-3 border-l-2 border-emerald-300 space-y-1.5">
                                    <span className="text-[10px] font-extrabold uppercase text-emerald-700 block">
                                      Unidades em estoque disponíveis para alocar agora:
                                    </span>
                                    <div className="flex flex-wrap gap-1.5">
                                      {entry.stockUnits.map((unit) => {
                                        const unitSelected = draft.stockEquipmentId === unit.id
                                        return (
                                          <button
                                            key={unit.id}
                                            type="button"
                                            onClick={() => handleSelectStockUnit(draft.uid, unit)}
                                            className={`px-2.5 py-1 rounded-lg text-[11px] font-mono font-bold border cursor-pointer ${
                                              unitSelected
                                                ? 'bg-emerald-600 text-white border-emerald-700'
                                                : 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                                            }`}
                                          >
                                            S/N: {unit.serialNumber || unit.assetTag}
                                          </button>
                                        )
                                      })}
                                      <button
                                        type="button"
                                        onClick={() =>
                                          updateDraft(draft.uid, {
                                            stockEquipmentId: '',
                                            fromStockBadge: false,
                                            serialNumber: '',
                                            assetTag: '',
                                          })
                                        }
                                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                                          !draft.stockEquipmentId
                                            ? 'bg-amber-600 text-white border-amber-700'
                                            : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                                        }`}
                                      >
                                        Adquirir nova unidade deste modelo
                                      </button>
                                    </div>
                                  </div>
                                )}
                              </div>
                            )
                          })
                        })()}
                      </div>

                      {/* Resumo do modelo escolhido + S/N opcional (quando sob encomenda) */}
                      {draft.model && (
                        <div className="rounded-xl bg-white border border-indigo-200 p-3.5 space-y-2.5">
                          <div className="flex items-center justify-between flex-wrap gap-2">
                            <span className="font-extrabold text-[#160D33]">
                              Selecionado: {draft.brand} {draft.model}
                            </span>
                            {draft.stockEquipmentId ? (
                              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-100 text-emerald-800">
                                ✓ Alocando do Estoque Rotta (S/N {draft.serialNumber})
                              </span>
                            ) : (
                              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                                Modelo sob encomenda — S/N pode ser preenchido depois na instalação
                              </span>
                            )}
                          </div>
                          {!draft.stockEquipmentId && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                              <div>
                                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                                  Número de Série (opcional)
                                </label>
                                <input
                                  type="text"
                                  value={draft.serialNumber}
                                  onChange={(e) => updateDraft(draft.uid, { serialNumber: e.target.value })}
                                  placeholder="Deixe vazio se ainda vai adquirir"
                                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-mono text-xs"
                                />
                              </div>
                              <div>
                                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                                  Patrimônio (opcional)
                                </label>
                                <input
                                  type="text"
                                  value={draft.assetTag}
                                  onChange={(e) => updateDraft(draft.uid, { assetTag: e.target.value })}
                                  placeholder="Ex: PAT-0120"
                                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-mono text-xs"
                                />
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <span className="block text-[10px] font-extrabold uppercase text-slate-500 mb-1.5">
                            Tecnologia
                          </span>
                          <div className="grid grid-cols-2 gap-2">
                            {(['Laser', 'Jato de Tinta'] as const).map((tech) => (
                              <button
                                key={tech}
                                type="button"
                                onClick={() => updateDraft(draft.uid, { technology: tech })}
                                className={`py-2.5 px-3 rounded-xl border-2 font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                                  draft.technology === tech
                                    ? 'border-[#3568FD] bg-blue-50 text-[#25174E]'
                                    : 'border-slate-200 bg-white text-slate-600'
                                }`}
                              >
                                {tech === 'Laser' ? <Zap size={13} /> : <Droplets size={13} />}
                                {tech}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div>
                          <span className="block text-[10px] font-extrabold uppercase text-slate-500 mb-1.5">
                            Cor
                          </span>
                          <div className="grid grid-cols-2 gap-2">
                            {(
                              [
                                { id: 'monochrome', label: 'Monocromática' },
                                { id: 'colorful', label: 'Colorida' },
                              ] as const
                            ).map((col) => (
                              <button
                                key={col.id}
                                type="button"
                                onClick={() => updateDraft(draft.uid, { colorMode: col.id })}
                                className={`py-2.5 px-3 rounded-xl border-2 font-bold cursor-pointer ${
                                  draft.colorMode === col.id
                                    ? 'border-[#3568FD] bg-blue-50 text-[#25174E]'
                                    : 'border-slate-200 bg-white text-slate-600'
                                }`}
                              >
                                {col.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        <div>
                          <label className="block font-bold text-slate-700 mb-1">Marca</label>
                          <input
                            type="text"
                            value={draft.brand}
                            onChange={(e) => updateDraft(draft.uid, { brand: e.target.value })}
                            placeholder="Brother, Epson..."
                            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2"
                          />
                        </div>
                        <div>
                          <label className="block font-bold text-slate-700 mb-1">Modelo</label>
                          <input
                            type="text"
                            value={draft.model}
                            onChange={(e) => updateDraft(draft.uid, { model: e.target.value })}
                            placeholder="Ex: DCP-L5512DN"
                            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2"
                          />
                        </div>
                        <div>
                          <label className="block font-bold text-slate-700 mb-1">Número de Série</label>
                          <input
                            type="text"
                            value={draft.serialNumber}
                            onChange={(e) => updateDraft(draft.uid, { serialNumber: e.target.value })}
                            placeholder="S/N da máquina"
                            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono"
                          />
                        </div>
                        <div>
                          <label className="block font-bold text-slate-700 mb-1">Patrimônio</label>
                          <input
                            type="text"
                            value={draft.assetTag}
                            onChange={(e) => updateDraft(draft.uid, { assetTag: e.target.value })}
                            placeholder="Ex: PAT-0120"
                            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono"
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              ))}

              <button
                type="button"
                onClick={handleAddDraft}
                className="w-full py-3 rounded-2xl border-2 border-dashed border-slate-300 hover:border-[#3568FD] hover:text-[#3568FD] text-slate-600 font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Plus size={15} /> Adicionar outro equipamento
              </button>
            </div>
          )}

          {/* ── PASSO 3: VALORES DO CONTRATO ── */}
          {step === 3 && (
            <div className="space-y-5">
              <div className="p-4 rounded-2xl bg-gradient-to-r from-indigo-50 to-blue-50 border border-indigo-200/70 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-extrabold text-[#25174E] mb-1">
                    Franquia mensal total (págs/mês)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={franchiseTotal}
                    onChange={(e) => setFranchiseTotal(Number(e.target.value))}
                    className="w-full rounded-xl border border-indigo-200 bg-white px-3.5 py-2.5 font-mono text-base font-black text-slate-900"
                  />
                  <span className="text-[11px] text-slate-500 mt-1 block">
                    Modelo selecionado:{' '}
                    <strong>{franchiseModel === 'compartilhada' ? 'Compartilhada' : 'Individual por equipamento'}</strong>
                  </span>
                </div>

                <div>
                  <label className="block font-extrabold text-[#25174E] mb-1">
                    Mensalidade escolhida (R$) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min={0}
                    value={monthlyValue}
                    onChange={(e) => setMonthlyValue(Number(e.target.value))}
                    className="w-full rounded-xl border border-indigo-200 bg-white px-3.5 py-2.5 font-mono text-base font-black text-emerald-700"
                  />
                  <span className="text-[11px] text-slate-500 mt-1 block">
                    Valor fixo mensal da locação no contrato e Anexo 01.
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Excedente monocromático (R$/pág)
                  </label>
                  <input
                    type="number"
                    step="0.001"
                    min={0}
                    value={surplusMono}
                    onChange={(e) => setSurplusMono(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 font-mono font-bold text-slate-900 focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Excedente colorido (R$/pág — opcional)
                  </label>
                  <input
                    type="text"
                    value={surplusColor}
                    onChange={(e) => setSurplusColor(e.target.value)}
                    placeholder="Vazio = mesmo valor monocromático"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 font-mono text-slate-900 focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block font-bold text-slate-700 mb-1.5">Documento do fechamento</label>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setBillingDocumentType('fatura')}
                      className={`py-2 px-2 rounded-xl font-bold border-2 cursor-pointer ${
                        billingDocumentType === 'fatura'
                          ? 'border-[#25174E] bg-[#25174E] text-white'
                          : 'border-slate-200 bg-white text-slate-600'
                      }`}
                    >
                      Fatura de locação
                    </button>
                    <button
                      type="button"
                      onClick={() => setBillingDocumentType('nfse')}
                      className={`py-2 px-2 rounded-xl font-bold border-2 cursor-pointer ${
                        billingDocumentType === 'nfse'
                          ? 'border-[#25174E] bg-[#25174E] text-white'
                          : 'border-slate-200 bg-white text-slate-600'
                      }`}
                    >
                      NFS-e de locação
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1.5">Prazo SLA técnico (horas úteis)</label>
                  <select
                    value={slaHours}
                    onChange={(e) => setSlaHours(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 font-bold text-slate-800"
                  >
                    <option value={4}>Até 4 horas úteis</option>
                    <option value={8}>Até 8 horas úteis</option>
                    <option value={24}>Até 24 horas úteis</option>
                    <option value={48}>Até 48 horas úteis</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1.5">Índice de reajuste anual</label>
                  <select
                    value={adjustmentIndex}
                    onChange={(e) => setAdjustmentIndex(e.target.value as 'IGPM-FGV' | 'IPCA' | 'Sem reajuste')}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 font-bold text-slate-800"
                  >
                    <option value="IGPM-FGV">IGPM-FGV</option>
                    <option value="IPCA">IPCA</option>
                    <option value="Sem reajuste">Sem reajuste</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* ── PASSO 4: MULTA CONTRATUAL (5 opções exatas do print!) ── */}
          {step === 4 && (
            <div className="space-y-3">
              {(
                [
                  {
                    id: 'multiplo',
                    title: 'Múltiplo da mensalidade',
                    desc: 'O cliente paga um número de mensalidades como multa por rescisão antecipada.',
                    inputLabel: 'Número de mensalidades',
                    defaultVal: 3,
                  },
                  {
                    id: 'aviso_previo',
                    title: 'Aviso prévio',
                    desc: 'Sem multa financeira: o cliente comunica com antecedência. Você escolhe quantos dias.',
                    inputLabel: 'Dias de aviso prévio',
                    defaultVal: 90,
                  },
                  {
                    id: 'valor_fixo',
                    title: 'Valor fixo',
                    desc: 'Um valor exato em R$ definido diretamente no contrato.',
                    inputLabel: 'Valor fixo (R$)',
                    defaultVal: 500,
                  },
                  {
                    id: 'decrescente',
                    title: 'Valor variável decrescente',
                    desc: 'Percentual sobre o saldo de meses restantes do contrato (ex.: 40% do saldo).',
                    inputLabel: 'Percentual do saldo (%)',
                    defaultVal: 40,
                  },
                  {
                    id: 'sem_multa',
                    title: 'Sem multa contratual',
                    desc: 'Nenhuma penalidade financeira em caso de rescisão.',
                    inputLabel: null,
                    defaultVal: 0,
                  },
                ] as const
              ).map((opt) => {
                const active = penaltyType === opt.id
                return (
                  <div
                    key={opt.id}
                    onClick={() => {
                      setPenaltyType(opt.id)
                      if (opt.id !== penaltyType) setPenaltyValue(opt.defaultVal)
                    }}
                    className={`p-4 rounded-2xl border-2 transition-all cursor-pointer ${
                      active
                        ? 'border-[#3568FD] bg-blue-50/40 shadow-xs'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center gap-2 font-extrabold text-slate-900">
                      <span
                        className={`w-3.5 h-3.5 rounded-full border-2 flex items-center justify-center ${
                          active ? 'border-[#3568FD]' : 'border-slate-300'
                        }`}
                      >
                        {active && <span className="w-2 h-2 rounded-full bg-[#3568FD]" />}
                      </span>
                      {opt.title}
                    </div>
                    <p className="text-[11px] text-slate-500 mt-1 pl-5">{opt.desc}</p>
                    {active && opt.inputLabel && (
                      <div className="mt-3 pl-5" onClick={(e) => e.stopPropagation()}>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">
                          {opt.inputLabel}
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={penaltyValue}
                          onChange={(e) => setPenaltyValue(Number(e.target.value))}
                          className="w-36 rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono font-bold text-slate-900"
                        />
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}

          {/* ── PASSO 5: RESUMO E PROJEÇÃO FINANCEIRA ── */}
          {step === 5 && (
            <div className="space-y-5">
              <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5 space-y-2.5">
                <h3 className="text-sm font-black text-[#25174E] flex items-center gap-2 mb-3">
                  <Sparkles size={15} className="text-[#3568FD]" />
                  Resumo do Contrato
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-y-2 gap-x-6 text-xs">
                  <div>
                    <span className="text-slate-500">Cliente:</span>{' '}
                    <strong className="text-slate-900">{selectedCustomer?.tradeName || '—'}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Tipo de contrato:</span>{' '}
                    <strong className="text-slate-900 capitalize">{contractType}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Número:</span>{' '}
                    <strong className="font-mono text-[#3568FD]">
                      {contractNumber.trim() || `${String(existingContractsCount + 1).padStart(3, '0')}/${new Date().getFullYear()} (automático)`}
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Leitura / Vencimento:</span>{' '}
                    <strong className="text-slate-900">Dia {readingDay || '—'} / Dia {dueDay || '—'}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Prazo:</span>{' '}
                    <strong className="text-slate-900">
                      {durationMonths} meses ({formatDateBr(startDate)} → {formatDateBr(endDate)})
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Mensalidade:</span>{' '}
                    <strong className="font-mono text-emerald-700">{formatBRL(monthlyValue)}/mês</strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Franquia:</span>{' '}
                    <strong className="text-slate-900">
                      {franchiseTotal.toLocaleString('pt-BR')} págs/mês ({franchiseModel})
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Excedente P&B:</span>{' '}
                    <strong className="font-mono text-slate-900">
                      R$ {surplusMono.toFixed(4).replace('.', ',')}/pág
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Equipamentos:</span>{' '}
                    <strong className="text-slate-900">{eqDrafts.length} equipamento(s)</strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Multa rescisória:</span>{' '}
                    <strong className="text-slate-900">
                      {penaltyType === 'multiplo' && `${penaltyValue} mensalidades`}
                      {penaltyType === 'aviso_previo' && `Aviso prévio de ${penaltyValue} dias`}
                      {penaltyType === 'valor_fixo' && formatBRL(penaltyValue)}
                      {penaltyType === 'decrescente' && `${penaltyValue}% do saldo restante`}
                      {penaltyType === 'sem_multa' && 'Sem multa contratual'}
                    </strong>
                  </div>
                </div>
              </div>

              <div className="rounded-2xl bg-gradient-to-r from-[#160D33] to-[#25174E] p-5 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <span className="text-[11px] uppercase tracking-wider font-bold text-[#2CE3FD]">
                    Projeção Financeira do Contrato ({durationMonths} meses)
                  </span>
                  <div className="text-2xl font-black font-mono mt-1">{formatBRL(totalProjectedRevenue)}</div>
                  <span className="text-[11px] text-blue-200/80">
                    Faturamento base garantido no período (sem excedentes)
                  </span>
                </div>
                <div className="text-xs text-right text-blue-100">
                  <div>Documento: <strong>{billingDocumentType === 'nfse' ? 'NFS-e de locação' : 'Fatura de locação'}</strong></div>
                  <div>Reajuste: <strong>{adjustmentIndex}</strong> • SLA: <strong>{slaHours}h úteis</strong></div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Rodapé de Navegação do Wizard */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
          <button
            type="button"
            onClick={() => (step > 1 ? setStep((s) => (s - 1) as 1 | 2 | 3 | 4 | 5) : onClose())}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-xs font-bold text-slate-700 cursor-pointer"
          >
            <ArrowLeft size={14} />
            {step > 1 ? 'Anterior' : 'Cancelar'}
          </button>

          {step < 5 ? (
            <button
              type="button"
              disabled={step === 1 && !customerId}
              onClick={handleNext}
              className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#25174E] to-[#3568FD] hover:opacity-95 disabled:opacity-40 text-white text-xs font-bold shadow-md cursor-pointer"
            >
              Próximo
              <ArrowRight size={14} />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleFinish}
              className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-500 hover:opacity-95 text-white text-xs font-black shadow-md cursor-pointer"
            >
              <Check size={15} />
              Salvar Contrato
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
