import { useEffect, useRef, useState } from 'react'
import {
  Award,
  Building2,
  ChevronDown,
  ChevronRight,
  Home,
  Layers,
  Menu,
  MessageCircle,
  Package,
  PhoneCall,
  Printer,
  ScanLine,
  Tag,
  User,
  Wrench,
  X,
} from 'lucide-react'
import { BrandMark } from './BrandMark'
import {
  BrotherLogo,
  EpsonLogo,
  KonicaMinoltaLogo,
  LexmarkLogo,
  ZebraLogo,
} from './PartnerLogos'
import { useSiteData } from '../context/SiteContext'

export type NavPage = 'home' | 'sobre' | 'servicos' | 'produtos' | 'contato' | 'area-cliente' | 'diretoria'

interface HeaderProps {
  currentPage: NavPage
  onNavigate: (page: NavPage) => void
}

const navItems: { id: NavPage; label: string; icon: React.ElementType }[] = [
  { id: 'home', label: 'Início', icon: Home },
  { id: 'sobre', label: 'Sobre Nós', icon: Building2 },
  { id: 'servicos', label: 'Serviços', icon: Wrench },
  { id: 'produtos', label: 'Catálogo', icon: Layers },
  { id: 'contato', label: 'Contato', icon: PhoneCall },
]

interface ProductCategory {
  id: string
  label: string
  icon: React.ElementType
  description: string
  color: string
}

const productCategories: ProductCategory[] = [
  {
    id: 'impressoras',
    label: 'Impressoras & Multifuncionais',
    icon: Printer,
    description: 'Brother, Konica Minolta, Lexmark e Epson',
    color: 'text-blue-600',
  },
  {
    id: 'scanners',
    label: 'Scanners Corporativos',
    icon: ScanLine,
    description: 'Digitalização ágil e precisa Brother',
    color: 'text-indigo-600',
  },
  {
    id: 'etiquetas',
    label: 'Impressoras de Etiquetas',
    icon: Tag,
    description: 'Térmicas Zebra e Brother',
    color: 'text-emerald-600',
  },
  {
    id: 'rotuladores',
    label: 'Rotuladores Eletrônicos',
    icon: Package,
    description: 'P-touch e rotulagem profissional',
    color: 'text-orange-600',
  },
]

interface MegaMenuBrand {
  key: string
  label: string
  specialty: string
  Component: React.ComponentType<{ className?: string }>
}

const catalogBrands: MegaMenuBrand[] = [
  { key: 'brother', label: 'Brother', specialty: 'Multifuncionais & Scanners', Component: BrotherLogo },
  { key: 'konica minolta', label: 'Konica Minolta', specialty: 'Alta Produção & A3', Component: KonicaMinoltaLogo },
  { key: 'lexmark', label: 'Lexmark', specialty: 'Laser Corporativo', Component: LexmarkLogo },
  { key: 'epson', label: 'Epson', specialty: 'Tanque & Baixo Custo', Component: EpsonLogo },
  { key: 'zebra', label: 'Zebra', specialty: 'Etiquetas Industriais', Component: ZebraLogo },
]

