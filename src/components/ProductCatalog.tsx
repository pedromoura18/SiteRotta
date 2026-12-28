import { useState, useMemo, useEffect } from 'react'
import {
  ArrowUpRight,
  Check,
  Cpu,
  Eye,
  Layers,
  MessageSquare,
  Package,
  Printer,
  Scissors,
  Search,
  SlidersHorizontal,
  Store,
  Tag,
  X,
} from 'lucide-react'
import { useSiteData } from '../context/SiteContext'
import { BrandPattern } from './BrandPattern'
import { useScrollReveal } from '../utils/useParallax'
import { useMouseSpotlight } from '../utils/useMotionEffects'
import type { ProductCategory, ProductItem } from '../data/site'

interface ProductCatalogProps {
  onSelectProduct: (productId: string) => void
  initialCategory?: ProductCategory
}

const categoriesList: { id: ProductCategory; label: string; icon: React.ElementType }[] = [
  { id: 'all', label: 'Todos os Equipamentos', icon: Layers },
  { id: 'impressoras', label: 'Impressoras & Multifuncionais', icon: Printer },
  { id: 'scanners', label: 'Scanners Corporativos', icon: Package },
  { id: 'etiquetas', label: 'Impressoras de Etiquetas', icon: Tag },
  { id: 'rotuladores', label: 'Rotuladores Eletrônicos', icon: SlidersHorizontal },
  { id: 'scanncut', label: 'ScanNCut (Corte)', icon: Scissors },
  { id: 'perifericos', label: 'Periféricos & Acessórios', icon: Cpu },
  { id: 'automacao', label: 'Automação Comercial', icon: Store },
]

