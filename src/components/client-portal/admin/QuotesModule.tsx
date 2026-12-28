import { useState, useEffect, useMemo } from 'react'
import {
  FileText,
  Plus,
  Search,
  Printer,
  Wrench,
  FileCheck2,
  Trash2,
  Edit2,
  X,
  Check,
  Database,
  Send,
  CheckCircle2,
  XCircle,
} from 'lucide-react'
import type {
  ClientCompany,
  ClientTicket,
  CommercialQuote,
  QuoteItem,
  QuoteStatus,
  QuoteType,
} from '../../../types/clientPortal'
import {
  getCloudQuotes,
  getLocalQuotes,
  saveLocalQuotes,
  saveQuoteCloud,
  deleteQuoteCloud,
} from '../../../services/databaseService'
import { openPrintAsPDF } from '../../../utils/contractDocumentGenerator'

interface QuotesModuleProps {
  companies: ClientCompany[]
  onConvertToContract: (quote: CommercialQuote) => void
  onConvertToOS: (ticket: ClientTicket) => void
  onShowToast: (msg: string) => void
}

const STATUS_META: Record<QuoteStatus, { label: string; cls: string }> = {
  rascunho: { label: 'Rascunho', cls: 'bg-slate-100 text-slate-700 border-slate-200' },
  enviado: { label: 'Enviado', cls: 'bg-blue-50 text-[#3568FD] border-blue-200' },
  aprovado: { label: 'Aprovado', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  recusado: { label: 'Recusado', cls: 'bg-rose-50 text-rose-700 border-rose-200' },
  convertido: { label: 'Convertido', cls: 'bg-violet-50 text-violet-700 border-violet-200' },
}

function formatBRL(v: number) {
  return `R$ ${(Number(v) || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

function escapeHtml(raw?: string | null): string {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function buildQuotePdfHtml(q: CommercialQuote): string {
  const rowsHtml = q.items
    .map(
      (it) => `
      <tr>
        <td>${escapeHtml(it.description)}</td>
        <td class="right">${it.quantity}</td>
        <td class="right">${escapeHtml(formatBRL(it.unitPrice))}</td>
        <td class="right"><strong>${escapeHtml(formatBRL(it.quantity * it.unitPrice))}</strong></td>
      </tr>`
    )
    .join('')

  const subtotal = q.items.reduce((acc, it) => acc + it.quantity * it.unitPrice, 0)

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <title>Orçamento ${escapeHtml(q.number)} - Rotta Tecnologia</title>
  <style>
    @page { size: A4; margin: 16mm; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif; color: #0f172a; margin: 0; padding: 20px; }
    .sheet { max-width: 760px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 16px; overflow: hidden; }
    .head { background: #160D33; color: #fff; padding: 24px 28px; display: flex; justify-content: space-between; align-items: center; }
    .brand { font-size: 20px; font-weight: 900; }
    .brand span { color: #2CE3FD; }
    .sub { font-size: 11px; color: #cbd5e1; margin-top: 4px; }
    .tag { background: rgba(44,227,253,0.16); color: #2CE3FD; border: 1px solid rgba(44,227,253,0.35); padding: 6px 12px; border-radius: 999px; font-size: 11px; font-weight: 800; }
    .body { padding: 26px 28px; }
    .meta { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-bottom: 20px; }
    .box { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 14px; font-size: 12px; }
    .lbl { font-size: 10px; text-transform: uppercase; font-weight: 800; color: #64748b; margin-bottom: 5px; letter-spacing: 0.06em; }
    table { width: 100%; border-collapse: collapse; margin-top: 8px; }
    th { background: #1e293b; color: #fff; font-size: 11px; text-transform: uppercase; padding: 10px 12px; text-align: left; }
    td { padding: 10px 12px; border-bottom: 1px solid #e2e8f0; font-size: 12px; }
    .right { text-align: right; }
    .total td { background: #f1f5f9; font-size: 15px; font-weight: 900; color: #160D33; }
    .notes { margin-top: 18px; padding: 14px; border-radius: 12px; background: #f8fafc; border: 1px solid #e2e8f0; font-size: 12px; color: #334155; }
    .foot { border-top: 1px solid #e2e8f0; background: #f8fafc; padding: 14px 28px; font-size: 11px; color: #64748b; display: flex; justify-content: space-between; }
    @media print { body { padding: 0; } .sheet { border: none; } }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="head">
      <div>
        <div class="brand">ROTTA <span>TECNOLOGIA</span></div>
        <div class="sub">CNPJ 26.601.571/0001-75 • Rua Brasília, nº 515 — Francisco Beltrão - PR</div>
      </div>
      <div class="tag">${q.type === 'locacao' ? 'PROPOSTA DE LOCAÇÃO' : 'ORÇAMENTO TÉCNICO'} • ${escapeHtml(q.number)}</div>
    </div>
    <div class="body">
      <div class="meta">
        <div class="box">
          <div class="lbl">Cliente / Destinatário</div>
          <div style="font-size:14px;font-weight:800;">${escapeHtml(q.customerName)}</div>
          ${q.customerDocument ? `<div>CNPJ/CPF: ${escapeHtml(q.customerDocument)}</div>` : ''}
          ${q.customerContact ? `<div>Contato: ${escapeHtml(q.customerContact)}</div>` : ''}
          ${q.customerPhone ? `<div>Telefone: ${escapeHtml(q.customerPhone)}</div>` : ''}
        </div>
        <div class="box">
          <div class="lbl">Condições da Proposta</div>
          <div><strong>Emissão:</strong> ${escapeHtml(q.createdAt)}</div>
          <div><strong>Validade:</strong> ${q.validityDays} dias corridos</div>
          <div><strong>Modalidade:</strong> ${q.type === 'locacao' ? 'Outsourcing / Locação Mensal' : 'Assistência Técnica / Balcão'}</div>
          <div><strong>Atendimento:</strong> Douglas Rotta • (46) 98803-7656</div>
        </div>
      </div>

      <table>
        <thead>
          <tr>
            <th>Descrição do Equipamento / Serviço</th>
            <th class="right">Qtd.</th>
            <th class="right">Valor Unit.</th>
            <th class="right">Subtotal</th>
          </tr>
        </thead>
        <tbody>
          ${rowsHtml}
          ${q.discount > 0 ? `<tr><td colspan="3" class="right">Subtotal</td><td class="right">${escapeHtml(formatBRL(subtotal))}</td></tr><tr><td colspan="3" class="right" style="color:#047857;">Desconto comercial</td><td class="right" style="color:#047857;">- ${escapeHtml(formatBRL(q.discount))}</td></tr>` : ''}
          <tr class="total">
            <td colspan="3" class="right">VALOR TOTAL ${q.type === 'locacao' ? '(MENSAL)' : ''}</td>
            <td class="right">${escapeHtml(formatBRL(q.totalValue))}</td>
          </tr>
        </tbody>
      </table>

      ${q.notes ? `<div class="notes"><div class="lbl">Observações & Condições</div>${escapeHtml(q.notes).replace(/\n/g, '<br/>')}</div>` : ''}
    </div>
    <div class="foot">
      <span>Rotta Tecnologia • Francisco Beltrão - PR</span>
      <span>douglas@rottatecnologia.com.br • (46) 98803-7656</span>
    </div>
  </div>
</body>
</html>`
}

export function QuotesModule({
  companies,
  onConvertToContract,
  onConvertToOS,
  onShowToast,
}: QuotesModuleProps) {
  const [quotes, setQuotes] = useState<CommercialQuote[]>(() => getLocalQuotes())
  const [tableMissing, setTableMissing] = useState(false)
  const [statusFilter, setStatusFilter] = useState<'todos' | QuoteStatus>('todos')
  const [search, setSearch] = useState('')

  // Modal Criar / Editar Orçamento
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingQuote, setEditingQuote] = useState<CommercialQuote | null>(null)
  const [formType, setFormType] = useState<QuoteType>('locacao')
  const [formCompanyId, setFormCompanyId] = useState('')
  const [formCustomerName, setFormCustomerName] = useState('')
  const [formCustomerDoc, setFormCustomerDoc] = useState('')
  const [formCustomerContact, setFormCustomerContact] = useState('')
  const [formCustomerPhone, setFormCustomerPhone] = useState('')
  const [formCustomerEmail, setFormCustomerEmail] = useState('')
  const [formValidityDays, setFormValidityDays] = useState('15')
  const [formDiscount, setFormDiscount] = useState('0')
  const [formNotes, setFormNotes] = useState('')
  const [formItems, setFormItems] = useState<QuoteItem[]>([
    { id: 'qi-1', description: '', quantity: 1, unitPrice: 0 },
  ])

  useEffect(() => {
    let mounted = true
    getCloudQuotes().then((res) => {
      if (!mounted) return
      setTableMissing(Boolean(res.tableMissing))
      if (res.ok) setQuotes(res.data)
    })
    return () => {
      mounted = false
    }
  }, [])

  const filteredQuotes = useMemo(() => {
    return quotes.filter((q) => {
      if (statusFilter !== 'todos' && q.status !== statusFilter) return false
      if (search.trim()) {
        const s = search.toLowerCase().trim()
        const hay = `${q.number} ${q.customerName} ${q.customerDocument || ''} ${q.items.map((i) => i.description).join(' ')}`.toLowerCase()
        if (!hay.includes(s)) return false
      }
      return true
    })
  }, [quotes, statusFilter, search])

  const openTotalValue = useMemo(
    () =>
      quotes
        .filter((q) => q.status === 'enviado' || q.status === 'aprovado')
        .reduce((acc, q) => acc + q.totalValue, 0),
    [quotes]
  )
  const approvedCount = quotes.filter((q) => q.status === 'aprovado' || q.status === 'convertido').length

  const openNewQuoteModal = () => {
    setEditingQuote(null)
    setFormType('locacao')
    setFormCompanyId('')
    setFormCustomerName('')
    setFormCustomerDoc('')
    setFormCustomerContact('')
    setFormCustomerPhone('')
    setFormCustomerEmail('')
    setFormValidityDays('15')
    setFormDiscount('0')
    setFormNotes('Incluso manutenção preventiva, peças de desgaste e suprimentos conforme contrato.')
    setFormItems([{ id: `qi-${Date.now()}`, description: '', quantity: 1, unitPrice: 0 }])
    setIsModalOpen(true)
  }

  const openEditQuoteModal = (q: CommercialQuote) => {
    setEditingQuote(q)
    setFormType(q.type)
    setFormCompanyId(q.companyId || '')
    setFormCustomerName(q.customerName)
    setFormCustomerDoc(q.customerDocument || '')
    setFormCustomerContact(q.customerContact || '')
    setFormCustomerPhone(q.customerPhone || '')
    setFormCustomerEmail(q.customerEmail || '')
    setFormValidityDays(String(q.validityDays || 15))
    setFormDiscount(String(q.discount || 0))
    setFormNotes(q.notes || '')
    setFormItems(
      q.items.length > 0 ? q.items : [{ id: `qi-${Date.now()}`, description: '', quantity: 1, unitPrice: 0 }]
    )
    setIsModalOpen(true)
  }

  const handleSelectExistingCompany = (compId: string) => {
    setFormCompanyId(compId)
    const comp = companies.find((c) => c.id === compId)
    if (comp) {
      setFormCustomerName(comp.name)
      setFormCustomerDoc(comp.cnpj || '')
      setFormCustomerContact(comp.contactPerson || '')
      setFormCustomerPhone(comp.phone || '')
      setFormCustomerEmail(comp.email || '')
    }
  }

  const calcFormTotal = () => {
    const sub = formItems.reduce((acc, it) => acc + (Number(it.quantity) || 0) * (Number(it.unitPrice) || 0), 0)
    const disc = Math.max(0, Number(String(formDiscount).replace(',', '.')) || 0)
    return Math.max(0, Math.round((sub - disc) * 100) / 100)
  }

  const handleSaveQuote = async (e: React.FormEvent) => {
    e.preventDefault()
    const validItems = formItems.filter((it) => it.description.trim())
    if (!formCustomerName.trim() || validItems.length === 0) {
      onShowToast('Informe o cliente e pelo menos 1 item no orçamento.')
      return
    }

    const nextNumber =
      editingQuote?.number ||
      `ORC-${new Date().getFullYear()}-${String(quotes.length + 1).padStart(3, '0')}`

    const quote: CommercialQuote = {
      id: editingQuote ? editingQuote.id : `orc-${Date.now()}`,
      number: nextNumber,
      type: formType,
      status: editingQuote ? editingQuote.status : 'rascunho',
      companyId: formCompanyId || undefined,
      customerName: formCustomerName.trim(),
      customerDocument: formCustomerDoc.trim(),
      customerContact: formCustomerContact.trim(),
      customerPhone: formCustomerPhone.trim(),
      customerEmail: formCustomerEmail.trim(),
      validityDays: Math.max(1, Number(formValidityDays) || 15),
      items: validItems,
      discount: Math.max(0, Number(String(formDiscount).replace(',', '.')) || 0),
      totalValue: calcFormTotal(),
      notes: formNotes.trim(),
      createdAt: editingQuote?.createdAt || new Date().toLocaleDateString('pt-BR'),
    }

    const nextList = editingQuote
      ? quotes.map((x) => (x.id === quote.id ? quote : x))
      : [quote, ...quotes]
    setQuotes(nextList)
    saveLocalQuotes(nextList)
    setIsModalOpen(false)

    await saveQuoteCloud(quote)
    onShowToast(editingQuote ? `Orçamento ${quote.number} atualizado!` : `Orçamento ${quote.number} criado!`)
  }

  const handleChangeStatus = async (q: CommercialQuote, status: QuoteStatus) => {
    const updated = { ...q, status }
    const nextList = quotes.map((x) => (x.id === q.id ? updated : x))
    setQuotes(nextList)
    saveLocalQuotes(nextList)
    await saveQuoteCloud(updated)
    onShowToast(`Orçamento ${q.number} marcado como ${STATUS_META[status].label}.`)
  }

  const handleDeleteQuote = async (q: CommercialQuote) => {
    if (!window.confirm(`Excluir o orçamento ${q.number} (${q.customerName})?`)) return
    const nextList = quotes.filter((x) => x.id !== q.id)
    setQuotes(nextList)
    saveLocalQuotes(nextList)
    await deleteQuoteCloud(q.id)
    onShowToast(`Orçamento ${q.number} excluído.`)
  }

  const handleConvert = async (q: CommercialQuote) => {
    await handleChangeStatus(q, 'convertido')
    if (q.type === 'locacao') {
      onConvertToContract(q)
    } else {
      const nowBr = new Date().toLocaleDateString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
      const itemsText = q.items
        .map((it) => `• ${it.quantity}x ${it.description} (${formatBRL(it.unitPrice)})`)
        .join('\n')
      const newTicket: ClientTicket = {
        id: `tk-orc-${Date.now()}`,
        companyId: q.companyId || companies[0]?.id || 'balcao',
        companyName: q.customerName,
        protocol: `OS-${new Date().getFullYear()}-${String(Math.floor(1000 + Math.random() * 9000))}`,
        createdAt: nowBr,
        equipmentId: '',
        equipmentName: q.items[0]?.description || 'Assistência / Balcão',
        assetTag: q.number,
        department: 'Assistência Técnica',
        category: 'defeito',
        priority: 'normal',
        status: 'aberto',
        title: `OS gerada do Orçamento ${q.number} — ${q.customerName}`,
        description: `Itens aprovados (${formatBRL(q.totalValue)}):\n${itemsText}${q.notes ? `\n\nObs: ${q.notes}` : ''}`,
        requesterName: q.customerContact || q.customerName,
        requesterPhone: q.customerPhone || '—',
        updates: [
          {
            id: `up-${Date.now()}`,
            date: nowBr,
            author: 'Douglas Rotta',
            role: 'tecnico',
            text: `Ordem de Serviço aberta automaticamente a partir do orçamento ${q.number}.`,
          },
        ],
      }
      onConvertToOS(newTicket)
    }
  }

  return (
    <div className="space-y-5">
      {tableMissing && (
        <div className="rounded-2xl bg-amber-50 border border-amber-200 p-3.5 text-xs text-amber-900 flex items-center gap-2.5">
          <Database size={16} className="text-amber-600 shrink-0" />
          <span>
            <strong>Modo local ativo:</strong> rode{' '}
            <code className="font-mono bg-white px-1.5 py-0.5 rounded border border-amber-200">
              supabase/migration_priority2.sql
            </code>{' '}
            no SQL Editor do Supabase para salvar orçamentos e despesas na nuvem.
          </span>
        </div>
      )}

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-3xl bg-white border border-slate-200/80 shadow-card p-5 relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#3568FD] to-[#2CE3FD]" />
          <span className="text-[11px] font-bold uppercase text-slate-400">Total de Orçamentos</span>
          <div className="text-2xl font-black font-mono text-[#160D33] mt-1">{quotes.length}</div>
          <span className="text-[11px] text-slate-500">Propostas de locação e assistência</span>
        </div>
        <div className="rounded-3xl bg-white border border-slate-200/80 shadow-card p-5 relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-emerald-500" />
          <span className="text-[11px] font-bold uppercase text-slate-400">Em Negociação / Aprovados</span>
          <div className="text-2xl font-black font-mono text-emerald-700 mt-1">{formatBRL(openTotalValue)}</div>
          <span className="text-[11px] text-slate-500">Pipeline comercial ativo</span>
        </div>
        <div className="rounded-3xl bg-white border border-slate-200/80 shadow-card p-5 relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-violet-500" />
          <span className="text-[11px] font-bold uppercase text-slate-400">Aprovados / Convertidos</span>
          <div className="text-2xl font-black font-mono text-violet-700 mt-1">{approvedCount}</div>
          <span className="text-[11px] text-slate-500">
            Taxa de conversão: {quotes.length > 0 ? Math.round((approvedCount / quotes.length) * 100) : 0}%
          </span>
        </div>
      </div>

      {/* Filtros + Novo Orçamento */}
      <div className="rounded-3xl bg-white p-4 border border-slate-200/80 shadow-card flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 flex-wrap text-xs">
          {(['todos', 'rascunho', 'enviado', 'aprovado', 'convertido', 'recusado'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-xl font-bold capitalize cursor-pointer ${
                statusFilter === st
                  ? 'bg-[#160D33] text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {st === 'todos' ? 'Todos' : STATUS_META[st].label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex-1 sm:w-56">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar cliente ou número..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-8 pr-3 py-1.5 text-xs focus:bg-white focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={openNewQuoteModal}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-[#25174E] to-[#3568FD] hover:opacity-95 text-white text-xs font-bold shadow-xs shrink-0 cursor-pointer"
          >
            <Plus size={14} /> Novo Orçamento
          </button>
        </div>
      </div>

      {/* Lista de Orçamentos */}
      <div className="rounded-3xl bg-white border border-slate-200/80 shadow-card overflow-hidden">
        {filteredQuotes.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-[#3568FD] flex items-center justify-center mx-auto">
              <FileText size={22} />
            </div>
            <h4 className="text-sm font-extrabold text-[#160D33]">Nenhum orçamento cadastrado ainda</h4>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Crie propostas de locação ou orçamentos de conserto de balcão, gere o PDF oficial da Rotta e converta
              em Contrato ou Ordem de Serviço em 1 clique!
            </p>
            <button
              type="button"
              onClick={openNewQuoteModal}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#25174E] hover:bg-[#3568FD] text-white text-xs font-bold cursor-pointer"
            >
              <Plus size={14} /> Criar Primeiro Orçamento
            </button>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filteredQuotes.map((q) => (
              <div
                key={q.id}
                className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors text-xs"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono font-black text-[#3568FD] bg-blue-50 px-2 py-0.5 rounded-md">
                      {q.number}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${STATUS_META[q.status].cls}`}
                    >
                      {STATUS_META[q.status].label}
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700 inline-flex items-center gap-1">
                      {q.type === 'locacao' ? <Printer size={10} /> : <Wrench size={10} />}
                      {q.type === 'locacao' ? 'Locação' : 'Assistência / Balcão'}
                    </span>
                  </div>
                  <h4 className="text-sm font-extrabold text-[#160D33] truncate">{q.customerName}</h4>
                  <p className="text-[11px] text-slate-500 truncate">
                    {q.items.length} item(ns): {q.items.map((i) => i.description).join(' • ')}
                  </p>
                  <p className="text-[10px] text-slate-400">
                    Emitido em {q.createdAt} • Validade: {q.validityDays} dias
                  </p>
                </div>

                <div className="flex items-center justify-between lg:justify-end gap-3 flex-wrap shrink-0">
                  <div className="text-right mr-2">
                    <span className="text-[10px] text-slate-400 block">
                      {q.type === 'locacao' ? 'Total Mensal' : 'Valor Total'}
                    </span>
                    <span className="font-mono font-black text-base text-[#160D33]">
                      {formatBRL(q.totalValue)}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => openPrintAsPDF(buildQuotePdfHtml(q))}
                    className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <FileText size={12} /> PDF
                  </button>

                  {q.status === 'rascunho' && (
                    <button
                      type="button"
                      onClick={() => handleChangeStatus(q, 'enviado')}
                      className="px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-[#3568FD] font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Send size={12} /> Marcar Enviado
                    </button>
                  )}

                  {(q.status === 'rascunho' || q.status === 'enviado') && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleChangeStatus(q, 'aprovado')}
                        className="px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <CheckCircle2 size={12} /> Aprovar
                      </button>
                      <button
                        type="button"
                        onClick={() => handleChangeStatus(q, 'recusado')}
                        className="p-1.5 rounded-xl text-rose-500 hover:bg-rose-50 cursor-pointer"
                        title="Marcar como recusado"
                      >
                        <XCircle size={15} />
                      </button>
                    </>
                  )}

                  {q.status === 'aprovado' && (
                    <button
                      type="button"
                      onClick={() => handleConvert(q)}
                      className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-[#25174E] to-[#3568FD] text-white font-bold text-[11px] inline-flex items-center gap-1.5 shadow-xs cursor-pointer"
                    >
                      {q.type === 'locacao' ? <FileCheck2 size={13} /> : <Wrench size={13} />}
                      {q.type === 'locacao' ? 'Converter em Contrato' : 'Converter em OS'}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => openEditQuoteModal(q)}
                    className="p-1.5 rounded-xl border border-slate-200 text-slate-500 hover:text-[#3568FD] cursor-pointer"
                    title="Editar"
                  >
                    <Edit2 size={13} />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteQuote(q)}
                    className="p-1.5 rounded-xl border border-slate-200 text-slate-400 hover:text-rose-600 cursor-pointer"
                    title="Excluir"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* MODAL: NOVO / EDITAR ORÇAMENTO */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
          <form
            onSubmit={handleSaveQuote}
            className="w-full max-w-2xl rounded-3xl bg-white shadow-2xl border border-slate-200 overflow-hidden max-h-[90vh] flex flex-col"
          >
            <div className="bg-[#160D33] px-6 py-4 text-white flex items-center justify-between shrink-0">
              <h3 className="text-sm font-black">
                {editingQuote ? `Editar Orçamento ${editingQuote.number}` : 'Novo Orçamento / Proposta Comercial'}
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 rounded-lg text-indigo-200 hover:bg-white/10 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4 text-xs">
              {/* Tipo */}
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setFormType('locacao')}
                  className={`p-3 rounded-2xl border text-left cursor-pointer ${
                    formType === 'locacao'
                      ? 'border-[#3568FD] bg-blue-50/70 text-[#160D33]'
                      : 'border-slate-200 bg-white text-slate-600'
                  }`}
                >
                  <div className="font-extrabold flex items-center gap-1.5">
                    <Printer size={14} className="text-[#3568FD]" /> Locação de Impressoras
                  </div>
                  <div className="text-[10px] text-slate-500 mt-0.5">Converte em Novo Contrato</div>
                </button>
                <button
                  type="button"
                  onClick={() => setFormType('assistencia')}
                  className={`p-3 rounded-2xl border text-left cursor-pointer ${
                    formType === 'assistencia'
                      ? 'border-[#3568FD] bg-blue-50/70 text-[#160D33]'
                      : 'border-slate-200 bg-white text-slate-600'
                  }`}
                >
                  <div className="font-extrabold flex items-center gap-1.5">
                    <Wrench size={14} className="text-[#3568FD]" /> Assistência / Conserto Balcão
                  </div>
                  <div className="text-[10px] text-slate-500 mt-0.5">Converte em Ordem de Serviço (OS)</div>
                </button>
              </div>

              {/* Cliente */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="block font-bold text-slate-700 mb-1">
                    Vincular Cliente já cadastrado (ou digite um novo abaixo)
                  </label>
                  <select
                    value={formCompanyId}
                    onChange={(e) => handleSelectExistingCompany(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
                  >
                    <option value="">— Prospect / Novo Cliente (digitar manualmente) —</option>
                    {companies.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} {c.cnpj ? `(${c.cnpj})` : ''}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block font-bold text-slate-700 mb-1">Nome / Razão Social *</label>
                  <input
                    type="text"
                    required
                    value={formCustomerName}
                    onChange={(e) => setFormCustomerName(e.target.value)}
                    placeholder="Nome do cliente ou empresa"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">CNPJ / CPF</label>
                  <input
                    type="text"
                    value={formCustomerDoc}
                    onChange={(e) => setFormCustomerDoc(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Telefone / WhatsApp</label>
                  <input
                    type="text"
                    value={formCustomerPhone}
                    onChange={(e) => setFormCustomerPhone(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono"
                  />
                </div>
              </div>

              {/* Itens do Orçamento */}
              <div className="space-y-2 pt-2 border-t border-slate-100">
                <div className="flex items-center justify-between">
                  <span className="font-extrabold text-[#160D33]">Itens do Orçamento *</span>
                  <button
                    type="button"
                    onClick={() =>
                      setFormItems((prev) => [
                        ...prev,
                        { id: `qi-${Date.now()}`, description: '', quantity: 1, unitPrice: 0 },
                      ])
                    }
                    className="text-[11px] font-bold text-[#3568FD] hover:underline cursor-pointer"
                  >
                    + Adicionar Item
                  </button>
                </div>

                {formItems.map((it, idx) => (
                  <div key={it.id} className="grid grid-cols-12 gap-2 items-center">
                    <input
                      type="text"
                      required
                      value={it.description}
                      onChange={(e) =>
                        setFormItems((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, description: e.target.value } : x))
                        )
                      }
                      placeholder={
                        formType === 'locacao'
                          ? 'Ex: Locação Brother DCP-L5652DN (Franquia 2.500 págs)'
                          : 'Ex: Troca de película do fusor + revisão geral'
                      }
                      className="col-span-6 rounded-xl border border-slate-300 px-3 py-2 text-xs"
                    />
                    <input
                      type="number"
                      min={1}
                      value={it.quantity}
                      onChange={(e) =>
                        setFormItems((prev) =>
                          prev.map((x, i) =>
                            i === idx ? { ...x, quantity: Math.max(1, Number(e.target.value) || 1) } : x
                          )
                        )
                      }
                      className="col-span-2 rounded-xl border border-slate-300 px-2.5 py-2 text-xs font-mono text-center"
                    />
                    <input
                      type="number"
                      min={0}
                      step={0.01}
                      value={it.unitPrice}
                      onChange={(e) =>
                        setFormItems((prev) =>
                          prev.map((x, i) =>
                            i === idx ? { ...x, unitPrice: Math.max(0, Number(e.target.value) || 0) } : x
                          )
                        )
                      }
                      placeholder="R$ Unit."
                      className="col-span-3 rounded-xl border border-slate-300 px-2.5 py-2 text-xs font-mono text-right"
                    />
                    <button
                      type="button"
                      disabled={formItems.length <= 1}
                      onClick={() => setFormItems((prev) => prev.filter((_, i) => i !== idx))}
                      className="col-span-1 p-2 text-slate-400 hover:text-rose-600 disabled:opacity-30 cursor-pointer"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>

              {/* Desconto, Validade e Total */}
              <div className="grid grid-cols-3 gap-3 pt-2 border-t border-slate-100">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Validade (dias)</label>
                  <input
                    type="number"
                    min={1}
                    value={formValidityDays}
                    onChange={(e) => setFormValidityDays(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Desconto (R$)</label>
                  <input
                    type="number"
                    min={0}
                    step={0.01}
                    value={formDiscount}
                    onChange={(e) => setFormDiscount(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono"
                  />
                </div>
                <div className="p-2.5 rounded-xl bg-indigo-50 border border-indigo-200 text-right">
                  <span className="text-[10px] font-bold uppercase text-indigo-500 block">Valor Final</span>
                  <span className="text-base font-black font-mono text-[#160D33]">
                    {formatBRL(calcFormTotal())}
                  </span>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Observações / Condições</label>
                <textarea
                  rows={2}
                  value={formNotes}
                  onChange={(e) => setFormNotes(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
            </div>

            <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex justify-end gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-600 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-gradient-to-r from-[#25174E] to-[#3568FD] text-white text-xs font-bold cursor-pointer"
              >
                <Check size={14} /> Salvar Orçamento
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
