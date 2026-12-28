import { useState, useEffect, useMemo } from 'react'
import {
  DollarSign,
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  Plus,
  Search,
  CheckCircle2,
  Trash2,
  Edit2,
  X,
  Check,
  Database,
  FileSpreadsheet,
} from 'lucide-react'
import type {
  ClientCompany,
  ClientInvoice,
  ExpenseCategory,
  FinancialExpense,
} from '../../../types/clientPortal'
import {
  getCloudExpenses,
  getLocalExpenses,
  saveLocalExpenses,
  saveExpenseCloud,
  deleteExpenseCloud,
} from '../../../services/databaseService'

interface FinanceModuleProps {
  companies: ClientCompany[]
  invoices: ClientInvoice[]
  onOpenInvoice2aVia?: (inv: ClientInvoice) => void
  onShowToast: (msg: string) => void
}

const EXPENSE_CATEGORIES: Record<ExpenseCategory, string> = {
  suprimentos: 'Compra de Toners / Tintas',
  pecas: 'Peças & Manutenção',
  equipamentos: 'Aquisição de Máquinas',
  impostos: 'Impostos / DAS / Contabilidade',
  combustivel: 'Combustível & Deslocamento',
  operacional: 'Fixo / Operacional (Aluguel, Luz)',
  outros: 'Outras Despesas',
}

