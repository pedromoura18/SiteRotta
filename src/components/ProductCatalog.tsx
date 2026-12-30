import { useState, useMemo, useEffect } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Columns3,
  Layers,
  MessageCircle,
  Package,
  Plus,
  Printer,
  ScanLine,
  Search,
  SlidersHorizontal,
  Tag,
  X,
} from 'lucide-react'
import { useSiteData } from '../context/SiteContext'
import { getHighResProductImageUrl } from '../data/productEnrichment'
import {
  BrotherLogo,
  EpsonLogo,
  KonicaMinoltaLogo,
  LexmarkLogo,
  ZebraLogo,
} from './PartnerLogos'
import type { ProductCategory, ProductItem } from '../data/site'

interface ProductCatalogProps {
  onSelectProduct: (productId: string) => void
  initialCategory?: ProductCategory
}

type ApplicationFilter = 'escritorio' | 'logistica' | 'digitalizacao' | 'alta-producao'
type NeedFilter =
  | 'locacao'
  | 'colorida'
  | 'mono'
  | 'etiquetagem'
  | 'rotuladores'
  | 'scanners'
type SortOption = 'relevancia' | 'nome' | 'fabricante'
type PortfolioUnitId = 'all' | 'mps' | 'etiquetas' | 'digitalizacao' | 'a3'

// Apenas as 5 marcas ativas no catálogo público (demais permanecem ocultas sem apagar do CMS)
const ALLOWED_CATALOG_BRANDS = new Set([
  'brother',
  'lexmark',
  'konica minolta',
  'zebra',
  'epson',
])

const PRIORITY_BRANDS = ['brother', 'konica minolta', 'lexmark', 'epson', 'zebra']

const PORTFOLIO_UNITS: {
  id: PortfolioUnitId
  label: string
  brands: string[]
  needPreset?: NeedFilter | null
  appPreset?: ApplicationFilter | null
}[] = [
  {
    id: 'all',
    label: 'Todo o portfólio',
    brands: ['brother', 'konica minolta', 'lexmark', 'epson', 'zebra'],
  },
  {
    id: 'mps',
    label: 'MPS / Locação',
    brands: ['brother', 'konica minolta', 'lexmark', 'epson'],
    needPreset: 'locacao',
  },
  {
    id: 'etiquetas',
    label: 'Etiquetagem & Rotulagem',
    brands: ['zebra', 'brother'],
    appPreset: 'logistica',
  },
  {
    id: 'digitalizacao',
    label: 'Digitalização',
    brands: ['brother'],
    needPreset: 'scanners',
  },
  {
    id: 'a3',
    label: 'Alta Produção & A3',
    brands: ['konica minolta', 'lexmark', 'brother', 'epson'],
    appPreset: 'alta-producao',
  },
]

const PORTFOLIO_BRAND_CARDS: {
  key: string
  label: string
  specialty: string
  Component: React.ComponentType<{ className?: string }>
}[] = [
  { key: 'brother', label: 'Brother', specialty: 'Multifuncionais & Scanners', Component: BrotherLogo },
  { key: 'konica minolta', label: 'Konica Minolta', specialty: 'Alta Produção & A3', Component: KonicaMinoltaLogo },
  { key: 'lexmark', label: 'Lexmark', specialty: 'Laser Corporativo', Component: LexmarkLogo },
  { key: 'epson', label: 'Epson', specialty: 'Tanque & Baixo Custo', Component: EpsonLogo },
  { key: 'zebra', label: 'Zebra', specialty: 'Etiquetas Industriais', Component: ZebraLogo },
]

const APPLICATIONS: { id: ApplicationFilter; label: string }[] = [
  { id: 'escritorio', label: 'Escritório' },
  { id: 'alta-producao', label: 'Alta Produção & A3' },
  { id: 'logistica', label: 'Logística e Etiquetas' },
  { id: 'digitalizacao', label: 'Digitalização' },
]

