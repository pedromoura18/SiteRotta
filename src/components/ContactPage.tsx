import { useState } from 'react'
import {
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Mail,
  MapPin,
  MessageCircle,
  PhoneCall,
  Send,
  User,
} from 'lucide-react'
import { FacebookIcon, InstagramIcon, LinkedinIcon } from './SocialIcons'
import { BrandPattern } from './BrandPattern'
import { useSiteData } from '../context/SiteContext'
import { useScrollReveal } from '../utils/useParallax'
import { useMouseSpotlight } from '../utils/useMotionEffects'
import type { NavPage } from './Header'

interface ContactPageProps {
  onNavigate?: (page: NavPage) => void
}

export function ContactPage({ onNavigate }: ContactPageProps) {
  const { companyInfo } = useSiteData()
  useScrollReveal()
  const heroSpotlight = useMouseSpotlight()

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    subject: '',
    message: '',
  })
  const [submitted, setSubmitted] = useState(false)

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()

    const text = encodeURIComponent(
      `*Contato via Site Rotta Tecnologia*\n\n` +
        `*Nome:* ${formData.name}\n` +
        `*Email:* ${formData.email}\n` +
        `*Telefone:* ${formData.phone}\n` +
        `*Assunto:* ${formData.subject}\n` +
        `*Mensagem:* ${formData.message}`
    )
    window.open(`https://api.whatsapp.com/send?phone=${companyInfo.whatsappRaw}&text=${text}`, '_blank')

    setSubmitted(true)
  }

  return (
    <div className="min-h-screen bg-[#EEF2F9] text-slate-900 pb-16">
      {/* ─── 1. Hero Editorial Arredondado ─── */}
      <section className="p-2.5 sm:p-4 lg:p-5">
        <div
          {...heroSpotlight.handlers}
          className="relative mx-auto max-w-[1520px] rounded-[24px] sm:rounded-[32px] overflow-hidden bg-[#25174E] text-white px-6 sm:px-10 lg:px-14 py-14 sm:py-18 shadow-2xl"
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

          <div className="relative z-10 max-w-3xl space-y-5">
            <div className="hero-text-animate inline-flex items-center gap-2 rounded-full border border-[#22ECFF]/35 bg-[#22ECFF]/10 px-4 py-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#22ECFF]">
              <PhoneCall size={13} />
              <span>Canais de Atendimento</span>
            </div>

            <h1 className="hero-text-animate-2 text-3xl sm:text-5xl font-black tracking-[-0.03em] leading-[1.06] [text-wrap:balance]">
              Fale com a{' '}
              <span className="bg-gradient-to-r from-[#2CE3FD] via-[#7CC4FF] to-white bg-clip-text text-transparent">
                Rotta Tecnologia
              </span>
            </h1>

            <p className="hero-text-animate-3 text-sm sm:text-base lg:text-lg leading-relaxed text-indigo-100/80 max-w-2xl">
              Estamos prontos para atender sua empresa com rapidez e eficiência. Chame pelo WhatsApp, envie sua mensagem ou visite nossa sede em Francisco Beltrão - PR.
            </p>
          </div>
        </div>
      </section>

      {/* ─── 2. Cartões de Contato + Formulário + Mapa ─── */}
      <section className="pt-8 sm:pt-12">
        <div className="container-shell">
          <div className="grid gap-8 lg:grid-cols-12 items-start">
            {/* Coluna Esquerda */}
            <div className="lg:col-span-5 space-y-5">
              {/* WhatsApp e Telefone */}
              <div className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-2xs hover-parallax-card reveal-on-scroll space-y-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
                    <MessageCircle size={22} />
                  </div>
                  <div>
                    <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Atendimento Direto
                    </span>
                    <h2 className="text-lg font-extrabold text-[#160D33]">Telefone & WhatsApp</h2>
                  </div>
                </div>

                <div className="space-y-2.5 pt-2 border-t border-slate-100">
                  <a
                    href={companyInfo.whatsappUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center justify-between rounded-2xl bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-800 transition-colors hover:bg-emerald-100"
                  >
                    <span>(46) 9 8803-7656</span>
                    <span className="inline-flex items-center gap-1 text-[11px] uppercase bg-emerald-600 text-white px-2.5 py-0.5 rounded-full font-black">
                      WhatsApp <ArrowUpRight size={12} />
                    </span>
                  </a>

                  <a
                    href="tel:5546988037656"
                    className="flex items-center gap-2 px-2 text-xs font-semibold text-slate-500 hover:text-[#160D33]"
                  >
                    <PhoneCall size={14} className="text-slate-400" />
                    <span>Ligação telefônica direta para consultoria</span>
                  </a>
                </div>
              </div>

              {/* E-mails */}
              <div className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-2xs hover-parallax-card reveal-on-scroll reveal-delay-1 space-y-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-[#3568FD]">
                    <Mail size={22} />
                  </div>
                  <div>
                    <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Comunicação Formal
                    </span>
                    <h2 className="text-lg font-extrabold text-[#160D33]">E-mails Oficiais</h2>
                  </div>
                </div>

                <div className="space-y-2 pt-2 border-t border-slate-100 text-sm">
                  <a
                    href="mailto:atendimento@rottatecnologia.com.br"
                    className="block font-semibold text-slate-700 hover:text-[#3568FD] break-all"
                  >
                    atendimento@rottatecnologia.com.br
                  </a>
                  <a
                    href="mailto:douglas@rottatecnologia.com.br"
                    className="block font-semibold text-slate-700 hover:text-[#3568FD] break-all"
                  >
                    douglas@rottatecnologia.com.br
                  </a>
                </div>
              </div>

              {/* Endereço e Horários */}
              <div className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-2xs hover-parallax-card reveal-on-scroll reveal-delay-2 space-y-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#160D33] text-[#22ECFF]">
                    <MapPin size={22} />
                  </div>
                  <div>
                    <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Sede Própria
                    </span>
                    <h2 className="text-lg font-extrabold text-[#160D33]">Localização & Horário</h2>
                  </div>
                </div>

                <div className="space-y-3 pt-2 border-t border-slate-100 text-xs text-slate-600 leading-relaxed">
                  <div>
                    <strong className="block text-[#160D33] text-sm">Rotta Tecnologia</strong>
                    <span>{companyInfo.fullAddress}</span>
                  </div>

                  <div className="flex items-center gap-2 pt-1 text-slate-700">
                    <Clock size={15} className="text-[#3568FD] shrink-0" />
                    <span>{companyInfo.businessHours}</span>
                  </div>
                </div>
              </div>

              {/* Redes & Portal */}
              <div className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-2xs reveal-on-scroll reveal-delay-3 space-y-4">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Acesso & Redes
                  </span>
                  <span className="text-xs font-bold text-[#3568FD]">Siga-nos</span>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <a
                    href={companyInfo.instagram}
                    target="_blank"
                    rel="noreferrer"
                    className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600 hover:bg-pink-50 hover:text-pink-600 transition-colors"
                    aria-label="Instagram da Rotta"
                  >
                    <InstagramIcon className="h-5 w-5" />
                  </a>

                  <a
                    href={companyInfo.facebook}
                    target="_blank"
                    rel="noreferrer"
                    className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600 hover:bg-blue-50 hover:text-blue-600 transition-colors"
                    aria-label="Facebook da Rotta"
                  >
                    <FacebookIcon className="h-5 w-5" />
                  </a>

                  <a
                    href={companyInfo.linkedin}
                    target="_blank"
                    rel="noreferrer"
                    className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600 hover:bg-sky-50 hover:text-sky-700 transition-colors"
                    aria-label="LinkedIn da Rotta"
                  >
                    <LinkedinIcon className="h-5 w-5" />
                  </a>

                  <button
                    type="button"
                    onClick={() =>
                      onNavigate
                        ? onNavigate('area-cliente')
                        : (window.location.hash = '#/area-cliente')
                    }
                    className="ml-auto inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-[#160D33] hover:bg-[#3568FD] px-4 py-2 text-xs font-bold text-white transition-colors cursor-pointer"
                  >
                    <User size={13} className="text-[#22ECFF]" />
                    <span>Portal do Cliente</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Coluna Direita: Formulário & Mapa */}
            <div className="lg:col-span-7 space-y-6">
              <div className="rounded-[28px] border border-slate-200/90 bg-white p-7 sm:p-10 shadow-sm reveal-on-scroll">
                <div className="mb-6">
                  <span className="font-mono text-xs font-bold uppercase tracking-[0.18em] text-[#3568FD]">
                    (01) Formulário de Contato
                  </span>
                  <h2 className="mt-1.5 text-2xl sm:text-3xl font-black tracking-tight text-[#160D33]">
                    Envie sua Mensagem
                  </h2>
                  <p className="mt-1 text-xs sm:text-sm text-slate-500">
                    Preencha os campos abaixo para receber um contato rápido da nossa equipe técnica.
                  </p>
                </div>

                {submitted ? (
                  <div className="rounded-3xl border border-emerald-200 bg-emerald-50 p-7 text-center space-y-3">
                    <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-600">
                      <CheckCircle2 size={28} />
                    </div>
                    <h3 className="text-lg font-extrabold text-emerald-900">Mensagem Encaminhada!</h3>
                    <p className="text-xs sm:text-sm text-emerald-700 max-w-md mx-auto">
                      Seus dados foram enviados diretamente para o WhatsApp do nosso atendimento. Retornaremos o mais breve possível!
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setSubmitted(false)
                        setFormData({ name: '', email: '', phone: '', subject: '', message: '' })
                      }}
                      className="rotta-pill bg-white border border-emerald-300 px-5 py-2.5 text-xs text-emerald-800 hover:bg-emerald-100 cursor-pointer"
                    >
                      Enviar outra mensagem
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1.5">
                          Seu Nome *
                        </label>
                        <input
                          type="text"
                          required
                          placeholder="Ex: Carlos Silva"
                          value={formData.name}
                          onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                          className="w-full rounded-2xl border border-slate-200 bg-slate-50/60 px-4 py-3 text-sm text-slate-800 placeholder-slate-400 focus:border-[#3568FD] focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-100"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1.5">
                          Seu E-mail *
                        </label>
                        <input
                          type="email"
                          required
                          placeholder="carlos@empresa.com.br"
                          value={formData.email}
                          onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                          className="w-full rounded-2xl border border-slate-200 bg-slate-50/60 px-4 py-3 text-sm text-slate-800 placeholder-slate-400 focus:border-[#3568FD] focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-100"
                        />
                      </div>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1.5">
                          Celular / WhatsApp *
                        </label>
                        <input
                          type="tel"
                          required
                          placeholder="(46) 99999-9999"
                          value={formData.phone}
                          onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                          className="w-full rounded-2xl border border-slate-200 bg-slate-50/60 px-4 py-3 text-sm text-slate-800 placeholder-slate-400 focus:border-[#3568FD] focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-100"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1.5">
                          Assunto
                        </label>
                        <input
                          type="text"
                          placeholder="Ex: Cotação de Outsourcing"
                          value={formData.subject}
                          onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                          className="w-full rounded-2xl border border-slate-200 bg-slate-50/60 px-4 py-3 text-sm text-slate-800 placeholder-slate-400 focus:border-[#3568FD] focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-100"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5">
                        Escreva sua Mensagem *
                      </label>
                      <textarea
                        required
                        rows={4}
                        placeholder="Descreva a demanda da sua empresa ou os equipamentos que precisa..."
                        value={formData.message}
                        onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                        className="w-full rounded-2xl border border-slate-200 bg-slate-50/60 px-4 py-3 text-sm text-slate-800 placeholder-slate-400 focus:border-[#3568FD] focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-100"
                      />
                    </div>

                    <button
                      type="submit"
                      className="rotta-pill w-full sm:w-auto bg-[#160D33] hover:bg-[#3568FD] px-8 py-3.5 text-sm text-white shadow-md cursor-pointer"
                    >
                      <span className="rotta-pill-dot bg-[#22ECFF]" />
                      <Send size={15} />
                      <span>Enviar Mensagem Agora</span>
                    </button>
                  </form>
                )}
              </div>

              {/* Mapa */}
              <div className="overflow-hidden rounded-[28px] border border-slate-200/90 bg-white shadow-sm reveal-on-scroll reveal-delay-1">
                <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <MapPin size={17} className="text-[#3568FD]" />
                    <span className="text-xs font-extrabold text-[#160D33]">
                      Francisco Beltrão - PR
                    </span>
                  </div>
                  <a
                    href={companyInfo.mapsUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#3568FD] hover:underline"
                  >
                    <span>Abrir no Google Maps</span>
                    <ArrowUpRight size={13} />
                  </a>
                </div>
                <iframe
                  title="Localização Rotta Tecnologia"
                  src={companyInfo.mapsEmbedUrl}
                  width="100%"
                  height="320"
                  style={{ border: 0 }}
                  allowFullScreen={false}
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                />
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