function formatBRL(v: number) {
  return `R$ ${(Number(v) || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

function formatDateBr(iso?: string): string {
  if (!iso) return '—'
  if (/^\d{4}-\d{2}-\d{2}/.test(iso)) {
    const [y, m, d] = iso.slice(0, 10).split('-')
    return `${d}/${m}/${y}`
  }
  return iso
}

export function FinanceModule({
  companies,
  invoices,
  onOpenInvoice2aVia,
  onShowToast,
}: FinanceModuleProps) {
  const [subTab, setSubTab] = useState<'receber' | 'pagar'>('receber')
  const [expenses, setExpenses] = useState<FinancialExpense[]>(() => getLocalExpenses())
  const [tableMissing, setTableMissing] = useState(false)
  const [search, setSearch] = useState('')
  const [receberFilter, setReceberFilter] = useState<'todos' | 'aberto' | 'vencido' | 'pago'>('todos')
  const [pagarFilter, setPagarFilter] = useState<'todos' | 'pendente' | 'pago'>('todos')

  // Modal Nova / Editar Despesa
  const [isExpModalOpen, setIsExpModalOpen] = useState(false)
  const [editingExp, setEditingExp] = useState<FinancialExpense | null>(null)
  const [expDesc, setExpDesc] = useState('')
  const [expCat, setExpCat] = useState<ExpenseCategory>('suprimentos')
  const [expSupplier, setExpSupplier] = useState('')
  const [expValue, setExpValue] = useState('')
  const [expDueDate, setExpDueDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [expStatus, setExpStatus] = useState<'pendente' | 'pago'>('pendente')
  const [expCompanyId, setExpCompanyId] = useState('')
  const [expNotes, setExpNotes] = useState('')

  useEffect(() => {
    let mounted = true
    getCloudExpenses().then((res) => {
      if (!mounted) return
      setTableMissing(Boolean(res.tableMissing))
      if (res.ok) setExpenses(res.data)
    })
    return () => {
      mounted = false
    }
  }, [])

  // KPIs Consolidados
  const receivedTotal = useMemo(
    () => invoices.filter((i) => i.status === 'pago').reduce((acc, i) => acc + (Number(i.value) || 0), 0),
    [invoices]
  )
  const pendingReceiveTotal = useMemo(
    () =>
      invoices
        .filter((i) => i.status === 'aberto' || i.status === 'vencido')
        .reduce((acc, i) => acc + (Number(i.value) || 0), 0),
    [invoices]
  )
  const overdueInvoices = useMemo(() => invoices.filter((i) => i.status === 'vencido'), [invoices])

  const paidExpensesTotal = useMemo(
    () => expenses.filter((e) => e.status === 'pago').reduce((acc, e) => acc + e.value, 0),
    [expenses]
  )
  const pendingExpensesTotal = useMemo(
    () => expenses.filter((e) => e.status === 'pendente').reduce((acc, e) => acc + e.value, 0),
    [expenses]
  )
  const totalExpenses = paidExpensesTotal + pendingExpensesTotal
  const realNetProfit = receivedTotal - paidExpensesTotal

  const filteredInvoices = useMemo(() => {
    return invoices.filter((inv) => {
      if (receberFilter !== 'todos' && inv.status !== receberFilter) return false
      if (search.trim()) {
        const q = search.toLowerCase().trim()
        const hay = `${inv.companyName} ${inv.invoiceNumber} ${inv.period} ${inv.contractName || ''}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [invoices, receberFilter, search])

  const filteredExpenses = useMemo(() => {
    return expenses.filter((e) => {
      if (pagarFilter !== 'todos' && e.status !== pagarFilter) return false
      if (search.trim()) {
        const q = search.toLowerCase().trim()
        const hay = `${e.description} ${e.supplier || ''} ${e.companyName || ''} ${EXPENSE_CATEGORIES[e.category]}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [expenses, pagarFilter, search])

  const openNewExpense = () => {
    setEditingExp(null)
    setExpDesc('')
    setExpCat('suprimentos')
    setExpSupplier('')
    setExpValue('')
    setExpDueDate(new Date().toISOString().slice(0, 10))
    setExpStatus('pendente')
    setExpCompanyId('')
    setExpNotes('')
    setIsExpModalOpen(true)
  }

  const openEditExpense = (exp: FinancialExpense) => {
    setEditingExp(exp)
    setExpDesc(exp.description)
    setExpCat(exp.category)
    setExpSupplier(exp.supplier || '')
    setExpValue(String(exp.value))
    setExpDueDate(exp.dueDate || new Date().toISOString().slice(0, 10))
    setExpStatus(exp.status)
    setExpCompanyId(exp.companyId || '')
    setExpNotes(exp.notes || '')
    setIsExpModalOpen(true)
  }

  const handleSaveExpense = async (e: React.FormEvent) => {
    e.preventDefault()
    const val = Number(String(expValue).replace(',', '.')) || 0
    if (!expDesc.trim() || val <= 0) {
      onShowToast('Informe a descrição e um valor maior que zero.')
      return
    }
    const linkedComp = companies.find((c) => c.id === expCompanyId)
    const expense: FinancialExpense = {
      id: editingExp ? editingExp.id : `desp-${Date.now()}`,
      description: expDesc.trim(),
      category: expCat,
      supplier: expSupplier.trim(),
      value: Math.round(val * 100) / 100,
      dueDate: expDueDate,
      status: expStatus,
      paidAt: expStatus === 'pago' ? editingExp?.paidAt || new Date().toLocaleDateString('pt-BR') : undefined,
      companyId: linkedComp?.id,
      companyName: linkedComp?.name,
      notes: expNotes.trim(),
    }

    const nextList = editingExp
      ? expenses.map((x) => (x.id === expense.id ? expense : x))
      : [expense, ...expenses]
    setExpenses(nextList)
    saveLocalExpenses(nextList)
    setIsExpModalOpen(false)

    await saveExpenseCloud(expense)
    onShowToast(editingExp ? 'Despesa atualizada!' : 'Despesa lançada no financeiro!')
  }

  const handleToggleExpensePaid = async (exp: FinancialExpense) => {
    const nextStatus: 'pendente' | 'pago' = exp.status === 'pago' ? 'pendente' : 'pago'
    const updated: FinancialExpense = {
      ...exp,
      status: nextStatus,
      paidAt: nextStatus === 'pago' ? new Date().toLocaleDateString('pt-BR') : undefined,
    }
    const nextList = expenses.map((x) => (x.id === exp.id ? updated : x))
    setExpenses(nextList)
    saveLocalExpenses(nextList)
    await saveExpenseCloud(updated)
    onShowToast(nextStatus === 'pago' ? 'Despesa marcada como PAGA!' : 'Despesa reaberta.')
  }

  const handleDeleteExpense = async (exp: FinancialExpense) => {
    if (!window.confirm(`Excluir a despesa "${exp.description}"?`)) return
    const nextList = expenses.filter((x) => x.id !== exp.id)
    setExpenses(nextList)
    saveLocalExpenses(nextList)
    await deleteExpenseCloud(exp.id)
    onShowToast('Despesa removida.')
  }

  return (
    <div className="space-y-5">
      {tableMissing && (
        <div className="rounded-2xl bg-amber-50 border border-amber-200 p-3.5 text-xs text-amber-900 flex items-center gap-2.5">
          <Database size={16} className="text-amber-600 shrink-0" />
          <span>
            <strong>Despesas em modo local:</strong> rode{' '}
            <code className="font-mono bg-white px-1.5 py-0.5 rounded border border-amber-200">
              supabase/migration_priority2.sql
            </code>{' '}
            no SQL Editor do Supabase para salvar contas a pagar na nuvem.
          </span>
        </div>
      )}

      {/* 4 KPIs de Fluxo de Caixa */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-3xl bg-white border border-slate-200/80 shadow-card p-5 relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-emerald-500" />
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase text-slate-400">Recebido (Caixa)</span>
            <TrendingUp size={16} className="text-emerald-600" />
          </div>
          <div className="text-2xl font-black font-mono text-emerald-700 mt-1">{formatBRL(receivedTotal)}</div>
          <span className="text-[11px] text-slate-500">Faturas confirmadas como pagas</span>
        </div>

        <div className="rounded-3xl bg-white border border-slate-200/80 shadow-card p-5 relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-amber-400" />
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase text-slate-400">A Receber / Em Aberto</span>
            <AlertTriangle size={16} className="text-amber-500" />
          </div>
          <div className="text-2xl font-black font-mono text-amber-700 mt-1">{formatBRL(pendingReceiveTotal)}</div>
          <span className="text-[11px] text-slate-500">
            {overdueInvoices.length > 0
              ? `${overdueInvoices.length} vencida(s) em atraso`
              : 'Sem vencidas no momento'}
          </span>
        </div>

        <div className="rounded-3xl bg-white border border-slate-200/80 shadow-card p-5 relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-rose-500" />
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase text-slate-400">Despesas (Contas a Pagar)</span>
            <TrendingDown size={16} className="text-rose-500" />
          </div>
          <div className="text-2xl font-black font-mono text-rose-700 mt-1">{formatBRL(totalExpenses)}</div>
          <span className="text-[11px] text-slate-500">
            Pagas: {formatBRL(paidExpensesTotal)} • Pendentes: {formatBRL(pendingExpensesTotal)}
          </span>
        </div>

        <div className="rounded-3xl bg-gradient-to-br from-[#160D33] to-[#25174E] text-white shadow-card p-5 relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase text-[#2CE3FD]">Lucro Líquido Real</span>
            <DollarSign size={16} className="text-[#2CE3FD]" />
          </div>
          <div className="text-2xl font-black font-mono mt-1">{formatBRL(realNetProfit)}</div>
          <span className="text-[11px] text-indigo-200/80">Recebido menos despesas pagas</span>
        </div>
      </div>

      {/* Sub-abas + Filtros */}
      <div className="rounded-3xl bg-white p-4 border border-slate-200/80 shadow-card flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl self-start">
          <button
            type="button"
            onClick={() => setSubTab('receber')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
              subTab === 'receber' ? 'bg-white text-[#160D33] shadow-2xs' : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            Contas a Receber ({invoices.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('pagar')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
              subTab === 'pagar' ? 'bg-white text-[#160D33] shadow-2xs' : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            Contas a Pagar / Despesas ({expenses.length})
          </button>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="relative flex-1 sm:w-52">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={subTab === 'receber' ? 'Buscar cliente ou fatura...' : 'Buscar despesa ou fornecedor...'}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-8 pr-3 py-1.5 text-xs focus:bg-white focus:outline-none"
            />
          </div>

          {subTab === 'receber' ? (
            <div className="flex items-center gap-1">
              {(['todos', 'aberto', 'vencido', 'pago'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setReceberFilter(st)}
                  className={`px-2.5 py-1.5 rounded-xl text-xs font-bold capitalize cursor-pointer ${
                    receberFilter === st
                      ? 'bg-[#160D33] text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          ) : (
            <>
              <div className="flex items-center gap-1">
                {(['todos', 'pendente', 'pago'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setPagarFilter(st)}
                    className={`px-2.5 py-1.5 rounded-xl text-xs font-bold capitalize cursor-pointer ${
                      pagarFilter === st
                        ? 'bg-[#160D33] text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={openNewExpense}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#25174E] to-[#3568FD] text-white text-xs font-bold cursor-pointer"
              >
                <Plus size={14} /> Lançar Despesa
              </button>
            </>
          )}
        </div>
      </div>

      {/* SUB-ABA 1: CONTAS A RECEBER */}
      {subTab === 'receber' && (
        <div className="rounded-3xl bg-white border border-slate-200/80 shadow-card overflow-hidden">
          {/* Visão Cards Mobile (< md) */}
          <div className="md:hidden divide-y divide-slate-100">
            {filteredInvoices.length === 0 ? (
              <div className="py-10 px-4 text-center text-xs text-slate-400">
                Nenhuma conta a receber encontrada neste filtro.
              </div>
            ) : (
              filteredInvoices.slice(0, 120).map((inv) => (
                <div key={inv.id} className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span
                        className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold mb-1 ${
                          inv.status === 'pago'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : inv.status === 'vencido'
                              ? 'bg-rose-50 text-rose-700 border border-rose-200'
                              : 'bg-amber-50 text-amber-800 border border-amber-200'
                        }`}
                      >
                        {inv.status === 'pago'
                          ? `Pago${inv.paidAt ? ` (${inv.paidAt})` : ''}`
                          : inv.status === 'vencido'
                            ? 'Vencido'
                            : 'Em Aberto'}
                      </span>
                      <div className="font-extrabold text-sm text-[#160D33] leading-snug">{inv.companyName}</div>
                      <div className="font-mono text-[10px] text-slate-400">{inv.invoiceNumber}</div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-mono font-black text-sm text-[#160D33]">{formatBRL(inv.value)}</div>
                      <div className="text-[10px] text-slate-500 mt-0.5">Venc. {inv.dueDate}</div>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-1 text-[11px] text-slate-500">
                    <span>Ref: {inv.period}</span>
                    {onOpenInvoice2aVia && (
                      <button
                        type="button"
                        onClick={() => onOpenInvoice2aVia(inv)}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <FileSpreadsheet size={13} /> 2ª Via
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Visão Tabela Desktop (md+) */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-extrabold uppercase text-slate-500">
                <tr>
                  <th className="py-3.5 px-4">Situação</th>
                  <th className="py-3.5 px-4">Cliente / Fatura</th>
                  <th className="py-3.5 px-4">Competência</th>
                  <th className="py-3.5 px-4">Vencimento</th>
                  <th className="py-3.5 px-4 text-right">Valor</th>
                  <th className="py-3.5 px-4 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredInvoices.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-slate-400">
                      Nenhuma conta a receber encontrada neste filtro.
                    </td>
                  </tr>
                ) : (
                  filteredInvoices.slice(0, 120).map((inv) => (
                    <tr key={inv.id} className="hover:bg-slate-50/70">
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
                          {inv.status === 'pago'
                            ? `Pago${inv.paidAt ? ` (${inv.paidAt})` : ''}`
                            : inv.status === 'vencido'
                              ? 'Vencido'
                              : 'Em Aberto'}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-extrabold text-[#160D33]">{inv.companyName}</div>
                        <div className="font-mono text-[10px] text-slate-400">{inv.invoiceNumber}</div>
                      </td>
                      <td className="py-3 px-4 text-slate-600">{inv.period}</td>
                      <td className="py-3 px-4 font-mono text-slate-700">{inv.dueDate}</td>
                      <td className="py-3 px-4 text-right font-mono font-black text-[#160D33]">
                        {formatBRL(inv.value)}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {onOpenInvoice2aVia && (
                            <button
                              type="button"
                              onClick={() => onOpenInvoice2aVia(inv)}
                              className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                              title="Visualizar 2ª Via da Fatura"
                            >
                              <FileSpreadsheet size={13} /> 2ª Via
                            </button>
                          )}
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

      {/* SUB-ABA 2: CONTAS A PAGAR / DESPESAS */}
      {subTab === 'pagar' && (
        <div className="rounded-3xl bg-white border border-slate-200/80 shadow-card overflow-hidden">
          {filteredExpenses.length === 0 ? (
            <div className="p-12 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-500 flex items-center justify-center mx-auto">
                <TrendingDown size={22} />
              </div>
              <h4 className="text-sm font-extrabold text-[#160D33]">Nenhuma despesa lançada</h4>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Lance compras de toners, peças, combustível, impostos e custos fixos para acompanhar o lucro líquido
                real da Rotta Tecnologia.
              </p>
              <button
                type="button"
                onClick={openNewExpense}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#25174E] text-white text-xs font-bold cursor-pointer"
              >
                <Plus size={14} /> Lançar Primeira Despesa
              </button>
            </div>
          ) : (
            <>
              {/* Visão Cards Mobile (< md) */}
              <div className="md:hidden divide-y divide-slate-100">
                {filteredExpenses.map((exp) => (
                  <div key={exp.id} className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold mb-1 ${
                            exp.status === 'pago'
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-amber-50 text-amber-800 border border-amber-200'
                          }`}
                        >
                          {exp.status === 'pago' ? `Pago${exp.paidAt ? ` (${exp.paidAt})` : ''}` : 'Pendente'}
                        </span>
                        <div className="font-extrabold text-sm text-[#160D33] leading-snug">{exp.description}</div>
                        <div className="text-[11px] text-slate-400">
                          {exp.supplier || 'Fornecedor não informado'}
                          {exp.companyName ? ` • ${exp.companyName}` : ''}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="font-mono font-black text-sm text-rose-700">− {formatBRL(exp.value)}</div>
                        <div className="text-[10px] text-slate-500 mt-0.5">{formatDateBr(exp.dueDate)}</div>
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10px] font-bold truncate max-w-[48%]">
                        {EXPENSE_CATEGORIES[exp.category]}
                      </span>
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleToggleExpensePaid(exp)}
                          className={`px-2.5 py-1.5 rounded-lg font-bold text-xs inline-flex items-center gap-1 cursor-pointer ${
                            exp.status === 'pago' ? 'bg-slate-100 text-slate-700' : 'bg-emerald-600 text-white'
                          }`}
                        >
                          <CheckCircle2 size={12} />
                          {exp.status === 'pago' ? 'Reabrir' : 'Pagar'}
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditExpense(exp)}
                          className="p-2 rounded-lg border border-slate-200 text-slate-500 cursor-pointer"
                        >
                          <Edit2 size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteExpense(exp)}
                          className="p-2 rounded-lg border border-slate-200 text-slate-400 cursor-pointer"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Visão Tabela Desktop (md+) */}
              <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-extrabold uppercase text-slate-500">
                  <tr>
                    <th className="py-3.5 px-4">Situação</th>
                    <th className="py-3.5 px-4">Descrição / Fornecedor</th>
                    <th className="py-3.5 px-4">Categoria</th>
                    <th className="py-3.5 px-4">Vencimento</th>
                    <th className="py-3.5 px-4 text-right">Valor</th>
                    <th className="py-3.5 px-4 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredExpenses.map((exp) => (
                    <tr key={exp.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                            exp.status === 'pago'
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-amber-50 text-amber-800 border border-amber-200'
                          }`}
                        >
                          {exp.status === 'pago' ? `Pago${exp.paidAt ? ` (${exp.paidAt})` : ''}` : 'Pendente'}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-extrabold text-[#160D33]">{exp.description}</div>
                        <div className="text-[10px] text-slate-400">
                          {exp.supplier || 'Fornecedor não informado'}
                          {exp.companyName ? ` • Cliente: ${exp.companyName}` : ''}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10px] font-bold">
                          {EXPENSE_CATEGORIES[exp.category]}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-700">{formatDateBr(exp.dueDate)}</td>
                      <td className="py-3 px-4 text-right font-mono font-black text-rose-700">
                        − {formatBRL(exp.value)}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleToggleExpensePaid(exp)}
                            className={`px-2.5 py-1.5 rounded-lg font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer ${
                              exp.status === 'pago'
                                ? 'bg-slate-100 text-slate-700'
                                : 'bg-emerald-600 text-white'
                            }`}
                          >
                            <CheckCircle2 size={12} />
                            {exp.status === 'pago' ? 'Reabrir' : 'Pagar'}
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditExpense(exp)}
                            className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:text-[#3568FD] cursor-pointer"
                          >
                            <Edit2 size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteExpense(exp)}
                            className="p-1.5 rounded-lg border border-slate-200 text-slate-400 hover:text-rose-600 cursor-pointer"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            </>
          )}
        </div>
      )}

      {/* MODAL: LANÇAR / EDITAR DESPESA */}
      {isExpModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-3 sm:p-4">
          <form
            onSubmit={handleSaveExpense}
            className="w-full max-w-lg max-h-[92dvh] overflow-y-auto rounded-3xl bg-white shadow-2xl border border-slate-200"
          >
            <div className="bg-[#160D33] px-6 py-4 text-white flex items-center justify-between">
              <h3 className="text-sm font-black">{editingExp ? 'Editar Despesa' : 'Lançar Nova Despesa'}</h3>
              <button
                type="button"
                onClick={() => setIsExpModalOpen(false)}
                className="p-1.5 rounded-lg text-indigo-200 hover:bg-white/10 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
              <div className="sm:col-span-2">
                <label className="block font-bold text-slate-700 mb-1">Descrição *</label>
                <input
                  type="text"
                  required
                  value={expDesc}
                  onChange={(e) => setExpDesc(e.target.value)}
                  placeholder="Ex: Compra de 10 toners TN-3472"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Categoria</label>
                <select
                  value={expCat}
                  onChange={(e) => setExpCat(e.target.value as ExpenseCategory)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  {(Object.keys(EXPENSE_CATEGORIES) as ExpenseCategory[]).map((cat) => (
                    <option key={cat} value={cat}>
                      {EXPENSE_CATEGORIES[cat]}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Fornecedor</label>
                <input
                  type="text"
                  value={expSupplier}
                  onChange={(e) => setExpSupplier(e.target.value)}
                  placeholder="Ex: Distribuidora Sul"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Valor (R$) *</label>
                <input
                  type="text"
                  required
                  value={expValue}
                  onChange={(e) => setExpValue(e.target.value)}
                  placeholder="Ex: 850,00"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono font-bold"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Vencimento *</label>
                <input
                  type="date"
                  required
                  value={expDueDate}
                  onChange={(e) => setExpDueDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Situação</label>
                <select
                  value={expStatus}
                  onChange={(e) => setExpStatus(e.target.value as 'pendente' | 'pago')}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  <option value="pendente">Pendente</option>
                  <option value="pago">Já Pago</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Vincular a Cliente (Opcional)</label>
                <select
                  value={expCompanyId}
                  onChange={(e) => setExpCompanyId(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  <option value="">Despesa geral da Rotta</option>
                  {companies.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsExpModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-600 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-gradient-to-r from-[#25174E] to-[#3568FD] text-white text-xs font-bold cursor-pointer"
              >
                <Check size={14} /> Salvar Despesa
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
