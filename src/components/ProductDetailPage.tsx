import { useState, useEffect, useMemo } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Headset,
  MessageCircle,
  PhoneCall,
  Printer,
  RefreshCw,
  Share2,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react'
import { useSiteData } from '../context/SiteContext'
import {
  getHighResProductImageUrl,
  getProductProfile,
  isActiveCatalogBrand,
} from '../data/productEnrichment'

interface ProductDetailPageProps {
  productId: string
  onBack: () => void
  onSelectProduct: (productId: string) => void
}

export function ProductDetailPage({
  productId,
  onBack,
  onSelectProduct,
}: ProductDetailPageProps) {
  const { companyInfo, productsData } = useSiteData()
  const product = productsData.find((p) => p.id === productId) || productsData[0]

  const profile = useMemo(() => getProductProfile(product), [product])

  const [currentImageIndex, setCurrentImageIndex] = useState(0)
  const [isZooming, setIsZooming] = useState(false)
  const [zoomOrigin, setZoomOrigin] = useState({ x: 50, y: 50 })
  const [copied, setCopied] = useState(false)
  const [touchStartX, setTouchStartX] = useState<number | null>(null)
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({})

  // Reinicia galeria e abre o primeiro grupo da ficha técnica ao trocar de equipamento
  useEffect(() => {
    setCurrentImageIndex(0)
    setIsZooming(false)
    setZoomOrigin({ x: 50, y: 50 })
    const firstId = profile.specGroups[0]?.id
    setOpenGroups(firstId ? { [firstId]: true } : {})
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [productId, profile.specGroups])

  const images = useMemo(
    () =>
      (product.images || [])
        .filter((img): img is string => typeof img === 'string' && img.trim().length > 0)
        .map((img) => getHighResProductImageUrl(img, 1600)),
    [product.images]
  )
  const hasRealImages = images.length > 0

  const nextImage = () => {
    if (images.length <= 1) return
    setIsZooming(false)
    setCurrentImageIndex((prev) => (prev + 1) % images.length)
  }

  const prevImage = () => {
    if (images.length <= 1) return
    setIsZooming(false)
    setCurrentImageIndex((prev) => (prev - 1 + images.length) % images.length)
  }

  const handleZoomMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!hasRealImages) return
    const rect = e.currentTarget.getBoundingClientRect()
    if (!rect.width || !rect.height) return
    const x = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100))
    const y = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100))
    setZoomOrigin({ x, y })
    if (!isZooming) setIsZooming(true)
  }

  const whatsappUrl = useMemo(() => {
    const text = encodeURIComponent(
      `Olá Douglas! Vi o equipamento "${product.name}" (${product.brand}) no catálogo da Rotta Tecnologia e gostaria de solicitar uma cotação para minha empresa.`
    )
    return `https://api.whatsapp.com/send?phone=${companyInfo.whatsappRaw}&text=${text}`
  }, [product.name, product.brand, companyInfo.whatsappRaw])

  // Apenas equipamentos relacionados das marcas ativas no catálogo
  const relatedProducts = useMemo(
    () =>
      productsData
        .filter(
          (p) =>
            p.id !== product.id &&
            isActiveCatalogBrand(p.brand) &&
            (p.category === product.category || p.brand.toLowerCase() === product.brand.toLowerCase())
        )
        .sort((a, b) => {
          const aSameCat = a.category === product.category ? 0 : 1
          const bSameCat = b.category === product.category ? 0 : 1
          return aSameCat - bSameCat
        })
        .slice(0, 3),
    [productsData, product.id, product.category, product.brand]
  )

  const handleShare = () => {
    if (navigator.share) {
      navigator
        .share({
          title: product.name,
          text: profile.leadDescription,
          url: window.location.href,
        })
        .catch(() => {})
    } else {
      navigator.clipboard.writeText(window.location.href)
      setCopied(true)
      setTimeout(() => setCopied(false), 2500)
    }
  }

  const scrollToSpecs = () => {
    const el = document.getElementById('especificacoes-tecnicas')
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }

  const toggleGroup = (id: string) => {
    setOpenGroups((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  const allGroupsOpen = profile.specGroups.every((g) => Boolean(openGroups[g.id]))
  const toggleAllGroups = () => {
    const nextState = !allGroupsOpen
    const next: Record<string, boolean> = {}
    for (const g of profile.specGroups) next[g.id] = nextState
    setOpenGroups(next)
  }

  const handleSwipeStart = (x: number | undefined) => {
    setTouchStartX(x ?? null)
  }

  const handleSwipeEnd = (x: number | undefined) => {
    if (touchStartX === null || images.length <= 1) return
    const endX = x ?? touchStartX
    const diff = touchStartX - endX
    if (Math.abs(diff) > 40) {
      if (diff > 0) nextImage()
      else prevImage()
    }
    setTouchStartX(null)
  }

  return (
    <div className="min-h-screen bg-white text-slate-900 animate-fadeIn">
      {/* ═══════════════════════════════════════════════════════════════════════
          1. HERO EDITORIAL DARK ROTTA — FOTO GRANDE À ESQUERDA | INFO À DIREITA
         ═══════════════════════════════════════════════════════════════════════ */}
      <section className="relative overflow-hidden bg-[#191038] text-white">
        {/* Brilho ambiente sutil da identidade Rotta (#3568FD e #2CE3FD) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 h-[460px] w-[460px] rounded-full bg-[#3568FD]/20 blur-[110px]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-32 -left-24 h-[380px] w-[380px] rounded-full bg-[#2CE3FD]/10 blur-[110px]"
        />

        <div className="container-shell relative z-10 pt-6 pb-12 sm:pt-8 sm:pb-16 lg:pb-20">
          {/* Barra superior: Voltar + Breadcrumb + Compartilhar */}
          <div className="flex flex-wrap items-center justify-between gap-4 pb-8 border-b border-white/10">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onBack}
                className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] hover:bg-white/[0.14] px-3.5 py-1.5 text-xs font-bold text-white transition-all cursor-pointer"
              >
                <ArrowLeft size={14} />
                <span>Voltar ao catálogo</span>
              </button>

              <nav
                aria-label="Breadcrumb"
                className="hidden sm:flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.14em] text-indigo-200/70"
              >
                <span>{product.brand}</span>
                <ChevronRight size={12} className="text-white/30" />
                <span>{product.categoryLabel}</span>
                <ChevronRight size={12} className="text-white/30" />
                <span className="font-bold text-white">{profile.modelCode}</span>
              </nav>
            </div>

            <button
              type="button"
              onClick={handleShare}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.05] hover:bg-white/[0.12] px-3.5 py-1.5 text-xs font-semibold text-indigo-100 transition-colors cursor-pointer"
            >
              <Share2 size={13} />
              <span>{copied ? 'Link copiado!' : 'Compartilhar'}</span>
            </button>
          </div>

          {/* Grid Principal: Foto Grande na Esquerda (7 cols) + Descrição na Direita (5 cols) */}
          <div className="mt-8 lg:mt-10 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
            {/* ── COLUNA ESQUERDA: PALCO GRANDE DA FOTO + MINIATURAS ── */}
            <div className="lg:col-span-7 space-y-4">
              <div
                className={`group relative h-[380px] sm:h-[480px] lg:h-[540px] w-full overflow-hidden rounded-[28px] bg-white shadow-[0_28px_70px_-20px_rgba(0,0,0,0.55)] border border-white/20 flex items-center justify-center p-2 sm:p-3 ${
                  hasRealImages ? 'lg:cursor-zoom-in' : ''
                }`}
                onMouseEnter={() => {
                  if (hasRealImages) setIsZooming(true)
                }}
                onMouseMove={handleZoomMove}
                onMouseLeave={() => setIsZooming(false)}
                onTouchStart={(e) => {
                  setIsZooming(false)
                  handleSwipeStart(e.touches[0]?.clientX)
                }}
                onTouchEnd={(e) => handleSwipeEnd(e.changedTouches[0]?.clientX)}
              >
                {hasRealImages ? (
                  <img
                    key={currentImageIndex}
                    src={images[currentImageIndex]}
                    alt={`${product.name} - Foto ${currentImageIndex + 1}`}
                    onError={(e) => {
                      const target = e.target as HTMLImageElement
                      if (!target.src.includes('placeholder.svg')) {
                        target.src = '/placeholder.svg'
                      }
                    }}
                    style={{
                      transformOrigin: `${zoomOrigin.x}% ${zoomOrigin.y}%`,
                      transform: isZooming ? 'scale(2.15)' : 'scale(1)',
                      transition: isZooming
                        ? 'transform 140ms ease-out'
                        : 'transform 220ms ease-out',
                    }}
                    className="h-full w-full object-contain select-none will-change-transform"
                  />
                ) : (
                  <div className="w-full h-full rounded-2xl bg-gradient-to-br from-[#F8FAFE] via-blue-50/40 to-indigo-50/50 border border-dashed border-slate-200 flex flex-col items-center justify-center text-center px-6">
                    <div className="w-20 h-20 rounded-2xl bg-white shadow-sm border border-slate-200/80 flex items-center justify-center text-[#3568FD] mb-4">
                      <Printer size={38} />
                    </div>
                    <span className="font-mono text-xs font-bold uppercase tracking-widest text-[#3568FD]">
                      {product.brand}
                    </span>
                    <span className="text-lg font-black text-[#25174E] mt-1 max-w-sm">
                      {profile.modelCode}
                    </span>
                    <span className="mt-2 text-xs text-slate-500 max-w-xs">
                      Equipamento disponível na Rotta Tecnologia • Envie as fotos pelo Sanity CMS para exibir aqui em alta resolução.
                    </span>
                  </div>
                )}

                {/* Selo discreto no topo esquerdo (some suavemente durante o zoom para não atrapalhar) */}
                {product.badge && (
                  <span
                    className={`pointer-events-none absolute top-4 left-4 rounded-full bg-[#25174E] px-3 py-1 text-[10px] font-black uppercase tracking-wider text-[#2CE3FD] shadow-sm transition-opacity duration-200 ${
                      isZooming ? 'opacity-0' : 'opacity-100'
                    }`}
                  >
                    {product.badge}
                  </span>
                )}

                {images.length > 1 && (
                  <div
                    className={`pointer-events-none absolute bottom-4 right-4 rounded-full bg-slate-900/70 backdrop-blur-sm px-3 py-1 text-[11px] font-semibold text-white transition-opacity duration-200 ${
                      isZooming ? 'opacity-0' : 'opacity-100'
                    }`}
                  >
                    {currentImageIndex + 1} / {images.length}
                  </div>
                )}

                {/* Setas de navegação no palco principal (pausam zoom ao passar o mouse) */}
                {images.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        prevImage()
                      }}
                      onMouseEnter={() => setIsZooming(false)}
                      onMouseMove={(e) => e.stopPropagation()}
                      className="absolute left-3 top-1/2 -translate-y-1/2 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-white/95 text-[#25174E] shadow-md border border-slate-200/80 transition-all hover:bg-[#25174E] hover:text-white cursor-pointer"
                      aria-label="Foto anterior"
                    >
                      <ChevronLeft size={20} />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        nextImage()
                      }}
                      onMouseEnter={() => setIsZooming(false)}
                      onMouseMove={(e) => e.stopPropagation()}
                      className="absolute right-3 top-1/2 -translate-y-1/2 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-white/95 text-[#25174E] shadow-md border border-slate-200/80 transition-all hover:bg-[#25174E] hover:text-white cursor-pointer"
                      aria-label="Próxima foto"
                    >
                      <ChevronRight size={20} />
                    </button>
                  </>
                )}
              </div>

              {/* Miniaturas clicáveis abaixo da foto grande (suporta várias fotos do CMS) */}
              {images.length > 1 && (
                <div className="flex items-center gap-2.5 overflow-x-auto pb-1 no-scrollbar">
                  {images.map((img, idx) => {
                    const isSelected = currentImageIndex === idx
                    return (
                      <button
                        key={`${idx}-${img}`}
                        type="button"
                        onClick={() => setCurrentImageIndex(idx)}
                        className={`relative h-16 w-16 sm:h-20 sm:w-20 shrink-0 overflow-hidden rounded-xl bg-white p-1 border-2 transition-all cursor-pointer ${
                          isSelected
                            ? 'border-[#2CE3FD] ring-2 ring-[#2CE3FD]/35 scale-[1.03]'
                            : 'border-white/20 opacity-75 hover:opacity-100 hover:border-white/60'
                        }`}
                        aria-label={`Ver foto ${idx + 1}`}
                      >
                        <img
                          src={img}
                          alt={`Miniatura ${idx + 1}`}
                          onError={(e) => {
                            const target = e.target as HTMLImageElement
                            if (!target.src.includes('placeholder.svg')) {
                              target.src = '/placeholder.svg'
                            }
                          }}
                          className="h-full w-full object-contain select-none"
                        />
                      </button>
                    )
                  })}
                </div>
              )}
            </div>

            {/* ── COLUNA DIREITA: IDENTIFICAÇÃO, DESCRIÇÃO, TAGS E CTAs ── */}
            <div className="lg:col-span-5 space-y-6">
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#2CE3FD]">
                  <span>{product.brand}</span>
                  <span className="text-white/30">•</span>
                  <span>{product.categoryLabel}</span>
                </div>

                <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-black tracking-[-0.03em] text-white leading-[1.08]">
                  {product.name}
                </h1>

                <p className="font-mono text-xs uppercase tracking-[0.14em] text-indigo-200/75">
                  {profile.modelCode} &nbsp;•&nbsp; {product.modelType}
                </p>
              </div>

              <p className="text-base sm:text-[17px] leading-relaxed text-slate-200/90 max-w-xl">
                {profile.leadDescription}
              </p>

              {/* Chips de destaque rápido */}
              {profile.heroPills.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {profile.heroPills.map((pill) => (
                    <span
                      key={pill}
                      className="rounded-full border border-white/15 bg-white/[0.06] px-3.5 py-1.5 text-xs font-semibold text-indigo-50"
                    >
                      {pill}
                    </span>
                  ))}
                </div>
              )}

              {/* 3 Botões de Ação */}
              <div className="pt-3 flex flex-wrap items-stretch gap-3">
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center justify-center gap-2.5 rounded-xl bg-[#3568FD] hover:bg-[#2756e3] px-6 py-3.5 text-xs sm:text-sm font-black uppercase tracking-wider text-white shadow-[0_14px_30px_-10px_rgba(53,104,253,0.65)] transition-all hover:-translate-y-0.5"
                >
                  <MessageCircle size={17} />
                  <span>Solicitar Cotação</span>
                </a>

                <button
                  type="button"
                  onClick={scrollToSpecs}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/[0.04] hover:bg-white/[0.12] px-5 py-3.5 text-xs font-extrabold uppercase tracking-wider text-white transition-colors cursor-pointer"
                >
                  <SlidersHorizontal size={15} className="text-[#2CE3FD]" />
                  <span>Ver Especificações</span>
                </button>

                <a
                  href="tel:5546988037656"
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/[0.04] hover:bg-white/[0.12] px-5 py-3.5 text-xs font-extrabold uppercase tracking-wider text-white transition-colors"
                >
                  <PhoneCall size={15} className="text-emerald-400" />
                  <span>Ligar</span>
                </a>
              </div>

              <p className="text-xs text-indigo-200/70">
                Atendimento direto com <strong className="text-white">Douglas Rotta</strong> • Proposta sob medida para Francisco Beltrão e Sudoeste do PR.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════════════
          2. FAIXA DE 3 DESTAQUES RÁPIDOS (KPIs DO MODELO)
         ═══════════════════════════════════════════════════════════════════════ */}
      <section className="border-b border-slate-200/80 bg-white">
        <div className="container-shell py-8 sm:py-10">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 sm:gap-8">
            {profile.quickKpis.map((kpi) => (
              <div key={kpi.label} className="space-y-1.5">
                <span className="block font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-slate-400">
                  {kpi.label}
                </span>
                <p className="text-base sm:text-lg font-extrabold tracking-tight text-[#25174E] leading-snug">
                  {kpi.value}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════════════
          3. VISÃO GERAL — COMO ATUA NA OPERAÇÃO
         ═══════════════════════════════════════════════════════════════════════ */}
      <section className="border-b border-slate-200/80 bg-white">
        <div className="container-shell py-14 sm:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
            <div className="lg:col-span-5 space-y-2.5">
              <span className="block font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#3568FD]">
                O Equipamento
              </span>
              <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-[#25174E] leading-[1.15]">
                Como este modelo atua na rotina da sua empresa
              </h2>
            </div>

            <div className="lg:col-span-7 space-y-6">
              <p className="text-base leading-relaxed text-slate-600">
                {profile.overviewText}
              </p>

              {profile.features.length > 0 && (
                <div className="pt-4 border-t border-slate-100">
                  <h3 className="font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-slate-400 mb-4">
                    Recursos de série
                  </h3>
                  <ul className="grid gap-3 sm:grid-cols-2">
                    {profile.features.map((feat) => (
                      <li
                        key={feat}
                        className="flex items-start gap-2.5 text-sm text-slate-700 leading-snug"
                      >
                        <CheckCircle2 size={17} className="text-[#3568FD] shrink-0 mt-0.5" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════════════
          4. DIFERENCIAIS NUMERADOS (01, 02, 03, 04)
         ═══════════════════════════════════════════════════════════════════════ */}
      {profile.differentials.length > 0 && (
        <section className="border-b border-slate-200/80 bg-[#F8FAFE]">
          <div className="container-shell py-14 sm:py-16 space-y-8">
            <div className="max-w-2xl space-y-2">
              <span className="block font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#3568FD]">
                Diferenciais
              </span>
              <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-[#25174E] leading-[1.15]">
                Por que escolher este equipamento
              </h2>
            </div>

            <div
              className={`grid grid-cols-1 overflow-hidden rounded-2xl border border-slate-200/90 bg-slate-200/80 gap-px ${
                profile.differentials.length === 3 ? 'md:grid-cols-3' : 'md:grid-cols-2'
              }`}
            >
              {profile.differentials.map((diff, index) => (
                <div
                  key={diff.title}
                  className="bg-white p-6 sm:p-8 flex flex-col justify-start space-y-2.5 hover:bg-[#FAFBFD] transition-colors"
                >
                  <span className="font-mono text-xs font-black tracking-widest text-[#3568FD]">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <h3 className="text-base sm:text-lg font-extrabold text-[#25174E]">
                    {diff.title}
                  </h3>
                  <p className="text-sm leading-relaxed text-slate-600">
                    {diff.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ═══════════════════════════════════════════════════════════════════════
          5. APLICAÇÕES — AMBIENTES INDICADOS
         ═══════════════════════════════════════════════════════════════════════ */}
      {profile.applications.length > 0 && (
        <section className="border-b border-slate-200/80 bg-white">
          <div className="container-shell py-14 sm:py-16 space-y-8">
            <div className="max-w-2xl space-y-2">
              <span className="block font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#3568FD]">
                Aplicações
              </span>
              <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-[#25174E] leading-[1.15]">
                Onde este equipamento entrega mais resultado
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {profile.applications.map((app) => (
                <div
                  key={app.title}
                  className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm hover:border-[#3568FD]/40 hover:shadow-md transition-all space-y-2"
                >
                  <h3 className="text-base font-extrabold text-[#25174E]">{app.title}</h3>
                  <p className="text-sm leading-relaxed text-slate-600">{app.description}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ═══════════════════════════════════════════════════════════════════════
          6. FICHA TÉCNICA EM ACORDEÕES EXPANSÍVEIS
         ═══════════════════════════════════════════════════════════════════════ */}
      <section id="especificacoes-tecnicas" className="border-b border-slate-200/80 bg-[#F8FAFE] scroll-mt-24">
        <div className="container-shell py-14 sm:py-16 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="max-w-2xl space-y-2">
              <span className="block font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#3568FD]">
                Ficha Técnica
              </span>
              <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-[#25174E] leading-[1.15]">
                Especificações completas
              </h2>
              <p className="text-xs sm:text-sm text-slate-500">
                Referência técnica do fabricante {product.brand}. Opcionais, bandejas extras e franquia de locação são confirmados na proposta Rotta Tecnologia.
              </p>
            </div>

            <button
              type="button"
              onClick={toggleAllGroups}
              className="self-start sm:self-auto inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white hover:border-[#3568FD] px-4 py-2 text-xs font-bold text-[#25174E] transition-colors cursor-pointer"
            >
              <span>{allGroupsOpen ? 'Recolher tudo' : 'Expandir tudo'}</span>
            </button>
          </div>

          <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white divide-y divide-slate-200/80 shadow-sm">
            {profile.specGroups.map((group) => {
              const isOpen = Boolean(openGroups[group.id])
              return (
                <div key={group.id}>
                  <button
                    type="button"
                    onClick={() => toggleGroup(group.id)}
                    className="w-full flex items-center justify-between gap-4 px-6 py-5 text-left hover:bg-slate-50/80 transition-colors cursor-pointer"
                    aria-expanded={isOpen}
                  >
                    <span className="text-xs sm:text-sm font-black uppercase tracking-[0.12em] text-[#25174E]">
                      {group.title}
                    </span>
                    <ChevronDown
                      size={18}
                      className={`text-slate-400 transition-transform duration-200 ${
                        isOpen ? 'rotate-180 text-[#3568FD]' : ''
                      }`}
                    />
                  </button>

                  {isOpen && (
                    <div className="border-t border-slate-100 grid grid-cols-1 md:grid-cols-2 bg-slate-100/80 gap-px">
                      {group.items.map((spec, idx) => {
                        const isLastOdd =
                          group.items.length % 2 === 1 && idx === group.items.length - 1
                        return (
                          <div
                            key={`${group.id}-${spec.label}`}
                            className={`bg-white px-6 py-4 space-y-1 ${
                              isLastOdd ? 'md:col-span-2' : ''
                            }`}
                          >
                            <span className="block font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">
                              {spec.label}
                            </span>
                            <span className="block text-sm font-semibold text-[#160D33]">
                              {spec.value}
                            </span>
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>
              )
            })}
          </div>

          {/* Selos compactos de Garantia Rotta */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
            <div className="flex items-center gap-3.5 rounded-2xl border border-slate-200/80 bg-white p-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-[#3568FD]">
                <ShieldCheck size={20} />
              </div>
              <div>
                <span className="block text-xs font-extrabold text-[#25174E]">Garantia Formal</span>
                <span className="block text-[11px] text-slate-500">Equipamento homologado com nota fiscal</span>
              </div>
            </div>

            <div className="flex items-center gap-3.5 rounded-2xl border border-slate-200/80 bg-white p-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-[#3568FD]">
                <RefreshCw size={20} />
              </div>
              <div>
                <span className="block text-xs font-extrabold text-[#25174E]">Máquina Reserva (Swap)</span>
                <span className="block text-[11px] text-slate-500">Substituição ágil inclusa na locação</span>
              </div>
            </div>

            <div className="flex items-center gap-3.5 rounded-2xl border border-slate-200/80 bg-white p-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-[#3568FD]">
                <Headset size={20} />
              </div>
              <div>
                <span className="block text-xs font-extrabold text-[#25174E]">Suporte Técnico Local</span>
                <span className="block text-[11px] text-slate-500">Laboratório próprio em Francisco Beltrão</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════════════
          7. EQUIPAMENTOS RELACIONADOS (APENAS MARCAS ATIVAS)
         ═══════════════════════════════════════════════════════════════════════ */}
      {relatedProducts.length > 0 && (
        <section className="bg-white py-14 sm:py-16">
          <div className="container-shell">
            <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
              <div>
                <span className="block font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#3568FD]">
                  Outras opções
                </span>
                <h2 className="mt-1 text-2xl sm:text-3xl font-black tracking-tight text-[#25174E]">
                  Equipamentos relacionados
                </h2>
              </div>
              <button
                type="button"
                onClick={onBack}
                className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#3568FD] hover:text-[#25174E] transition-colors cursor-pointer"
              >
                <span>Ver catálogo completo</span>
                <ArrowRight size={14} />
              </button>
            </div>

            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {relatedProducts.map((rel) => {
                const relImg =
                  rel.images && rel.images.length > 0
                    ? getHighResProductImageUrl(rel.images[0], 800)
                    : ''
                return (
                  <article
                    key={rel.id}
                    onClick={() => onSelectProduct(rel.id)}
                    className="group cursor-pointer rounded-2xl border border-slate-200/90 bg-white overflow-hidden shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-[#3568FD]/50 hover:shadow-lg flex flex-col justify-between"
                  >
                    <div className="bg-[#F2F4F8] p-3">
                      <div className="relative h-60 w-full overflow-hidden rounded-xl bg-white flex items-center justify-center p-2">
                        {relImg ? (
                          <img
                            src={relImg}
                            alt={rel.name}
                            loading="lazy"
                            onError={(e) => {
                              const target = e.target as HTMLImageElement
                              if (!target.src.includes('placeholder.svg')) {
                                target.src = '/placeholder.svg'
                              }
                            }}
                            className="h-full w-full object-contain transition-transform duration-300 group-hover:scale-105 select-none"
                          />
                        ) : (
                          <div className="flex flex-col items-center text-slate-400">
                            <Printer size={32} className="text-[#3568FD]/60 mb-1.5" />
                            <span className="text-[11px] font-bold text-slate-600">{rel.brand}</span>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="p-5 flex flex-1 flex-col justify-between">
                      <div>
                        <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#3568FD]">
                          {rel.brand}
                        </span>
                        <h3 className="mt-1 text-sm font-extrabold text-[#25174E] line-clamp-2 group-hover:text-[#3568FD] transition-colors">
                          {rel.name}
                        </h3>
                        <p className="mt-1.5 text-xs text-slate-500 line-clamp-2">
                          {rel.description}
                        </p>
                      </div>

                      <div className="mt-4 flex items-center justify-between pt-3 border-t border-slate-100 text-xs font-bold text-[#3568FD]">
                        <span>Ver ficha completa</span>
                        <ChevronRight size={15} />
                      </div>
                    </div>
                  </article>
                )
              })}
            </div>
          </div>
        </section>
      )}
    </div>
  )
}
