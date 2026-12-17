import { useState, useMemo } from 'react'
import {
  ArrowLeft,
  Pencil,
  Check,
  X,
  FileText,
  FileSpreadsheet,
  Printer,
  AlertTriangle,
  Plus,
  Trash2,
  RefreshCw,
  Calendar,
  TrendingUp,
  DollarSign,
  SlidersHorizontal,
  ShieldCheck,
  ArrowRightLeft,
  Ban,
  Clock,
  Receipt,
  Package,
  Building2,
  CheckCircle2,
  Box,
  ExternalLink,
  Download,
  Upload,
  Paperclip,
} from 'lucide-react'
import type {
  ClientCompany,
  ClientContract,
  ClientEquipment,
  ClientInvoice,
  ContractChangeEntry,
} from '../../../types/clientPortal'
import { openPrintAsPDF } from '../../../utils/contractDocumentGenerator'
import {
  uploadContractPdfToStorage,
  openProtectedContractPdf,
} from '../../../services/databaseService'
import { buildRottaEquipmentCatalog } from '../../../utils/equipmentCatalog'

interface ContractEditorModalProps {
  contract: ClientContract | null
  company: ClientCompany | undefined
  allCompanies: ClientCompany[]
  allContracts?: ClientContract[]
  allEquipments: ClientEquipment[]
  allInvoices: ClientInvoice[]
  onClose: () => void
  onUpdateContract: (updated: ClientContract, toastMsg: string) => void
  onUpdateCompany?: (updatedCompany: ClientCompany, toastMsg: string) => void
  onUpdateEquipments?: (updatedEquipments: ClientEquipment[]) => void
  onOpenPrinterDrawer?: (eq: ClientEquipment) => void
  onGenerateDoc: (
    contract: ClientContract,
    type:
      | 'contrato_pdf'
      | 'contrato_word'
      | 'proposta_completa_pdf'
      | 'proposta_resumida_pdf'
  ) => void
}

type ActiveSubAction =
  | null
  | 'edit_number'
  | 'edit_reading_day'
  | 'edit_due_day'
  | 'edit_start_date'
  | 'reajuste'
  | 'corrigir_mensalidade'
  | 'alterar_excedente'
  | 'alterar_franquia'
  | 'adicionar_item'
  | 'renovar'
  | 'corrigir_termino'
  | 'editar_clausulas'
  | 'encerrar'
  | 'transferir'
  | 'editar_cadastro_fiscal'