export function ProductCatalog({ onSelectProduct, initialCategory = 'all' }: ProductCatalogProps) {
  const { companyInfo, productsData } = useSiteData()
  useScrollReveal()
  const heroSpotlight = useMouseSpotlight()
  const [selectedCategory, setSelectedCategory] = useState<ProductCategory>(initialCategory)
  const [searchQuery, setSearchQuery] = useState('')

  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent<{ category: ProductCategory }>).detail
      if (detail?.category) {
        setSelectedCategory(detail.category)
        setSearchQuery('')
      }
    }
    window.addEventListener('setProductCategory', handler)
    return () => window.removeEventListener('setProductCategory', handler)
  }, [])

  const filteredProducts = useMemo(() => {
    return productsData.filter((item) => {
      const matchesCategory =
        selectedCategory === 'all' || item.category === selectedCategory

      const matchesSearch =
        searchQuery.trim() === '' ||
        item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.brand.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.description.toLowerCase().includes(searchQuery.toLowerCase())

      return matchesCategory && matchesSearch
    })
  }, [productsData, selectedCategory, searchQuery])

  const getProductWhatsappUrl = (product: ProductItem) => {
    const text = encodeURIComponent(
      `Olá Douglas! Tenho interesse no equipamento "${product.name}" (${product.brand}) que vi no site da Rotta Tecnologia. Gostaria de solicitar um orçamento.`
    )
    return `https://api.whatsapp.com/send?phone=${companyInfo.whatsappRaw}&text=${text}`
  }

  return (
    <section className="min-h-screen bg-[#EEF2F9] text-slate-900 pb-16">
      {/* ── Hero Editorial do Catálogo ── */}
      <div className="p-2.5 sm:p-4 lg:p-5">
        <div
          {...heroSpotlight.handlers}
          className="relative mx-auto max-w-[1520px] rounded-[24px] sm:rounded-[32px] overflow-hidden bg-[#25174E] text-white px-6 sm:px-10 lg:px-14 py-12 sm:py-16 shadow-2xl"
        >
          <div className="pointer-events-none absolute inset-0 bg-rotta-grid opacity-40" />
          <BrandPattern
            variant="corner"
            tone="subtle"
            opacity={0.95}
            className="absolute top-0 right-0 w-44 h-44 sm:w-64 sm:h-64"
          />
          <div
            className="pointer-events-none absolute inset-0 transition-opacity duration-500 hidden lg:block"
            style={{
              opacity: heroSpotlight.pos.active ? 1 : 0,
              background: `radial-gradient(500px circle at ${heroSpotlight.pos.x}% ${heroSpotlight.pos.y}%, rgba(34, 236, 255, 0.16), transparent 70%)`,
            }}
          />

          <div className="relative z-10 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="max-w-2xl space-y-4">
              <div className="hero-text-animate inline-flex items-center gap-2 rounded-full border border-[#22ECFF]/35 bg-[#22ECFF]/10 px-4 py-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#22ECFF]">
                <Package size={13} />
                <span>Catálogo Oficial Rotta Tecnologia</span>
              </div>

              <h1 className="hero-text-animate-2 text-3xl sm:text-5xl font-black tracking-[-0.03em] leading-[1.06] [text-wrap:balance]">
                Produtos &{' '}
                <span className="bg-gradient-to-r from-[#2CE3FD] via-[#7CC4FF] to-white bg-clip-text text-transparent">
                  Soluções Corporativas
                </span>
              </h1>

              <p className="hero-text-animate-3 text-sm sm:text-base text-indigo-100/80 leading-relaxed">
                Hardwares das marcas líderes Brother, Epson, Konica Minolta, Canon, Lexmark, Pantum, Dell, Zebra, Honeywell e Elgin — disponíveis para <strong>Locação (Outsourcing)</strong> ou <strong>Venda direta</strong>.
              </p>
            </div>

            <a
              href={companyInfo.whatsappUrl}
              target="_blank"
              rel="noreferrer"
              className="hero-text-animate-3 rotta-pill bg-white text-[#120B2B] hover:bg-[#22ECFF] px-6 py-3.5 text-xs sm:text-sm shadow-xl self-start lg:self-end shrink-0"
            >
              <span className="rotta-pill-dot bg-[#3568FD]" />
              <span>Consultar outro modelo</span>
              <ArrowUpRight size={16} />
            </a>
          </div>
        </div>
      </div>

      <div className="container-shell pt-6 sm:pt-8">
        {/* ── Barra de Busca e Filtros ── */}
        <div className="space-y-4">
          <div className="relative max-w-lg">
            <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Buscar por impressora, scanner, rotulador, teclado..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-2xl border border-slate-200/90 bg-white pl-11 pr-10 py-3.5 text-sm font-medium text-slate-800 placeholder-slate-400 shadow-2xs focus:border-[#3568FD] focus:outline-none focus:ring-2 focus:ring-blue-100 transition-all"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X size={16} />
              </button>
            )}
          </div>

          {/* Abas de Categorias (scroll horizontal fluido no mobile, wrap no desktop) */}
          <div className="flex flex-nowrap sm:flex-wrap gap-2 pt-1 overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0 pb-1">
            {categoriesList.map((cat) => {
              const Icon = cat.icon
              const isActive = selectedCategory === cat.id

              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`shrink-0 inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                    isActive
                      ? 'bg-[#160D33] text-white shadow-md'
                      : 'border border-slate-200/90 bg-white text-slate-700 hover:bg-slate-100 hover:border-slate-300'
                  }`}
                >
                  <Icon size={15} className={isActive ? 'text-[#22ECFF]' : 'text-slate-500'} />
                  <span>{cat.label}</span>
                </button>
              )
            })}
          </div>
        </div>

        {/* Contador de Resultados */}
        <div className="mt-6 flex items-center justify-between text-xs text-slate-500">
          <span>
            Exibindo <strong className="text-[#160D33]">{filteredProducts.length}</strong> equipamentos encontrados
          </span>
          {(searchQuery || selectedCategory !== 'all') && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('')
                setSelectedCategory('all')
              }}
              className="font-bold text-[#3568FD] hover:underline cursor-pointer"
            >
              Limpar filtros
            </button>
          )}
        </div>

        {/* ── Grid de Produtos ── */}
        {filteredProducts.length === 0 ? (
          <div className="mt-10 rounded-3xl border border-slate-200 bg-white p-12 text-center shadow-2xs">
            <Package size={40} className="mx-auto text-slate-300 mb-3" />
            <h3 className="text-lg font-extrabold text-[#160D33]">Nenhum equipamento encontrado</h3>
            <p className="mt-1 text-sm text-slate-500">
              Tente buscar com outros termos ou selecione outra categoria.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('')
                setSelectedCategory('all')
              }}
              className="mt-5 rotta-pill bg-[#160D33] hover:bg-[#3568FD] px-5 py-2.5 text-xs text-white cursor-pointer"
            >
              Ver todos os produtos
            </button>
          </div>
        ) : (
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filteredProducts.map((product, idx) => (
              <div
                key={product.id}
                className={`group flex flex-col justify-between overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-2xs hover-parallax-card reveal-on-scroll reveal-delay-${(idx % 4) + 1}`}
              >
                {/* Imagem do Produto Clicável */}
                <div
                  onClick={() => onSelectProduct(product.id)}
                  className="relative h-56 w-full cursor-pointer overflow-hidden bg-white flex items-center justify-center p-4 border-b border-slate-100 group-hover:bg-slate-50/50 transition-colors"
                >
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
                    <div className="w-full h-full rounded-2xl bg-gradient-to-br from-slate-50 via-blue-50/40 to-indigo-50/50 border border-dashed border-slate-200 flex flex-col items-center justify-center text-center px-4">
                      <div className="w-12 h-12 rounded-2xl bg-white shadow-2xs border border-slate-200/80 flex items-center justify-center text-[#3568FD] mb-2.5 group-hover:scale-105 transition-transform">
                        <Printer size={24} />
                      </div>
                      <span className="text-xs font-extrabold text-[#160D33]">{product.brand}</span>
                      <span className="text-[11px] font-semibold text-slate-500 mt-0.5 line-clamp-1">
                        {product.name.replace(
                          /^(Multifuncional|Impressora)\s+(Laser|LED|Tanque de Tinta|Corporativa)?\s*(Monocromática|Colorida|A3|Alta Produção|Tanque Monocromática)?\s*/i,
                          ''
                        )}
                      </span>
                      <span className="mt-2 text-[10px] font-medium text-slate-400">
                        Disponível sob consulta
                      </span>
                    </div>
                  )}

                  {/* Badges */}
                  <div className="absolute top-3 left-3 flex flex-col gap-1.5 pointer-events-none">
                    {product.badge && (
                      <span className="rounded-full bg-[#3568FD] px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-white shadow-2xs">
                        {product.badge}
                      </span>
                    )}
                    <span className="rounded-full bg-[#160D33]/85 backdrop-blur-sm px-2.5 py-0.5 text-[10px] font-bold text-white">
                      {product.modelType}
                    </span>
                  </div>

                  {/* Selo Marca & Fotos */}
                  <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-xs pointer-events-none">
                    <span className="rounded-full bg-white/95 px-2.5 py-0.5 text-[11px] font-bold text-[#160D33] shadow-2xs border border-slate-200/70">
                      {product.brand}
                    </span>
                    {product.images && product.images.length > 0 && (
                      <span className="text-[11px] font-bold text-[#3568FD] bg-white/95 px-2.5 py-0.5 rounded-full shadow-2xs border border-slate-200/70">
                        {product.images.length} {product.images.length === 1 ? 'foto' : 'fotos'}
                      </span>
                    )}
                  </div>
                </div>

                {/* Conteúdo e Ações */}
                <div className="flex flex-1 flex-col justify-between p-5">
                  <div>
                    <span className="text-[11px] font-semibold text-slate-400 block mb-1">
                      {product.categoryLabel}
                    </span>
                    <h2
                      onClick={() => onSelectProduct(product.id)}
                      className="cursor-pointer text-base font-extrabold text-[#160D33] transition-colors group-hover:text-[#3568FD] line-clamp-2 leading-snug"
                    >
                      {product.name}
                    </h2>
                    <p className="mt-2 text-xs leading-relaxed text-slate-500 line-clamp-2">
                      {product.description}
                    </p>

                    <div className="mt-3 space-y-1 border-t border-slate-100 pt-2.5">
                      {product.features.slice(0, 2).map((feat) => (
                        <div key={feat} className="flex items-start gap-1.5 text-xs text-slate-600">
                          <Check size={14} className="text-[#3568FD] shrink-0 mt-0.5" />
                          <span className="line-clamp-1">{feat}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Botões */}
                  <div className="mt-5 pt-3 border-t border-slate-100 space-y-2">
                    <button
                      type="button"
                      onClick={() => onSelectProduct(product.id)}
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-[#160D33] py-2.5 text-xs font-bold text-white transition-all hover:bg-[#3568FD] cursor-pointer"
                    >
                      <Eye size={14} />
                      <span>Ver Fotos & Especificações</span>
                    </button>

                    <a
                      href={getProductWhatsappUrl(product)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-full border border-slate-200 bg-white py-2 text-xs font-bold text-slate-700 transition-colors hover:bg-emerald-50 hover:text-emerald-700 hover:border-emerald-300"
                    >
                      <MessageSquare size={14} className="text-emerald-600" />
                      <span>Solicitar Orçamento</span>
                    </a>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}
