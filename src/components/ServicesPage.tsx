import {
  ArrowUpRight,
  CheckCircle2,
  Headset,
  Layers,
  MessageCircle,
  PhoneCall,
  Printer,
  Sparkles,
  Store,
  Wrench,
} from 'lucide-react'
import { useSiteData } from '../context/SiteContext'
import { BrandPattern } from './BrandPattern'
import { useScrollReveal } from '../utils/useParallax'
import { useStickyCardStack } from '../utils/useMotionEffects'

interface ServicesPageProps {
  onNavigateToProducts: () => void
}

export function ServicesPage({ onNavigateToProducts }: ServicesPageProps) {
  const { companyInfo, rentalInclusions, services } = useSiteData()
  useScrollReveal()
  useStickyCardStack('.rotta-service-stack')

  const getServiceIcon = (iconName: string) => {
    switch (iconName) {
      case 'headset':
        return <Headset size={26} />
      case 'store':
        return <Store size={26} />
      case 'printer':
        return <Printer size={26} />
      case 'wrench':
      default:
        return <Wrench size={26} />
    }
  }

  return (
    <div className="min-h-screen bg-[#F5F7FB] text-slate-900">
      {/* ─── 1. Cabeçalho Editorial Limpo e Proporcional ─── */}
      <section className="relative overflow-hidden bg-white border-b border-slate-200/80 py-10 sm:py-12">
        <BrandPattern
          variant="corner"
          tone="light"
          opacity={0.32}
          className="hidden sm:block absolute top-0 right-0 w-36 h-36 lg:w-44 lg:h-44"
        />

        <div className="container-shell relative z-10">
          <div className="max-w-2xl space-y-4">
            <div className="hero-text-animate inline-flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#3568FD]">
              <Wrench size={13} />
              <span>Nossos Serviços Oficiais</span>
            </div>

            <h1 className="hero-text-animate-2 text-2xl sm:text-4xl lg:text-[42px] font-extrabold tracking-[-0.025em] leading-[1.12] text-[#25174E] [text-wrap:balance]">
              Soluções Completas de{' '}
              <span className="text-[#3568FD]">Tecnologia & Gestão</span>
            </h1>

            <p className="hero-text-animate-3 text-sm sm:text-base leading-relaxed text-slate-600">
              Suporte técnico contínuo, automação de frente de caixa, outsourcing de impressão com telemetria e assistência técnica especializada em laboratório próprio.
            </p>

            <div className="hero-text-animate-3 flex flex-wrap items-center gap-3 pt-1">
              <a
                href={companyInfo.whatsappUrl}
                target="_blank"
                rel="noreferrer"
                className="rotta-pill bg-[#25174E] text-white hover:bg-[#3568FD] px-5 py-2.5 text-xs sm:text-sm shadow-sm"
              >
                <span className="rotta-pill-dot bg-[#2CE3FD]" />
                <span>Solicitar Consultoria</span>
                <ArrowUpRight size={15} />
              </a>

              <button
                type="button"
                onClick={onNavigateToProducts}
                className="rotta-pill border border-slate-200 bg-white hover:border-[#3568FD] hover:text-[#3568FD] text-[#25174E] px-5 py-2.5 text-xs sm:text-sm cursor-pointer"
              >
                <Layers size={15} />
                <span>Ver Catálogo</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* ─── 2. (01) Os 4 Pilares de Serviços em Cartões 3D Empilháveis ─── */}
      <section className="py-12 sm:py-20">
        <div className="container-shell">
          <div className="max-w-2xl mb-10 sm:mb-14 space-y-2.5 reveal-on-scroll">
            <div className="inline-flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-[0.18em] text-[#3568FD]">
              <span>(01)</span>
              <span className="h-px w-6 bg-[#3568FD]/40" />
              <span>Pilares de Atuação</span>
            </div>
            <h2 className="text-3xl sm:text-4xl font-black tracking-[-0.03em] text-[#160D33]">
              Cada serviço desenhado para a rotina da sua empresa.
            </h2>
          </div>

          <div className="space-y-6 lg:space-y-10 pb-6">
            {services.map((srv, idx) => {
              const isDark = idx % 2 === 0
              const num = `0${idx + 1}`

              return (
                <article
                  key={srv.id}
                  style={{ zIndex: 10 + idx }}
                  className={`rotta-stack-card rotta-service-stack lg:sticky lg:top-24 rounded-[28px] sm:rounded-[32px] border p-6 sm:p-9 lg:p-11 shadow-[0_20px_50px_-20px_rgba(37,23,78,0.2)] overflow-hidden relative ${
                    isDark
                      ? 'bg-[#25174E] text-white border-white/10'
                      : 'bg-white text-[#25174E] border-slate-200/90'
                  }`}
                >
                  <BrandPattern
                    variant="corner"
                    tone={isDark ? 'subtle' : 'light'}
                    opacity={isDark ? 0.85 : 0.7}
                    className="absolute top-0 right-0 w-40 h-40 sm:w-52 sm:h-52"
                  />

                  <div className="relative z-10 grid gap-8 lg:grid-cols-12 items-start">
                    {/* Esquerda: Título + Descrição + CTAs */}
                    <div className="lg:col-span-6 space-y-5">
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div
                            className={`flex h-12 w-12 items-center justify-center rounded-2xl ${
                              isDark
                                ? 'bg-[#22ECFF]/15 text-[#22ECFF] border border-[#22ECFF]/25'
                                : 'bg-[#160D33] text-[#22ECFF]'
                            }`}
                          >
                            {getServiceIcon(srv.iconName)}
                          </div>
                          <div>
                            <span
                              className={`font-mono text-[11px] font-bold uppercase tracking-[0.16em] ${
                                isDark ? 'text-[#22ECFF]' : 'text-[#3568FD]'
                              }`}
                            >
                              {num} • {srv.subtitle}
                            </span>
                            <h3 className="text-2xl sm:text-3xl font-black tracking-tight leading-tight">
                              {srv.title}
                            </h3>
                          </div>
                        </div>
                      </div>

                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-bold ${
                          isDark
                            ? 'bg-white/10 text-[#22ECFF] border border-white/15'
                            : 'bg-blue-50 text-[#3568FD] border border-blue-100'
                        }`}
                      >
                        <Sparkles size={12} />
                        {srv.highlight}
                      </span>

                      <p
                        className={`text-sm sm:text-base leading-relaxed ${
                          isDark ? 'text-indigo-100/80' : 'text-slate-600'
                        }`}
                      >
                        {srv.description}
                      </p>

                      <div className="flex flex-wrap items-center gap-3 pt-2">
                        <a
                          href={`https://api.whatsapp.com/send?phone=${companyInfo.whatsappRaw}&text=Ol%C3%A1!%20Gostaria%20de%20solicitar%20um%20or%C3%A7amento%20para%20o%20servi%C3%A7o%20de%20*${encodeURIComponent(srv.title)}*.`}
                          target="_blank"
                          rel="noreferrer"
                          className={`rotta-pill px-5 py-3 text-xs sm:text-sm ${
                            isDark
                              ? 'bg-white text-[#120B2B] hover:bg-[#22ECFF]'
                              : 'bg-[#160D33] text-white hover:bg-[#3568FD]'
                          }`}
                        >
                          <MessageCircle size={15} className={isDark ? 'text-emerald-600' : 'text-[#22ECFF]'} />
                          <span>Cotar {srv.title}</span>
                          <ArrowUpRight size={15} />
                        </a>

                        <a
                          href="tel:5546988037656"
                          className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2.5 text-xs font-bold border transition-colors ${
                            isDark
                              ? 'border-white/20 text-indigo-100 hover:bg-white/10'
                              : 'border-slate-200 text-slate-700 hover:border-[#3568FD] hover:text-[#3568FD]'
                          }`}
                        >
                          <PhoneCall size={13} />
                          <span>(46) 9 8803-7656</span>
                        </a>
                      </div>
                    </div>

                    {/* Direita: Checklist detalhado */}
                    <div className="lg:col-span-6">
                      <div
                        className={`rounded-3xl border p-6 space-y-3.5 ${
                          isDark
                            ? 'bg-white/[0.06] border-white/15 backdrop-blur-md'
                            : 'bg-[#F6F8FC] border-slate-200/80'
                        }`}
                      >
                        <h4
                          className={`font-mono text-[11px] font-bold uppercase tracking-[0.16em] ${
                            isDark ? 'text-[#22ECFF]' : 'text-[#3568FD]'
                          }`}
                        >
                          O que está incluído
                        </h4>
                        <ul className="space-y-3">
                          {srv.details.map((item) => (
                            <li
                              key={item}
                              className={`flex items-start gap-2.5 text-xs sm:text-sm leading-relaxed ${
                                isDark ? 'text-indigo-50/90' : 'text-slate-700'
                              }`}
                            >
                              <CheckCircle2
                                size={17}
                                className={`shrink-0 mt-0.5 ${isDark ? 'text-[#22ECFF]' : 'text-[#3568FD]'}`}
                              />
                              <span>{item}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </div>
                </article>
              )
            })}
          </div>
        </div>
      </section>

      {/* ─── 3. (02) O Que Está Incluso na Locação (Limpo e Elegante) ─── */}
      <section className="py-6">
        <div className="container-shell">
          <div className="rounded-[28px] border border-slate-200/90 bg-white px-6 sm:px-10 lg:px-12 py-12 sm:py-16 shadow-sm">
            <div className="max-w-2xl mx-auto text-center mb-12 space-y-2.5 reveal-on-scroll">
              <span className="font-mono text-xs font-bold uppercase tracking-[0.18em] text-[#3568FD]">
                (02) Benefícios do Outsourcing
              </span>
              <h2 className="text-3xl sm:text-4xl font-black tracking-[-0.03em] text-[#25174E]">
                O que está incluso na Locação?
              </h2>
              <p className="text-sm sm:text-base text-slate-600">
                Equipamentos modernos e suporte contínuo sem imobilizar capital da sua empresa.
              </p>
            </div>

            <div className="grid gap-4 sm:gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {rentalInclusions.map((inc, idx) => (
                <div
                  key={inc.title}
                  className={`rounded-3xl border border-slate-200/80 bg-[#F8FAFE] hover:bg-white hover:border-[#3568FD]/35 hover:shadow-md p-6 space-y-3 transition-all duration-300 hover:-translate-y-1 reveal-on-scroll reveal-delay-${(idx % 4) + 1}`}
                >
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#EEF4FF] text-[#3568FD]">
                    <CheckCircle2 size={20} />
                  </div>
                  <h3 className="text-base font-extrabold text-[#25174E]">{inc.title}</h3>
                  <p className="text-xs sm:text-sm leading-relaxed text-slate-600">
                    {inc.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ─── 4. (03) Diferenciais + CTA Catálogo ─── */}
      <section className="py-16 sm:py-20">
        <div className="container-shell space-y-10">
          <div className="text-center max-w-xl mx-auto space-y-2 reveal-on-scroll">
            <span className="font-mono text-xs font-bold uppercase tracking-[0.18em] text-[#3568FD]">
              (03) Nossos Diferenciais
            </span>
            <h2 className="text-3xl sm:text-4xl font-black tracking-[-0.03em] text-[#160D33]">
              Agilidade para quem não pode parar.
            </h2>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[
              'Interatividade full time (suporte ágil)',
              'Instalação e configuração rápida',
              'Assistência on-site (atendimento no local)',
              'Últimos lançamentos do mercado',
              'Soluções customizadas para seu negócio',
              'Contratos transparentes e sem burocracia',
            ].map((diff, idx) => (
              <div
                key={diff}
                className={`rounded-2xl border border-slate-200/90 bg-white p-5 text-sm font-bold text-[#160D33] flex items-center gap-3 shadow-2xs hover:-translate-y-0.5 hover:border-[#3568FD]/40 transition-all reveal-on-scroll reveal-delay-${(idx % 4) + 1}`}
              >
                <span className="flex h-2.5 w-2.5 rounded-full bg-[#22ECFF] ring-4 ring-[#22ECFF]/20 shrink-0" />
                <span>{diff}</span>
              </div>
            ))}
          </div>

          <div className="pt-4 text-center reveal-on-scroll">
            <button
              type="button"
              onClick={onNavigateToProducts}
              className="rotta-pill bg-[#160D33] hover:bg-[#3568FD] px-8 py-4 text-sm sm:text-base text-white shadow-lg cursor-pointer"
            >
              <span className="rotta-pill-dot bg-[#22ECFF]" />
              <Layers size={18} />
              <span>Conferir Equipamentos no Catálogo</span>
              <ArrowUpRight size={17} />
            </button>
          </div>
        </div>
      </section>
    </div>
  )
}