function formatBRL(v: number): string {
  return (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

function formatDateBr(dateStr?: string | null): string {
  if (!dateStr) return '—'
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    const [y, m, d] = dateStr.split('-')
    return `${d}/${m}/${y}`
  }
  if (/^\d{4}-\d{2}$/.test(dateStr)) {
    const [y, m] = dateStr.split('-')
    return `${m}/${y}`
  }
  return dateStr
}

function nowPtBr(): string {
  return new Date().toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function calcMonthsDiff(start?: string | null, end?: string | null): number | null {
  if (!start || !end) return null
  const s = start.slice(0, 7).split('-').map(Number)
  const e = end.slice(0, 7).split('-').map(Number)
  if (s.length < 2 || e.length < 2) return null
  const diff = (e[0] - s[0]) * 12 + (e[1] - s[1])
  return diff > 0 ? diff : null
}

function addMonthsIso(iso: string, months: number): string {
  const base = /^\d{4}-\d{2}-\d{2}$/.test(iso) ? iso : `${iso.slice(0, 7)}-01`
  const [y, m, d] = base.split('-').map(Number)
  const dt = new Date(y, m - 1 + months, d || 1)
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`
}

function getPenaltyLabel(ct: ClientContract): string {
  switch (ct.penaltyType) {
    case 'multiplo':
      return `${ct.penaltyValue || 3} mensalidades`
    case 'aviso_previo':
      return `Aviso prévio ${ct.penaltyValue || 90} dias`
    case 'valor_fixo':
      return `Fixo ${formatBRL(ct.penaltyValue || 0)}`
    case 'decrescente':
      return `${ct.penaltyValue || 40}% saldo restante`
    case 'sem_multa':
      return 'Sem multa'
    default:
      return 'Não definida'
  }
}

export function ContractEditorModal({
  contract,
  company,
  allCompanies,
  allContracts = [],
  allEquipments,
  allInvoices,
  onClose,
  onUpdateContract,
  onUpdateCompany,
  onUpdateEquipments,
  onOpenPrinterDrawer,
  onGenerateDoc,
}: ContractEditorModalProps) {
  const [subAction, setSubAction] = useState<ActiveSubAction>(null)
  const [showClosingsHistory, setShowClosingsHistory] = useState(false)

  // Estados temporários dos sub-modais
  const [tmpNumber, setTmpNumber] = useState('')
  const [tmpDay, setTmpDay] = useState('')
  const [tmpDate, setTmpDate] = useState('')
  const [tmpIndefinite, setTmpIndefinite] = useState(false)
  const [tmpPct, setTmpPct] = useState('0')
  const [tmpMonthly, setTmpMonthly] = useState('')
  const [tmpReason, setTmpReason] = useState('')
  const [tmpSurplusMono, setTmpSurplusMono] = useState('')
  const [tmpSurplusColor, setTmpSurplusColor] = useState('')
  const [tmpFranchiseModel, setTmpFranchiseModel] = useState<'compartilhada' | 'individual'>('compartilhada')
  const [tmpFranchiseTotal, setTmpFranchiseTotal] = useState('')
  const [tmpRenewMonths, setTmpRenewMonths] = useState(12)

  // Cláusulas (Multa, SLA, Reajuste)
  const [tmpPenaltyType, setTmpPenaltyType] = useState<NonNullable<ClientContract['penaltyType']>>('multiplo')
  const [tmpPenaltyValue, setTmpPenaltyValue] = useState('3')
  const [tmpSlaHours, setTmpSlaHours] = useState('48')
  const [tmpAdjustmentIndex, setTmpAdjustmentIndex] = useState<NonNullable<ClientContract['adjustmentIndex']>>('IGPM-FGV')

  // Adicionar item ao contrato
  const [addItemMode, setAddItemMode] = useState<'estoque' | 'nova'>('estoque')
  const [selectedStockId, setSelectedStockId] = useState('')
  const [newPrBrand, setNewPrBrand] = useState('Brother')
  const [newPrModel, setNewPrModel] = useState('')
  const [newPrSerial, setNewPrSerial] = useState('')
  const [newPrColor, setNewPrColor] = useState<'monochrome' | 'colorful'>('monochrome')

  // Encerramento / Transferência
  const [closePenaltyNote, setClosePenaltyNote] = useState('Sem cobrança de multa (acordo entre as partes)')
  const [returnToStock, setReturnToStock] = useState(true)
  const [transferTargetId, setTransferTargetId] = useState('')

  // Pedido de compra
  const [poNumber, setPoNumber] = useState(contract?.purchaseOrderNumber || '')
  const [poDirty, setPoDirty] = useState(false)
  const [isUploadingPdf, setIsUploadingPdf] = useState(false)

  // Leitura inicial / valor mensal de uma impressora específica
  const [editingPrinterId, setEditingPrinterId] = useState<string | null>(null)
  const [editingPrinterMode, setEditingPrinterMode] = useState<'leitura' | 'valor' | null>(null)
  const [tmpPrMono, setTmpPrMono] = useState('')
  const [tmpPrColor, setTmpPrColor] = useState('')
  const [tmpPrValue, setTmpPrValue] = useState('')

  // Edição rápida fiscal/cadastral do cliente (IE, CNPJ, contato, tel, bairro, CEP)
  const [tmpCnpj, setTmpCnpj] = useState('')
  const [tmpIE, setTmpIE] = useState('')
  const [tmpContact, setTmpContact] = useState('')
  const [tmpPhone, setTmpPhone] = useState('')
  const [tmpNeighborhood, setTmpNeighborhood] = useState('')
  const [tmpZipCode, setTmpZipCode] = useState('')

  const { stockUnits: stockEquipments, catalogModels } = useMemo(
    () => buildRottaEquipmentCatalog(allEquipments, allContracts),
    [allEquipments, allContracts]
  )
  const [selectedCatalogModelKey, setSelectedCatalogModelKey] = useState('')

  const contractInvoices = useMemo(() => {
    if (!contract) return []
    return allInvoices
      .filter((inv) => inv.contractId === contract.id || inv.companyId === contract.customerId)
      .sort((a, b) => (b.monthKey || '').localeCompare(a.monthKey || ''))
      .slice(0, 12)
  }, [allInvoices, contract])

  if (!contract) return null

  const effectivePo = poDirty ? poNumber : contract.purchaseOrderNumber || ''
  const totalFranchise =
    contract.franchiseTotal ?? contract.costs.reduce((s, r) => s + (Number(r.quota) || 0), 0)
  const surplusMono =
    contract.surplusMono ??
    contract.costs.find((r) => r.costPerSurplusPage > 0)?.costPerSurplusPage ??
    null
  const isShared =
    contract.franchiseModel === 'compartilhada' ||
    (!contract.franchiseModel && contract.costs.some((c) => c.type.toLowerCase().includes('shared')))
  const computedMonths =
    contract.durationMonths || calcMonthsDiff(contract.startDate || contract.startMonth, contract.endDate || contract.endMonth)

  const appendHistory = (
    entry: Omit<ContractChangeEntry, 'id' | 'date' | 'author'>
  ): ContractChangeEntry[] => {
    const newItem: ContractChangeEntry = {
      id: `chg-${Date.now()}`,
      date: nowPtBr(),
      author: 'Douglas Rotta',
      ...entry,
    }
    return [newItem, ...(contract.changeHistory || [])]
  }

  const openAction = (action: ActiveSubAction) => {
    setSubAction(action)
    if (action === 'edit_number') setTmpNumber(contract.contractNumber || contract.identification || '')
    if (action === 'edit_reading_day') setTmpDay(String(contract.readingDay ?? contract.billingStartDay ?? ''))
    if (action === 'edit_due_day') setTmpDay(String(contract.dueDay ?? ''))
    if (action === 'edit_start_date')
      setTmpDate(contract.startDate || (contract.startMonth ? `${contract.startMonth}-01` : ''))
    if (action === 'reajuste') {
      setTmpPct('0')
      setTmpReason('Reajuste anual de ciclo')
    }
    if (action === 'corrigir_mensalidade') {
      setTmpMonthly(String(contract.monthlyValue))
      setTmpReason('')
    }
    if (action === 'alterar_excedente') {
      setTmpSurplusMono(surplusMono !== null ? String(surplusMono) : '0.08')
      setTmpSurplusColor(contract.surplusColor !== null && contract.surplusColor !== undefined ? String(contract.surplusColor) : '')
    }
    if (action === 'alterar_franquia') {
      setTmpFranchiseModel(isShared ? 'compartilhada' : 'individual')
      setTmpFranchiseTotal(String(totalFranchise))
    }
    if (action === 'adicionar_item') {
      setAddItemMode('estoque')
      setSelectedStockId('')
      setSelectedCatalogModelKey('')
      setNewPrBrand('Brother')
      setNewPrModel('')
      setNewPrSerial('')
      setNewPrColor('monochrome')
    }
    if (action === 'renovar') {
      setTmpRenewMonths(12)
      setTmpPct('0')
    }
    if (action === 'corrigir_termino') {
      setTmpDate(contract.endDate || (contract.endMonth ? `${contract.endMonth}-01` : ''))
      setTmpIndefinite(!contract.endDate && !contract.endMonth)
    }
    if (action === 'editar_clausulas') {
      setTmpPenaltyType(contract.penaltyType || 'multiplo')
      setTmpPenaltyValue(String(contract.penaltyValue ?? 3))
      setTmpSlaHours(String(contract.slaHours ?? 48))
      setTmpAdjustmentIndex(contract.adjustmentIndex || 'IGPM-FGV')
    }
    if (action === 'transferir') {
      setTransferTargetId('')
    }
    if (action === 'editar_cadastro_fiscal' && company) {
      setTmpCnpj(company.cnpj || '')
      setTmpIE(company.stateRegistration || '')
      setTmpContact(company.contactPerson || '')
      setTmpPhone(company.phone || '')
      setTmpNeighborhood(company.neighborhood || '')
      setTmpZipCode(company.zipCode || '')
    }
  }

  const handlePrintPrintersReport = () => {
    const rows = contract.printers
      .map(
        (pr, idx) => `
      <tr>
        <td>${idx + 1}</td>
        <td>${pr.manufacturerName} ${pr.modelName}</td>
        <td>${pr.serialNumber || '—'}</td>
        <td>${pr.colorMode === 'colorful' ? 'Colorida' : 'Monocromática'}</td>
        <td>${pr.initialCounterMono !== undefined ? pr.initialCounterMono.toLocaleString('pt-BR') : '—'}</td>
        <td>${pr.monthlyPrinterValue ? formatBRL(pr.monthlyPrinterValue) : 'Incluída na mensalidade'}</td>
      </tr>`
      )
      .join('')
    const html = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8"/><title>Relatório de Impressoras — ${contract.customerName}</title>
      <style>body{font-family:Arial,sans-serif;padding:24px;color:#0f172a;font-size:11pt;}table{width:100%;border-collapse:collapse;margin-top:16px;}th{background:#160D33;color:#fff;padding:8px;text-align:left;}td{border:1px solid #cbd5e1;padding:7px;}</style>
      </head><body>
      <h2>ROTTA TECNOLOGIA — Relatório de Equipamentos do Contrato</h2>
      <p><strong>Cliente:</strong> ${contract.customerName} &nbsp;|&nbsp; <strong>Contrato:</strong> ${contract.contractNumber || contract.identification} &nbsp;|&nbsp; <strong>Emissão:</strong> ${nowPtBr()}</p>
      <table><thead><tr><th>#</th><th>Equipamento</th><th>Série</th><th>Cor</th><th>Leitura Inicial</th><th>Valor Mensal</th></tr></thead><tbody>${rows || '<tr><td colspan="6">Nenhum equipamento vinculado.</td></tr>'}</tbody></table>
      </body></html>`
    openPrintAsPDF(html)
  }

  const handleSavePurchaseOrder = () => {
    const clean = effectivePo.trim()
    onUpdateContract(
      {
        ...contract,
        purchaseOrderNumber: clean || undefined,
        manuallyEdited: true,
        changeHistory: appendHistory({
          type: 'edicao_dados',
          summary: clean ? `Pedido de compra definido: ${clean}` : 'Pedido de compra removido',
          previousValue: contract.purchaseOrderNumber || '—',
          newValue: clean || '—',
        }),
      },
      'Pedido de compra salvo no contrato!'
    )
    setPoDirty(false)
  }

  const handleUploadAttachedPdf = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      alert('Selecione um arquivo PDF (.pdf).')
      return
    }
    setIsUploadingPdf(true)
    const res = await uploadContractPdfToStorage(contract.id, file)
    setIsUploadingPdf(false)
    if (!res.ok || !res.url) {
      alert(`Não foi possível enviar o PDF: ${res.error || 'verifique se o bucket contratos-pdfs foi criado no Supabase'}`)
      return
    }
    onUpdateContract(
      {
        ...contract,
        attachedPdfUrl: res.url,
        attachedPdfName: res.fileName || file.name,
        manuallyEdited: true,
        changeHistory: appendHistory({
          type: 'edicao_dados',
          summary: `Arquivo PDF anexado ao contrato: ${res.fileName || file.name}`,
          previousValue: contract.attachedPdfName || 'Nenhum',
          newValue: res.fileName || file.name,
        }),
      },
      'PDF anexado ao contrato e salvo no Supabase!'
    )
  }

  const handleToggleDocumentType = (docType: 'fatura' | 'nfse') => {
    if (contract.billingDocumentType === docType) return
    onUpdateContract(
      {
        ...contract,
        billingDocumentType: docType,
        manuallyEdited: true,
        changeHistory: appendHistory({
          type: 'edicao_dados',
          summary: `Documento de fechamento alterado para ${docType === 'nfse' ? 'NFS-e de locação' : 'Fatura de locação'}`,
          previousValue: contract.billingDocumentType === 'nfse' ? 'NFS-e' : 'Fatura',
          newValue: docType === 'nfse' ? 'NFS-e' : 'Fatura',
        }),
      },
      `Documento alterado para ${docType === 'nfse' ? 'NFS-e de locação' : 'Fatura de locação'}.`
    )
  }

  const handleRemovePrinter = (printerId: string) => {
    const target = contract.printers.find((p) => p.id === printerId)
    if (!target) return
    const nextPrinters = contract.printers.filter((p) => p.id !== printerId)
    onUpdateContract(
      {
        ...contract,
        printers: nextPrinters,
        numberOfPrinters: nextPrinters.length,
        manuallyEdited: true,
        changeHistory: appendHistory({
          type: 'retirada_item',
          summary: `Equipamento retirado do contrato e devolvido ao estoque: ${target.manufacturerName} ${target.modelName} (S/N ${target.serialNumber || '—'})`,
        }),
      },
      `Impressora ${target.modelName} retirada do contrato e enviada ao Estoque Rotta.`
    )
    if (onUpdateEquipments) {
      onUpdateEquipments(
        allEquipments.map((eq) =>
          eq.id === printerId
            ? {
                ...eq,
                companyId: '',
                companyName: 'Na sua empresa (Estoque)',
                contractName: undefined,
                printwayyStatus: 'inDealer',
                status: 'manutencao',
              }
            : eq
        )
      )
    }
  }

  const handleSavePrinterInline = (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingPrinterId || !editingPrinterMode) return
    const target = contract.printers.find((p) => p.id === editingPrinterId)
    if (!target) return

    const nextPrinters = contract.printers.map((p) => {
      if (p.id !== editingPrinterId) return p
      if (editingPrinterMode === 'leitura') {
        return {
          ...p,
          initialCounterMono: tmpPrMono.trim() ? Number(tmpPrMono) : undefined,
          initialCounterColor: tmpPrColor.trim() ? Number(tmpPrColor) : undefined,
        }
      }
      return {
        ...p,
        monthlyPrinterValue: tmpPrValue.trim() ? Number(tmpPrValue.replace(',', '.')) : undefined,
      }
    })

    onUpdateContract(
      {
        ...contract,
        printers: nextPrinters,
        manuallyEdited: true,
        changeHistory: appendHistory({
          type: 'edicao_dados',
          summary:
            editingPrinterMode === 'leitura'
              ? `Leitura inicial atualizada na ${target.modelName} (P&B: ${tmpPrMono || '—'})`
              : `Valor individual definido na ${target.modelName}: ${tmpPrValue ? formatBRL(Number(tmpPrValue.replace(',', '.'))) : 'removido'}`,
        }),
      },
      'Dados da impressora atualizados no contrato!'
    )
    setEditingPrinterId(null)
    setEditingPrinterMode(null)
  }

  const handleSubmitSubAction = (e: React.FormEvent) => {
    e.preventDefault()
    if (!subAction) return

    if (subAction === 'edit_number') {
      const val = tmpNumber.trim()
      onUpdateContract(
        {
          ...contract,
          contractNumber: val || undefined,
          manuallyEdited: true,
          changeHistory: appendHistory({
            type: 'edicao_dados',
            summary: `Número do contrato alterado para "${val || '—'}"`,
            previousValue: contract.contractNumber || contract.identification,
            newValue: val || '—',
          }),
        },
        'Número do contrato atualizado!'
      )
    } else if (subAction === 'edit_reading_day') {
      const num = Number(tmpDay)
      onUpdateContract(
        {
          ...contract,
          readingDay: num >= 1 && num <= 31 ? num : undefined,
          billingStartDay: num >= 1 && num <= 31 ? num : contract.billingStartDay,
          manuallyEdited: true,
          changeHistory: appendHistory({
            type: 'edicao_dados',
            summary: `Dia da leitura alterado para dia ${num}`,
            previousValue: String(contract.readingDay ?? contract.billingStartDay),
            newValue: String(num),
          }),
        },
        'Dia da leitura atualizado!'
      )
    } else if (subAction === 'edit_due_day') {
      const num = Number(tmpDay)
      onUpdateContract(
        {
          ...contract,
          dueDay: num >= 1 && num <= 31 ? num : undefined,
          manuallyEdited: true,
          changeHistory: appendHistory({
            type: 'edicao_dados',
            summary: `Dia de vencimento da fatura alterado para dia ${num}`,
            previousValue: contract.dueDay ? `Dia ${contract.dueDay}` : 'Não definido',
            newValue: `Dia ${num}`,
          }),
        },
        'Dia de vencimento atualizado!'
      )
    } else if (subAction === 'edit_start_date' && tmpDate) {
      const nextDuration = calcMonthsDiff(tmpDate, contract.endDate || contract.endMonth)
      onUpdateContract(
        {
          ...contract,
          startDate: tmpDate,
          startMonth: tmpDate.slice(0, 7),
          durationMonths: nextDuration || contract.durationMonths,
          manuallyEdited: true,
          changeHistory: appendHistory({
            type: 'edicao_dados',
            summary: `Data de início alterada para ${formatDateBr(tmpDate)}`,
            previousValue: formatDateBr(contract.startDate || contract.startMonth),
            newValue: formatDateBr(tmpDate),
          }),
        },
        'Data de início atualizada!'
      )
    } else if (subAction === 'reajuste') {
      const pct = Number(tmpPct.replace(',', '.')) || 0
      const nextVal = Math.round(contract.monthlyValue * (1 + pct / 100) * 100) / 100
      onUpdateContract(
        {
          ...contract,
          monthlyValue: nextVal,
          manuallyEdited: true,
          changeHistory: appendHistory({
            type: 'reajuste',
            summary:
              pct === 0
                ? `Ciclo revisado sem reajuste (0%). ${tmpReason}`.trim()
                : `Reajuste de ${pct.toFixed(2).replace('.', ',')}% aplicado (${tmpReason || 'ciclo anual'})`,
            previousValue: formatBRL(contract.monthlyValue),
            newValue: formatBRL(nextVal),
          }),
        },
        pct === 0 ? 'Revisão de reajuste registrada (0%).' : `Mensalidade reajustada para ${formatBRL(nextVal)}!`
      )
    } else if (subAction === 'corrigir_mensalidade') {
      const nextVal = Math.round((Number(tmpMonthly.replace(',', '.')) || 0) * 100) / 100
      onUpdateContract(
        {
          ...contract,
          monthlyValue: nextVal,
          manuallyEdited: true,
          changeHistory: appendHistory({
            type: 'correcao_mensalidade',
            summary: `Mensalidade corrigida manualmente${tmpReason ? ` (${tmpReason})` : ''}`,
            previousValue: formatBRL(contract.monthlyValue),
            newValue: formatBRL(nextVal),
          }),
        },
        `Mensalidade corrigida para ${formatBRL(nextVal)}!`
      )
    } else if (subAction === 'alterar_excedente') {
      const nextMono = Number(tmpSurplusMono.replace(',', '.')) || 0
      const nextColor = tmpSurplusColor.trim() ? Number(tmpSurplusColor.replace(',', '.')) : null
      onUpdateContract(
        {
          ...contract,
          surplusMono: nextMono,
          surplusColor: nextColor,
          manuallyEdited: true,
          changeHistory: appendHistory({
            type: 'alteracao_excedente',
            summary: `Preço da página excedente atualizado (P&B: R$ ${nextMono.toFixed(4).replace('.', ',')}${nextColor !== null ? `, Cor: R$ ${nextColor.toFixed(4).replace('.', ',')}` : ''})`,
            previousValue: surplusMono !== null ? `R$ ${surplusMono.toFixed(4).replace('.', ',')}` : '—',
            newValue: `R$ ${nextMono.toFixed(4).replace('.', ',')}`,
          }),
        },
        'Preço da página excedente atualizado!'
      )
    } else if (subAction === 'alterar_franquia') {
      const nextFr = Math.max(0, Number(tmpFranchiseTotal) || 0)
      onUpdateContract(
        {
          ...contract,
          franchiseModel: tmpFranchiseModel,
          franchiseTotal: nextFr,
          manuallyEdited: true,
          changeHistory: appendHistory({
            type: 'alteracao_franquia',
            summary: `Franquia alterada para ${nextFr.toLocaleString('pt-BR')} págs/mês (${tmpFranchiseModel})`,
            previousValue: `${totalFranchise.toLocaleString('pt-BR')} págs (${isShared ? 'compartilhada' : 'individual'})`,
            newValue: `${nextFr.toLocaleString('pt-BR')} págs (${tmpFranchiseModel})`,
          }),
        },
        'Franquia atualizada com sucesso!'
      )
    } else if (subAction === 'adicionar_item') {
      if (addItemMode === 'estoque' && selectedStockId) {
        const found = allEquipments.find((eq) => eq.id === selectedStockId)
        if (!found) return
        const nextPrinters = [
          ...contract.printers,
          {
            id: found.id,
            serialNumber: found.serialNumber,
            modelName: found.model,
            manufacturerName: found.brand,
            assetTag: found.assetTag,
            colorMode: found.colorMode,
            fixedCost: 0,
          },
        ]
        onUpdateContract(
          {
            ...contract,
            printers: nextPrinters,
            numberOfPrinters: nextPrinters.length,
            manuallyEdited: true,
            changeHistory: appendHistory({
              type: 'adicao_item',
              summary: `Equipamento adicionado do estoque: ${found.brand} ${found.model} (S/N ${found.serialNumber})`,
            }),
          },
          `Equipamento ${found.model} adicionado ao contrato!`
        )
        if (onUpdateEquipments) {
          onUpdateEquipments(
            allEquipments.map((eq) =>
              eq.id === found.id
                ? {
                    ...eq,
                    companyId: contract.customerId,
                    companyName: contract.customerName,
                    contractName: contract.contractNumber || contract.identification,
                    printwayyStatus: 'countManual',
                    status: 'operacional',
                  }
                : eq
            )
          )
        }
      } else if (addItemMode === 'estoque' && selectedCatalogModelKey) {
        const entry = catalogModels.find((m) => m.key === selectedCatalogModelKey)
        if (!entry) return
        const newId = `eq-ctr-${Date.now()}`
        const nextPrinters = [
          ...contract.printers,
          {
            id: newId,
            serialNumber: newPrSerial.trim() || 'A definir',
            modelName: entry.model,
            manufacturerName: entry.brand,
            assetTag: '-',
            colorMode: entry.colorMode,
            fixedCost: 0,
          },
        ]
        onUpdateContract(
          {
            ...contract,
            printers: nextPrinters,
            numberOfPrinters: nextPrinters.length,
            manuallyEdited: true,
            changeHistory: appendHistory({
              type: 'adicao_item',
              summary: `Modelo do parque adicionado (sob encomenda): ${entry.brand} ${entry.model}`,
            }),
          },
          `Modelo ${entry.brand} ${entry.model} adicionado ao contrato!`
        )
      } else if (addItemMode === 'nova' && newPrModel.trim()) {
        const newId = `eq-ctr-${Date.now()}`
        const nextPrinters = [
          ...contract.printers,
          {
            id: newId,
            serialNumber: newPrSerial.trim() || '—',
            modelName: newPrModel.trim(),
            manufacturerName: newPrBrand.trim() || 'Brother',
            assetTag: '-',
            colorMode: newPrColor,
            fixedCost: 0,
          },
        ]
        onUpdateContract(
          {
            ...contract,
            printers: nextPrinters,
            numberOfPrinters: nextPrinters.length,
            manuallyEdited: true,
            changeHistory: appendHistory({
              type: 'adicao_item',
              summary: `Nova impressora adicionada: ${newPrBrand} ${newPrModel} (S/N ${newPrSerial || '—'})`,
            }),
          },
          `Impressora ${newPrModel} adicionada ao contrato!`
        )
        if (onUpdateEquipments) {
          onUpdateEquipments([
            {
              id: newId,
              companyId: contract.customerId,
              companyName: contract.customerName,
              model: newPrModel.trim(),
              brand: newPrBrand.trim() || 'Brother',
              type: 'multifuncional',
              colorMode: newPrColor,
              connectionType: 'Rede',
              printwayyStatus: 'countManual',
              contractName: contract.contractNumber || contract.identification,
              serialNumber: newPrSerial.trim() || `SN-${Date.now().toString().slice(-6)}`,
              assetTag: '-',
              department: 'Unidade Principal',
              installationDate: new Date().toLocaleDateString('pt-BR'),
              status: 'operacional',
              currentCounterMono: 0,
              tonerBlack: -1,
              hasSupplyReading: false,
              drumLife: -1,
            },
            ...allEquipments,
          ])
        }
      }
    } else if (subAction === 'renovar') {
      const baseEnd = contract.endDate || (contract.endMonth ? `${contract.endMonth}-01` : new Date().toISOString().slice(0, 10))
      const nextEnd = addMonthsIso(baseEnd, tmpRenewMonths)
      const pct = Number(tmpPct.replace(',', '.')) || 0
      const nextVal = Math.round(contract.monthlyValue * (1 + pct / 100) * 100) / 100
      const nextDur = (computedMonths || 0) + tmpRenewMonths
      onUpdateContract(
        {
          ...contract,
          endDate: nextEnd,
          endMonth: nextEnd.slice(0, 7),
          durationMonths: nextDur,
          monthlyValue: nextVal,
          status: 'ativo',
          manuallyEdited: true,
          changeHistory: appendHistory({
            type: 'renovacao',
            summary: `Contrato renovado por +${tmpRenewMonths} meses (término ${formatDateBr(nextEnd)})${pct ? ` com reajuste de ${pct}%` : ''}`,
            previousValue: `${formatDateBr(contract.endDate || contract.endMonth)} • ${formatBRL(contract.monthlyValue)}`,
            newValue: `${formatDateBr(nextEnd)} • ${formatBRL(nextVal)}`,
          }),
        },
        `Contrato renovado até ${formatDateBr(nextEnd)}!`
      )
    } else if (subAction === 'corrigir_termino') {
      const nextEnd = tmpIndefinite ? null : tmpDate || null
      const nextDur = nextEnd ? calcMonthsDiff(contract.startDate || contract.startMonth, nextEnd) : undefined
      onUpdateContract(
        {
          ...contract,
          endDate: nextEnd,
          endMonth: nextEnd ? nextEnd.slice(0, 7) : null,
          durationMonths: nextDur ?? contract.durationMonths,
          manuallyEdited: true,
          changeHistory: appendHistory({
            type: 'correcao_termino',
            summary: nextEnd ? `Término corrigido para ${formatDateBr(nextEnd)}` : 'Prazo alterado para indeterminado',
            previousValue: formatDateBr(contract.endDate || contract.endMonth),
            newValue: nextEnd ? formatDateBr(nextEnd) : 'Indeterminado',
          }),
        },
        'Data de término atualizada!'
      )
    } else if (subAction === 'editar_clausulas') {
      const parsedPenaltyVal = Number(tmpPenaltyValue.replace(',', '.')) || 0
      const parsedSla = Math.max(1, Number(tmpSlaHours) || 48)
      onUpdateContract(
        {
          ...contract,
          penaltyType: tmpPenaltyType,
          penaltyValue: tmpPenaltyType === 'sem_multa' ? 0 : parsedPenaltyVal,
          slaHours: parsedSla,
          adjustmentIndex: tmpAdjustmentIndex,
          manuallyEdited: true,
          changeHistory: appendHistory({
            type: 'edicao_dados',
            summary: `Cláusulas jurídicas atualizadas: SLA ${parsedSla}h, Reajuste ${tmpAdjustmentIndex}, Multa ${tmpPenaltyType}`,
          }),
        },
        'Cláusulas jurídicas atualizadas!'
      )
    } else if (subAction === 'encerrar') {
      const printerIds = new Set(contract.printers.map((p) => p.id))
      onUpdateContract(
        {
          ...contract,
          status: 'encerrado',
          manuallyEdited: true,
          changeHistory: appendHistory({
            type: 'encerramento',
            summary: `Contrato encerrado. Decisão da multa: ${closePenaltyNote}. ${returnToStock ? 'Equipamentos devolvidos ao Estoque Rotta.' : ''}`,
          }),
        },
        'Contrato encerrado e histórico registrado.'
      )
      if (returnToStock && onUpdateEquipments && printerIds.size > 0) {
        onUpdateEquipments(
          allEquipments.map((eq) =>
            printerIds.has(eq.id)
              ? {
                  ...eq,
                  companyId: '',
                  companyName: 'Na sua empresa (Estoque)',
                  contractName: undefined,
                  printwayyStatus: 'inDealer',
                  status: 'manutencao',
                }
              : eq
          )
        )
      }
    } else if (subAction === 'transferir' && transferTargetId) {
      const targetComp = allCompanies.find((c) => c.id === transferTargetId)
      if (!targetComp) return
      const printerIds = new Set(contract.printers.map((p) => p.id))
      onUpdateContract(
        {
          ...contract,
          customerId: targetComp.id,
          customerName: targetComp.tradeName || targetComp.name,
          manuallyEdited: true,
          changeHistory: appendHistory({
            type: 'transferencia',
            summary: `Contrato transferido de "${contract.customerName}" para "${targetComp.tradeName || targetComp.name}"`,
            previousValue: contract.customerName,
            newValue: targetComp.tradeName || targetComp.name,
          }),
        },
        `Contrato transferido para ${targetComp.tradeName || targetComp.name}!`
      )
      if (onUpdateEquipments && printerIds.size > 0) {
        onUpdateEquipments(
          allEquipments.map((eq) =>
            printerIds.has(eq.id)
              ? {
                  ...eq,
                  companyId: targetComp.id,
                  companyName: targetComp.tradeName || targetComp.name,
                }
              : eq
          )
        )
      }
    } else if (subAction === 'editar_cadastro_fiscal' && company && onUpdateCompany) {
      onUpdateCompany(
        {
          ...company,
          cnpj: tmpCnpj.trim(),
          stateRegistration: tmpIE.trim(),
          contactPerson: tmpContact.trim(),
          phone: tmpPhone.trim(),
          neighborhood: tmpNeighborhood.trim(),
          zipCode: tmpZipCode.trim(),
        },
        `Cadastro fiscal/cadastral de ${company.tradeName} atualizado no Supabase!`
      )
    }

    setSubAction(null)
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0E0920]/70 backdrop-blur-xs overflow-y-auto p-3 sm:p-6 flex justify-center items-start"
      onClick={onClose}
    >
      <div
        className="w-full max-w-5xl rounded-3xl bg-[#F8F8FA] border border-indigo-200/50 shadow-2xl overflow-hidden my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* ── HEADER SUPERIOR ── */}
        <div className="bg-gradient-to-r from-[#160D33] via-[#25174E] to-[#3568FD] px-5 sm:px-7 py-5 text-white flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-bold cursor-pointer shrink-0"
            >
              <ArrowLeft size={14} /> Voltar
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base sm:text-lg font-black tracking-tight truncate">
                  {contract.customerName}
                </h2>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${
                    contract.status === 'encerrado'
                      ? 'bg-rose-500/20 text-rose-200 border border-rose-300/30'
                      : 'bg-emerald-400/20 text-emerald-200 border border-emerald-300/30'
                  }`}
                >
                  {contract.status === 'encerrado' ? 'Encerrado' : 'Ativo'}
                </span>
              </div>
              <p className="text-[11px] text-blue-100/85 mt-0.5 flex items-center gap-2 flex-wrap">
                <span>{company?.cnpj ? `CNPJ/CPF: ${company.cnpj}` : 'CNPJ/CPF pendente no cadastro'}</span>
                <span>•</span>
                <span>{company?.city ? `${company.city}/${company.state || 'PR'}` : 'Cadastro Rotta'}</span>
              </p>
            </div>
          </div>

          {/* Botões rápidos de geração de documento oficial */}
          <div className="flex items-center gap-2 flex-wrap">
            {contract.attachedPdfUrl && (
              <button
                type="button"
                onClick={async () => {
                  const res = await openProtectedContractPdf(contract.id)
                  if (!res.ok) alert(res.error || 'Não foi possível abrir o PDF.')
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-extrabold shadow-xs cursor-pointer"
              >
                <ExternalLink size={14} />
                PDF Anexado
              </button>
            )}
            <button
              type="button"
              onClick={() => onGenerateDoc(contract, 'contrato_pdf')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white text-[#25174E] hover:bg-blue-50 text-xs font-extrabold shadow-xs cursor-pointer"
            >
              <FileSpreadsheet size={14} className="text-rose-600" />
              Gerar Novo PDF
            </button>
            <button
              type="button"
              onClick={() => onGenerateDoc(contract, 'contrato_word')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-white text-xs font-bold cursor-pointer"
            >
              <FileText size={14} className="text-[#2CE3FD]" />
              Word (.doc)
            </button>
            <button
              type="button"
              onClick={() => onGenerateDoc(contract, 'proposta_completa_pdf')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold cursor-pointer"
            >
              Proposta PDF
            </button>
          </div>
        </div>

        {/* ── CORPO DO EDITOR ── */}
        <div className="p-5 sm:p-7 space-y-5 max-h-[80vh] overflow-y-auto text-xs">
          {/* 1. QUATRO CARDS EDITÁVEIS NO TOPO (igual ao print 1) */}
          {/* Card do Arquivo PDF Original / Assinado Anexado */}
          <div className="rounded-2xl bg-white border border-indigo-200/80 p-4 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                  contract.attachedPdfUrl ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-slate-100 text-slate-400'
                }`}
              >
                <Paperclip size={18} />
              </div>
              <div className="min-w-0">
                <div className="font-extrabold text-[#160D33] flex items-center gap-2 flex-wrap">
                  <span>Contrato Original / Assinado (PDF Anexado)</span>
                  {contract.attachedPdfUrl && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                      Hospedado na Nuvem
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-500 truncate mt-0.5">
                  {contract.attachedPdfUrl
                    ? contract.attachedPdfName || 'Contrato PDF anexado ao cliente'
                    : 'Nenhum arquivo PDF anexado ainda — envie o PDF assinado ou gere um novo com layout Rotta.'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap shrink-0">
              {contract.attachedPdfUrl && (
                <>
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await openProtectedContractPdf(contract.id)
                      if (!res.ok) alert(res.error || 'Não foi possível abrir o PDF.')
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#25174E] hover:bg-[#3568FD] text-white font-bold transition-colors cursor-pointer"
                  >
                    <ExternalLink size={13} /> Abrir PDF
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await openProtectedContractPdf(contract.id, {
                        download: true,
                        fallbackFileName: contract.attachedPdfName || `contrato-${contract.customerName}.pdf`,
                      })
                      if (!res.ok) alert(res.error || 'Não foi possível baixar o PDF.')
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-bold cursor-pointer"
                  >
                    <Download size={13} /> Baixar
                  </button>
                </>
              )}
              <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-indigo-200 bg-indigo-50/70 hover:bg-indigo-100 text-[#25174E] font-bold cursor-pointer">
                <Upload size={13} />
                <span>{isUploadingPdf ? 'Enviando...' : contract.attachedPdfUrl ? 'Substituir PDF' : 'Anexar PDF'}</span>
                <input
                  type="file"
                  accept="application/pdf,.pdf"
                  onChange={handleUploadAttachedPdf}
                  disabled={isUploadingPdf}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="rounded-2xl bg-white border border-slate-200 p-4 flex flex-col justify-between gap-3 shadow-2xs">
              <div>
                <span className="text-[11px] font-semibold text-slate-400">Número</span>
                <p className="text-sm font-black text-slate-900 mt-0.5 truncate">
                  Contrato {contract.contractNumber || contract.identification}
                </p>
              </div>
              <button
                type="button"
                onClick={() => openAction('edit_number')}
                className="w-full py-1.5 rounded-xl border border-slate-200 hover:border-[#3568FD] hover:bg-blue-50/50 text-slate-700 font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <Pencil size={12} /> Alterar
              </button>
            </div>

            <div className="rounded-2xl bg-white border border-slate-200 p-4 flex flex-col justify-between gap-3 shadow-2xs">
              <div>
                <span className="text-[11px] font-semibold text-slate-400">Dia da leitura</span>
                <p className="text-sm font-black text-slate-900 mt-0.5">
                  {contract.readingDay
                    ? `Leitura no dia ${contract.readingDay}`
                    : `Dia ${contract.billingStartDay} (PrintWayy)`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => openAction('edit_reading_day')}
                className="w-full py-1.5 rounded-xl border border-slate-200 hover:border-[#3568FD] hover:bg-blue-50/50 text-slate-700 font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <Pencil size={12} /> Alterar
              </button>
            </div>

            <div className="rounded-2xl bg-white border border-slate-200 p-4 flex flex-col justify-between gap-3 shadow-2xs">
              <div>
                <span className="text-[11px] font-semibold text-slate-400">Vencimento</span>
                <p className="text-sm font-black text-slate-900 mt-0.5">
                  {contract.dueDay ? `Vence no dia ${contract.dueDay}` : 'Não definido'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => openAction('edit_due_day')}
                className="w-full py-1.5 rounded-xl border border-slate-200 hover:border-[#3568FD] hover:bg-blue-50/50 text-slate-700 font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <Pencil size={12} /> Alterar
              </button>
            </div>

            <div className="rounded-2xl bg-white border border-slate-200 p-4 flex flex-col justify-between gap-3 shadow-2xs">
              <div>
                <span className="text-[11px] font-semibold text-slate-400">Início</span>
                <p className="text-sm font-black text-slate-900 mt-0.5 font-mono">
                  {formatDateBr(contract.startDate || contract.startMonth)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => openAction('edit_start_date')}
                className="w-full py-1.5 rounded-xl border border-slate-200 hover:border-[#3568FD] hover:bg-blue-50/50 text-slate-700 font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <Pencil size={12} /> Alterar
              </button>
            </div>
          </div>

          {/* 2. CONDIÇÕES DO CONTRATO */}
          <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-2xs space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-[#160D33]">Condições do contrato</h3>
              <span
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                  contract.status === 'encerrado'
                    ? 'bg-rose-50 text-rose-700 border border-rose-200'
                    : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                }`}
              >
                {contract.status === 'encerrado' ? 'Encerrado' : 'Ativo'}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div>
                <span className="text-[11px] text-slate-400 block">Mensalidade</span>
                <span className="text-base font-black text-slate-950 font-mono">
                  {formatBRL(contract.monthlyValue)}
                </span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 block">Tipo de contrato</span>
                <span className="text-sm font-extrabold text-slate-900 capitalize">
                  {contract.contractType || 'Impressoras'}
                </span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 block">
                  {isShared ? 'Franquia compartilhada' : 'Franquia individual'}
                </span>
                <span className="text-sm font-extrabold text-slate-900">
                  {totalFranchise > 0 ? `${totalFranchise.toLocaleString('pt-BR')} págs/mês` : 'Sem franquia'}
                </span>
                <span className="text-[10px] text-slate-400 block">
                  {isShared ? 'Uma para o contrato inteiro' : 'Por equipamento'}
                </span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 block">Excedente monocromático</span>
                <span className="text-sm font-extrabold text-slate-900 font-mono">
                  {surplusMono !== null ? `R$ ${surplusMono.toFixed(4).replace('.', ',')}/pág` : 'Não definido'}
                </span>
                {contract.surplusColor !== null && contract.surplusColor !== undefined && (
                  <span className="text-[10px] text-slate-500 block font-mono">
                    Cor: R$ {contract.surplusColor.toFixed(4).replace('.', ',')}/pág
                  </span>
                )}
              </div>

              <div>
                <span className="text-[11px] text-slate-400 block">Vigência</span>
                <span className="text-xs font-extrabold text-slate-900 font-mono block">
                  {formatDateBr(contract.startDate || contract.startMonth)} a{' '}
                  {contract.endDate || contract.endMonth
                    ? formatDateBr(contract.endDate || contract.endMonth)
                    : 'Indeterminado'}
                </span>
                {computedMonths && (
                  <span className="text-[10px] text-slate-400 block">{computedMonths} meses</span>
                )}
              </div>
              <div>
                <span className="text-[11px] text-slate-400 block">Multa rescisória</span>
                <span className="text-xs font-extrabold text-slate-900">{getPenaltyLabel(contract)}</span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 block">Atendimento (SLA)</span>
                <span className="text-xs font-extrabold text-slate-900">
                  {contract.slaHours ? `${contract.slaHours} horas úteis` : 'Não definido'}
                </span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 block">Reajuste anual</span>
                <span className="text-xs font-extrabold text-slate-900">
                  {contract.adjustmentIndex || 'Não definido'}
                </span>
              </div>
            </div>
          </div>

          {/* 3. ALTERAÇÕES DO CONTRATO (mantendo histórico completo) */}
          <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-2xs space-y-4">
            <div>
              <h3 className="text-sm font-black text-[#160D33]">Alterações do contrato</h3>
              <p className="text-[11px] text-slate-500">
                Atualize condições contratuais mantendo o histórico auditável salvo na nuvem.
              </p>
            </div>

            {/* Valores */}
            <div className="space-y-2">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">Valores</span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <button
                  type="button"
                  onClick={() => openAction('reajuste')}
                  className="text-left p-3.5 rounded-xl border border-slate-200 hover:border-[#3568FD] hover:bg-blue-50/40 transition-all cursor-pointer"
                >
                  <div className="font-extrabold text-slate-900 flex items-center gap-1.5">
                    <TrendingUp size={13} className="text-[#3568FD]" /> Reajustar mensalidade
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1">Aplique o reajuste do ciclo, ou registre que não houve.</p>
                </button>
                <button
                  type="button"
                  onClick={() => openAction('corrigir_mensalidade')}
                  className="text-left p-3.5 rounded-xl border border-slate-200 hover:border-[#3568FD] hover:bg-blue-50/40 transition-all cursor-pointer"
                >
                  <div className="font-extrabold text-slate-900 flex items-center gap-1.5">
                    <DollarSign size={13} className="text-emerald-600" /> Corrigir mensalidade
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1">Conserte um valor errado ou registre um valor combinado.</p>
                </button>
                <button
                  type="button"
                  onClick={() => openAction('alterar_excedente')}
                  className="text-left p-3.5 rounded-xl border border-slate-200 hover:border-[#3568FD] hover:bg-blue-50/40 transition-all cursor-pointer"
                >
                  <div className="font-extrabold text-slate-900 flex items-center gap-1.5">
                    <SlidersHorizontal size={13} className="text-indigo-600" /> Alterar preço da página
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1">Mude o preço do excedente (mono e colorido) com histórico.</p>
                </button>
              </div>
            </div>

            {/* Itens do contrato */}
            <div className="space-y-2">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">Itens do contrato</span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => openAction('alterar_franquia')}
                  className="text-left p-3.5 rounded-xl border border-slate-200 hover:border-[#3568FD] hover:bg-blue-50/40 transition-all cursor-pointer"
                >
                  <div className="font-extrabold text-slate-900">Alterar franquia</div>
                  <p className="text-[11px] text-slate-500 mt-1">Atualize modelo e total de páginas contratadas no histórico.</p>
                </button>
                <button
                  type="button"
                  onClick={() => openAction('adicionar_item')}
                  className="text-left p-3.5 rounded-xl border border-slate-200 hover:border-[#3568FD] hover:bg-blue-50/40 transition-all cursor-pointer"
                >
                  <div className="font-extrabold text-slate-900 flex items-center gap-1.5">
                    <Plus size={13} className="text-[#3568FD]" /> Adicionar item ao contrato
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1">Inclua uma impressora do estoque ou nova no contrato.</p>
                </button>
              </div>
            </div>

            {/* Prazo & Cláusulas Jurídicas */}
            <div className="space-y-2">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                Prazo & Condições Jurídicas
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <button
                  type="button"
                  onClick={() => openAction('renovar')}
                  className="text-left p-3.5 rounded-xl border border-slate-200 hover:border-[#3568FD] hover:bg-blue-50/40 transition-all cursor-pointer"
                >
                  <div className="font-extrabold text-slate-900 flex items-center gap-1.5">
                    <RefreshCw size={13} className="text-[#3568FD]" /> Renovar contrato
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1">Estenda o término e, se for o caso, aplique reajuste junto.</p>
                </button>
                <button
                  type="button"
                  onClick={() => openAction('corrigir_termino')}
                  className="text-left p-3.5 rounded-xl border border-slate-200 hover:border-[#3568FD] hover:bg-blue-50/40 transition-all cursor-pointer"
                >
                  <div className="font-extrabold text-slate-900 flex items-center gap-1.5">
                    <Calendar size={13} className="text-amber-600" /> Corrigir término
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1">Defina ou conserte uma data de término exata ou indeterminada.</p>
                </button>
                <button
                  type="button"
                  onClick={() => openAction('editar_clausulas')}
                  className="text-left p-3.5 rounded-xl border border-slate-200 hover:border-[#3568FD] hover:bg-blue-50/40 transition-all cursor-pointer"
                >
                  <div className="font-extrabold text-slate-900 flex items-center gap-1.5">
                    <ShieldCheck size={13} className="text-emerald-600" /> Multa, SLA e Reajuste
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1">Configure regra de multa rescisória, prazo SLA e índice anual.</p>
                </button>
              </div>
            </div>

            {/* Encerramento & Transferência */}
            <div className="space-y-2">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">Encerramento</span>
              <button
                type="button"
                onClick={() => openAction('encerrar')}
                className="w-full text-left p-3.5 rounded-xl border border-rose-200 bg-rose-50/40 hover:bg-rose-50 transition-all cursor-pointer"
              >
                <div className="font-extrabold text-rose-700 flex items-center gap-1.5">
                  <Ban size={13} /> Encerrar contrato
                </div>
                <p className="text-[11px] text-rose-700/80 mt-0.5">
                  Fim do prazo, acordo ou inadimplência: decide a multa e manda as máquinas de volta para o Estoque.
                </p>
              </button>
              <div className="pt-1 text-[11px] text-slate-500">
                Este contrato precisa ir para outro cadastro?{' '}
                <button
                  type="button"
                  onClick={() => openAction('transferir')}
                  className="font-bold text-[#3568FD] hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <ArrowRightLeft size={11} /> Transferir para outro cliente
                </button>
              </div>
            </div>
          </div>

          {/* 4. IMPRESSORAS DO CONTRATO (igual ao print 2) */}
          <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-2xs space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-black text-[#160D33]">
                Impressoras do contrato ({contract.printers.length})
              </h3>
              <button
                type="button"
                onClick={handlePrintPrintersReport}
                className="px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 font-bold text-slate-700 cursor-pointer"
              >
                Relatório PDF
              </button>
            </div>

            {contract.printers.length === 0 ? (
              <div className="p-6 text-center rounded-xl bg-slate-50 border border-dashed border-slate-200 text-slate-400">
                Nenhuma impressora vinculada. Use "Adicionar item ao contrato" acima para vincular.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                {contract.printers.map((pr) => {
                  const fullEq = allEquipments.find(
                    (e) => e.id === pr.id || (pr.serialNumber && e.serialNumber === pr.serialNumber)
                  )
                  const isEditingThis = editingPrinterId === pr.id

                  return (
                    <div key={pr.id} className="p-4 space-y-3">
                      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                        <div className="space-y-1 min-w-0">
                          <div className="font-black text-slate-900 flex items-center gap-2 flex-wrap">
                            <Printer size={14} className="text-[#3568FD] shrink-0" />
                            <span>
                              {pr.manufacturerName} {pr.modelName}
                            </span>
                            {fullEq?.department && fullEq.department !== '—' && (
                              <span className="text-slate-400 font-semibold">• {fullEq.department}</span>
                            )}
                            <span className="font-mono text-[11px] text-slate-500">
                              • S/N {pr.serialNumber || '—'}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500 flex items-center gap-2 flex-wrap">
                            <span>
                              Franquia:{' '}
                              {(pr.franchise ?? totalFranchise) > 0
                                ? `${(pr.franchise ?? totalFranchise).toLocaleString('pt-BR')} págs`
                                : 'Sem franquia'}
                            </span>
                            {surplusMono !== null && (
                              <>
                                <span>•</span>
                                <span>Excedente: R$ {surplusMono.toFixed(4).replace('.', ',')}/pág</span>
                              </>
                            )}
                            {pr.initialCounterMono !== undefined && (
                              <>
                                <span>•</span>
                                <span className="font-mono text-indigo-700 font-bold">
                                  Leitura inicial: {pr.initialCounterMono.toLocaleString('pt-BR')}
                                </span>
                              </>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            Valor mensal:{' '}
                            <strong className="text-slate-800">
                              {pr.monthlyPrinterValue ? formatBRL(pr.monthlyPrinterValue) : 'não informado'}
                            </strong>{' '}
                            <button
                              type="button"
                              onClick={() => {
                                setEditingPrinterId(pr.id)
                                setEditingPrinterMode('valor')
                                setTmpPrValue(pr.monthlyPrinterValue ? String(pr.monthlyPrinterValue) : '')
                              }}
                              className="text-[#3568FD] font-bold hover:underline ml-1 cursor-pointer"
                            >
                              Informar valor
                            </button>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 flex-wrap shrink-0">
                          {fullEq && onOpenPrinterDrawer && (
                            <button
                              type="button"
                              onClick={() => onOpenPrinterDrawer(fullEq)}
                              className="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 font-semibold text-slate-700 cursor-pointer"
                            >
                              Abrir ficha
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setEditingPrinterId(pr.id)
                              setEditingPrinterMode('leitura')
                              setTmpPrMono(pr.initialCounterMono !== undefined ? String(pr.initialCounterMono) : '')
                              setTmpPrColor(pr.initialCounterColor !== undefined ? String(pr.initialCounterColor) : '')
                            }}
                            className="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 font-semibold text-slate-700 cursor-pointer"
                          >
                            Leitura inicial
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemovePrinter(pr.id)}
                            className="px-3 py-1.5 rounded-lg border border-amber-200 bg-amber-50/50 hover:bg-amber-100/70 font-semibold text-amber-800 cursor-pointer inline-flex items-center gap-1"
                          >
                            <Trash2 size={12} /> Retirar do contrato
                          </button>
                        </div>
                      </div>

                      {isEditingThis && (
                        <form
                          onSubmit={handleSavePrinterInline}
                          className="rounded-xl bg-indigo-50/60 border border-indigo-200 p-3 flex flex-wrap items-end gap-3"
                        >
                          {editingPrinterMode === 'leitura' ? (
                            <>
                              <div>
                                <label className="block text-[10px] font-bold uppercase text-slate-600 mb-1">
                                  Contador Inicial P&B
                                </label>
                                <input
                                  type="number"
                                  min={0}
                                  value={tmpPrMono}
                                  onChange={(e) => setTmpPrMono(e.target.value)}
                                  placeholder="Ex: 12500"
                                  className="w-36 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono"
                                />
                              </div>
                              <div>
                                <label className="block text-[10px] font-bold uppercase text-slate-600 mb-1">
                                  Contador Inicial Cor (opc.)
                                </label>
                                <input
                                  type="number"
                                  min={0}
                                  value={tmpPrColor}
                                  onChange={(e) => setTmpPrColor(e.target.value)}
                                  placeholder="Ex: 420"
                                  className="w-36 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono"
                                />
                              </div>
                            </>
                          ) : (
                            <div>
                              <label className="block text-[10px] font-bold uppercase text-slate-600 mb-1">
                                Valor mensal desta impressora (R$)
                              </label>
                              <input
                                type="text"
                                value={tmpPrValue}
                                onChange={(e) => setTmpPrValue(e.target.value)}
                                placeholder="Ex: 150,00"
                                className="w-40 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono"
                              />
                            </div>
                          )}
                          <button
                            type="submit"
                            className="px-3.5 py-1.5 rounded-lg bg-[#25174E] text-white font-bold cursor-pointer"
                          >
                            Salvar
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingPrinterId(null)
                              setEditingPrinterMode(null)
                            }}
                            className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white font-semibold text-slate-600 cursor-pointer"
                          >
                            Cancelar
                          </button>
                        </form>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </div>

          {/* 5. DOCUMENTO DO FECHAMENTO */}
          <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-2xs space-y-3">
            <h3 className="text-sm font-black text-[#160D33]">Documento do fechamento</h3>
            <p className="text-[11px] text-slate-500">
              Em cada mês a locação deste contrato tem um documento: Fatura de locação ou NFS-e de locação.
            </p>
            <div className="inline-flex rounded-xl border border-slate-200 overflow-hidden">
              <button
                type="button"
                onClick={() => handleToggleDocumentType('fatura')}
                className={`px-4 py-2 font-bold cursor-pointer transition-colors ${
                  contract.billingDocumentType !== 'nfse'
                    ? 'bg-[#160D33] text-white'
                    : 'bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                Fatura de locação
              </button>
              <button
                type="button"
                onClick={() => handleToggleDocumentType('nfse')}
                className={`px-4 py-2 font-bold cursor-pointer transition-colors ${
                  contract.billingDocumentType === 'nfse'
                    ? 'bg-[#160D33] text-white'
                    : 'bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                NFS-e de locação
              </button>
            </div>
            <div>
              <button
                type="button"
                onClick={() => setShowClosingsHistory((v) => !v)}
                className="px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 font-bold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Receipt size={13} />
                {showClosingsHistory
                  ? 'Ocultar fechamentos dos últimos meses'
                  : `Ver os fechamentos dos últimos meses (${contractInvoices.length})`}
              </button>
            </div>

            {showClosingsHistory && (
              <div className="rounded-xl border border-slate-200 overflow-hidden">
                {contractInvoices.length === 0 ? (
                  <p className="p-4 text-slate-400 text-center">Nenhum fechamento encontrado no PrintWayy para este contrato.</p>
                ) : (
                  <table className="w-full text-left text-[11px]">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase font-extrabold">
                      <tr>
                        <th className="py-2 px-3">Período</th>
                        <th className="py-2 px-3">Págs P&B</th>
                        <th className="py-2 px-3">Situação</th>
                        <th className="py-2 px-3 text-right">Valor</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {contractInvoices.map((inv) => (
                        <tr key={inv.id}>
                          <td className="py-2 px-3 font-semibold text-slate-800">{inv.period}</td>
                          <td className="py-2 px-3 font-mono text-slate-600">
                            {(inv.pagesMono || 0).toLocaleString('pt-BR')}
                          </td>
                          <td className="py-2 px-3">
                            <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-bold">
                              {inv.rawStatus === 'processing' ? 'Em processamento' : inv.status === 'pago' ? 'Fechado' : 'Aberto'}
                            </span>
                          </td>
                          <td className="py-2 px-3 text-right font-mono font-bold text-slate-900">
                            {formatBRL(inv.value)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            )}
          </div>

          {/* 6. PEDIDO DE COMPRA DO CLIENTE */}
          <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-2xs space-y-3">
            <h3 className="text-sm font-black text-[#160D33]">Pedido de compra do cliente</h3>
            <p className="text-[11px] text-slate-500">
              Se este cliente exige número de ordem de compra na nota/fatura, guarde aqui.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={effectivePo}
                onChange={(e) => {
                  setPoDirty(true)
                  setPoNumber(e.target.value)
                }}
                placeholder="Ex.: OC 4500123"
                className="w-64 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono focus:bg-white focus:border-[#3568FD] focus:outline-none"
              />
              <button
                type="button"
                onClick={handleSavePurchaseOrder}
                className="px-4 py-2 rounded-xl bg-[#25174E] hover:bg-[#3568FD] text-white font-bold cursor-pointer transition-colors"
              >
                Salvar pedido
              </button>
            </div>
          </div>

          {/* 7. DADOS FISCAIS, INSCRIÇÃO ESTADUAL & NOTAS DE REMESSA */}
          <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-2xs space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-black text-[#160D33] flex items-center gap-1.5">
                <Building2 size={15} className="text-[#3568FD]" />
                Dados Fiscais & Remessa (Cadastro do Cliente)
              </h3>
              {company && onUpdateCompany && (
                <button
                  type="button"
                  onClick={() => openAction('editar_cadastro_fiscal')}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 hover:border-[#3568FD] hover:bg-blue-50/50 font-bold text-slate-700 cursor-pointer"
                >
                  Editar cadastro
                </button>
              )}
            </div>

            {(!company?.stateRegistration || !company?.cnpj) ? (
              <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 space-y-2.5">
                <div className="flex items-start gap-2 text-amber-900">
                  <AlertTriangle size={15} className="text-amber-600 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    {!company?.cnpj && (
                      <p className="font-bold">
                        Falta o CNPJ/CPF de {contract.customerName} no cadastro para gerar o contrato oficial.
                      </p>
                    )}
                    {!company?.stateRegistration && (
                      <p>
                        Para notas de remessa e retorno, falta a informação de <strong>Inscrição Estadual</strong>{' '}
                        (contribuinte, isento ou não contribuinte) de {contract.customerName}.
                      </p>
                    )}
                  </div>
                </div>
                {company && onUpdateCompany && (
                  <button
                    type="button"
                    onClick={() => openAction('editar_cadastro_fiscal')}
                    className="px-4 py-2 rounded-xl bg-white border border-amber-300 hover:bg-amber-100/60 font-bold text-amber-950 cursor-pointer"
                  >
                    Completar o cadastro
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-[11px] bg-emerald-50/50 border border-emerald-200/70 rounded-xl p-3.5">
                <div>
                  <span className="text-slate-400 block">CNPJ/CPF</span>
                  <span className="font-mono font-bold text-slate-900">{company.cnpj}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Inscrição Estadual</span>
                  <span className="font-bold text-slate-900">{company.stateRegistration}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Representante</span>
                  <span className="font-bold text-slate-900">{company.contactPerson || '—'}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Telefone</span>
                  <span className="font-bold text-slate-900">{company.phone || '—'}</span>
                </div>
              </div>
            )}
          </div>

          {/* 8. HISTÓRICO DE ALTERAÇÕES DO CONTRATO */}
          <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-2xs space-y-3">
            <h3 className="text-sm font-black text-[#160D33] flex items-center gap-1.5">
              <Clock size={15} className="text-[#3568FD]" />
              Histórico de alterações ({(contract.changeHistory || []).length})
            </h3>
            {!contract.changeHistory || contract.changeHistory.length === 0 ? (
              <p className="text-slate-400 text-[11px]">Nenhuma alteração registrada ainda.</p>
            ) : (
              <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                {contract.changeHistory.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl bg-slate-50 border border-slate-200/80 px-3.5 py-2.5 flex items-start justify-between gap-3"
                  >
                    <div className="space-y-0.5">
                      <p className="font-semibold text-slate-800">{item.summary}</p>
                      {(item.previousValue || item.newValue) && (
                        <p className="text-[10px] text-slate-500 font-mono">
                          {item.previousValue || '—'} → <strong className="text-slate-800">{item.newValue || '—'}</strong>
                        </p>
                      )}
                    </div>
                    <div className="text-right shrink-0 text-[10px] text-slate-400 font-mono">
                      <div>{item.date}</div>
                      {item.author && <div>{item.author}</div>}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ── SUB-MODAL DE EDIÇÃO INLINE ── */}
      {subAction && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-[#0E0920]/70 backdrop-blur-xs"
          onClick={() => setSubAction(null)}
        >
          <div
            className="w-full max-w-md rounded-3xl bg-white border border-indigo-200 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-gradient-to-r from-[#160D33] via-[#25174E] to-[#3568FD] px-5 py-4 text-white flex items-center justify-between">
              <h4 className="font-black text-sm">
                {subAction === 'edit_number' && 'Alterar Número do Contrato'}
                {subAction === 'edit_reading_day' && 'Alterar Dia da Leitura'}
                {subAction === 'edit_due_day' && 'Alterar Dia de Vencimento'}
                {subAction === 'edit_start_date' && 'Alterar Data de Início'}
                {subAction === 'reajuste' && 'Reajustar Mensalidade'}
                {subAction === 'corrigir_mensalidade' && 'Corrigir Mensalidade'}
                {subAction === 'alterar_excedente' && 'Alterar Preço da Página Excedente'}
                {subAction === 'alterar_franquia' && 'Alterar Franquia do Contrato'}
                {subAction === 'adicionar_item' && 'Adicionar Item ao Contrato'}
                {subAction === 'renovar' && 'Renovar Contrato'}
                {subAction === 'corrigir_termino' && 'Corrigir Data de Término'}
                {subAction === 'editar_clausulas' && 'Multa, SLA e Reajuste'}
                {subAction === 'encerrar' && 'Encerrar Contrato'}
                {subAction === 'transferir' && 'Transferir Contrato para Outro Cliente'}
                {subAction === 'editar_cadastro_fiscal' && 'Completar Cadastro Fiscal / Contato'}
              </h4>
              <button
                type="button"
                onClick={() => setSubAction(null)}
                className="p-1 rounded-lg bg-white/15 hover:bg-white/25 cursor-pointer"
              >
                <X size={15} />
              </button>
            </div>

            <form onSubmit={handleSubmitSubAction} className="p-5 space-y-4 text-xs">
              {subAction === 'edit_number' && (
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Número oficial do contrato</label>
                  <input
                    type="text"
                    required
                    value={tmpNumber}
                    onChange={(e) => setTmpNumber(e.target.value)}
                    placeholder="Ex: 013/2026"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 font-mono font-bold"
                  />
                </div>
              )}

              {(subAction === 'edit_reading_day' || subAction === 'edit_due_day') && (
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    {subAction === 'edit_reading_day' ? 'Dia da leitura (1 a 31)' : 'Dia do vencimento da fatura (1 a 31)'}
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={31}
                    required
                    value={tmpDay}
                    onChange={(e) => setTmpDay(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 font-mono font-bold"
                  />
                </div>
              )}

              {subAction === 'edit_start_date' && (
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Data exata de início</label>
                  <input
                    type="date"
                    required
                    value={tmpDate}
                    onChange={(e) => setTmpDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 font-mono font-bold"
                  />
                </div>
              )}

              {subAction === 'reajuste' && (
                <>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      Percentual de reajuste (%) — coloque 0 para registrar sem reajuste
                    </label>
                    <input
                      type="text"
                      value={tmpPct}
                      onChange={(e) => setTmpPct(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 font-mono font-bold"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Motivo / Índice aplicado</label>
                    <input
                      type="text"
                      value={tmpReason}
                      onChange={(e) => setTmpReason(e.target.value)}
                      placeholder="Ex: IGPM-FGV 12 meses"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2"
                    />
                  </div>
                  <div className="rounded-xl bg-indigo-50 border border-indigo-200 p-3 flex justify-between font-bold">
                    <span>Nova mensalidade:</span>
                    <span className="font-mono text-emerald-700">
                      {formatBRL(
                        Math.round(contract.monthlyValue * (1 + (Number(tmpPct.replace(',', '.')) || 0) / 100) * 100) / 100
                      )}
                    </span>
                  </div>
                </>
              )}

              {subAction === 'corrigir_mensalidade' && (
                <>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Valor correto da mensalidade (R$)</label>
                    <input
                      type="text"
                      required
                      value={tmpMonthly}
                      onChange={(e) => setTmpMonthly(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 font-mono font-bold"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Observação (opcional)</label>
                    <input
                      type="text"
                      value={tmpReason}
                      onChange={(e) => setTmpReason(e.target.value)}
                      placeholder="Ex: Acordo comercial"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2"
                    />
                  </div>
                </>
              )}

              {subAction === 'alterar_excedente' && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Excedente P&B (R$/pág)</label>
                    <input
                      type="text"
                      required
                      value={tmpSurplusMono}
                      onChange={(e) => setTmpSurplusMono(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 font-mono font-bold"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Excedente Cor (opcional)</label>
                    <input
                      type="text"
                      value={tmpSurplusColor}
                      onChange={(e) => setTmpSurplusColor(e.target.value)}
                      placeholder="Igual P&B"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 font-mono"
                    />
                  </div>
                </div>
              )}

              {subAction === 'alterar_franquia' && (
                <>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1.5">Modelo de franquia</label>
                    <div className="grid grid-cols-2 gap-2">
                      {(['compartilhada', 'individual'] as const).map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setTmpFranchiseModel(m)}
                          className={`py-2 rounded-xl border-2 font-bold capitalize cursor-pointer ${
                            tmpFranchiseModel === m
                              ? 'border-[#3568FD] bg-blue-50 text-[#25174E]'
                              : 'border-slate-200 bg-white text-slate-600'
                          }`}
                        >
                          {m}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Franquia mensal total (páginas)</label>
                    <input
                      type="number"
                      min={0}
                      value={tmpFranchiseTotal}
                      onChange={(e) => setTmpFranchiseTotal(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 font-mono font-bold"
                    />
                  </div>
                </>
              )}

              {subAction === 'adicionar_item' && (
                <>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setAddItemMode('estoque')}
                      className={`py-2 px-3 rounded-xl border-2 font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                        addItemMode === 'estoque' ? 'border-[#3568FD] bg-blue-50 text-[#25174E]' : 'border-slate-200'
                      }`}
                    >
                      <Box size={13} /> Estoque & Parque ({catalogModels.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setAddItemMode('nova')}
                      className={`py-2 px-3 rounded-xl border-2 font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                        addItemMode === 'nova' ? 'border-[#3568FD] bg-blue-50 text-[#25174E]' : 'border-slate-200'
                      }`}
                    >
                      <Package size={13} /> Digitar outro
                    </button>
                  </div>
                  {addItemMode === 'estoque' ? (
                    <div className="space-y-2.5">
                      <select
                        required
                        value={selectedStockId ? `stock::${selectedStockId}` : selectedCatalogModelKey ? `model::${selectedCatalogModelKey}` : ''}
                        onChange={(e) => {
                          const v = e.target.value
                          if (v.startsWith('stock::')) {
                            setSelectedStockId(v.slice(7))
                            setSelectedCatalogModelKey('')
                          } else if (v.startsWith('model::')) {
                            setSelectedStockId('')
                            setSelectedCatalogModelKey(v.slice(7))
                          } else {
                            setSelectedStockId('')
                            setSelectedCatalogModelKey('')
                          }
                        }}
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 font-semibold"
                      >
                        <option value="">Escolha do estoque ou modelo do parque Rotta...</option>
                        {stockEquipments.length > 0 && (
                          <optgroup label={`✓ EM ESTOQUE ROTTA — Pronta entrega (${stockEquipments.length})`}>
                            {stockEquipments.map((se) => (
                              <option key={se.id} value={`stock::${se.id}`}>
                                ✓ EM ESTOQUE • {se.brand} {se.model} • S/N: {se.serialNumber}
                              </option>
                            ))}
                          </optgroup>
                        )}
                        <optgroup label={`Modelos locados pela Rotta (${catalogModels.length})`}>
                          {catalogModels.map((m) => (
                            <option key={m.key} value={`model::${m.key}`}>
                              {m.brand} {m.model} ({m.inStockCount > 0 ? `${m.inStockCount} em estoque` : `Em uso: ${m.inUseCount} • Sob encomenda`})
                            </option>
                          ))}
                        </optgroup>
                      </select>
                      {selectedCatalogModelKey && !selectedStockId && (
                        <div>
                          <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                            Número de Série (opcional — pode informar na instalação)
                          </label>
                          <input
                            type="text"
                            value={newPrSerial}
                            onChange={(e) => setNewPrSerial(e.target.value)}
                            placeholder="Deixe vazio se ainda vai adquirir"
                            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono"
                          />
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block font-bold text-slate-700 mb-1">Marca</label>
                          <input
                            type="text"
                            required
                            value={newPrBrand}
                            onChange={(e) => setNewPrBrand(e.target.value)}
                            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2"
                          />
                        </div>
                        <div>
                          <label className="block font-bold text-slate-700 mb-1">Modelo *</label>
                          <input
                            type="text"
                            required
                            value={newPrModel}
                            onChange={(e) => setNewPrModel(e.target.value)}
                            placeholder="Ex: DCP-L5512DN"
                            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2"
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block font-bold text-slate-700 mb-1">Número de série</label>
                          <input
                            type="text"
                            value={newPrSerial}
                            onChange={(e) => setNewPrSerial(e.target.value)}
                            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono"
                          />
                        </div>
                        <div>
                          <label className="block font-bold text-slate-700 mb-1">Cor</label>
                          <select
                            value={newPrColor}
                            onChange={(e) => setNewPrColor(e.target.value as 'monochrome' | 'colorful')}
                            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2"
                          >
                            <option value="monochrome">Monocromática</option>
                            <option value="colorful">Colorida</option>
                          </select>
                        </div>
                      </div>
                    </div>
                  )}
                </>
              )}

              {subAction === 'renovar' && (
                <>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1.5">Estender vigência por:</label>
                    <div className="grid grid-cols-4 gap-2">
                      {[6, 12, 24, 36].map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setTmpRenewMonths(m)}
                          className={`py-2 rounded-xl border-2 font-bold cursor-pointer ${
                            tmpRenewMonths === m ? 'border-[#3568FD] bg-blue-50 text-[#25174E]' : 'border-slate-200'
                          }`}
                        >
                          +{m}m
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Reajuste junto com a renovação (%)</label>
                    <input
                      type="text"
                      value={tmpPct}
                      onChange={(e) => setTmpPct(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono font-bold"
                    />
                  </div>
                </>
              )}

              {subAction === 'corrigir_termino' && (
                <>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Data exata de término</label>
                    <input
                      type="date"
                      disabled={tmpIndefinite}
                      value={tmpDate}
                      onChange={(e) => setTmpDate(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 font-mono font-bold disabled:opacity-40"
                    />
                  </div>
                  <label className="inline-flex items-center gap-2 font-semibold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={tmpIndefinite}
                      onChange={(e) => setTmpIndefinite(e.target.checked)}
                    />
                    Prazo indeterminado
                  </label>
                </>
              )}

              {subAction === 'editar_clausulas' && (
                <>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Regra de Multa Rescisória</label>
                    <select
                      value={tmpPenaltyType}
                      onChange={(e) => setTmpPenaltyType(e.target.value as NonNullable<ClientContract['penaltyType']>)}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-semibold"
                    >
                      <option value="multiplo">Múltiplo da mensalidade (ex: 3 mensalidades)</option>
                      <option value="aviso_previo">Aviso prévio em dias (sem multa financeira)</option>
                      <option value="valor_fixo">Valor fixo em R$</option>
                      <option value="decrescente">Percentual decrescente do saldo restante (%)</option>
                      <option value="sem_multa">Sem multa contratual</option>
                    </select>
                  </div>
                  {tmpPenaltyType !== 'sem_multa' && (
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        {tmpPenaltyType === 'multiplo'
                          ? 'Número de mensalidades'
                          : tmpPenaltyType === 'aviso_previo'
                          ? 'Dias de aviso prévio'
                          : tmpPenaltyType === 'valor_fixo'
                          ? 'Valor fixo (R$)'
                          : 'Percentual (%)'}
                      </label>
                      <input
                        type="text"
                        value={tmpPenaltyValue}
                        onChange={(e) => setTmpPenaltyValue(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono font-bold"
                      />
                    </div>
                  )}
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">SLA Técnico (horas úteis)</label>
                      <input
                        type="number"
                        min={1}
                        value={tmpSlaHours}
                        onChange={(e) => setTmpSlaHours(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono font-bold"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Reajuste Anual</label>
                      <select
                        value={tmpAdjustmentIndex}
                        onChange={(e) =>
                          setTmpAdjustmentIndex(e.target.value as NonNullable<ClientContract['adjustmentIndex']>)
                        }
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-semibold"
                      >
                        <option value="IGPM-FGV">IGPM-FGV</option>
                        <option value="IPCA">IPCA</option>
                        <option value="Sem reajuste">Sem reajuste</option>
                      </select>
                    </div>
                  </div>
                </>
              )}

              {subAction === 'encerrar' && (
                <>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Decisão sobre multa / motivo</label>
                    <input
                      type="text"
                      required
                      value={closePenaltyNote}
                      onChange={(e) => setClosePenaltyNote(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2"
                    />
                  </div>
                  <label className="inline-flex items-center gap-2 font-semibold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={returnToStock}
                      onChange={(e) => setReturnToStock(e.target.checked)}
                    />
                    Devolver automaticamente as {contract.printers.length} impressora(s) ao Estoque Rotta
                  </label>
                </>
              )}

              {subAction === 'transferir' && (
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Selecione o novo cliente titular</label>
                  <select
                    required
                    value={transferTargetId}
                    onChange={(e) => setTransferTargetId(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 font-semibold"
                  >
                    <option value="">Escolha o cliente destino...</option>
                    {allCompanies
                      .filter((c) => c.id !== contract.customerId)
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.tradeName} {c.cnpj ? `• ${c.cnpj}` : ''}
                        </option>
                      ))}
                  </select>
                </div>
              )}

              {subAction === 'editar_cadastro_fiscal' && (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">CNPJ ou CPF</label>
                      <input
                        type="text"
                        value={tmpCnpj}
                        onChange={(e) => setTmpCnpj(e.target.value)}
                        placeholder="00.000.000/0001-00"
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Inscrição Estadual</label>
                      <input
                        type="text"
                        value={tmpIE}
                        onChange={(e) => setTmpIE(e.target.value)}
                        placeholder="Isento / Não contribuinte / Nº"
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Representante Legal</label>
                      <input
                        type="text"
                        value={tmpContact}
                        onChange={(e) => setTmpContact(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Telefone</label>
                      <input
                        type="text"
                        value={tmpPhone}
                        onChange={(e) => setTmpPhone(e.target.value)}
                        placeholder="(46) 99999-0000"
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Bairro</label>
                      <input
                        type="text"
                        value={tmpNeighborhood}
                        onChange={(e) => setTmpNeighborhood(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">CEP</label>
                      <input
                        type="text"
                        value={tmpZipCode}
                        onChange={(e) => setTmpZipCode(e.target.value)}
                        placeholder="85605-000"
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono"
                      />
                    </div>
                  </div>
                </div>
              )}

              <div className="pt-2 flex justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setSubAction(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 bg-white font-bold text-slate-600 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className={`inline-flex items-center gap-1.5 px-5 py-2 rounded-xl text-white font-bold shadow-sm cursor-pointer ${
                    subAction === 'encerrar'
                      ? 'bg-rose-600 hover:bg-rose-700'
                      : 'bg-gradient-to-r from-[#25174E] to-[#3568FD]'
                  }`}
                >
                  {subAction === 'encerrar' ? <CheckCircle2 size={14} /> : <Check size={14} />}
                  Confirmar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