export function Header({ currentPage, onNavigate }: HeaderProps) {
  const { companyInfo } = useSiteData()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [produtosOpen, setProdutosOpen] = useState(false)
  const [megaMenuTab, setMegaMenuTab] = useState<'brands' | 'categories'>('brands')
  const [mobileProdutosOpen, setMobileProdutosOpen] = useState(false)
  const dropdownRef = useRef<HTMLDivElement>(null)
  const produtosButtonRef = useRef<HTMLButtonElement>(null)

  const closeMegaMenu = () => {
    setProdutosOpen(false)
    setMegaMenuTab('brands')
  }

  const handleNavClick = (page: NavPage) => {
    onNavigate(page)
    setMobileMenuOpen(false)
    closeMegaMenu()
    if (page === 'produtos') {
      ;(window as unknown as Record<string, unknown>).__rottaCatalogIntent = { type: 'hub' }
      window.dispatchEvent(new CustomEvent('openCatalogHub'))
    }
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleBrandClick = (brandKey: string) => {
    ;(window as unknown as Record<string, unknown>).__rottaCatalogIntent = {
      type: 'brand',
      brand: brandKey,
    }
    onNavigate('produtos')
    closeMegaMenu()
    setMobileMenuOpen(false)
    setMobileProdutosOpen(false)
    window.scrollTo({ top: 0, behavior: 'smooth' })
    setTimeout(() => {
      window.dispatchEvent(new CustomEvent('setProductBrand', { detail: { brand: brandKey } }))
    }, 60)
  }

  const handleCategoryClick = (categoryId: string) => {
    ;(window as unknown as Record<string, unknown>).__rottaCatalogIntent = {
      type: 'category',
      category: categoryId,
    }
    onNavigate('produtos')
    closeMegaMenu()
    setMobileMenuOpen(false)
    setMobileProdutosOpen(false)
    window.scrollTo({ top: 0, behavior: 'smooth' })
    setTimeout(() => {
      window.dispatchEvent(
        new CustomEvent('setProductCategory', { detail: { category: categoryId } })
      )
    }, 60)
  }

  const handleOpenFullListing = () => {
    ;(window as unknown as Record<string, unknown>).__rottaCatalogIntent = { type: 'listing' }
    onNavigate('produtos')
    closeMegaMenu()
    setMobileMenuOpen(false)
    setMobileProdutosOpen(false)
    window.scrollTo({ top: 0, behavior: 'smooth' })
    setTimeout(() => {
      window.dispatchEvent(new CustomEvent('openCatalogListing'))
    }, 60)
  }

  // Close dropdown on click outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node) &&
        produtosButtonRef.current &&
        !produtosButtonRef.current.contains(e.target as Node)
      ) {
        closeMegaMenu()
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  // Close dropdown on Escape & lock background scroll when mobile menu is open
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeMegaMenu()
        setMobileMenuOpen(false)
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [])

  useEffect(() => {
    if (!mobileMenuOpen) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prev
    }
  }, [mobileMenuOpen])

  return (
    <>
      {/* ─── Header Principal Limpo & Identidade Visual Rotta ─── */}
      <header className="sticky top-0 z-50 border-b border-slate-200/80 bg-white/92 backdrop-blur-xl shadow-[0_2px_18px_-8px_rgba(37,23,78,0.14)] transition-all duration-300 pt-safe">
        {/* Linha assinatura da tríade oficial Rotta (#25174E → #3568FD → #2CE3FD) */}
        <div className="h-[3px] w-full bg-gradient-to-r from-[#25174E] via-[#3568FD] to-[#2CE3FD]" />
        <div className="container-shell flex h-16 sm:h-[74px] items-center justify-between gap-2">
          {/* Logotipo Oficial Rotta */}
          <button
            type="button"
            onClick={() => handleNavClick('home')}
            className="group flex items-center transition-transform hover:scale-[1.02] text-left focus:outline-none shrink-0 cursor-pointer"
            aria-label="Voltar para a página inicial"
          >
            <BrandMark className="h-10 sm:h-12 w-auto" variant="horizontal" theme="dark" />
          </button>

          {/* Menu Desktop */}
          <nav className="hidden items-center gap-1.5 lg:flex xl:gap-2">
            {navItems.map((item) => {
              const Icon = item.icon
              const isActive = currentPage === item.id
              const isProdutos = item.id === 'produtos'

              if (isProdutos) {
                return (
                  <div key={item.id} className="relative">
                    <button
                      ref={produtosButtonRef}
                      type="button"
                      onClick={() => handleNavClick('produtos')}
                      onMouseEnter={() => setProdutosOpen(true)}
                      className={`rotta-nav-underline inline-flex items-center gap-2.5 rounded-xl px-4 py-2.5 text-sm sm:text-[15px] font-bold transition-all duration-200 ${
                        isActive || produtosOpen
                          ? 'bg-blue-50 text-rotta-blue shadow-xs'
                          : 'text-slate-700 hover:bg-slate-100/80 hover:text-rotta-navy'
                      }`}
                      aria-expanded={produtosOpen}
                      aria-haspopup="true"
                    >
                      <Layers
                        size={20}
                        className={`transition-colors ${
                          isActive || produtosOpen ? 'text-rotta-blue' : 'text-slate-500'
                        }`}
                      />
                      <span>Catálogo</span>
                      <ChevronDown
                        size={16}
                        className={`transition-transform duration-300 ${
                          produtosOpen ? 'rotate-180 text-rotta-blue' : 'text-slate-400'
                        }`}
                      />
                    </button>
                  </div>
                )
              }

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavClick(item.id)}
                  className={`rotta-nav-underline inline-flex items-center gap-2.5 rounded-xl px-4 py-2.5 text-sm sm:text-[15px] font-bold transition-all duration-200 ${
                    isActive
                      ? 'bg-blue-50 text-rotta-blue shadow-xs'
                      : 'text-slate-700 hover:bg-slate-100/80 hover:text-rotta-navy'
                  }`}
                >
                  <Icon
                    size={20}
                    className={`transition-colors ${
                      isActive ? 'text-rotta-blue' : 'text-slate-500 group-hover:text-slate-700'
                    }`}
                  />
                  <span>{item.label}</span>
                </button>
              )
            })}
          </nav>

          {/* Botões de Ação Direta */}
          <div className="flex items-center gap-2 sm:gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate('area-cliente')}
              className={`hidden lg:inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-bold transition-all cursor-pointer ${
                currentPage === 'area-cliente'
                  ? 'bg-[#160D33] text-white border-[#160D33] shadow-sm'
                  : 'border-slate-200 bg-slate-50/90 text-slate-700 hover:border-[#3568FD] hover:bg-blue-50/60 hover:text-[#3568FD]'
              }`}
            >
              <User size={14} className={currentPage === 'area-cliente' ? 'text-[#22ECFF]' : 'text-[#3568FD]'} />
              <span>Portal do Cliente</span>
            </button>

            <a
              href={companyInfo.whatsappUrl}
              target="_blank"
              rel="noreferrer"
              className="rotta-pill bg-[#160D33] hover:bg-[#3568FD] px-4 sm:px-5 py-2.5 text-xs sm:text-sm text-white shadow-sm"
            >
              <span className="rotta-pill-dot bg-[#22ECFF] hidden sm:inline-block" />
              <MessageCircle size={15} className="sm:hidden text-[#22ECFF]" />
              <span className="hidden sm:inline">Solicitar Orçamento</span>
              <span className="sm:hidden">Orçamento</span>
            </a>

            {/* Botão Hamburger Mobile */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-slate-700 transition-colors hover:bg-slate-100 hover:text-rotta-blue lg:hidden"
              aria-label={mobileMenuOpen ? 'Fechar menu' : 'Abrir menu'}
            >
              {mobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
            </button>
          </div>
        </div>

        {/* ─── Mega-Menu Catálogo (Desktop): Marcas primeiro + alternância para Categorias ─── */}
        {produtosOpen && (
          <div
            ref={dropdownRef}
            onMouseLeave={closeMegaMenu}
            className="absolute left-0 right-0 top-full z-50 border-t border-slate-200/80 bg-white shadow-2xl animate-slideDown"
            style={{
              animation: 'slideDown 0.22s cubic-bezier(0.4,0,0.2,1)',
            }}
          >
            <style>{`
              @keyframes slideDown {
                from { opacity: 0; transform: translateY(-10px); }
                to   { opacity: 1; transform: translateY(0); }
              }
            `}</style>
            <div className="container-shell py-6">
              {/* Header do mega-menu + Botão de alternância Fabricantes / Categorias */}
              <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h3 className="text-sm font-black uppercase tracking-widest text-rotta-blue">
                    Catálogo de Equipamentos
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {megaMenuTab === 'brands'
                      ? 'Escolha um fabricante para ver os equipamentos disponíveis'
                      : 'Selecione uma categoria de equipamento para filtrar'}
                  </p>
                </div>

                {/* Alternador: Por Fabricante (padrão) | Por Categoria */}
                <div className="inline-flex items-center rounded-full border border-slate-200 bg-slate-100/80 p-1">
                  <button
                    type="button"
                    onClick={() => setMegaMenuTab('brands')}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition-all cursor-pointer ${
                      megaMenuTab === 'brands'
                        ? 'bg-[#25174E] text-white shadow-sm'
                        : 'text-slate-600 hover:text-[#25174E]'
                    }`}
                  >
                    <Award size={13} />
                    <span>Por Fabricante</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMegaMenuTab('categories')}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition-all cursor-pointer ${
                      megaMenuTab === 'categories'
                        ? 'bg-[#25174E] text-white shadow-sm'
                        : 'text-slate-600 hover:text-[#25174E]'
                    }`}
                  >
                    <Layers size={13} />
                    <span>Por Categoria</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleOpenFullListing}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-rotta-blue hover:underline cursor-pointer"
                >
                  Ver catálogo completo
                  <ChevronRight size={14} />
                </button>
              </div>

              {/* Conteúdo principal: Marcas por primeiro OU Categorias ao clicar no botão */}
              {megaMenuTab === 'brands' ? (
                <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
                  {catalogBrands.map((brand) => {
                    const LogoComp = brand.Component
                    return (
                      <button
                        key={brand.key}
                        type="button"
                        onClick={() => handleBrandClick(brand.key)}
                        className="group flex flex-col items-center justify-center gap-2.5 rounded-2xl border border-slate-100 bg-slate-50/60 px-4 py-5 text-center transition-all duration-200 hover:border-blue-200 hover:bg-blue-50/60 hover:shadow-md cursor-pointer"
                      >
                        <div className="flex h-10 items-center justify-center">
                          <LogoComp className="h-6 w-auto max-w-[130px] transition-transform duration-200 group-hover:scale-105" />
                        </div>
                        <p className="text-[11px] font-medium leading-tight text-slate-500 group-hover:text-[#25174E]">
                          {brand.specialty}
                        </p>
                      </button>
                    )
                  })}
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                  {productCategories.map((cat) => {
                    const Icon = cat.icon
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => handleCategoryClick(cat.id)}
                        className="group flex flex-col items-start gap-2.5 rounded-2xl border border-slate-100 bg-slate-50/60 p-4 text-left transition-all duration-200 hover:border-blue-200 hover:bg-blue-50/60 hover:shadow-md cursor-pointer"
                      >
                        <div
                          className={`flex h-10 w-10 items-center justify-center rounded-xl bg-white shadow-sm transition-transform duration-200 group-hover:scale-110 ${cat.color}`}
                        >
                          <Icon size={20} />
                        </div>
                        <div>
                          <p className="text-[13px] font-bold leading-tight text-slate-800 group-hover:text-rotta-blue">
                            {cat.label}
                          </p>
                          <p className="mt-1 text-[11px] leading-tight text-slate-500">
                            {cat.description}
                          </p>
                        </div>
                      </button>
                    )
                  })}
                </div>
              )}

              {/* Footer do mega-menu */}
              <div className="mt-5 flex items-center gap-3 border-t border-slate-100 pt-4">
                <div className="flex-1 text-xs text-slate-400">
                  💡 Precisa de ajuda para escolher o equipamento ideal?
                </div>
                <a
                  href={companyInfo.whatsappUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white transition-all hover:bg-emerald-700"
                  onClick={closeMegaMenu}
                >
                  <MessageCircle size={14} />
                  Falar com especialista
                </a>
              </div>
            </div>
          </div>
        )}

        {/* ─── Drawer Mobile Responsivo ─── */}
        {mobileMenuOpen && (
          <div className="border-b border-slate-200 bg-white px-4 sm:px-6 py-5 shadow-xl lg:hidden animate-fadeIn max-h-[calc(100dvh-4rem)] overflow-y-auto overscroll-contain pb-safe">
            <nav className="flex flex-col space-y-2">
              {navItems.map((item) => {
                const Icon = item.icon
                const isActive = currentPage === item.id
                const isProdutos = item.id === 'produtos'

                if (isProdutos) {
                  return (
                    <div key={item.id}>
                      <div
                        className={`flex w-full items-center justify-between rounded-xl transition-colors ${
                          isActive || mobileProdutosOpen
                            ? 'bg-blue-50'
                            : 'hover:bg-slate-100'
                        }`}
                      >
                        {/* Clicar no label navega direto para produtos */}
                        <button
                          type="button"
                          onClick={() => handleNavClick('produtos')}
                          className={`flex flex-1 items-center gap-3 px-4 py-3 text-base font-bold transition-colors text-left ${
                            isActive || mobileProdutosOpen
                              ? 'text-rotta-blue'
                              : 'text-slate-800'
                          }`}
                        >
                          <Layers size={22} className={isActive ? 'text-rotta-blue' : 'text-slate-500'} />
                          <span>Catálogo</span>
                        </button>
                        {/* Chevron abre/fecha o submenu de categorias */}
                        <button
                          type="button"
                          onClick={() => setMobileProdutosOpen((v) => !v)}
                          className={`flex items-center justify-center rounded-xl p-3 transition-colors ${
                            mobileProdutosOpen ? 'text-rotta-blue' : 'text-slate-400'
                          }`}
                          aria-label="Expandir categorias de produtos"
                        >
                          <ChevronDown
                            size={18}
                            className={`transition-transform duration-200 ${
                              mobileProdutosOpen ? 'rotate-180' : ''
                            }`}
                          />
                        </button>
                      </div>

                      {/* Submenu mobile: Fabricantes primeiro + Categorias */}
                      {mobileProdutosOpen && (
                        <div className="mt-2 ml-4 space-y-3 border-l-2 border-blue-100 pl-4 py-1">
                          <div>
                            <span className="block px-1 pb-1.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                              Por Fabricante
                            </span>
                            <div className="flex flex-wrap gap-1.5">
                              {catalogBrands.map((brand) => (
                                <button
                                  key={brand.key}
                                  type="button"
                                  onClick={() => handleBrandClick(brand.key)}
                                  className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-[#25174E] hover:border-blue-300 hover:bg-blue-50"
                                >
                                  {brand.label}
                                </button>
                              ))}
                            </div>
                          </div>

                          <div>
                            <span className="block px-1 pb-1 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                              Por Categoria
                            </span>
                            <div className="space-y-0.5">
                              {productCategories.map((cat) => {
                                const CatIcon = cat.icon
                                return (
                                  <button
                                    key={cat.id}
                                    type="button"
                                    onClick={() => handleCategoryClick(cat.id)}
                                    className="flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-sm text-slate-700 transition-colors hover:bg-slate-100"
                                  >
                                    <CatIcon size={15} className={cat.color} />
                                    <span>{cat.label}</span>
                                  </button>
                                )
                              })}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  )
                }

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavClick(item.id)}
                    className={`flex items-center justify-between rounded-xl px-4 py-3 text-base font-bold transition-colors text-left ${
                      isActive
                        ? 'bg-blue-50 text-rotta-blue'
                        : 'text-slate-800 hover:bg-slate-100'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <Icon size={22} className={isActive ? 'text-rotta-blue' : 'text-slate-500'} />
                      <span>{item.label}</span>
                    </div>
                    <ChevronRight size={18} className="text-slate-400" />
                  </button>
                )
              })}

              <div className="pt-4 mt-2 border-t border-slate-100 space-y-3">
                <button
                  type="button"
                  onClick={() => handleNavClick('area-cliente')}
                  className="w-full flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 py-3 text-sm font-bold text-slate-700 hover:bg-slate-100"
                >
                  <User size={18} className="text-rotta-blue" />
                  <span>Acessar Área do Cliente</span>
                </button>

                <a
                  href={companyInfo.whatsappUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 text-sm font-bold text-white shadow-sm hover:bg-emerald-700"
                >
                  <MessageCircle size={18} />
                  <span>Falar no WhatsApp Oficial</span>
                </a>
              </div>
            </nav>
          </div>
        )}
      </header>
    </>
  )
}
