import { useState, useEffect, useMemo } from 'react'
import {
  Box,
  Plus,
  Search,
  AlertTriangle,
  ArrowUpCircle,
  ArrowDownCircle,
  Printer,
  History,
  Trash2,
  Edit2,
  X,
  Check,
  Database,
} from 'lucide-react'
import type {
  ClientCompany,
  ClientEquipment,
  InventoryCategory,
  InventoryItem,
  InventoryMovement,
} from '../../../types/clientPortal'
import {
  getCloudInventory,
  getLocalInventory,
  saveLocalInventory,
  saveInventoryItemCloud,
  deleteInventoryItemCloud,
  recordInventoryMovementCloud,
} from '../../../services/databaseService'

interface InventoryModuleProps {
  companies: ClientCompany[]
  equipments: ClientEquipment[]
  onOpenNewContract: () => void
  onShowToast: (msg: string) => void
}

const CATEGORY_LABELS: Record<InventoryCategory, string> = {
  toner: 'Toner',
  cilindro: 'Cilindro / Drum',
  peca: 'Peça / Fusor',
  tinta: 'Tinta / Refil',
  acessorio: 'Acessório',
}

function formatBRL(v: number) {
  return `R$ ${(Number(v) || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

export function InventoryModule({
  companies,
  equipments,
  onOpenNewContract,
  onShowToast,
}: InventoryModuleProps) {
  const [subTab, setSubTab] = useState<'insumos' | 'maquinas' | 'historico'>('insumos')
  const [items, setItems] = useState<InventoryItem[]>(() => getLocalInventory().items)
  const [movements, setMovements] = useState<InventoryMovement[]>(() => getLocalInventory().movements)
  const [tableMissing, setTableMissing] = useState(false)
  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState<string>('todos')
  const [onlyLowStock, setOnlyLowStock] = useState(false)

  // Modal de Cadastro / Edição de Item
  const [isItemModalOpen, setIsItemModalOpen] = useState(false)
  const [editingItem, setEditingItem] = useState<InventoryItem | null>(null)
  const [formSku, setFormSku] = useState('')
  const [formName, setFormName] = useState('')
  const [formCategory, setFormCategory] = useState<InventoryCategory>('toner')
  const [formCompatible, setFormCompatible] = useState('')
  const [formQty, setFormQty] = useState('0')
  const [formMinQty, setFormMinQty] = useState('2')
  const [formUnitCost, setFormUnitCost] = useState('0')
  const [formLocation, setFormLocation] = useState('')
  const [formSupplier, setFormSupplier] = useState('')

  // Modal de Entrada / Saída Rápida
  const [movModal, setMovModal] = useState<{ item: InventoryItem; type: 'entrada' | 'saida' } | null>(null)
  const [movQty, setMovQty] = useState('1')
  const [movReason, setMovReason] = useState('')
  const [movCompanyId, setMovCompanyId] = useState('')

  useEffect(() => {
    let mounted = true
    getCloudInventory().then((res) => {
      if (!mounted) return
      setTableMissing(Boolean(res.tableMissing))
      if (res.ok) {
        setItems(res.items)
        setMovements(res.movements)
      }
    })
    return () => {
      mounted = false
    }
  }, [])

  // Impressoras disponíveis em estoque (PrintWayy inDealer ou sem empresa vinculada)
  const stockPrinters = useMemo(
    () => equipments.filter((e) => e.printwayyStatus === 'inDealer' || !e.companyId),
    [equipments]
  )

  const lowStockItems = useMemo(
    () => items.filter((it) => it.quantity <= it.minQuantity),
    [items]
  )

  const totalStockValue = useMemo(
    () => items.reduce((acc, it) => acc + it.quantity * it.unitCost, 0),
    [items]
  )

  const totalUnitsCount = useMemo(
    () => items.reduce((acc, it) => acc + it.quantity, 0),
    [items]
  )

  const filteredItems = useMemo(() => {
    return items.filter((it) => {
      if (categoryFilter !== 'todos' && it.category !== categoryFilter) return false
      if (onlyLowStock && it.quantity > it.minQuantity) return false
      if (search.trim()) {
        const q = search.toLowerCase().trim()
        const hay = `${it.name} ${it.sku} ${it.compatibleModels} ${it.location || ''} ${it.supplier || ''}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [items, categoryFilter, onlyLowStock, search])

  const openCreateModal = () => {
    setEditingItem(null)
    setFormSku('')
    setFormName('')
    setFormCategory('toner')
    setFormCompatible('')
    setFormQty('1')
    setFormMinQty('2')
    setFormUnitCost('')
    setFormLocation('')
    setFormSupplier('')
    setIsItemModalOpen(true)
  }

  const openEditModal = (it: InventoryItem) => {
    setEditingItem(it)
    setFormSku(it.sku)
    setFormName(it.name)
    setFormCategory(it.category)
    setFormCompatible(it.compatibleModels)
    setFormQty(String(it.quantity))
    setFormMinQty(String(it.minQuantity))
    setFormUnitCost(String(it.unitCost))
    setFormLocation(it.location || '')
    setFormSupplier(it.supplier || '')
    setIsItemModalOpen(true)
  }

  const handleSaveItem = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!formName.trim()) return

    const item: InventoryItem = {
      id: editingItem ? editingItem.id : `inv-item-${Date.now()}`,
      sku: formSku.trim().toUpperCase(),
      name: formName.trim(),
      category: formCategory,
      compatibleModels: formCompatible.trim(),
      quantity: Math.max(0, Math.floor(Number(formQty) || 0)),
      minQuantity: Math.max(0, Math.floor(Number(formMinQty) || 0)),
      unitCost: Math.max(0, Number(String(formUnitCost).replace(',', '.')) || 0),
      location: formLocation.trim(),
      supplier: formSupplier.trim(),
      updatedAt: new Date().toISOString(),
    }

    const updatedItems = editingItem
      ? items.map((x) => (x.id === item.id ? item : x))
      : [item, ...items]

    setItems(updatedItems)
    saveLocalInventory(updatedItems, movements)
    setIsItemModalOpen(false)

    await saveInventoryItemCloud(item)
    onShowToast(editingItem ? `Item "${item.name}" atualizado!` : `Item "${item.name}" adicionado ao estoque!`)
  }

  const handleDeleteItem = async (it: InventoryItem) => {
    if (!window.confirm(`Remover "${it.name}" do estoque?`)) return
    const updated = items.filter((x) => x.id !== it.id)
    setItems(updated)
    saveLocalInventory(updated, movements)
    await deleteInventoryItemCloud(it.id)
    onShowToast(`Item "${it.name}" removido do estoque.`)
  }

  const handleSubmitMovement = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!movModal) return
    const qty = Math.max(1, Math.floor(Number(movQty) || 1))
    const nextQty =
      movModal.type === 'entrada'
        ? movModal.item.quantity + qty
        : Math.max(0, movModal.item.quantity - qty)

    const updatedItem: InventoryItem = {
      ...movModal.item,
      quantity: nextQty,
      updatedAt: new Date().toISOString(),
    }

    const selectedComp = companies.find((c) => c.id === movCompanyId)
    const movement: InventoryMovement = {
      id: `mov-${Date.now()}`,
      itemId: movModal.item.id,
      itemName: movModal.item.name,
      type: movModal.type,
      quantity: qty,
      reason:
        movReason.trim() ||
        (movModal.type === 'entrada' ? 'Compra / Reposição de estoque' : 'Envio / Manutenção técnica'),
      companyId: selectedComp?.id,
      companyName: selectedComp?.name,
      createdAt: new Date().toLocaleString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }),
      author: 'Douglas Rotta',
    }

    const nextItems = items.map((x) => (x.id === updatedItem.id ? updatedItem : x))
    const nextMovs = [movement, ...movements]
    setItems(nextItems)
    setMovements(nextMovs)
    saveLocalInventory(nextItems, nextMovs)
    setMovModal(null)

    await recordInventoryMovementCloud(updatedItem, movement)
    onShowToast(
      movModal.type === 'entrada'
        ? `Entrada de +${qty} un. em "${updatedItem.name}" registrada!`
        : `Saída de -${qty} un. de "${updatedItem.name}" registrada!`
    )
  }

  return (
    <div className="space-y-5">
      {tableMissing && (
        <div className="rounded-2xl bg-amber-50 border border-amber-200 p-3.5 text-xs text-amber-900 flex items-center gap-2.5">
          <Database size={16} className="text-amber-600 shrink-0" />
          <span>
            <strong>Modo local ativo:</strong> rode o script{' '}
            <code className="font-mono bg-white px-1.5 py-0.5 rounded border border-amber-200">
              supabase/migration_inventory.sql
            </code>{' '}
            no SQL Editor do Supabase para sincronizar o estoque de toners e peças na nuvem.
          </span>
        </div>
      )}

      {/* KPIs do Estoque */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-3xl bg-white border border-slate-200/80 shadow-card p-5 relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#3568FD] to-[#2CE3FD]" />
          <span className="text-[11px] font-bold uppercase text-slate-400">Toners & Peças (Unid.)</span>
          <div className="text-2xl font-black font-mono text-[#160D33] mt-1">{totalUnitsCount}</div>
          <span className="text-[11px] text-slate-500 mt-1 block">{items.length} itens cadastrados</span>
        </div>

        <div className="rounded-3xl bg-white border border-slate-200/80 shadow-card p-5 relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-rose-500" />
          <span className="text-[11px] font-bold uppercase text-slate-400">Abaixo do Mínimo</span>
          <div className="text-2xl font-black font-mono text-rose-600 mt-1">{lowStockItems.length}</div>
          <span className="text-[11px] text-slate-500 mt-1 block">Precisam de reposição</span>
        </div>

        <div className="rounded-3xl bg-white border border-slate-200/80 shadow-card p-5 relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-emerald-500" />
          <span className="text-[11px] font-bold uppercase text-slate-400">Valor em Insumos</span>
          <div className="text-2xl font-black font-mono text-emerald-700 mt-1">{formatBRL(totalStockValue)}</div>
          <span className="text-[11px] text-slate-500 mt-1 block">Custo total em prateleira</span>
        </div>

        <div className="rounded-3xl bg-white border border-slate-200/80 shadow-card p-5 relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-[#25174E]" />
          <span className="text-[11px] font-bold uppercase text-slate-400">Impressoras Disponíveis</span>
          <div className="text-2xl font-black font-mono text-[#160D33] mt-1">{stockPrinters.length}</div>
          <span className="text-[11px] text-slate-500 mt-1 block">Em estoque (PrintWayy)</span>
        </div>
      </div>

      {/* Sub-abas + Ações */}
      <div className="rounded-3xl bg-white p-4 border border-slate-200/80 shadow-card flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl self-start">
          <button
            type="button"
            onClick={() => setSubTab('insumos')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
              subTab === 'insumos' ? 'bg-white text-[#160D33] shadow-2xs' : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <Box size={13} className="text-[#3568FD]" />
            Toners & Peças ({items.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('maquinas')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
              subTab === 'maquinas' ? 'bg-white text-[#160D33] shadow-2xs' : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <Printer size={13} className="text-emerald-600" />
            Máquinas em Estoque ({stockPrinters.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('historico')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
              subTab === 'historico' ? 'bg-white text-[#160D33] shadow-2xs' : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <History size={13} className="text-indigo-600" />
            Movimentações ({movements.length})
          </button>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {subTab === 'insumos' && (
            <>
              <div className="relative flex-1 sm:w-52">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar toner, peça ou modelo..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-8 pr-3 py-1.5 text-xs text-slate-900 focus:bg-white focus:outline-none"
                />
              </div>

              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700"
              >
                <option value="todos">Todas categorias</option>
                {(Object.keys(CATEGORY_LABELS) as InventoryCategory[]).map((cat) => (
                  <option key={cat} value={cat}>
                    {CATEGORY_LABELS[cat]}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => setOnlyLowStock(!onlyLowStock)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${
                  onlyLowStock
                    ? 'bg-rose-50 border-rose-300 text-rose-700'
                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                Estoque baixo ({lowStockItems.length})
              </button>
            </>
          )}

          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#25174E] to-[#3568FD] hover:opacity-95 text-white text-xs font-bold shadow-xs cursor-pointer"
          >
            <Plus size={14} /> Novo Item
          </button>
        </div>
      </div>

      {/* SUB-ABA 1: TONERS & PEÇAS */}
      {subTab === 'insumos' && (
        <div className="rounded-3xl bg-white border border-slate-200/80 shadow-card overflow-hidden">
          {filteredItems.length === 0 ? (
            <div className="p-12 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-[#3568FD] flex items-center justify-center mx-auto">
                <Box size={22} />
              </div>
              <h4 className="text-sm font-extrabold text-[#160D33]">
                {items.length === 0 ? 'Nenhum toner ou peça cadastrado ainda' : 'Nenhum item encontrado no filtro'}
              </h4>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Cadastre seus toners (ex.: Brother TN-3472, TN-3442), cilindros (DR-3440), fusores e peças para
                controlar entradas, saídas por cliente e alertas de estoque mínimo.
              </p>
              {items.length === 0 && (
                <button
                  type="button"
                  onClick={openCreateModal}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#25174E] hover:bg-[#3568FD] text-white text-xs font-bold cursor-pointer"
                >
                  <Plus size={14} /> Cadastrar Primeiro Item
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-extrabold uppercase text-slate-500">
                  <tr>
                    <th className="py-3.5 px-4">Item / SKU</th>
                    <th className="py-3.5 px-4">Categoria</th>
                    <th className="py-3.5 px-4">Compatibilidade</th>
                    <th className="py-3.5 px-4 text-center">Saldo / Mín.</th>
                    <th className="py-3.5 px-4 text-right">Custo Unit.</th>
                    <th className="py-3.5 px-4 text-right">Movimentar / Editar</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredItems.map((it) => {
                    const isLow = it.quantity <= it.minQuantity
                    return (
                      <tr key={it.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3 px-4">
                          <div className="font-extrabold text-[#160D33] flex items-center gap-2">
                            <span>{it.name}</span>
                            {isLow && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                                <AlertTriangle size={10} /> Baixo
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] text-slate-400 font-mono mt-0.5">
                            {it.sku ? `SKU: ${it.sku}` : 'Sem SKU'}
                            {it.location ? ` • Local: ${it.location}` : ''}
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <span className="px-2.5 py-0.5 rounded-full bg-indigo-50 text-[#25174E] text-[10px] font-bold">
                            {CATEGORY_LABELS[it.category]}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-slate-600 max-w-xs truncate">
                          {it.compatibleModels || '—'}
                        </td>
                        <td className="py-3 px-4 text-center font-mono">
                          <span className={`font-black text-sm ${isLow ? 'text-rose-600' : 'text-[#160D33]'}`}>
                            {it.quantity}
                          </span>
                          <span className="text-[10px] text-slate-400"> / mín {it.minQuantity}</span>
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-bold text-slate-700">
                          {formatBRL(it.unitCost)}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setMovModal({ item: it, type: 'entrada' })
                                setMovQty('1')
                                setMovReason('')
                                setMovCompanyId('')
                              }}
                              className="px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                              title="Registrar entrada de estoque"
                            >
                              <ArrowUpCircle size={12} /> +Entrada
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setMovModal({ item: it, type: 'saida' })
                                setMovQty('1')
                                setMovReason('')
                                setMovCompanyId('')
                              }}
                              className="px-2.5 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                              title="Registrar saída / envio para cliente"
                            >
                              <ArrowDownCircle size={12} /> −Saída
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditModal(it)}
                              className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:text-[#3568FD] hover:bg-slate-50 cursor-pointer"
                              title="Editar item"
                            >
                              <Edit2 size={13} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteItem(it)}
                              className="p-1.5 rounded-lg border border-slate-200 text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                              title="Remover item"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* SUB-ABA 2: MÁQUINAS EM ESTOQUE (PRINTWAYY INDEALER) */}
      {subTab === 'maquinas' && (
        <div className="rounded-3xl bg-white border border-slate-200/80 shadow-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-extrabold uppercase text-slate-500">
                <tr>
                  <th className="py-3.5 px-4">Equipamento</th>
                  <th className="py-3.5 px-4">Número de Série</th>
                  <th className="py-3.5 px-4">Situação</th>
                  <th className="py-3.5 px-4 text-right">Contador</th>
                  <th className="py-3.5 px-4 text-right">Ação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {stockPrinters.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-12 text-center text-slate-400">
                      Nenhuma impressora disponível em estoque no momento.
                    </td>
                  </tr>
                ) : (
                  stockPrinters.map((eq) => (
                    <tr key={eq.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-extrabold text-[#160D33]">
                        {eq.brand} {eq.model}
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-600">{eq.serialNumber || '—'}</td>
                      <td className="py-3 px-4">
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          Pronta para locação
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-slate-600">
                        {eq.currentCounterMono > 0 ? eq.currentCounterMono.toLocaleString('pt-BR') : '—'}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={onOpenNewContract}
                          className="px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-[#3568FD] font-bold text-[11px] cursor-pointer"
                        >
                          Alocar em Contrato
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SUB-ABA 3: HISTÓRICO DE MOVIMENTAÇÕES */}
      {subTab === 'historico' && (
        <div className="rounded-3xl bg-white border border-slate-200/80 shadow-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-extrabold uppercase text-slate-500">
                <tr>
                  <th className="py-3.5 px-4">Data</th>
                  <th className="py-3.5 px-4">Tipo</th>
                  <th className="py-3.5 px-4">Item</th>
                  <th className="py-3.5 px-4 text-center">Qtd.</th>
                  <th className="py-3.5 px-4">Cliente / Motivo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {movements.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-12 text-center text-slate-400">
                      Nenhuma entrada ou saída registrada ainda.
                    </td>
                  </tr>
                ) : (
                  movements.map((m) => (
                    <tr key={m.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono text-[11px] text-slate-500">{m.createdAt}</td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            m.type === 'entrada'
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-amber-50 text-amber-800 border border-amber-200'
                          }`}
                        >
                          {m.type === 'entrada' ? '+ Entrada' : '− Saída'}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-bold text-[#160D33]">{m.itemName}</td>
                      <td className="py-3 px-4 text-center font-mono font-black">
                        {m.type === 'entrada' ? `+${m.quantity}` : `-${m.quantity}`}
                      </td>
                      <td className="py-3 px-4 text-slate-600">
                        {m.companyName ? <strong className="text-[#160D33]">{m.companyName} • </strong> : null}
                        {m.reason}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* MODAL: CADASTRAR / EDITAR ITEM */}
      {isItemModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-3 sm:p-4">
          <form
            onSubmit={handleSaveItem}
            className="w-full max-w-lg max-h-[92dvh] overflow-y-auto rounded-3xl bg-white shadow-2xl border border-slate-200"
          >
            <div className="bg-[#160D33] px-6 py-4 text-white flex items-center justify-between">
              <h3 className="text-sm font-black">
                {editingItem ? 'Editar Item do Estoque' : 'Novo Item no Estoque'}
              </h3>
              <button
                type="button"
                onClick={() => setIsItemModalOpen(false)}
                className="p-1.5 rounded-lg text-indigo-200 hover:bg-white/10 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
            <div className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
              <div className="sm:col-span-2">
                <label className="block font-bold text-slate-700 mb-1">Nome do Item *</label>
                <input
                  type="text"
                  required
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="Ex: Toner Brother TN-3472 (Alto Rendimento)"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-[#3568FD] focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Categoria</label>
                <select
                  value={formCategory}
                  onChange={(e) => setFormCategory(e.target.value as InventoryCategory)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  {(Object.keys(CATEGORY_LABELS) as InventoryCategory[]).map((cat) => (
                    <option key={cat} value={cat}>
                      {CATEGORY_LABELS[cat]}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Código / SKU</label>
                <input
                  type="text"
                  value={formSku}
                  onChange={(e) => setFormSku(e.target.value)}
                  placeholder="Ex: TN-3472"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono uppercase focus:border-[#3568FD] focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block font-bold text-slate-700 mb-1">Modelos Compatíveis</label>
                <input
                  type="text"
                  value={formCompatible}
                  onChange={(e) => setFormCompatible(e.target.value)}
                  placeholder="Ex: DCP-L5652DN, DCP-L5512DN, MFC-L5902DW"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-[#3568FD] focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Quantidade Atual</label>
                <input
                  type="number"
                  min={0}
                  value={formQty}
                  onChange={(e) => setFormQty(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono font-bold"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Estoque Mínimo (Alerta)</label>
                <input
                  type="number"
                  min={0}
                  value={formMinQty}
                  onChange={(e) => setFormMinQty(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono font-bold"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Custo Unitário (R$)</label>
                <input
                  type="text"
                  value={formUnitCost}
                  onChange={(e) => setFormUnitCost(e.target.value)}
                  placeholder="Ex: 85,00"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Localização / Prateleira</label>
                <input
                  type="text"
                  value={formLocation}
                  onChange={(e) => setFormLocation(e.target.value)}
                  placeholder="Ex: Prateleira A2"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsItemModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-600 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-gradient-to-r from-[#25174E] to-[#3568FD] text-white text-xs font-bold cursor-pointer"
              >
                <Check size={14} /> Salvar Item
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: ENTRADA / SAÍDA RÁPIDA */}
      {movModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-3 sm:p-4">
          <form
            onSubmit={handleSubmitMovement}
            className="w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-3xl bg-white shadow-2xl border border-slate-200"
          >
            <div
              className={`px-6 py-4 text-white flex items-center justify-between ${
                movModal.type === 'entrada' ? 'bg-emerald-700' : 'bg-[#160D33]'
              }`}
            >
              <div>
                <h3 className="text-sm font-black">
                  {movModal.type === 'entrada' ? '+ Entrada no Estoque' : '− Saída / Baixa de Estoque'}
                </h3>
                <p className="text-[11px] text-white/80">{movModal.item.name}</p>
              </div>
              <button
                type="button"
                onClick={() => setMovModal(null)}
                className="p-1.5 rounded-lg text-white/80 hover:bg-white/10 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="p-6 space-y-3.5 text-xs">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex justify-between">
                <span className="text-slate-500">Saldo atual:</span>
                <strong className="font-mono text-[#160D33]">{movModal.item.quantity} un.</strong>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Quantidade *</label>
                <input
                  type="number"
                  min={1}
                  max={movModal.type === 'saida' ? Math.max(1, movModal.item.quantity) : 9999}
                  required
                  value={movQty}
                  onChange={(e) => setMovQty(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono font-bold"
                />
              </div>

              {movModal.type === 'saida' && (
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Cliente de Destino (Opcional)</label>
                  <select
                    value={movCompanyId}
                    onChange={(e) => setMovCompanyId(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
                  >
                    <option value="">Uso interno / Bancada</option>
                    {companies.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block font-bold text-slate-700 mb-1">Motivo / Observação</label>
                <input
                  type="text"
                  value={movReason}
                  onChange={(e) => setMovReason(e.target.value)}
                  placeholder={
                    movModal.type === 'entrada'
                      ? 'Ex: Compra NF 4521 - Distribuidora'
                      : 'Ex: Reposição de toner ou troca em OS'
                  }
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setMovModal(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-600 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-[#25174E] hover:bg-[#3568FD] text-white text-xs font-bold cursor-pointer"
              >
                Confirmar {movModal.type === 'entrada' ? 'Entrada' : 'Saída'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