const NEEDS: { id: NeedFilter; label: string }[] = [
  { id: 'locacao', label: 'Locação (Outsourcing)' },
  { id: 'mono', label: 'Impressão Monocromática' },
  { id: 'colorida', label: 'Impressão Colorida' },
  { id: 'etiquetagem', label: 'Etiquetagem' },
  { id: 'rotuladores', label: 'Rotuladores' },
  { id: 'scanners', label: 'Digitalização & Scanners' },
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

function normBrand(raw?: string): string {
  return String(raw || 'Outros').trim().toLowerCase()
}

function matchesApplication(p: ProductItem, app: ApplicationFilter): boolean {
  const hay = `${p.name} ${p.description} ${p.categoryLabel} ${p.badge || ''} ${(p.features || []).join(' ')}`.toLowerCase()
  if (app === 'escritorio') {
    return p.category === 'impressoras' || p.category === 'scanners' || p.category === 'rotuladores'
  }
  if (app === 'alta-producao') {
    return (
      p.category === 'impressoras' &&
      (hay.includes('a3') ||
        hay.includes('alta produção') ||
        hay.includes('alta produtividade') ||
        hay.includes('bizhub') ||
        hay.includes('lexmark') ||
        hay.includes('l6902') ||
        hay.includes('l8900') ||
        hay.includes('l1300') ||
        hay.includes('wf-m5799') ||
        hay.includes('m5799'))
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
  }
}

interface SavedCatalogState {
  viewMode: 'hub' | 'listing'
  portfolioUnit: PortfolioUnitId
  selectedCategory: ProductCategory
  selectedBrands: string[]
  selectedApplication: ApplicationFilter | null
  selectedNeed: NeedFilter | null
  searchQuery: string
  sortBy: SortOption
}

let savedCatalogState: SavedCatalogState | null = null

export function ProductCatalog({ onSelectProduct, initialCategory = 'all' }: ProductCatalogProps) {
  const { companyInfo, productsData } = useSiteData()

  // Mantém visíveis apenas as marcas ativas no catálogo (Brother, Lexmark, Konica Minolta, Zebra, Epson)
  const catalogProducts = useMemo(
    () => productsData.filter((p) => ALLOWED_CATALOG_BRANDS.has(normBrand(p.brand))),
    [productsData]
  )

  // View 1 ('hub'): tela de escolha por fabricante; View 2 ('listing'): catálogo com filtros laterais
  // Preserva automaticamente a última listagem/filtros ao voltar da página de um equipamento
  const [viewMode, setViewMode] = useState<'hub' | 'listing'>(
    () =>
      initialCategory !== 'all'
        ? 'listing'
        : savedCatalogState?.viewMode ?? 'hub'
  )
  const [portfolioUnit, setPortfolioUnit] = useState<PortfolioUnitId>(
    () => savedCatalogState?.portfolioUnit ?? 'all'
  )
  const [selectedCategory, setSelectedCategory] = useState<ProductCategory>(
    () => (initialCategory !== 'all' ? initialCategory : savedCatalogState?.selectedCategory ?? 'all')
  )
  const [selectedBrands, setSelectedBrands] = useState<string[]>(
    () => savedCatalogState?.selectedBrands ?? []
  )
  const [selectedApplication, setSelectedApplication] = useState<ApplicationFilter | null>(
    () => savedCatalogState?.selectedApplication ?? null
  )
  const [selectedNeed, setSelectedNeed] = useState<NeedFilter | null>(
    () => savedCatalogState?.selectedNeed ?? null
  )
  const [searchQuery, setSearchQuery] = useState(() => savedCatalogState?.searchQuery ?? '')
  const [sortBy, setSortBy] = useState<SortOption>(() => savedCatalogState?.sortBy ?? 'relevancia')
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false)

  // Persiste o estado atual do catálogo em memória durante a navegação
  useEffect(() => {
    savedCatalogState = {
      viewMode,
      portfolioUnit,
      selectedCategory,
      selectedBrands,
      selectedApplication,
      selectedNeed,
      searchQuery,
      sortBy,
    }
  }, [
    viewMode,
    portfolioUnit,
    selectedCategory,
    selectedBrands,
    selectedApplication,
    selectedNeed,
    searchQuery,
    sortBy,
  ])

  // Comparador real (até 3 equipamentos)
  const [compareIds, setCompareIds] = useState<string[]>([])
  const [isCompareModalOpen, setIsCompareModalOpen] = useState(false)

  // Escuta cliques vindos do Mega-Menu do Header (marca, categoria, catálogo completo ou voltar ao hub)
  useEffect(() => {
    const applyBrand = (brandKey: string) => {
      setSelectedCategory('all')
      setSelectedBrands([brandKey])
      setSelectedNeed(null)
      setSelectedApplication(null)
      setSearchQuery('')
      setViewMode('listing')
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }

    const applyCategory = (category: ProductCategory) => {
      setSelectedCategory(category)
      setSelectedBrands([])
      setSelectedNeed(null)
      setSelectedApplication(null)
      setSearchQuery('')
      setViewMode('listing')
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }

    const applyFullListing = () => {
      setPortfolioUnit('all')
      setSelectedCategory('all')
      setSelectedBrands([])
      setSelectedNeed(null)
      setSelectedApplication(null)
      setSearchQuery('')
      setViewMode('listing')
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }

    const applyHub = () => {
      setViewMode('hub')
      setPortfolioUnit('all')
      setSelectedCategory('all')
      setSelectedBrands([])
      setSelectedApplication(null)
      setSelectedNeed(null)
      setSearchQuery('')
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }

    // Consome intenção pendente caso o usuário tenha vindo de outra página pelo Header
    const win = window as unknown as Record<
      string,
      { type?: string; brand?: string; category?: ProductCategory } | undefined
    >
    const pending = win.__rottaCatalogIntent
    if (pending) {
      delete win.__rottaCatalogIntent
      if (pending.type === 'brand' && pending.brand) applyBrand(pending.brand)
      else if (pending.type === 'category' && pending.category) applyCategory(pending.category)
      else if (pending.type === 'listing') applyFullListing()
      else if (pending.type === 'restore-or-listing') setViewMode('listing')
      else if (pending.type === 'hub') applyHub()
    }

    const onSetBrand = (e: Event) => {
      const detail = (e as CustomEvent<{ brand: string }>).detail
      if (detail?.brand) {
        delete win.__rottaCatalogIntent
        applyBrand(detail.brand)
      }
    }
    const onSetCat = (e: Event) => {
      const detail = (e as CustomEvent<{ category: ProductCategory }>).detail
      if (detail?.category) {
        delete win.__rottaCatalogIntent
        applyCategory(detail.category)
      }
    }
    const onOpenListing = () => {
      delete win.__rottaCatalogIntent
      applyFullListing()
    }
    const onOpenHub = () => {
      delete win.__rottaCatalogIntent
      applyHub()
    }

    window.addEventListener('setProductBrand', onSetBrand)
    window.addEventListener('setProductCategory', onSetCat)
    window.addEventListener('openCatalogListing', onOpenListing)
    window.addEventListener('openCatalogHub', onOpenHub)
    return () => {
      window.removeEventListener('setProductBrand', onSetBrand)
      window.removeEventListener('setProductCategory', onSetCat)
      window.removeEventListener('openCatalogListing', onOpenListing)
      window.removeEventListener('openCatalogHub', onOpenHub)
    }
  }, [])

  // Filtro base de busca textual
  const matchesSearch = (item: ProductItem) => {
    if (!searchQuery.trim()) return true
    const q = searchQuery.toLowerCase().trim()
    const hay = `${item.name} ${item.brand} ${item.description} ${item.categoryLabel} ${item.modelType}`.toLowerCase()
    return hay.includes(q)
  }

  // Contagens contextuais de FABRICANTE (sempre refletem os demais filtros ativos)
  const brandFacets = useMemo(() => {
    const labelByKey = new Map<string, string>()
    const countByKey = new Map<string, number>()

    for (const p of catalogProducts) {
      const key = normBrand(p.brand)
      if (!labelByKey.has(key)) labelByKey.set(key, (p.brand || 'Outros').trim())
    }

    for (const p of catalogProducts) {
      if (selectedCategory !== 'all' && p.category !== selectedCategory) continue
      if (selectedApplication && !matchesApplication(p, selectedApplication)) continue
      if (selectedNeed && !matchesNeed(p, selectedNeed)) continue
      if (!matchesSearch(p)) continue
      const key = normBrand(p.brand)
      countByKey.set(key, (countByKey.get(key) || 0) + 1)
    }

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
  }, [catalogProducts, selectedCategory, selectedApplication, selectedNeed, searchQuery, selectedBrands])

  // Contagens contextuais de APLICAÇÃO
  const applicationCounts = useMemo(() => {
    const map = new Map<ApplicationFilter, number>()
    for (const app of APPLICATIONS) {
      let c = 0
      for (const p of catalogProducts) {
        if (selectedCategory !== 'all' && p.category !== selectedCategory) continue
        if (selectedBrands.length > 0 && !selectedBrands.includes(normBrand(p.brand))) continue
        if (selectedNeed && !matchesNeed(p, selectedNeed)) continue
        if (!matchesSearch(p)) continue
        if (matchesApplication(p, app.id)) c++
      }
      map.set(app.id, c)
    }
    return map
  }, [catalogProducts, selectedCategory, selectedBrands, selectedNeed, searchQuery])

  // Contagens contextuais de POR NECESSIDADE
  const needCounts = useMemo(() => {
    const map = new Map<NeedFilter, number>()
    for (const need of NEEDS) {
      let c = 0
      for (const p of catalogProducts) {
        if (selectedBrands.length > 0 && !selectedBrands.includes(normBrand(p.brand))) continue
        if (selectedApplication && !matchesApplication(p, selectedApplication)) continue
        if (!matchesSearch(p)) continue
        if (matchesNeed(p, need.id)) c++
      }
      map.set(need.id, c)
    }
    return map
  }, [catalogProducts, selectedBrands, selectedApplication, searchQuery])

  const filteredProducts = useMemo(() => {
    const list = catalogProducts.filter((item) => {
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
  }, [catalogProducts, selectedCategory, selectedBrands, selectedApplication, selectedNeed, searchQuery, sortBy])

  const toggleBrand = (brandKey: string) => {
    setSelectedBrands((prev) =>
      prev.includes(brandKey) ? prev.filter((b) => b !== brandKey) : [...prev, brandKey]
    )
  }

  const handleSelectPortfolioUnit = (unitId: PortfolioUnitId) => {
    setPortfolioUnit(unitId)
    const unit = PORTFOLIO_UNITS.find((u) => u.id === unitId)
    if (!unit || unitId === 'all') {
      setSelectedCategory('all')
      setSelectedNeed(null)
      setSelectedApplication(null)
      return
    }
    setSelectedCategory('all')
    setSelectedNeed(unit.needPreset ?? null)
    setSelectedApplication(unit.appPreset ?? null)
  }

  const handlePickBrandFromMap = (brandKey: string) => {
    const unit = PORTFOLIO_UNITS.find((u) => u.id === portfolioUnit)
    const presetNeed = unit && portfolioUnit !== 'all' ? (unit.needPreset ?? null) : null
    const presetApp = unit && portfolioUnit !== 'all' ? (unit.appPreset ?? null) : null

    // Só mantém o filtro da frente se essa marca realmente tiver equipamentos nela
    const hasInUnit = catalogProducts.some((p) => {
      if (normBrand(p.brand) !== brandKey) return false
      if (presetApp && !matchesApplication(p, presetApp)) return false
      if (presetNeed && !matchesNeed(p, presetNeed)) return false
      return true
    })

    setSelectedCategory('all')
    setSelectedBrands([brandKey])
    setSelectedApplication(hasInUnit ? presetApp : null)
    setSelectedNeed(hasInUnit ? presetNeed : null)
    setViewMode('listing')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleOpenCategoryFromHub = (cat: ProductCategory) => {
    setSelectedCategory(cat)
    setSelectedBrands([])
    setSelectedApplication(null)
    setSelectedNeed(null)
    setViewMode('listing')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleOpenFullCatalog = () => {
    const unit = PORTFOLIO_UNITS.find((u) => u.id === portfolioUnit)
    setSelectedCategory('all')
    setSelectedBrands([])
    setSelectedNeed(unit && portfolioUnit !== 'all' ? (unit.needPreset ?? null) : null)
    setSelectedApplication(unit && portfolioUnit !== 'all' ? (unit.appPreset ?? null) : null)
    setViewMode('listing')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const clearAllFilters = () => {
    setPortfolioUnit('all')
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
    () => compareIds.map((id) => catalogProducts.find((p) => p.id === id)).filter(Boolean) as ProductItem[],
    [compareIds, catalogProducts]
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
      `Olá Douglas! Comparei estes equipamentos no catálogo da Rotta Tecnologia e gostaria de ajuda para escolher o melhor:\n\n${names}`
    )
    return `https://api.whatsapp.com/send?phone=${companyInfo.whatsappRaw}&text=${text}`
  }

  const activeUnitObj = PORTFOLIO_UNITS.find((u) => u.id === portfolioUnit) || PORTFOLIO_UNITS[0]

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

  // ════════════════════════════════════════════════════════════════════════
  // VIEW 1 (HUB): PÁGINA INICIAL DO CATÁLOGO — ESCOLHA PELO FABRICANTE
  // ════════════════════════════════════════════════════════════════════════
  if (viewMode === 'hub') {
    const quickCategories: { id: ProductCategory; label: string; icon: React.ElementType }[] = [
      { id: 'impressoras', label: 'Impressoras & Multifuncionais', icon: Printer },
      { id: 'scanners', label: 'Scanners Corporativos', icon: ScanLine },
      { id: 'etiquetas', label: 'Impressoras de Etiquetas', icon: Tag },
      { id: 'rotuladores', label: 'Rotuladores Eletrônicos', icon: Package },
    ]

    return (
      <section className="min-h-[82vh] bg-[#F8FAFE] text-slate-900 py-12 sm:py-16 overflow-x-hidden animate-fadeIn">
        <div className="container-shell space-y-10">
          {/* Cabeçalho Editorial + Busca Direta */}
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 lg:gap-10">
            <div className="flex-1 min-w-0 max-w-2xl space-y-2.5">
              <span className="block font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#3568FD]">
                Catálogo de Equipamentos
              </span>
              <h1 className="text-3xl sm:text-4xl lg:text-[40px] font-extrabold tracking-[-0.03em] text-[#25174E] leading-[1.12]">
                Comece pelo fabricante que você já conhece
              </h1>
              <p className="text-sm sm:text-base text-slate-500 leading-relaxed max-w-xl">
                Escolha uma frente de atuação ou clique diretamente em uma marca para abrir os modelos disponíveis para locação e venda.
              </p>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault()
                if (searchQuery.trim()) {
                  setViewMode('listing')
                  window.scrollTo({ top: 0, behavior: 'smooth' })
                }
              }}
              className="relative w-full lg:w-[360px] shrink-0"
            >
              <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Buscar por modelo ou marca..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full rounded-full border border-slate-200 bg-white pl-11 pr-24 py-3 text-sm text-slate-800 placeholder-slate-400 shadow-sm focus:border-[#3568FD] focus:outline-none focus:ring-2 focus:ring-blue-100"
              />
              {searchQuery.trim() && (
                <button
                  type="submit"
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-full bg-[#25174E] hover:bg-[#3568FD] px-3.5 py-1.5 text-xs font-bold text-white cursor-pointer"
                >
                  Buscar
                </button>
              )}
            </form>
          </div>

          {/* Barra Horizontal de Frentes de Atuação */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
              {PORTFOLIO_UNITS.map((unit) => {
                const isActive = portfolioUnit === unit.id
                return (
                  <button
                    key={unit.id}
                    type="button"
                    onClick={() => handleSelectPortfolioUnit(unit.id)}
                    className={`shrink-0 px-4 py-2 rounded-full text-xs font-bold transition-all cursor-pointer ${
                      isActive
                        ? 'bg-[#25174E] text-white shadow-sm'
                        : 'bg-white border border-slate-200/90 text-slate-600 hover:border-[#3568FD]/50 hover:text-[#25174E]'
                    }`}
                  >
                    {unit.label}
                  </button>
                )
              })}
            </div>

            <button
              type="button"
              onClick={handleOpenFullCatalog}
              className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#3568FD] hover:text-[#25174E] transition-colors cursor-pointer"
            >
              <span>
                Ver todos ({filteredProducts.length}{' '}
                {filteredProducts.length === 1 ? 'equipamento' : 'equipamentos'})
              </span>
              <ArrowRight size={14} />
            </button>
          </div>

          {/* Grade Principal de Fabricantes (Cards amplos e limpos) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-5">
            {PORTFOLIO_BRAND_CARDS.map((b) => {
              const LogoComp = b.Component
              const isInUnit = activeUnitObj.brands.includes(b.key)
              const totalForBrand = catalogProducts.filter((p) => normBrand(p.brand) === b.key).length

              return (
                <button
                  key={b.key}
                  type="button"
                  onClick={() => handlePickBrandFromMap(b.key)}
                  className={`group relative flex flex-col items-center justify-between rounded-3xl border bg-white p-7 sm:p-8 text-center transition-all duration-300 cursor-pointer ${
                    isInUnit
                      ? 'border-slate-200/90 shadow-sm hover:border-[#3568FD]/50 hover:shadow-[0_18px_40px_-18px_rgba(37,23,78,0.22)] hover:-translate-y-1.5'
                      : 'border-slate-200/60 bg-white/55 opacity-40 hover:opacity-90 hover:-translate-y-1'
                  }`}
                >
                  <div className="h-14 flex items-center justify-center my-2">
                    <LogoComp className="h-7 sm:h-8 w-auto max-w-[165px] transition-transform duration-300 group-hover:scale-105" />
                  </div>

                  <div className="mt-4 space-y-1">
                    <span className="block text-xs font-semibold text-slate-500">
                      {b.specialty}
                    </span>
                    <span className="block text-[11px] font-extrabold uppercase tracking-wider text-[#25174E]">
                      {totalForBrand} {totalForBrand === 1 ? 'modelo disponível' : 'modelos disponíveis'}
                    </span>
                  </div>

                  <div className="mt-5 pt-4 w-full border-t border-slate-100 inline-flex items-center justify-center gap-1.5 text-xs font-bold text-[#3568FD] group-hover:gap-2.5 transition-all">
                    <span>Explorar marca</span>
                    <ArrowRight size={14} />
                  </div>
                </button>
              )
            })}
          </div>

          {/* Atalhos Rápidos por Categoria + Botão Catálogo Completo */}
          <div className="rounded-3xl border border-slate-200/80 bg-white p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-3">
              <span className="block font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400">
                Ou navegue direto por tipo de equipamento
              </span>
              <div className="flex flex-wrap gap-2">
                {quickCategories.map((cat) => {
                  const Icon = cat.icon
                  const count = catalogProducts.filter((p) => p.category === cat.id).length
                  if (count === 0) return null
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => handleOpenCategoryFromHub(cat.id)}
                      className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-[#FAFBFD] hover:border-[#3568FD] hover:bg-blue-50/50 hover:text-[#3568FD] px-4 py-2 text-xs font-bold text-slate-700 transition-colors cursor-pointer"
                    >
                      <Icon size={14} className="text-[#3568FD]" />
                      <span>{cat.label}</span>
                      <span className="text-[11px] font-semibold text-slate-400">{count}</span>
                    </button>
                  )
                })}
              </div>
            </div>

            <button
              type="button"
              onClick={handleOpenFullCatalog}
              className="rotta-pill bg-[#25174E] hover:bg-[#3568FD] text-white px-6 py-3.5 text-xs sm:text-sm shrink-0 self-start lg:self-auto cursor-pointer"
            >
              <Layers size={15} className="text-[#2CE3FD]" />
              <span>Ver catálogo completo</span>
              <ArrowRight size={15} />
            </button>
          </div>
        </div>
      </section>
    )
  }

  // ════════════════════════════════════════════════════════════════════════
  // VIEW 2 (LISTING): CATÁLOGO COMPLETO COM SIDEBAR DE FILTROS + COMPARADOR
  // ════════════════════════════════════════════════════════════════════════
  return (
    <section className="min-h-screen bg-white text-slate-900 pb-20 animate-fadeIn">
      {/* Faixa Superior Limpa da Listagem (Voltar aos Fabricantes + Busca) */}
      <div className="border-b border-slate-200/80 bg-[#F8FAFE]">
        <div className="container-shell py-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => {
                setViewMode('hub')
                window.scrollTo({ top: 0, behavior: 'smooth' })
              }}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white hover:border-[#3568FD] hover:text-[#3568FD] px-3.5 py-2 text-xs font-bold text-[#25174E] transition-colors cursor-pointer"
            >
              <ArrowLeft size={14} />
              <span>Fabricantes</span>
            </button>

            <div>
              <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#25174E] leading-tight">
                {selectedBrands.length === 1
                  ? `Catálogo ${brandFacets.find((b) => b.key === selectedBrands[0])?.label || ''}`
                  : selectedCategory !== 'all'
                    ? CATEGORY_LABELS[selectedCategory]
                    : 'Catálogo de Equipamentos'}
              </h1>
            </div>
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

      {/* ── CORPO DA LISTAGEM: SIDEBAR À ESQUERDA + GRADE 3 COLUNAS À DIREITA ── */}
      <div id="catalogo-lista" className="container-shell pt-8">
        <div className="flex flex-col lg:flex-row gap-10 items-start">
          {/* Sidebar Desktop */}
          <aside className="hidden lg:block w-60 shrink-0 sticky top-24">
            {renderSidebarContent()}
          </aside>

          {/* Drawer de Filtros Mobile */}
          {mobileFiltersOpen && (
            <div className="fixed inset-0 z-50 lg:hidden flex">
              <div
                className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm"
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
                {filteredProducts.length === 1 ? 'equipamento' : 'equipamentos'}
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

            {/* Grade de Equipamentos (3 colunas limpas no desktop) */}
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
                      {/* Área Superior de Imagem Ampliada */}
                      <div
                        onClick={() => onSelectProduct(product.id)}
                        className="relative bg-[#F2F4F8] p-3 cursor-pointer"
                      >
                        <span className="absolute top-5 left-5 z-10 rounded-full bg-[#25174E]/95 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-[#2CE3FD] shadow-sm">
                          {shortBadge}
                        </span>

                        <div className="h-60 sm:h-64 w-full rounded-xl bg-white flex items-center justify-center p-2 overflow-hidden">
                          {product.images && product.images.length > 0 ? (
                            <img
                              src={getHighResProductImageUrl(product.images[0], 900)}
                              alt={product.name}
                              loading="lazy"
                              onError={(e) => {
                                const target = e.target as HTMLImageElement
                                if (!target.src.includes('placeholder.svg')) {
                                  target.src = '/placeholder.svg'
                                }
                              }}
                              className="h-full w-full object-contain transition-transform duration-500 group-hover:scale-105 select-none"
                            />
                          ) : (
                            <div className="flex flex-col items-center justify-center text-center text-slate-400 px-3">
                              <Printer size={38} className="text-[#3568FD]/60 mb-2" />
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

      {/* ── Barra Flutuante de Comparação ── */}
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/65 backdrop-blur-sm p-3 sm:p-6"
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
