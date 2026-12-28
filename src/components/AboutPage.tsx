import {
  ArrowUpRight,
  Building2,
  CheckCircle2,
  Compass,
  Eye,
  HeartHandshake,
  Lightbulb,
  MapPin,
  MessageCircle,
  Shield,
  Sparkles,
} from 'lucide-react'
import { useSiteData } from '../context/SiteContext'
import { BrandCornerBrackets, BrandOrbitalRings, BrandPattern } from './BrandPattern'
import { useScrollReveal } from '../utils/useParallax'
import { useAnimatedMetric, useMouseSpotlight } from '../utils/useMotionEffects'

function AnimatedAboutMetric({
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
      className={`rounded-3xl border border-white/10 bg-white/[0.05] hover:bg-white/[0.09] hover:border-[#22ECFF]/40 p-6 text-center transition-all duration-300 hover:-translate-y-1 reveal-on-scroll ${delayClass}`}
    >
      <span className="block text-3xl sm:text-4xl font-black text-[#22ECFF] tabular-nums">
        {display}
      </span>
      <p className="mt-2 text-xs sm:text-sm font-semibold text-indigo-100/80">{label}</p>
    </div>
  )
}

export function AboutPage() {
  const { aboutData, companyInfo, metrics } = useSiteData()
  useScrollReveal()
  const heroSpotlight = useMouseSpotlight()
  const ctaSpotlight = useMouseSpotlight()

  return (
    <div className="min-h-screen bg-[#EEF2F9] text-slate-900">
      {/* ─── 1. Hero Editorial Arredondado ─── */}
      <section className="p-2.5 sm:p-4 lg:p-5">
        <div
          {...heroSpotlight.handlers}
          className="relative mx-auto max-w-[1520px] rounded-[24px] sm:rounded-[32px] overflow-hidden bg-[#25174E] text-white px-6 sm:px-10 lg:px-14 py-14 sm:py-20 shadow-2xl"
        >
          <div className="pointer-events-none absolute inset-0 bg-rotta-grid opacity-40" />
          <BrandPattern
            variant="corner"
            tone="subtle"
            opacity={0.95}
            className="absolute top-0 right-0 w-44 h-44 sm:w-64 sm:h-64"
          />
          <BrandOrbitalRings className="pointer-events-none absolute -right-28 -bottom-28 w-[420px] h-[420px] opacity-65" />
          <div
            className="pointer-events-none absolute inset-0 transition-opacity duration-500 hidden lg:block"
            style={{
              opacity: heroSpotlight.pos.active ? 1 : 0,
              background: `radial-gradient(520px circle at ${heroSpotlight.pos.x}% ${heroSpotlight.pos.y}%, rgba(34, 236, 255, 0.16), transparent 70%)`,
            }}
          />

          <div className="relative z-10 max-w-3xl space-y-5">
            <div className="hero-text-animate inline-flex items-center gap-2 rounded-full border border-[#22ECFF]/35 bg-[#22ECFF]/10 px-4 py-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#22ECFF]">
              <Building2 size={13} />
              <span>Institucional • Desde 2016</span>
            </div>

            <h1 className="hero-text-animate-2 text-3xl sm:text-5xl lg:text-[56px] font-black tracking-[-0.03em] leading-[1.06] [text-wrap:balance]">
              Sobre a{' '}
              <span className="bg-gradient-to-r from-[#2CE3FD] via-[#7CC4FF] to-white bg-clip-text text-transparent">
                Rotta Tecnologia
              </span>
            </h1>

            <p className="hero-text-animate-3 text-sm sm:text-base lg:text-lg leading-relaxed text-indigo-100/80 max-w-2xl">
              Desde 2016 apoiando empresas no Sudoeste do Paraná com soluções sob medida em outsourcing de impressão, automação comercial e infraestrutura de TI.
            </p>

            <div className="hero-text-animate-3 flex flex-wrap gap-2.5 pt-2">
              {['Fundada em 2016', 'Sede Própria em Francisco Beltrão - PR', 'Laboratório Técnico Próprio'].map(
                (chip) => (
                  <span
                    key={chip}
                    className="rounded-full border border-white/15 bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-indigo-100 backdrop-blur-xs"
                  >
                    {chip}
                  </span>
                )
              )}
            </div>
          </div>
        </div>
      </section>

      {/* ─── 2. (01) História + Missão, Visão e Valores ─── */}
      <section className="py-12 sm:py-20">
        <div className="container-shell">
          <div className="grid gap-8 lg:grid-cols-12 items-start">
            {/* História */}
            <div className="lg:col-span-7 rounded-[28px] border border-slate-200/90 bg-white p-7 sm:p-10 shadow-sm space-y-6 reveal-on-scroll">
              <div className="inline-flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-[0.18em] text-[#3568FD]">
                <span>(01)</span>
                <span className="h-px w-6 bg-[#3568FD]/40" />
                <span>Nossa História</span>
              </div>

              <h2 className="text-2xl sm:text-3xl font-black tracking-[-0.025em] text-[#160D33] flex items-center gap-2.5">
                <Sparkles size={22} className="text-[#3568FD] shrink-0" />
                <span>Compromisso técnico desde o primeiro dia</span>
              </h2>

              <p className="text-sm sm:text-base leading-relaxed text-slate-700">
                A <strong>Rotta Tecnologia</strong> foi fundada em 2016, com foco voltado para o ramo de locação de equipamentos de impressão e TI, onde possuímos uma gama completa de hardwares e serviços alinhados para apoiar o cliente em seus negócios.
              </p>

              <p className="text-sm sm:text-base leading-relaxed text-slate-700">
                Cada negócio tem suas particularidades e para isso fazemos uma análise técnica profunda onde mensuramos seu projeto — seja ele de impressão corporativa, cópia, digitalização ou automação do ponto de venda — garantindo equipamentos adequados para a sua necessidade diária de forma simples e única.
              </p>

              <div className="pt-4 border-t border-slate-100 grid grid-cols-2 gap-4">
                <div className="p-5 rounded-2xl bg-[#F4F6FA] border border-slate-200/70">
                  <span className="text-2xl sm:text-3xl font-black text-[#3568FD]">2016</span>
                  <p className="text-xs font-bold text-slate-600 mt-1">Ano de Fundação</p>
                </div>
                <div className="p-5 rounded-2xl bg-[#F4F6FA] border border-slate-200/70">
                  <span className="text-xl sm:text-2xl font-black text-[#160D33]">Francisco Beltrão</span>
                  <p className="text-xs font-bold text-slate-600 mt-1">Sede Própria no PR</p>
                </div>
              </div>
            </div>

            {/* Missão, Visão, Valores */}
            <div className="lg:col-span-5 space-y-5">
              <div className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-2xs hover-parallax-card reveal-on-scroll reveal-delay-1 space-y-2.5">
                <div className="flex items-center gap-3 text-[#3568FD]">
                  <div className="p-2.5 rounded-2xl bg-blue-50">
                    <Compass size={22} />
                  </div>
                  <h3 className="text-lg font-extrabold text-[#160D33]">Missão</h3>
                </div>
                <p className="text-sm text-slate-600 leading-relaxed">{aboutData.mission}</p>
              </div>

              <div className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-2xs hover-parallax-card reveal-on-scroll reveal-delay-2 space-y-2.5">
                <div className="flex items-center gap-3 text-[#3568FD]">
                  <div className="p-2.5 rounded-2xl bg-blue-50">
                    <Eye size={22} />
                  </div>
                  <h3 className="text-lg font-extrabold text-[#160D33]">Visão</h3>
                </div>
                <p className="text-sm text-slate-600 leading-relaxed">{aboutData.vision}</p>
              </div>

              <div className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-2xs hover-parallax-card reveal-on-scroll reveal-delay-3 space-y-3">
                <div className="flex items-center gap-3 text-[#3568FD]">
                  <div className="p-2.5 rounded-2xl bg-blue-50">
                    <HeartHandshake size={22} />
                  </div>
                  <h3 className="text-lg font-extrabold text-[#160D33]">Valores</h3>
                </div>
                <ul className="space-y-2">
                  {aboutData.values.map((val) => (
                    <li key={val} className="flex items-center gap-2.5 text-xs sm:text-sm font-medium text-slate-700">
                      <CheckCircle2 size={16} className="text-[#3568FD] shrink-0" />
                      <span>{val}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ─── 3. (02) Trajetória em Números Animados (Bloco Cobalto/Marinho Oficial) ─── */}
      <section className="px-2.5 sm:px-4 lg:px-5 py-4">
        <div className="mx-auto max-w-[1520px] rounded-[28px] sm:rounded-[36px] bg-[#25174E] text-white relative overflow-hidden shadow-2xl">
          <div className="pointer-events-none absolute inset-0 bg-rotta-grid opacity-35" />
          <BrandOrbitalRings className="pointer-events-none absolute -left-24 -top-24 w-[440px] h-[440px] opacity-70" />
          <div className="relative z-10 px-6 sm:px-10 lg:px-14 py-14 sm:py-16">
            <div className="text-center max-w-xl mx-auto mb-10 space-y-2 reveal-on-scroll">
              <span className="font-mono text-xs font-bold uppercase tracking-[0.18em] text-[#22ECFF]">
                (02) Resultados Sólidos
              </span>
              <h2 className="text-2xl sm:text-3xl lg:text-4xl font-black tracking-[-0.03em]">
                Nossa Trajetória em Números
              </h2>
            </div>

            <div className="grid grid-cols-2 gap-4 sm:gap-5 md:grid-cols-4">
              {metrics.map((m, idx) => (
                <AnimatedAboutMetric
                  key={m.label}
                  value={m.value}
                  label={m.label}
                  delayClass={`reveal-delay-${(idx % 4) + 1}`}
                />
              ))}
            </div>
          </div>
          <BrandPattern variant="strip-horizontal" tone="vivid" opacity={0.9} className="w-full h-5" />
        </div>
      </section>

      {/* ─── 4. (03) Por que Confiar na Rotta ─── */}
      <section className="py-16 sm:py-24">
        <div className="container-shell space-y-10">
          <div className="text-center max-w-2xl mx-auto space-y-2 reveal-on-scroll">
            <span className="font-mono text-xs font-bold uppercase tracking-[0.18em] text-[#3568FD]">
              (03) Nossos Pilares
            </span>
            <h2 className="text-3xl sm:text-4xl font-black tracking-[-0.03em] text-[#160D33]">
              Por que Confiar na Rotta Tecnologia?
            </h2>
            <p className="text-sm sm:text-base text-slate-600">
              Pilares que garantem a continuidade e a tranquilidade da sua operação diária.
            </p>
          </div>

          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[
              {
                icon: MapPin,
                title: 'Presença Regional Próxima',
                desc: 'Técnicos próprios com base em Francisco Beltrão atendendo presencialmente toda a região sem intermediários ou longas esperas.',
              },
              {
                icon: Shield,
                title: 'Máquina Reserva Swap',
                desc: 'Se uma impressora ou computador apresentar falha, realizamos a substituição ágil para evitar paradas na sua empresa.',
              },
              {
                icon: Lightbulb,
                title: 'Soluções Sob Medida',
                desc: 'Dimensionamos a quantidade exata de equipamentos para sua demanda, gerando economia real e sem desperdícios.',
              },
            ].map((item, idx) => {
              const Icon = item.icon
              return (
                <div
                  key={item.title}
                  className={`rounded-3xl border border-slate-200/90 bg-white p-7 shadow-2xs hover-parallax-card space-y-3.5 reveal-on-scroll reveal-delay-${idx + 1}`}
                >
                  <div className="h-12 w-12 rounded-2xl bg-[#160D33] text-[#22ECFF] flex items-center justify-center shadow-sm">
                    <Icon size={22} />
                  </div>
                  <h3 className="text-lg font-extrabold text-[#160D33]">{item.title}</h3>
                  <p className="text-xs sm:text-sm leading-relaxed text-slate-600">{item.desc}</p>
                </div>
              )
            })}
          </div>
        </div>
      </section>

      {/* ─── 5. CTA Final com Spotlight ─── */}
      <section className="px-2.5 sm:px-4 lg:px-5 pb-14">
        <div
          {...ctaSpotlight.handlers}
          className="relative mx-auto max-w-[1520px] rounded-[28px] sm:rounded-[36px] bg-gradient-to-br from-[#25174E] via-[#281E68] to-[#3568FD] p-8 sm:p-14 text-white text-center overflow-hidden shadow-2xl"
        >
          <div className="pointer-events-none absolute inset-0 bg-rotta-grid opacity-40" />
          <BrandCornerBrackets color="#2CE3FD" className="opacity-35" />
          <div
            className="pointer-events-none absolute inset-0 transition-opacity duration-500 hidden lg:block"
            style={{
              opacity: ctaSpotlight.pos.active ? 1 : 0,
              background: `radial-gradient(460px circle at ${ctaSpotlight.pos.x}% ${ctaSpotlight.pos.y}%, rgba(34, 236, 255, 0.2), transparent 70%)`,
            }}
          />
          <div className="relative z-10 max-w-2xl mx-auto space-y-5 reveal-on-scroll">
            <h2 className="text-2xl sm:text-4xl font-black tracking-[-0.03em]">
              Vamos conversar sobre a infraestrutura da sua empresa?
            </h2>
            <p className="text-sm sm:text-base text-indigo-100/80">
              Agende uma conversa técnica sem custo com Douglas Rotta e conheça as melhores opções em locação e tecnologia.
            </p>
            <div className="pt-2">
              <a
                href={companyInfo.whatsappUrl}
                target="_blank"
                rel="noreferrer"
                className="rotta-pill bg-white text-[#120B2B] hover:bg-[#22ECFF] px-7 py-4 text-sm sm:text-base shadow-xl"
              >
                <MessageCircle size={18} className="text-emerald-600" />
                <span>Falar no WhatsApp com o Douglas</span>
                <ArrowUpRight size={17} />
              </a>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
