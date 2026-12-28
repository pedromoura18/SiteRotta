import { useCallback, useEffect, useState } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  Award,
  CalendarCheck,
  ChevronRight,
  Cpu,
  Headset,
  Layers,
  MapPin,
  MessageCircle,
  Package,
  Plus,
  Printer,
  Radio,
  RefreshCw,
  Scissors,
  ShieldCheck,
  Sparkles,
  Tag,
  User,
  Wrench,
} from 'lucide-react'
import { PartnerLogos } from './PartnerLogos'
import { BrandCornerBrackets, BrandOrbitalRings, BrandPattern } from './BrandPattern'
import { useSiteData } from '../context/SiteContext'
import { useScrollReveal } from '../utils/useParallax'
import {
  useAnimatedMetric,
  useMouseSpotlight,
  useStickyCardStack,
} from '../utils/useMotionEffects'
import type { NavPage } from './Header'
import type { ProductCategory } from '../data/site'

interface HomePageProps {
  onNavigate: (page: NavPage) => void
  onSelectProduct: (productId: string) => void
}

function AnimatedMetricCard({
  value,
  label,
  delayClass,
}: {
  value: string
  label: string
  delayClass: string
}) {
  const { ref, display } = useAnimatedMetric(value, 1150)

  return (
    <div
      ref={ref}
      className={`group relative overflow-hidden rounded-3xl border border-white/15 bg-[#25174E] p-6 shadow-lg transition-all duration-300 hover:-translate-y-1 hover:border-[#2CE3FD]/60 hover:shadow-xl reveal-on-scroll ${delayClass}`}
    >
      <div className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-[#2CE3FD]/10 transition-transform duration-500 group-hover:scale-150" />
      <span className="block text-3xl sm:text-4xl font-black tracking-tight text-[#2CE3FD] tabular-nums">
        {display}
      </span>
      <p className="mt-2 text-xs sm:text-sm font-semibold text-indigo-100/85 leading-snug">
        {label}
      </p>
    </div>
  )
}

const HOME_FAQ_ITEMS = [
  {
    q: 'O que está incluso na mensalidade do Outsourcing de Impressão?',
    a: 'Tudo o que a sua empresa precisa para imprimir sem dor de cabeça: equipamento homologado, instalação e configuração em rede, toners e cilindros originais, manutenção preventiva e corretiva no local, peças e máquina reserva (swap) caso algum equipamento precise ir para laboratório.',
  },
  {
    q: 'Como funciona o monitoramento automático de contadores e toners?',
    a: 'Utilizamos telemetria inteligente integrada ao PrintWayy e ao Portal do Cliente Rotta. Acompanhamos os níveis de toner e contadores em tempo real para agir de forma proativa — muitas vezes antes mesmo de o suprimento acabar.',
  },
  {
    q: 'Quais cidades a Rotta Tecnologia atende presencialmente?',
    a: 'Nossa matriz e laboratório próprio ficam em Francisco Beltrão - PR, atendendo presencialmente empresas de toda a região Sudoeste do Paraná e cidades vizinhas com agilidade e suporte técnico dedicado.',
  },
  {
    q: 'Posso comprar equipamentos ou contratar apenas assistência técnica avulsa?',
    a: 'Sim! Além dos contratos de locação (outsourcing), vendemos impressoras, scanners, etiquetadoras Zebra/Elgin/Brother, automação comercial (PDV) e oferecemos manutenção avulsa em laboratório próprio.',
  },
  {
    q: 'Como os clientes da Rotta acompanham chamados, máquinas e faturas?',
    a: 'Cada empresa contratante ganha acesso exclusivo ao Portal do Cliente Rotta (inclusive pelo celular), onde pode abrir chamados, pedir toners, consultar status das impressoras, acessar o contrato e baixar a 2ª via de faturas.',
  },
]

export function HomePage({ onNavigate, onSelectProduct }: HomePageProps) {
  const { companyInfo, metrics, productsData } = useSiteData()
  useScrollReveal()
  useStickyCardStack('.rotta-stack-card')

  const heroSpotlight = useMouseSpotlight()
  const ctaSpotlight = useMouseSpotlight()

  // Aba de produtos em destaque na Home
  const [homeProductCategory, setHomeProductCategory] = useState<ProductCategory>('impressoras')
  // FAQ Accordion (um aberto por vez)
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0)

  // Produtos filtrados na home (limitado a 4 em destaque)
  const featuredProducts = productsData
    .filter((p) => {
      if (homeProductCategory === 'impressoras') return p.category === 'impressoras'
      if (homeProductCategory === 'scanners') return p.category === 'scanners'
      if (homeProductCategory === 'etiquetas')
        return p.category === 'etiquetas' || p.category === 'rotuladores'
      if (homeProductCategory === 'scanncut') return p.category === 'scanncut'
      if (homeProductCategory === 'perifericos')
        return p.category === 'perifericos' || p.category === 'automacao'
      return true
    })
    .slice(0, 4)

  // ── Hero Slideshow data ──────────────────────────────────────────────────
  const heroSlides = [
    {
      id: 0,
      shortLabel: 'Outsourcing',
      img: '/hero_outsourcing.jpg',
      badge: 'Outsourcing de Impressão',
      titleStart: 'Terceirize sua impressão e',
      titleAccent: 'reduza até 40% dos custos.',
      subtitle:
        'Contrato completo sob medida: equipamento homologado, toners inclusos, telemetria em tempo real e máquina reserva no local.',
      cta: { label: 'Solicitar Orçamento', href: companyInfo.whatsappUrl },
      cta2: { label: 'Ver Catálogo', page: 'produtos' as NavPage },
    },
    {
      id: 1,
      shortLabel: 'Impressoras',
      img: '/hero_impressoras.jpg',
      badge: 'Impressoras Corporativas',
      titleStart: 'Alto volume com',
      titleAccent: 'controle total de frota.',
      subtitle:
        'Multifuncionais Brother, Epson, HP, Canon e Konica Minolta prontas para ambientes corporativos exigentes.',
      cta: { label: 'Falar com Especialista', href: companyInfo.whatsappUrl },
      cta2: { label: 'Ver Modelos', page: 'produtos' as NavPage },
    },
    {
      id: 2,
      shortLabel: 'Automação PDV',
      img: '/hero_automacao.jpg',
      badge: 'Automação Comercial',
      titleStart: 'PDV, NFC-e e leitores',
      titleAccent: 'prontos para vender mais.',
      subtitle:
        'Terminais de ponto de venda, impressoras térmicas e leitores 2D das marcas líderes Elgin, Zebra e Honeywell.',
      cta: { label: 'Montar meu PDV', href: companyInfo.whatsappUrl },
      cta2: { label: 'Ver Automação', page: 'produtos' as NavPage },
    },
    {
      id: 3,
      shortLabel: 'Assistência',
      img: '/hero_assistencia.jpg',
      badge: 'Assistência Técnica Especializada',
      titleStart: 'Laboratório próprio com',
      titleAccent: 'técnicos certificados.',
      subtitle:
        'Manutenção preventiva e corretiva presencial ou remota com peças originais, agilidade e garantia de serviço.',
      cta: { label: 'Agendar Visita', href: companyInfo.whatsappUrl },
      cta2: { label: 'Nossos Serviços', page: 'servicos' as NavPage },
    },
    {
      id: 4,
      shortLabel: 'Etiquetas',
      img: '/hero_etiquetas.jpg',
      badge: 'Etiquetas & Scanners Industriais',
      titleStart: 'Rastreamento ágil com',
      titleAccent: 'Zebra, Brother e Elgin.',
      subtitle:
        'Impressoras térmicas de etiquetas, rotuladores eletrônicos P-touch e scanners corporativos de alta velocidade.',
      cta: { label: 'Solicitar Orçamento', href: companyInfo.whatsappUrl },
      cta2: { label: 'Ver Etiquetadoras', page: 'produtos' as NavPage },
    },
  ]

  const [activeSlide, setActiveSlide] = useState(0)
  const [animKey, setAnimKey] = useState(0)
  const [touchStartX, setTouchStartX] = useState<number | null>(null)

  const goToSlide = useCallback((idx: number) => {
    setActiveSlide(idx)
    setAnimKey((k) => k + 1)
  }, [])

  const prevSlide = useCallback(() => {
    goToSlide((activeSlide - 1 + heroSlides.length) % heroSlides.length)
  }, [activeSlide, goToSlide, heroSlides.length])

  const nextSlide = useCallback(() => {
    goToSlide((activeSlide + 1) % heroSlides.length)
  }, [activeSlide, goToSlide, heroSlides.length])

  useEffect(() => {
    const timer = setInterval(() => {
      setActiveSlide((s) => (s + 1) % heroSlides.length)
      setAnimKey((k) => k + 1)
    }, 10000)
    return () => clearInterval(timer)
  }, [heroSlides.length])

  const slide = heroSlides[activeSlide]

  // ── 4 Cartões 3D Empilháveis de Soluções ──
  const solutionCards = [
    {
      num: '01',
      eyebrow: 'Locação & Gestão Completa',
      title: 'Outsourcing de Impressão',
      description:
        'Elimine a compra de impressoras, gastos inesperados com manutenção e falta de toner. Monitoramos todo o seu parque em tempo real com suporte local e máquina reserva garantida.',
      tags: [
        'Toners & peças inclusos',
        'Máquina reserva (Swap)',
        'Monitoramento PrintWayy',
        'Portal do Cliente 24h',
        'Redução de até 40%',
        'Suporte on-site',
      ],
      theme: 'dark' as const,
      highlightTitle: 'Gestão Inteligente em Tempo Real',
      highlightSubtitle: 'Telemetria contínua • Contadores automáticos • Reposição proativa',
      stats: [
        { label: 'Economia média', val: 'até 40%' },
        { label: 'Disponibilidade', val: '99.9% SLA' },
      ],
      ctaLabel: 'Solicitar proposta de locação',
      ctaHref: companyInfo.whatsappUrl,
      secondaryLabel: 'Ver impressoras',
      secondaryPage: 'produtos' as NavPage,
    },
    {
      num: '02',
      eyebrow: 'Frente de Caixa & Varejo',
      title: 'Automação Comercial & PDV',
      description:
        'Equipamentos robustos para acelerar o atendimento no balcão, estoque e expedição. Soluções homologadas para NFC-e, SAT Fiscal, códigos 1D/2D e impressão térmica de alta velocidade.',
      tags: [
        'Impressoras térmicas',
        'Leitores de código 2D',
        'Terminais PDV',
        'Elgin • Zebra • Honeywell',
        'Instalação completa',
        'Suporte local',
      ],
      theme: 'light' as const,
      highlightTitle: 'Agilidade no Balcão & Estoque',
      highlightSubtitle: 'Hardware homologado para varejo, indústrias e distribuidoras',
      stats: [
        { label: 'Marcas líderes', val: 'Elgin / Zebra' },
        { label: 'Atendimento', val: 'Presencial' },
      ],
      ctaLabel: 'Montar solução de PDV',
      ctaHref: companyInfo.whatsappUrl,
      secondaryLabel: 'Explorar catálogo',
      secondaryPage: 'produtos' as NavPage,
    },
    {
      num: '03',
      eyebrow: 'Laboratório Especializado',
      title: 'Assistência Técnica & Preventiva',
      description:
        'Equipe técnica certificada em Francisco Beltrão pronta para atendimento no endereço da sua empresa ou reparo especializado em laboratório próprio com peças originais e garantia.',
      tags: [
        'Técnicos certificados',
        'Laboratório próprio',
        'Revisão preventiva',
        'Peças originais',
        'Atendimento remoto & local',
        'Diagnóstico ágil',
      ],
      theme: 'indigo' as const,
      highlightTitle: 'Sua Operação Nunca Fica Parada',
      highlightSubtitle: 'Preventivas programadas + atendimento corretivo ágil na região',
      stats: [
        { label: 'Base técnica', val: 'F. Beltrão - PR' },
        { label: 'Experiência', val: 'Desde 2016' },
      ],
      ctaLabel: 'Agendar suporte técnico',
      ctaHref: companyInfo.whatsappUrl,
      secondaryLabel: 'Conhecer serviços',
      secondaryPage: 'servicos' as NavPage,
    },
    {
      num: '04',
      eyebrow: 'Produtividade Corporativa',
      title: 'Etiquetas, Scanners & TI',
      description:
        'Do scanner corporativo de alta velocidade à etiquetadora térmica industrial, rotuladores P-touch, ScanNCut e estações de trabalho. Equipamentos certos para cada setor da empresa.',
      tags: [
        'Scanners corporativos',
        'Etiquetas Zebra & Elgin',
        'Rotuladores Brother',
        'ScanNCut',
        'Periféricos Dell',
        'Venda & Locação',
      ],
      theme: 'ice' as const,
      highlightTitle: 'Hardware Certo para Cada Setor',
      highlightSubtitle: 'Consultoria técnica para escolher o modelo ideal sem desperdício',
      stats: [
        { label: 'Portfólio', val: 'Multi-marcas' },
        { label: 'Modalidade', val: 'Locação / Venda' },
      ],
      ctaLabel: 'Falar com consultor',
      ctaHref: companyInfo.whatsappUrl,
      secondaryLabel: 'Ver todos os produtos',
      secondaryPage: 'produtos' as NavPage,
    },
  ]

  return (
    <div className="bg-[#EEF2F9] text-slate-900">
      {/* =========================================
          1. HERO EDITORIAL ARREDONDADO (PALETA #25174E + PADRÃO OFICIAL)
         ========================================= */}
      <section className="p-2.5 sm:p-4 lg:p-5 bg-[#EEF2F9]">
        <div
          {...heroSpotlight.handlers}
          onTouchStart={(e) => setTouchStartX(e.touches[0]?.clientX ?? null)}
          onTouchEnd={(e) => {
            if (touchStartX === null) return
            const endX = e.changedTouches[0]?.clientX ?? touchStartX
            const diff = touchStartX - endX
            if (Math.abs(diff) > 45) {
              if (diff > 0) nextSlide()
              else prevSlide()
            }
            setTouchStartX(null)
          }}
          className="relative mx-auto max-w-[1520px] min-h-[560px] sm:min-h-[620px] lg:min-h-[680px] rounded-[24px] sm:rounded-[32px] overflow-hidden bg-[#25174E] text-white shadow-2xl flex flex-col justify-between isolation-auto"
        >
          {/* Fotos de fundo com Ken Burns suave */}
          {heroSlides.map((s, i) => (
            <div
              key={s.id}
              className={`absolute inset-0 transition-opacity duration-1000 ${
                i === activeSlide ? 'opacity-100 z-0' : 'opacity-0 z-0 pointer-events-none'
              }`}
            >
              <img
                src={s.img}
                alt={s.badge}
                className={`hero-bg-img w-full h-full object-cover object-center ${
                  i === activeSlide ? 'hero-slide-active' : ''
                }`}
                key={i === activeSlide ? `img-${animKey}` : `img-${i}`}
              />
            </div>
          ))}

          {/* Overlays direcionais na cor oficial #25174E */}
          <div className="pointer-events-none absolute inset-0 z-10 bg-gradient-to-r from-[#25174E]/95 via-[#25174E]/82 to-[#25174E]/40" />
          <div className="pointer-events-none absolute inset-0 z-10 bg-gradient-to-t from-[#25174E]/95 via-transparent to-[#25174E]/45" />
          <div className="pointer-events-none absolute inset-0 z-10 bg-rotta-grid opacity-45" />
          {/* Recorte geométrico sutil da identidade visual no canto superior direito */}
          <BrandPattern
            variant="corner"
            tone="subtle"
            opacity={0.9}
            className="absolute top-0 right-0 z-10 w-44 h-44 sm:w-64 sm:h-64"
          />

          {/* Spotlight dinâmico seguindo o cursor (desktop) */}
          <div
            className="pointer-events-none absolute inset-0 z-10 transition-opacity duration-500 hidden lg:block"
            style={{
              opacity: heroSpotlight.pos.active ? 1 : 0,
              background: `radial-gradient(560px circle at ${heroSpotlight.pos.x}% ${heroSpotlight.pos.y}%, rgba(44, 227, 253, 0.16), rgba(53, 104, 253, 0.08) 40%, transparent 72%)`,
            }}
          />

          {/* Topo Editorial dentro do Hero */}
          <div className="relative z-20 flex flex-wrap items-center justify-between gap-3 px-5 sm:px-9 lg:px-12 pt-6 sm:pt-8">
            <span className="font-mono text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.2em] text-indigo-200/80">
              OUTSOURCING • AUTOMAÇÃO • TI CORPORATIVA
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1 font-mono text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.14em] text-[#2CE3FD] backdrop-blur-md">
              <span className="h-1.5 w-1.5 rounded-full bg-[#2CE3FD] animate-pulse" />
              Francisco Beltrão — PR
            </span>
          </div>

          {/* Conteúdo Central */}
          <div className="relative z-20 px-5 sm:px-9 lg:px-12 py-10 sm:py-12 my-auto">
            <div className="max-w-3xl space-y-5 sm:space-y-6">
              {/* Badge animado */}
              <div
                key={`badge-${animKey}`}
                className="hero-text-animate inline-flex items-center gap-2 rounded-full border border-[#2CE3FD]/35 bg-[#2CE3FD]/10 px-4 py-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-[#2CE3FD] backdrop-blur-md"
              >
                <Sparkles size={13} />
                <span>{slide.badge}</span>
              </div>

              {/* Título de Alto Impacto limpo e bem alinhado */}
              <h1
                key={`title-${animKey}`}
                className="hero-text-animate-2 text-[32px] sm:text-5xl lg:text-[60px] font-black leading-[1.06] tracking-[-0.03em] text-white [text-wrap:balance]"
              >
                {slide.titleStart}{' '}
                <span className="bg-gradient-to-r from-[#2CE3FD] via-[#7CC4FF] to-white bg-clip-text text-transparent">
                  {slide.titleAccent}
                </span>
              </h1>

              {/* Subtítulo */}
              <p
                key={`sub-${animKey}`}
                className="hero-text-animate-3 text-sm sm:text-base lg:text-lg leading-relaxed text-indigo-100/80 max-w-xl"
              >
                {slide.subtitle}
              </p>

              {/* CTAs em Estilo Pill com ponto animado */}
              <div
                key={`cta-${animKey}`}
                className="hero-text-animate-3 flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3 pt-2"
              >
                <a
                  href={slide.cta.href}
                  target="_blank"
                  rel="noreferrer"
                  className="rotta-pill bg-white text-[#120B2B] hover:bg-[#2CE3FD] hover:text-[#0C071E] px-6 py-3.5 text-sm shadow-xl"
                >
                  <span className="rotta-pill-dot bg-[#3568FD]" />
                  <span>{slide.cta.label}</span>
                  <ArrowUpRight size={16} />
                </a>

                <button
                  type="button"
                  onClick={() => onNavigate(slide.cta2.page)}
                  className="rotta-pill border border-white/25 bg-white/10 hover:bg-white/20 text-white backdrop-blur-md px-6 py-3.5 text-sm cursor-pointer"
                >
                  <span className="rotta-pill-dot bg-[#2CE3FD]" />
                  <span>{slide.cta2.label}</span>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('area-cliente')}
                  className="rotta-pill border border-white/15 bg-black/25 hover:border-[#2CE3FD]/50 hover:bg-white/10 text-indigo-100 backdrop-blur-md px-5 py-3.5 text-xs sm:text-sm cursor-pointer"
                >
                  <User size={15} className="text-[#2CE3FD]" />
                  <span>Portal do Cliente</span>
                </button>
              </div>
            </div>
          </div>

          {/* Barra Inferior Translúcida de Navegação de Slides + Trust Strip */}
          <div className="relative z-20 border-t border-white/10 bg-black/30 backdrop-blur-md px-5 sm:px-9 lg:px-12 py-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              {/* Seletores interativos de slide */}
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
                {heroSlides.map((s, i) => {
                  const isActive = i === activeSlide
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => goToSlide(i)}
                      className={`shrink-0 inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-[11px] font-bold transition-all cursor-pointer ${
                        isActive
                          ? 'bg-white text-[#120B2B] shadow-sm'
                          : 'bg-white/10 text-indigo-100/75 hover:bg-white/20 hover:text-white'
                      }`}
                    >
                      <span className="font-mono text-[10px] opacity-70">0{i + 1}</span>
                      <span>{s.shortLabel}</span>
                    </button>
                  )
                })}
              </div>

              {/* Selos rápidos */}
              <div className="hidden md:flex items-center gap-5 text-[11px] font-semibold text-indigo-100/80 shrink-0">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck size={14} className="text-[#2CE3FD]" />
                  Equipamentos Homologados
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Award size={14} className="text-[#2CE3FD]" />
                  Máquina Reserva
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Headset size={14} className="text-[#2CE3FD]" />
                  Suporte On-Site
                </span>
              </div>
            </div>

            {/* Barra de progresso do slide atual */}
            <div className="mt-3 h-0.5 w-full rounded-full bg-white/10 overflow-hidden">
              <div
                key={`progress-${animKey}`}
                className="h-full bg-gradient-to-r from-[#3568FD] to-[#2CE3FD]"
                style={{ animation: 'heroProgress 10s linear forwards' }}
              />
            </div>
          </div>
        </div>
      </section>

      {/* =========================================
          2. (01) POR QUE A ROTTA + NÚMEROS ANIMADOS
             (Bloco Azul Cobalto #3568FD enquadrado pelas 4 cantoneiras oficiais — Pág. 2 do Manual!)
         ========================================= */}
      <section className="px-2.5 sm:px-4 lg:px-5 py-6 sm:py-10">
        <div className="relative mx-auto max-w-[1520px] rounded-[28px] sm:rounded-[36px] bg-[#3568FD] text-white px-6 sm:px-12 lg:px-16 py-14 sm:py-20 shadow-xl overflow-hidden">
          <BrandCornerBrackets color="#25174E" />

          <div className="relative z-10">
            <div className="text-center mb-10 sm:mb-12 reveal-on-scroll">
              <span className="font-mono text-[11px] sm:text-xs font-black uppercase tracking-[0.26em] text-white/90">
                SOLUÇÃO . INOVAÇÃO . COMPROMISSO
              </span>
            </div>

            <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
              {/* Editorial esquerdo */}
              <div className="lg:col-span-5 space-y-5 reveal-on-scroll">
                <div className="inline-flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-[0.18em] text-[#2CE3FD]">
                  <span>(01)</span>
                  <span className="h-px w-6 bg-[#2CE3FD]/50" />
                  <span>Por que a Rotta</span>
                </div>

                <h2 className="text-3xl sm:text-4xl lg:text-[42px] font-black tracking-[-0.03em] text-white leading-[1.08] [text-wrap:balance]">
                  Sua empresa imprime.{' '}
                  <span className="text-[#2CE3FD]">Nós cuidamos de todo o resto.</span>
                </h2>

                <p className="text-sm sm:text-base text-blue-50/90 leading-relaxed">
                  Comprar impressoras, correr atrás de toner compatível e ficar parado esperando técnico custa caro e tira o foco do seu negócio. Com a Rotta Tecnologia você transforma um problema diário em um serviço previsível, monitorado e com suporte local de verdade.
                </p>

                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => onNavigate('sobre')}
                    className="rotta-pill bg-[#25174E] hover:bg-white hover:text-[#25174E] text-white px-6 py-3.5 text-xs sm:text-sm shadow-lg cursor-pointer"
                  >
                    <span className="rotta-pill-dot bg-[#2CE3FD]" />
                    <span>Conhecer nossa história desde 2016</span>
                    <ArrowRight size={15} />
                  </button>
                </div>
              </div>

              {/* Grid 2x2 de métricas animadas */}
              <div className="lg:col-span-7 grid grid-cols-2 gap-4 sm:gap-5">
                {metrics.map((m, idx) => (
                  <AnimatedMetricCard
                    key={m.label}
                    value={m.value}
                    label={m.label}
                    delayClass={`reveal-delay-${(idx % 4) + 1}`}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =========================================
          3. (02) CARTÕES 3D EMPILHÁVEIS — SOLUÇÕES ROTTA
             (Efeito de profundidade perspective + rotateX no scroll!)
         ========================================= */}
      <section className="py-12 sm:py-20">
        <div className="container-shell">
          {/* Cabeçalho da seção */}
          <div className="max-w-2xl mb-10 sm:mb-14 space-y-3 reveal-on-scroll">
            <div className="inline-flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-[0.18em] text-[#3568FD]">
              <span>(02)</span>
              <span className="h-px w-6 bg-[#3568FD]/40" />
              <span>Nossas Soluções</span>
            </div>
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-[-0.03em] text-[#160D33] leading-[1.06]">
              Tecnologia sob medida para trabalhar por você.
            </h2>
            <p className="text-sm sm:text-base text-slate-600">
              Role a página para explorar nossas 4 frentes de atuação — cada solução é desenhada para reduzir custos e dar previsibilidade à sua empresa.
            </p>
          </div>

          {/* Pilha 3D de Cartões */}
          <div className="space-y-6 lg:space-y-10 pb-6">
            {solutionCards.map((card, index) => {
              const isDark = card.theme === 'dark' || card.theme === 'indigo'
              const cardClasses =
                card.theme === 'dark'
                  ? 'bg-[#25174E] text-white border-white/10'
                  : card.theme === 'indigo'
                    ? 'bg-gradient-to-br from-[#25174E] via-[#2D2A78] to-[#3568FD] text-white border-white/15'
                    : card.theme === 'ice'
                      ? 'bg-gradient-to-br from-[#E4EEFF] via-[#F4F8FF] to-white text-[#25174E] border-[#3568FD]/25'
                      : 'bg-white text-[#25174E] border-slate-200/90'

              return (
                <article
                  key={card.num}
                  style={{ zIndex: 10 + index }}
                  className={`rotta-stack-card lg:sticky lg:top-24 rounded-[28px] sm:rounded-[32px] border p-6 sm:p-9 lg:p-12 shadow-[0_20px_50px_-20px_rgba(37,23,78,0.2)] overflow-hidden relative ${cardClasses}`}
                >
                  {/* Recorte geométrico discreto oficial da marca no canto superior direito */}
                  <BrandPattern
                    variant="corner"
                    tone={isDark ? 'subtle' : 'light'}
                    opacity={isDark ? 0.85 : 0.75}
                    className="absolute top-0 right-0 w-40 h-40 sm:w-52 sm:h-52"
                  />

                  <div className="relative z-10 grid gap-8 lg:grid-cols-12 lg:items-center">
                    {/* Lado Esquerdo: Conteúdo */}
                    <div className="lg:col-span-7 space-y-5">
                      <div className="flex items-center gap-3">
                        <span
                          className={`inline-flex h-10 w-10 items-center justify-center rounded-2xl font-mono text-sm font-black ${
                            isDark
                              ? 'bg-[#2CE3FD]/15 text-[#2CE3FD] border border-[#2CE3FD]/30'
                              : 'bg-[#160D33] text-[#2CE3FD]'
                          }`}
                        >
                          {card.num}
                        </span>
                        <span
                          className={`text-xs font-bold uppercase tracking-[0.16em] ${
                            isDark ? 'text-indigo-200/80' : 'text-[#3568FD]'
                          }`}
                        >
                          {card.eyebrow}
                        </span>
                      </div>

                      <h3 className="text-2xl sm:text-3xl lg:text-4xl font-black tracking-[-0.025em] leading-tight">
                        {card.title}
                      </h3>

                      <p
                        className={`text-sm sm:text-base leading-relaxed max-w-xl ${
                          isDark ? 'text-indigo-100/80' : 'text-slate-600'
                        }`}
                      >
                        {card.description}
                      </p>

                      {/* Chips de recursos */}
                      <div className="flex flex-wrap gap-2 pt-1">
                        {card.tags.map((tag) => (
                          <span
                            key={tag}
                            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold ${
                              isDark
                                ? 'bg-white/10 text-indigo-100 border border-white/10'
                                : 'bg-slate-100 text-slate-700 border border-slate-200/80'
                            }`}
                          >
                            {tag}
                          </span>
                        ))}
                      </div>

                      {/* Ações */}
                      <div className="flex flex-wrap items-center gap-3 pt-3">
                        <a
                          href={card.ctaHref}
                          target="_blank"
                          rel="noreferrer"
                          className={`rotta-pill px-5 py-3 text-xs sm:text-sm ${
                            isDark
                              ? 'bg-white text-[#120B2B] hover:bg-[#2CE3FD]'
                              : 'bg-[#160D33] text-white hover:bg-[#3568FD]'
                          }`}
                        >
                          <span
                            className={`rotta-pill-dot ${
                              isDark ? 'bg-[#3568FD]' : 'bg-[#2CE3FD]'
                            }`}
                          />
                          <span>{card.ctaLabel}</span>
                          <ArrowUpRight size={15} />
                        </a>

                        <button
                          type="button"
                          onClick={() => onNavigate(card.secondaryPage)}
                          className={`rotta-pill px-5 py-3 text-xs sm:text-sm cursor-pointer ${
                            isDark
                              ? 'border border-white/20 bg-white/5 text-white hover:bg-white/15'
                              : 'border border-slate-300 bg-white text-[#160D33] hover:border-[#3568FD] hover:text-[#3568FD]'
                          }`}
                        >
                          <span>{card.secondaryLabel}</span>
                          <ChevronRight size={15} />
                        </button>
                      </div>
                    </div>

                    {/* Lado Direito: Painel Visual Arquitetônico */}
                    <div className="lg:col-span-5">
                      <div
                        className={`rounded-3xl border p-6 space-y-5 ${
                          isDark
                            ? 'bg-white/[0.06] border-white/15 backdrop-blur-md'
                            : 'bg-slate-50/90 border-slate-200/90'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span
                            className={`inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider ${
                              isDark ? 'text-[#2CE3FD]' : 'text-[#3568FD]'
                            }`}
                          >
                            <Radio size={13} />
                            Rotta Tecnologia
                          </span>
                          <span
                            className={`font-mono text-[11px] font-bold ${
                              isDark ? 'text-indigo-200/70' : 'text-slate-400'
                            }`}
                          >
                            rotta.app/{card.num}
                          </span>
                        </div>

                        <div>
                          <h4 className="text-lg font-extrabold leading-snug">
                            {card.highlightTitle}
                          </h4>
                          <p
                            className={`mt-1.5 text-xs leading-relaxed ${
                              isDark ? 'text-indigo-100/70' : 'text-slate-500'
                            }`}
                          >
                            {card.highlightSubtitle}
                          </p>
                        </div>

                        <div className="grid grid-cols-2 gap-3 pt-1">
                          {card.stats.map((st) => (
                            <div
                              key={st.label}
                              className={`rounded-2xl p-3.5 border ${
                                isDark
                                  ? 'bg-black/25 border-white/10'
                                  : 'bg-white border-slate-200/80'
                              }`}
                            >
                              <span
                                className={`block text-[10px] font-bold uppercase tracking-wider ${
                                  isDark ? 'text-indigo-200/70' : 'text-slate-400'
                                }`}
                              >
                                {st.label}
                              </span>
                              <span
                                className={`mt-1 block text-base font-black ${
                                  isDark ? 'text-[#2CE3FD]' : 'text-[#160D33]'
                                }`}
                              >
                                {st.val}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                </article>
              )
            })}
          </div>
        </div>
      </section>

      {/* =========================================
          4. (03) VITRINE DE PRODUTOS HOMOLOGADOS (SANITY CMS)
             (Fundo claro sofisticado + faixa geométrica lateral inspirada no papel timbrado Pág. 18!)
         ========================================= */}
      <section className="relative py-16 sm:py-24 bg-[#F7F9FE] border-y border-[#3568FD]/15 overflow-hidden">
        <BrandPattern
          variant="strip-vertical"
          tone="light"
          opacity={0.95}
          className="hidden xl:block absolute top-0 right-0 h-full w-24"
        />
        <div className="container-shell relative z-10">
          <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-5 mb-9 reveal-on-scroll">
            <div className="max-w-2xl space-y-2.5">
              <div className="inline-flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-[0.18em] text-[#3568FD]">
                <span>(03)</span>
                <span className="h-px w-6 bg-[#3568FD]/40" />
                <span>Equipamentos em Destaque</span>
              </div>
              <h2 className="text-3xl sm:text-4xl font-black tracking-[-0.03em] text-[#160D33]">
                Catálogo Homologado para sua Empresa
              </h2>
              <p className="text-sm sm:text-base text-slate-600">
                Selecione uma categoria para conferir equipamentos Brother, Epson, Canon, Dell e Zebra disponíveis para locação e venda.
              </p>
            </div>

            <button
              type="button"
              onClick={() => onNavigate('produtos')}
              className="rotta-pill bg-[#160D33] hover:bg-[#3568FD] text-white px-5 py-3 text-xs sm:text-sm self-start md:self-auto cursor-pointer"
            >
              <span className="rotta-pill-dot bg-[#2CE3FD]" />
              <span>Ver Catálogo Completo</span>
              <ArrowRight size={15} />
            </button>
          </div>

          {/* Abas Rápidas (scroll horizontal limpo no mobile) */}
          <div className="flex flex-nowrap sm:flex-wrap gap-2 mb-8 overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0 pb-1">
            {(
              [
                { id: 'impressoras', label: 'Impressoras & Multifuncionais', icon: Printer },
                { id: 'scanners', label: 'Scanners Corporativos', icon: Package },
                { id: 'etiquetas', label: 'Rotuladores & Etiquetas', icon: Tag },
                { id: 'scanncut', label: 'ScanNCut (Corte)', icon: Scissors },
                { id: 'perifericos', label: 'Periféricos & Automação', icon: Cpu },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon
              const isActive = homeProductCategory === tab.id
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setHomeProductCategory(tab.id)}
                  className={`shrink-0 inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                    isActive
                      ? 'bg-[#160D33] text-white shadow-md'
                      : 'bg-slate-100/90 text-slate-700 hover:bg-slate-200/80'
                  }`}
                >
                  <Icon size={15} className={isActive ? 'text-[#2CE3FD]' : 'text-slate-500'} />
                  <span>{tab.label}</span>
                </button>
              )
            })}
          </div>

          {/* Cards dos Produtos */}
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {featuredProducts.map((prod, idx) => (
              <div
                key={prod.id}
                onClick={() => onSelectProduct(prod.id)}
                className={`group cursor-pointer flex flex-col justify-between rounded-3xl border border-slate-200/90 bg-[#FAFBFD] hover:bg-white p-4 shadow-2xs hover-parallax-card reveal-on-scroll reveal-delay-${(idx % 4) + 1}`}
              >
                <div className="relative h-48 w-full overflow-hidden rounded-2xl bg-white border border-slate-100 flex items-center justify-center p-4">
                  <img
                    src={prod.images && prod.images.length > 0 ? prod.images[0] : '/placeholder.svg'}
                    alt={prod.name}
                    loading="lazy"
                    onError={(e) => {
                      const target = e.target as HTMLImageElement
                      if (!target.src.includes('placeholder.svg')) {
                        target.src = '/placeholder.svg'
                      }
                    }}
                    className="max-h-full max-w-full h-auto w-auto object-contain transition-transform duration-500 group-hover:scale-108 select-none"
                  />
                  <span className="absolute top-2.5 left-2.5 rounded-full bg-[#160D33] px-2.5 py-0.5 text-[10px] font-black uppercase text-white">
                    {prod.brand}
                  </span>
                  {prod.images.length > 0 && (
                    <span className="absolute bottom-2.5 right-2.5 rounded-full bg-slate-900/75 px-2.5 py-0.5 text-[10px] font-bold text-white backdrop-blur-xs">
                      {prod.images.length} {prod.images.length === 1 ? 'foto' : 'fotos'}
                    </span>
                  )}
                </div>

                <div className="mt-4 flex-1 flex flex-col justify-between px-1">
                  <div>
                    <span className="text-[11px] font-semibold text-slate-400 block mb-1">
                      {prod.categoryLabel}
                    </span>
                    <h3 className="text-sm font-extrabold text-[#160D33] group-hover:text-[#3568FD] transition-colors line-clamp-2">
                      {prod.name}
                    </h3>
                    <p className="mt-1.5 text-xs text-slate-500 line-clamp-2 leading-relaxed">
                      {prod.description}
                    </p>
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-200/70 flex items-center justify-between text-xs font-bold text-[#3568FD]">
                    <span>Ver detalhes</span>
                    <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-blue-50 group-hover:bg-[#3568FD] group-hover:text-white transition-colors">
                      <ArrowUpRight size={14} />
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* =========================================
          5. (04) PROCESSO & TRANQUILIDADE TOTAL (BLOCO #25174E + ANÉIS ORBITAIS PÁG. 4 + FAIXA MOSAICO)
         ========================================= */}
      <section className="py-14 sm:py-20 px-2.5 sm:px-4 lg:px-5">
        <div className="mx-auto max-w-[1520px] rounded-[28px] sm:rounded-[36px] bg-[#25174E] text-white relative overflow-hidden shadow-2xl">
          <div className="pointer-events-none absolute inset-0 bg-rotta-grid opacity-35" />
          <BrandOrbitalRings className="pointer-events-none absolute -right-24 -top-24 w-[460px] h-[460px] sm:w-[600px] sm:h-[600px] opacity-85" />
          <div className="pointer-events-none absolute -top-24 left-1/4 h-80 w-80 rounded-full bg-[#3568FD]/25 blur-3xl" />

          <div className="relative z-10 px-5 sm:px-10 lg:px-14 pt-14 sm:pt-20 pb-12 sm:pb-16 space-y-12">
            {/* Cabeçalho */}
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 reveal-on-scroll">
              <div className="max-w-2xl space-y-3">
                <div className="inline-flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-[0.18em] text-[#2CE3FD]">
                  <span>(04)</span>
                  <span className="h-px w-6 bg-[#2CE3FD]/40" />
                  <span>Processo & Garantias</span>
                </div>
                <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-[-0.03em] leading-[1.08]">
                  Do diagnóstico ao suporte contínuo, sem burocracia.
                </h2>
              </div>

              <button
                type="button"
                onClick={() => onNavigate('area-cliente')}
                className="rotta-pill border border-white/20 bg-white/10 hover:bg-white/20 text-white px-5 py-3 text-xs sm:text-sm self-start lg:self-auto cursor-pointer"
              >
                <span className="rotta-pill-dot bg-[#2CE3FD]" />
                <span>Conhecer Portal do Cliente</span>
                <ArrowUpRight size={15} />
              </button>
            </div>

            {/* 4 Passos Conectados */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[
                {
                  step: '01',
                  icon: MapPin,
                  title: 'Suporte no Local',
                  text: 'Atendimento presencial rápido no endereço da sua empresa em Francisco Beltrão e região.',
                },
                {
                  step: '02',
                  icon: RefreshCw,
                  title: 'Máquina Reserva (Swap)',
                  text: 'Se algum equipamento precisar ir para laboratório, substituímos por uma máquina reserva.',
                },
                {
                  step: '03',
                  icon: Package,
                  title: 'Suprimentos Inclusos',
                  text: 'Toners originais, cilindros, peças e manutenção preventiva 100% inclusos no contrato.',
                },
                {
                  step: '04',
                  icon: CalendarCheck,
                  title: 'Preventivas & Telemetria',
                  text: 'Inspeções periódicas e acompanhamento inteligente de contadores e níveis de toner.',
                },
              ].map((item, idx) => {
                const Icon = item.icon
                return (
                  <div
                    key={item.step}
                    className={`group rounded-3xl border border-white/10 bg-white/[0.04] hover:bg-white/[0.08] hover:border-[#2CE3FD]/40 p-6 transition-all duration-300 hover:-translate-y-1.5 reveal-on-scroll reveal-delay-${(idx % 4) + 1}`}
                  >
                    <div className="flex items-center justify-between mb-5">
                      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#3568FD]/20 text-[#2CE3FD] border border-[#2CE3FD]/20 group-hover:scale-110 transition-transform">
                        <Icon size={22} />
                      </div>
                      <span className="font-mono text-xs font-black text-indigo-300/60">
                        /{item.step}
                      </span>
                    </div>
                    <h3 className="text-base font-extrabold text-white">{item.title}</h3>
                    <p className="mt-2 text-xs sm:text-sm leading-relaxed text-indigo-100/70">
                      {item.text}
                    </p>
                  </div>
                )
              })}
            </div>
          </div>

          {/* Faixa geométrica oficial na base do bloco (Págs. 18 & 26) */}
          <BrandPattern
            variant="strip-horizontal"
            tone="vivid"
            opacity={0.92}
            className="relative z-10 w-full h-5 sm:h-6"
          />
        </div>
      </section>

      {/* =========================================
          6. MARCAS PARCEIRAS HOMOLOGADAS (SHOWCASE ENRIQUECIDO) + (05) FAQ
         ========================================= */}
      <section className="py-10 sm:py-14 px-2.5 sm:px-4 lg:px-5 bg-[#EEF2F9]">
        <div className="relative mx-auto max-w-[1520px] rounded-[28px] sm:rounded-[34px] bg-white border border-[#25174E]/10 shadow-[0_16px_44px_-20px_rgba(37,23,78,0.14)] py-10 sm:py-12 overflow-hidden">
          <BrandPattern
            variant="corner"
            tone="light"
            opacity={0.55}
            className="absolute top-0 right-0 w-36 h-36 sm:w-44 sm:h-44"
          />

          <div className="relative z-10 container-shell text-center max-w-2xl mx-auto mb-6 space-y-2.5 reveal-on-scroll">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#3568FD]/20 bg-[#EEF4FF] px-3.5 py-1 font-mono text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.18em] text-[#3568FD]">
              <Award size={13} />
              <span>Parceiros & Fabricantes Homologados</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-black tracking-[-0.025em] text-[#25174E] [text-wrap:balance]">
              Tecnologia das marcas líderes mundiais no seu escritório
            </h2>
            <p className="text-xs sm:text-sm text-slate-500">
              Equipamentos originais com peças de reposição, garantia técnica e suporte especializado na região.
            </p>
          </div>

          <div className="relative z-10">
            <PartnerLogos />
          </div>
        </div>
      </section>

      <section className="py-16 sm:py-24 bg-[#F7F9FE] border-t border-[#3568FD]/15">
        <div className="container-shell">
          <div className="grid gap-10 lg:grid-cols-12 items-start">
            <div className="lg:col-span-4 space-y-3 reveal-on-scroll">
              <div className="inline-flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-[0.18em] text-[#3568FD]">
                <span>(05)</span>
                <span className="h-px w-6 bg-[#3568FD]/40" />
                <span>Dúvidas Frequentes</span>
              </div>
              <h2 className="text-3xl sm:text-4xl font-black tracking-[-0.03em] text-[#160D33] leading-tight">
                Tudo claro antes de começar.
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Ainda tem alguma dúvida sobre locação, franquia de páginas ou atendimento? Nossa equipe responde na hora pelo WhatsApp.
              </p>
            </div>

            <div className="lg:col-span-8 divide-y divide-slate-200 border-y border-slate-200 reveal-on-scroll">
              {HOME_FAQ_ITEMS.map((item, idx) => {
                const isOpen = openFaqIdx === idx
                return (
                  <div key={item.q} className="py-1">
                    <button
                      type="button"
                      onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                      aria-expanded={isOpen}
                      className="w-full py-5 flex items-center justify-between gap-4 text-left group cursor-pointer"
                    >
                      <span className="text-sm sm:text-base font-extrabold text-[#160D33] group-hover:text-[#3568FD] transition-colors">
                        {item.q}
                      </span>
                      <span
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition-all duration-300 ${
                          isOpen
                            ? 'bg-[#160D33] border-[#160D33] text-[#2CE3FD] rotate-45'
                            : 'bg-slate-50 border-slate-200 text-slate-500 group-hover:border-[#3568FD] group-hover:text-[#3568FD]'
                        }`}
                      >
                        <Plus size={16} />
                      </span>
                    </button>

                    <div className="rotta-accordion-content" data-open={isOpen}>
                      <div className="rotta-accordion-inner">
                        <p className="pb-5 pr-8 text-xs sm:text-sm leading-relaxed text-slate-600">
                          {item.a}
                        </p>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      </section>

      {/* =========================================
          7. BANNER CTA FINAL ARQUITETÔNICO (#25174E + CANTONEIRAS CIANO + SPOTLIGHT)
         ========================================= */}
      <section className="py-12 sm:py-16 px-2.5 sm:px-4 lg:px-5 bg-[#EEF2F9]">
        <div
          {...ctaSpotlight.handlers}
          className="relative mx-auto max-w-[1520px] rounded-[28px] sm:rounded-[36px] bg-gradient-to-br from-[#25174E] via-[#271C66] to-[#3568FD] text-white px-6 sm:px-12 py-14 sm:py-20 text-center overflow-hidden shadow-2xl"
        >
          <div className="pointer-events-none absolute inset-0 bg-rotta-grid opacity-40" />
          <BrandCornerBrackets color="#2CE3FD" className="opacity-35" />
          <div
            className="pointer-events-none absolute inset-0 transition-opacity duration-500 hidden lg:block"
            style={{
              opacity: ctaSpotlight.pos.active ? 1 : 0,
              background: `radial-gradient(480px circle at ${ctaSpotlight.pos.x}% ${ctaSpotlight.pos.y}%, rgba(44, 227, 253, 0.22), transparent 70%)`,
            }}
          />

          <div className="relative z-10 max-w-3xl mx-auto space-y-6 reveal-on-scroll">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-[#2CE3FD] backdrop-blur-sm">
              <Wrench size={13} />
              Atendimento Personalizado • Francisco Beltrão e Região
            </span>

            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-[-0.03em] leading-[1.08]">
              Pronto para modernizar a impressão e a TI da sua empresa?
            </h2>

            <p className="text-sm sm:text-lg text-indigo-100/80 leading-relaxed max-w-2xl mx-auto">
              Converse diretamente com a equipe técnica da Rotta Tecnologia e receba uma proposta clara, sem compromisso.
            </p>

            <div className="pt-2 flex flex-col sm:flex-row justify-center items-stretch sm:items-center gap-3.5">
              <a
                href={companyInfo.whatsappUrl}
                target="_blank"
                rel="noreferrer"
                className="rotta-pill bg-white text-[#120B2B] hover:bg-[#2CE3FD] px-7 py-4 text-sm sm:text-base shadow-xl"
              >
                <MessageCircle size={18} className="text-emerald-600" />
                <span>Falar no WhatsApp com a Rotta</span>
                <ArrowUpRight size={17} />
              </a>

              <button
                type="button"
                onClick={() => onNavigate('produtos')}
                className="rotta-pill border border-white/25 bg-white/10 hover:bg-white/20 text-white backdrop-blur-md px-6 py-4 text-sm sm:text-base cursor-pointer"
              >
                <Layers size={17} className="text-[#2CE3FD]" />
                <span>Ver Catálogo</span>
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
