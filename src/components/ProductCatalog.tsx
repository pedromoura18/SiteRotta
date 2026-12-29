import { useState, useMemo, useEffect } from 'react'
import {
  Check,
  Columns3,
  MessageCircle,
  Package,
  Plus,
  Printer,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react'
import { useSiteData } from '../context/SiteContext'
import type { ProductCategory, ProductItem } from '../data/site'

interface ProductCatalogProps {
  onSelectProduct: (productId: string) => void
  initialCategory?: ProductCategory
}

type ApplicationFilter = 'escritorio' | 'varejo' | 'logistica' | 'digitalizacao'
type NeedFilter =
  | 'locacao'
  | 'colorida'
  | 'mono'
  | 'etiquetagem'
  | 'rotuladores'
  | 'scanners'
  | 'pdv'
  | 'perifericos'
type SortOption = 'relevancia' | 'nome' | 'fabricante'

const APPLICATIONS: { id: ApplicationFilter; label: string }[] = [
  { id: 'escritorio', label: 'Escritório' },
  { id: 'varejo', label: 'Varejo e PDV' },
  { id: 'logistica', label: 'Logística e Indústria' },
  { id: 'digitalizacao', label: 'Digitalização' },
]

const NEEDS: { id: NeedFilter; label: string }[] = [
  { id: 'locacao', label: 'Locação (Outsourcing)' },
  { id: 'mono', label: 'Impressão Monocromática' },
  { id: 'colorida', label: 'Impressão Colorida' },
  { id: 'etiquetagem', label: 'Etiquetagem' },
  { id: 'rotuladores', label: 'Rotuladores' },
  { id: 'scanners', label: 'Digitalização & Scanners' },
  { id: 'pdv', label: 'Automação PDV' },
  { id: 'perifericos', label: 'Periféricos Corporativos' },
]

const CATEGORY_LABELS: Record<ProductCategory, string> = {
  all: 'Todos',
  impressoras: 'Impressoras & Multifuncionais',
  scanners: 'Scanners Corporativos',
  etiquetas: 'Impressoras de Etiquetas',
  rotuladores: 'Rotuladores Eletrônicos',
  perifericos: 'Periféricos & Acessórios',
  automacao: 'Automação Comercial',
}

const PRIORITY_BRANDS = ['brother', 'konica minolta', 'epson', 'zebra']

function normBrand(raw?: string): string {
  return String(raw || 'Outros').trim().toLowerCase()
}

function matchesApplication(p: ProductItem, app: ApplicationFilter): boolean {
  const hay = `${p.name} ${p.description} ${p.categoryLabel} ${(p.features || []).join(' ')}`.toLowerCase()
  if (app === 'escritorio') {
    return p.category === 'impressoras' || p.category === 'perifericos' || p.category === 'scanners'
  }
  if (app === 'varejo') {
    return (
      p.category === 'automacao' ||
      p.category === 'etiquetas' ||
      hay.includes('pdv') ||
      hay.includes('cupom') ||
      hay.includes('varejo')
    )
  }
  if (app === 'logistica') {
    return (
      p.category === 'etiquetas' ||
      p.category === 'rotuladores' ||
      hay.includes('etiqueta') ||
      hay.includes('zebra') ||
      hay.includes('código de barras') ||
      hay.includes('industrial')
    )
  }
  if (app === 'digitalizacao') {
    return p.category === 'scanners' || hay.includes('scanner') || hay.includes('multifuncional')
  }
  return true
}

function matchesNeed(p: ProductItem, need: NeedFilter): boolean {
  const hay = `${p.name} ${p.description} ${p.modelType} ${p.badge || ''} ${(p.features || []).join(' ')}`.toLowerCase()
  const isMono = hay.includes('monocrom') || hay.includes('mono ') || hay.includes('p&b')
  const isColor =
    !isMono &&
    (hay.includes('colorid') ||
      hay.includes('cmyk') ||
      hay.includes('bizhub c') ||
      hay.includes('l3250') ||
      hay.includes('l1300') ||
      hay.includes('l8900'))

  switch (need) {
    case 'locacao':
      return hay.includes('locação') || hay.includes('outsourcing')
    case 'colorida':
      return p.category === 'impressoras' && isColor
    case 'mono':
      return p.category === 'impressoras' && !isColor
    case 'etiquetagem':
      return p.category === 'etiquetas'
    case 'rotuladores':
      return p.category === 'rotuladores'
    case 'scanners':
      return p.category === 'scanners'
    case 'pdv':
      return p.category === 'automacao'
    case 'perifericos':
      return p.category === 'perifericos'
  }
}

export function ProductCatalog({ onSelectProduct, initialCategory = 'all' }: ProductCatalogProps) {
  const { companyInfo, productsData } = useSiteData()

  const [selectedCategory, setSelectedCategory] = useState<ProductCategory>(initialCategory)
  const [selectedBrands, setSelectedBrands] = useState<string[]>([])
  const [selectedApplication, setSelectedApplication] = useState<ApplicationFilter | null>(null)
  const [selectedNeed, setSelectedNeed] = useState<NeedFilter | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [sortBy, setSortBy] = useState<SortOption>('relevancia')
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false)

  // Comparador real (até 3 equipamentos)
  const [compareIds, setCompareIds] = useState<string[]>([])
  const [isCompareModalOpen, setIsCompareModalOpen] = useState(false)

  // Escuta clique vindo do Mega-Menu do Header
  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent<{ category: ProductCategory }>).detail
      if (detail?.category) {
        setSelectedCategory(detail.category)
        setSelectedNeed(null)
        setSelectedApplication(null)
        setSearchQuery('')
      }
    }
    window.addEventListener('setProductCategory', handler)
    return () => window.removeEventListener('setProductCategory', handler)
  }, [])

  // Filtro base de busca textual
  const matchesSearch = (item: ProductItem) => {
    if (!searchQuery.trim()) return true
    const q = searchQuery.toLowerCase().trim()
    const hay = `${item.name} ${item.brand} ${item.description} ${item.categoryLabel} ${item.modelType}`.toLowerCase()
    return hay.includes(q)
  }

  // Contagens contextuais de FABRICANTE (sempre refletem os demais filtros ativos — nunca promete 2 e mostra 0!)
  const brandFacets = useMemo(() => {
    const labelByKey = new Map<string, string>()
    const countByKey = new Map<string, number>()

    for (const p of productsData) {
      const key = normBrand(p.brand)
      if (!labelByKey.has(key)) labelByKey.set(key, (p.brand || 'Outros').trim())
    }

    for (const p of productsData) {
      if (selectedCategory !== 'all' && p.category !== selectedCategory) continue
      if (selectedApplication && !matchesApplication(p, selectedApplication)) continue
      if (selectedNeed && !matchesNeed(p, selectedNeed)) continue
      if (!matchesSearch(p)) continue
      const key = normBrand(p.brand)
      countByKey.set(key, (countByKey.get(key) || 0) + 1)
    }

    // Inclui marcas com contagem > 0 ou já marcadas pelo usuário
    const keys = new Set<string>([...countByKey.keys(), ...selectedBrands])
    return Array.from(keys)
      .map((key) => ({
        key,
        label: labelByKey.get(key) || key,
        count: countByKey.get(key) || 0,
      }))
      .sort((a, b) => {
        const ia = PRIORITY_BRANDS.indexOf(a.key)
        const ib = PRIORITY_BRANDS.indexOf(b.key)
        if (ia !== -1 && ib !== -1) return ia - ib
        if (ia !== -1) return -1
        if (ib !== -1) return 1
        return b.count - a.count || a.label.localeCompare(b.label, 'pt-BR')
      })
  }, [productsData, selectedCategory, selectedApplication, selectedNeed, searchQuery, selectedBrands])

  // Contagens contextuais de APLICAÇÃO
  const applicationCounts = useMemo(() => {
    const map = new Map<ApplicationFilter, number>()
    for (const app of APPLICATIONS) {
      let c = 0
      for (const p of productsData) {
        if (selectedCategory !== 'all' && p.category !== selectedCategory) continue
        if (selectedBrands.length > 0 && !selectedBrands.includes(normBrand(p.brand))) continue
        if (selectedNeed && !matchesNeed(p, selectedNeed)) continue
        if (!matchesSearch(p)) continue
        if (matchesApplication(p, app.id)) c++
      }
      map.set(app.id, c)
    }
    return map
  }, [productsData, selectedCategory, selectedBrands, selectedNeed, searchQuery])

  // Contagens contextuais de POR NECESSIDADE
  const needCounts = useMemo(() => {
    const map = new Map<NeedFilter, number>()
    for (const need of NEEDS) {
      let c = 0
      for (const p of productsData) {
        if (selectedBrands.length > 0 && !selectedBrands.includes(normBrand(p.brand))) continue
        if (selectedApplication && !matchesApplication(p, selectedApplication)) continue
        if (!matchesSearch(p)) continue
        if (matchesNeed(p, need.id)) c++
      }
      map.set(need.id, c)
    }
    return map
  }, [productsData, selectedBrands, selectedApplication, searchQuery])

  const filteredProducts = useMemo(() => {
    const list = productsData.filter((item) => {
      if (selectedCategory !== 'all' && item.category !== selectedCategory) return false
      if (selectedBrands.length > 0 && !selectedBrands.includes(normBrand(item.brand))) return false
      if (selectedApplication && !matchesApplication(item, selectedApplication)) return false
      if (selectedNeed && !matchesNeed(item, selectedNeed)) return false
      if (!matchesSearch(item)) return false
      return true
    })

    if (sortBy === 'nome') {
      return [...list].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
    }
    if (sortBy === 'fabricante') {
      return [...list].sort((a, b) => a.brand.localeCompare(b.brand, 'pt-BR') || a.name.localeCompare(b.name, 'pt-BR'))
    }
    return list
  }, [productsData, selectedCategory, selectedBrands, selectedApplication, selectedNeed, searchQuery, sortBy])

  const toggleBrand = (brandKey: string) => {
    setSelectedBrands((prev) =>
      prev.includes(brandKey) ? prev.filter((b) => b !== brandKey) : [...prev, brandKey]
    )
  }

  const clearAllFilters = () => {
    setSelectedCategory('all')
    setSelectedBrands([])
    setSelectedApplication(null)
    setSelectedNeed(null)
    setSearchQuery('')
  }

  const hasActiveFilters =
    selectedCategory !== 'all' ||
    selectedBrands.length > 0 ||
    selectedApplication !== null ||
    selectedNeed !== null ||
    searchQuery.trim().length > 0

  const toggleCompare = (id: string) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id)
      if (prev.length >= 3) return [...prev.slice(1), id]
      return [...prev, id]
    })
  }

  const comparedProducts = useMemo(
    () => compareIds.map((id) => productsData.find((p) => p.id === id)).filter(Boolean) as ProductItem[],
    [compareIds, productsData]
  )

  const getProductWhatsappUrl = (product: ProductItem) => {
    const text = encodeURIComponent(
      `Olá Douglas! Tenho interesse no equipamento "${product.name}" (${product.brand}) que vi no catálogo da Rotta Tecnologia. Gostaria de solicitar uma cotação.`
    )
    return `https://api.whatsapp.com/send?phone=${companyInfo.whatsappRaw}&text=${text}`
  }

  const getCompareWhatsappUrl = () => {
    const names = comparedProducts.map((p) => `• ${p.name} (${p.brand})`).join('\n')
    const text = encodeURIComponent(
      `Olá Douglas! Comparei estes equipamentos no site da Rotta Tecnologia e gostaria de ajuda para escolher o melhor:\n\n${names}`
    )
    return `https://api.whatsapp.com/send?phone=${companyInfo.whatsappRaw}&text=${text}`
  }

  const renderSidebarContent = () => (
    <div className="space-y-8 text-xs">
      {/* 1. FABRICANTE */}
      <div>
        <h3 className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#160D33] mb-3.5">
          Fabricante
        </h3>
        <div className="space-y-2.5">
          {brandFacets.map((brand) => {
            const checked = selectedBrands.includes(brand.key)
            return (
              <label
                key={brand.key}
                className="flex items-center justify-between gap-2 cursor-pointer group select-none"
              >
                <span className="flex items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleBrand(brand.key)}
                    className="sr-only"
                  />
                  <span
                    className={`w-4 h-4 rounded-[5px] border flex items-center justify-center transition-colors ${
                      checked
                        ? 'bg-[#25174E] border-[#25174E] text-[#2CE3FD]'
                        : 'bg-white border-slate-300 group-hover:border-[#3568FD]'
                    }`}
                  >
                    {checked && <Check size={11} strokeWidth={3} />}
                  </span>
                  <span
                    className={`text-[13px] transition-colors ${
                      checked ? 'font-bold text-[#160D33]' : 'font-medium text-slate-600 group-hover:text-[#160D33]'
                    }`}
                  >
                    {brand.label}
                  </span>
                </span>
                <span className="text-[11px] font-semibold text-slate-400 tabular-nums">
                  {brand.count}
                </span>
              </label>
            )
          })}
        </div>
      </div>

      {/* 2. APLICAÇÃO */}
      <div className="pt-6 border-t border-slate-200/80">
        <h3 className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#160D33] mb-3.5">
          Aplicação
        </h3>
        <div className="flex flex-wrap gap-2">
          {APPLICATIONS.map((app) => {
            const active = selectedApplication === app.id
            const count = applicationCounts.get(app.id) || 0
            if (!active && count === 0) return null
            return (
              <button
                key={app.id}
                type="button"
                onClick={() => setSelectedApplication(active ? null : app.id)}
                className={`rounded-full px-3 py-1.5 text-xs font-semibold border transition-all cursor-pointer ${
                  active
                    ? 'bg-[#25174E] border-[#25174E] text-white'
                    : 'bg-white border-slate-200 text-slate-600 hover:border-[#3568FD] hover:text-[#3568FD]'
                }`}
              >
                {app.label}
              </button>
            )
          })}
        </div>
      </div>

      {/* 3. POR NECESSIDADE */}
      <div className="pt-6 border-t border-slate-200/80">
        <h3 className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#160D33] mb-3.5">
          Por Necessidade
        </h3>
        <ul className="space-y-2">
          {NEEDS.map((need) => {
            const active = selectedNeed === need.id
            const count = needCounts.get(need.id) || 0
            if (!active && count === 0) return null
            return (
              <li key={need.id} className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedNeed(active ? null : need.id)
                    if (!active) setSelectedCategory('all')
                  }}
                  className={`text-[13px] transition-colors text-left cursor-pointer ${
                    active
                      ? 'font-bold text-[#3568FD]'
                      : 'font-medium text-slate-500 hover:text-[#160D33]'
                  }`}
                >
                  {need.label}
                </button>
                <span className="text-[11px] font-semibold text-slate-400 tabular-nums">{count}</span>
              </li>
            )
          })}
        </ul>
      </div>
    </div>
  )

  return (
    <section className="min-h-screen bg-white text-slate-900 pb-20">
      {/* ── Faixa Superior Compacta de Título + Busca ── */}
      <div className="border-b border-slate-200/80 bg-[#FAFBFD]">
        <div className="container-shell py-6 sm:py-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#160D33]">
              Catálogo de Equipamentos
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              Equipamentos homologados para locação (outsourcing) ou venda direta com suporte técnico Rotta.
            </p>
          </div>

          <div className="flex items-center gap-2.5 w-full md:w-auto">
            <div className="relative flex-1 md:w-80">
              <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Buscar modelo, fabricante..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full rounded-full border border-slate-200 bg-white pl-10 pr-9 py-2.5 text-sm text-slate-800 placeholder-slate-400 focus:border-[#3568FD] focus:outline-none focus:ring-2 focus:ring-blue-100"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X size={15} />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => setMobileFiltersOpen(true)}
              className="lg:hidden inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-[#160D33] shrink-0 cursor-pointer"
            >
              <SlidersHorizontal size={14} />
              <span>Filtros</span>
            </button>
          </div>
        </div>
      </div>

      {/* ── Corpo Principal: Sidebar à Esquerda + Grade 3 Colunas à Direita (Padrão Cogra) ── */}
      <div className="container-shell pt-8">
        <div className="flex flex-col lg:flex-row gap-10 items-start">
          {/* Sidebar Desktop */}
          <aside className="hidden lg:block w-60 shrink-0 sticky top-24">
            {renderSidebarContent()}
          </aside>

          {/* Drawer de Filtros Mobile */}
          {mobileFiltersOpen && (
            <div className="fixed inset-0 z-50 lg:hidden flex">
              <div
                className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs"
                onClick={() => setMobileFiltersOpen(false)}
              />
              <div className="relative z-10 w-80 max-w-[85vw] bg-white h-full overflow-y-auto p-6 shadow-2xl">
                <div className="flex items-center justify-between pb-4 mb-6 border-b border-slate-200">
                  <h2 className="text-sm font-extrabold text-[#160D33]">Filtros do Catálogo</h2>
                  <button
                    type="button"
                    onClick={() => setMobileFiltersOpen(false)}
                    className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
                  >
                    <X size={18} />
                  </button>
                </div>
                {renderSidebarContent()}
                <div className="mt-8 pt-4 border-t border-slate-200 flex gap-2">
                  {hasActiveFilters && (
                    <button
                      type="button"
                      onClick={clearAllFilters}
                      className="flex-1 rounded-full border border-slate-200 py-2.5 text-xs font-bold text-slate-600 cursor-pointer"
                    >
                      Limpar
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setMobileFiltersOpen(false)}
                    className="flex-1 rounded-full bg-[#25174E] py-2.5 text-xs font-bold text-white cursor-pointer"
                  >
                    Ver {filteredProducts.length} itens
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Coluna Direita: Chips Ativos + Ordenação + Grade Limpa */}
          <div className="flex-1 min-w-0 w-full">
            {/* Linha 1: Chips de Filtros Ativos + LIMPAR TUDO */}
            {hasActiveFilters && (
              <div className="flex flex-wrap items-center gap-2 mb-5">
                {selectedCategory !== 'all' && (
                  <button
                    type="button"
                    onClick={() => setSelectedCategory('all')}
                    className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 bg-white px-3 py-1 text-xs font-semibold text-[#160D33] hover:border-slate-400 cursor-pointer"
                  >
                    <span>{CATEGORY_LABELS[selectedCategory]}</span>
                    <X size={12} className="text-slate-400" />
                  </button>
                )}

                {selectedBrands.map((brandKey) => {
                  const label = brandFacets.find((b) => b.key === brandKey)?.label || brandKey
                  return (
                    <button
                      key={brandKey}
                      type="button"
                      onClick={() => toggleBrand(brandKey)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 bg-white px-3 py-1 text-xs font-semibold text-[#160D33] hover:border-slate-400 cursor-pointer"
                    >
                      <span>{label}</span>
                      <X size={12} className="text-slate-400" />
                    </button>
                  )
                })}

                {selectedApplication && (
                  <button
                    type="button"
                    onClick={() => setSelectedApplication(null)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 bg-white px-3 py-1 text-xs font-semibold text-[#160D33] hover:border-slate-400 cursor-pointer"
                  >
                    <span>{APPLICATIONS.find((a) => a.id === selectedApplication)?.label}</span>
                    <X size={12} className="text-slate-400" />
                  </button>
                )}

                {selectedNeed && (
                  <button
                    type="button"
                    onClick={() => setSelectedNeed(null)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 bg-white px-3 py-1 text-xs font-semibold text-[#160D33] hover:border-slate-400 cursor-pointer"
                  >
                    <span>{NEEDS.find((n) => n.id === selectedNeed)?.label}</span>
                    <X size={12} className="text-slate-400" />
                  </button>
                )}

                {searchQuery.trim() && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 bg-white px-3 py-1 text-xs font-semibold text-[#160D33] hover:border-slate-400 cursor-pointer"
                  >
                    <span>“{searchQuery.trim()}”</span>
                    <X size={12} className="text-slate-400" />
                  </button>
                )}

                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="ml-1 text-[11px] font-extrabold uppercase tracking-wider text-slate-500 hover:text-[#3568FD] cursor-pointer"
                >
                  Limpar tudo
                </button>
              </div>
            )}

            {/* Linha 2: Contagem + Ordenar Por + Falar com Consultor */}
            <div className="flex flex-wrap items-center justify-between gap-3 pb-6 mb-6 border-b border-slate-100">
              <div className="text-sm text-slate-600">
                <strong className="font-extrabold text-[#160D33]">{filteredProducts.length}</strong>{' '}
                {filteredProducts.length === 1 ? 'produto' : 'produtos'}
              </div>

              <div className="flex flex-wrap items-center gap-4 sm:gap-6">
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <span>Ordenar por</span>
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as SortOption)}
                    className="bg-transparent font-bold text-[#160D33] focus:outline-none cursor-pointer"
                  >
                    <option value="relevancia">Relevância</option>
                    <option value="nome">Nome (A–Z)</option>
                    <option value="fabricante">Fabricante</option>
                  </select>
                </div>

                <a
                  href={companyInfo.whatsappUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#3568FD] hover:text-[#25174E] transition-colors"
                >
                  <MessageCircle size={14} />
                  <span>Falar com consultor</span>
                </a>
              </div>
            </div>

            {/* Grade de Produtos (3 colunas limpas no desktop) */}
            {filteredProducts.length === 0 ? (
              <div className="rounded-3xl border border-slate-200 bg-[#FAFBFD] p-12 text-center space-y-3">
                <Package size={38} className="mx-auto text-slate-300" />
                <h3 className="text-base font-extrabold text-[#160D33]">Nenhum equipamento encontrado</h3>
                <p className="text-xs sm:text-sm text-slate-500">
                  Tente remover algum filtro ou buscar por outro modelo.
                </p>
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="mt-2 inline-flex items-center gap-2 rounded-full bg-[#25174E] hover:bg-[#3568FD] px-5 py-2.5 text-xs font-bold text-white cursor-pointer"
                >
                  Limpar todos os filtros
                </button>
              </div>
            ) : (
              <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
                {filteredProducts.map((product) => {
                  const isComparing = compareIds.includes(product.id)
                  const shortBadge =
                    product.badge ||
                    (product.modelType.toLowerCase().includes('locação') ? 'LOCAÇÃO' : product.modelType)

                  return (
                    <article
                      key={product.id}
                      className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200/90 bg-white transition-all duration-300 hover:border-[#3568FD]/40 hover:shadow-[0_14px_34px_-16px_rgba(37,23,78,0.18)]"
                    >
                      {/* Área Superior de Imagem (Fundo cinza suave + Selo no topo esquerdo) */}
                      <div
                        onClick={() => onSelectProduct(product.id)}
                        className="relative bg-[#F2F4F8] p-4 sm:p-5 cursor-pointer"
                      >
                        <span className="inline-block rounded-full bg-[#25174E] px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-[#2CE3FD] mb-3">
                          {shortBadge}
                        </span>

                        <div className="h-48 w-full rounded-xl bg-white flex items-center justify-center p-4 overflow-hidden">
                          {product.images && product.images.length > 0 ? (
                            <img
                              src={product.images[0]}
                              alt={product.name}
                              loading="lazy"
                              onError={(e) => {
                                const target = e.target as HTMLImageElement
                                if (!target.src.includes('placeholder.svg')) {
                                  target.src = '/placeholder.svg'
                                }
                              }}
                              className="max-h-full max-w-full h-auto w-auto object-contain transition-transform duration-500 group-hover:scale-106 select-none"
                            />
                          ) : (
                            <div className="flex flex-col items-center justify-center text-center text-slate-400 px-3">
                              <Printer size={34} className="text-[#3568FD]/60 mb-2" />
                              <span className="text-[11px] font-bold text-slate-600">{product.brand}</span>
                              <span className="text-[10px] text-slate-400 mt-0.5">
                                Foto sob consulta
                              </span>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Corpo do Card */}
                      <div className="flex flex-1 flex-col justify-between p-5">
                        <div>
                          <div className="flex items-center justify-between gap-2 mb-1.5">
                            <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-600">
                              {product.brand}
                            </span>
                            <span className="text-[10px] font-semibold text-slate-400 truncate">
                              {product.modelType}
                            </span>
                          </div>

                          <h2
                            onClick={() => onSelectProduct(product.id)}
                            className="cursor-pointer text-[15px] font-extrabold text-[#160D33] group-hover:text-[#3568FD] transition-colors line-clamp-2 leading-snug"
                          >
                            {product.name}
                          </h2>

                          <p className="mt-2 text-xs leading-relaxed text-slate-500 line-clamp-2">
                            {product.description}
                          </p>

                          <span className="mt-3 block text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">
                            {product.categoryLabel}
                          </span>
                        </div>

                        {/* Rodapé com 2 Botões Lado a Lado (+ COTAR | COMPARAR) */}
                        <div className="mt-5 pt-4 border-t border-slate-100 grid grid-cols-2 gap-2.5">
                          <a
                            href={getProductWhatsappUrl(product)}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white hover:border-[#3568FD] hover:bg-[#3568FD] hover:text-white py-2.5 px-2 text-[11px] font-extrabold uppercase tracking-wider text-[#160D33] transition-colors"
                          >
                            <Plus size={13} />
                            <span>Cotar</span>
                          </a>

                          <button
                            type="button"
                            onClick={() => toggleCompare(product.id)}
                            className={`inline-flex items-center justify-center gap-1.5 rounded-xl border py-2.5 px-2 text-[11px] font-extrabold uppercase tracking-wider transition-colors cursor-pointer ${
                              isComparing
                                ? 'bg-[#25174E] border-[#25174E] text-[#2CE3FD]'
                                : 'bg-white border-slate-200 text-slate-600 hover:border-[#25174E] hover:text-[#25174E]'
                            }`}
                          >
                            {isComparing ? <Check size={13} /> : <Columns3 size={13} />}
                            <span>{isComparing ? 'Na lista' : 'Comparar'}</span>
                          </button>
                        </div>
                      </div>
                    </article>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ── Barra Flutuante de Comparação (quando o cliente marca 1 a 3 equipamentos) ── */}
      {comparedProducts.length > 0 && (
        <div className="fixed bottom-4 left-4 right-4 z-40 flex justify-center pointer-events-none">
          <div className="pointer-events-auto w-full max-w-3xl rounded-2xl bg-[#25174E] text-white px-4 sm:px-5 py-3 shadow-2xl border border-white/15 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 flex-wrap">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#3568FD] text-xs font-black">
                {comparedProducts.length}
              </span>
              <div className="text-xs">
                <strong className="block font-extrabold">Comparar Equipamentos (máx. 3)</strong>
                <span className="text-indigo-200/80 line-clamp-1">
                  {comparedProducts.map((p) => p.name).join(' • ')}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 ml-auto">
              <button
                type="button"
                onClick={() => setCompareIds([])}
                className="rounded-xl px-3 py-2 text-xs font-bold text-indigo-200 hover:bg-white/10 cursor-pointer"
              >
                Limpar
              </button>
              <button
                type="button"
                onClick={() => setIsCompareModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#2CE3FD] hover:bg-white text-[#25174E] px-4 py-2 text-xs font-black transition-colors cursor-pointer"
              >
                <Columns3 size={14} />
                <span>Comparar agora</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Modal Comparativo Lado a Lado ── */}
      {isCompareModalOpen && comparedProducts.length > 0 && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/65 backdrop-blur-xs p-3 sm:p-6"
          onClick={() => setIsCompareModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-5xl max-h-[90dvh] overflow-y-auto rounded-3xl bg-white shadow-2xl border border-slate-200"
          >
            <div className="sticky top-0 z-10 bg-[#25174E] text-white px-6 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Columns3 size={18} className="text-[#2CE3FD]" />
                <h3 className="text-sm sm:text-base font-extrabold">
                  Comparativo de Equipamentos ({comparedProducts.length})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsCompareModalOpen(false)}
                className="p-1.5 rounded-lg text-indigo-200 hover:bg-white/10 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-5 sm:p-6">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {comparedProducts.map((prod) => (
                  <div
                    key={prod.id}
                    className="rounded-2xl border border-slate-200 bg-[#FAFBFD] p-4 flex flex-col justify-between space-y-4"
                  >
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-[11px] font-extrabold uppercase text-[#3568FD]">
                          {prod.brand}
                        </span>
                        <button
                          type="button"
                          onClick={() => toggleCompare(prod.id)}
                          className="text-slate-400 hover:text-rose-600 cursor-pointer"
                          title="Remover da comparação"
                        >
                          <X size={14} />
                        </button>
                      </div>

                      <div className="h-36 rounded-xl bg-white border border-slate-100 flex items-center justify-center p-3 mb-3">
                        {prod.images && prod.images.length > 0 ? (
                          <img
                            src={prod.images[0]}
                            alt={prod.name}
                            className="max-h-full max-w-full object-contain"
                          />
                        ) : (
                          <Printer size={32} className="text-slate-300" />
                        )}
                      </div>

                      <h4 className="text-sm font-extrabold text-[#160D33] leading-snug">
                        {prod.name}
                      </h4>
                      <span className="inline-block mt-1 text-[11px] font-semibold text-slate-500">
                        {prod.modelType} • {prod.categoryLabel}
                      </span>

                      <div className="mt-4 space-y-1.5 border-t border-slate-200/80 pt-3">
                        {(prod.specs || []).slice(0, 6).map((sp) => (
                          <div key={sp.label} className="flex justify-between gap-2 text-[11px]">
                            <span className="text-slate-500">{sp.label}:</span>
                            <span className="font-bold text-[#160D33] text-right">{sp.value}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="flex flex-col gap-2 pt-3 border-t border-slate-200/80">
                      <a
                        href={getProductWhatsappUrl(prod)}
                        target="_blank"
                        rel="noreferrer"
                        className="w-full text-center rounded-xl bg-[#25174E] hover:bg-[#3568FD] text-white py-2 text-xs font-bold transition-colors"
                      >
                        Cotar este modelo
                      </a>
                      <button
                        type="button"
                        onClick={() => {
                          setIsCompareModalOpen(false)
                          onSelectProduct(prod.id)
                        }}
                        className="w-full text-center rounded-xl border border-slate-200 bg-white hover:border-[#3568FD] text-[#160D33] py-2 text-xs font-bold cursor-pointer"
                      >
                        Ver ficha completa
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-6 pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-slate-500">
                  Ficou em dúvida entre esses modelos? Nossa equipe ajuda a dimensionar o ideal para sua empresa.
                </p>
                <a
                  href={getCompareWhatsappUrl()}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-2.5 text-xs font-bold shadow-sm"
                >
                  <MessageCircle size={15} />
                  <span>Pedir recomendação no WhatsApp</span>
                </a>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
