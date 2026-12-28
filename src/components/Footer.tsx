import {
  ArrowUp,
  Clock,
  Mail,
  MapPin,
  MessageCircle,
  PhoneCall,
  User,
} from 'lucide-react'
import { BrandMark } from './BrandMark'
import { BrandPattern } from './BrandPattern'
import { FacebookIcon, InstagramIcon, LinkedinIcon } from './SocialIcons'
import { useSiteData } from '../context/SiteContext'
import type { NavPage } from './Header'

interface FooterProps {
  onNavigate: (page: NavPage) => void
}

export function Footer({ onNavigate }: FooterProps) {
  const { companyInfo } = useSiteData()
  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <footer className="relative bg-[#25174E] text-indigo-100/80 border-t border-white/10 overflow-hidden">
      {/* Faixa geométrica oficial da identidade visual no topo do rodapé */}
      <BrandPattern variant="strip-horizontal" tone="vivid" opacity={0.95} className="w-full h-3.5 sm:h-4" />

      <div className="container-shell py-14 sm:py-16">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-12">
          {/* Coluna 1: Logo Oficial Rotta sobre fundo escuro (fiel ao manual de marca) */}
          <div className="lg:col-span-4 space-y-5">
            <button
              type="button"
              onClick={() => {
                onNavigate('home')
                scrollToTop()
              }}
              className="text-left focus:outline-none cursor-pointer transition-transform hover:scale-[1.02]"
              aria-label="Voltar para a página inicial"
            >
              <BrandMark className="h-11 w-auto" variant="horizontal" theme="gradient" />
            </button>

            <p className="text-sm leading-relaxed text-indigo-100/70 max-w-sm">
              Fundada em 2016 em Francisco Beltrão - PR, somos especialistas em Outsourcing de Impressão, Automação Comercial e Assistência Técnica para empresas.
            </p>

            <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-3.5 text-xs">
              <span className="text-indigo-200/60 font-medium">Slogan Oficial:</span>
              <p className="mt-0.5 font-extrabold text-[#22ECFF] uppercase tracking-wider">
                {companyInfo.tagline}
              </p>
            </div>

            {/* Redes Sociais */}
            <div className="flex items-center gap-2.5 pt-1">
              <a
                href={companyInfo.instagram}
                target="_blank"
                rel="noreferrer"
                aria-label="Instagram da Rotta Tecnologia"
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-indigo-100 transition-all hover:bg-pink-500/20 hover:text-pink-300 hover:border-pink-400/40"
              >
                <InstagramIcon className="h-5 w-5" />
              </a>

              <a
                href={companyInfo.facebook}
                target="_blank"
                rel="noreferrer"
                aria-label="Facebook da Rotta Tecnologia"
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-indigo-100 transition-all hover:bg-blue-500/20 hover:text-blue-300 hover:border-blue-400/40"
              >
                <FacebookIcon className="h-5 w-5" />
              </a>

              <a
                href={companyInfo.linkedin}
                target="_blank"
                rel="noreferrer"
                aria-label="LinkedIn da Rotta Tecnologia"
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-indigo-100 transition-all hover:bg-sky-500/20 hover:text-sky-300 hover:border-sky-400/40"
              >
                <LinkedinIcon className="h-5 w-5" />
              </a>

              <a
                href={companyInfo.whatsappUrl}
                target="_blank"
                rel="noreferrer"
                aria-label="WhatsApp Oficial da Rotta Tecnologia"
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-indigo-100 transition-all hover:bg-emerald-500/20 hover:text-emerald-300 hover:border-emerald-400/40"
              >
                <MessageCircle size={18} />
              </a>
            </div>
          </div>

          {/* Coluna 2: Páginas */}
          <div className="lg:col-span-2">
            <h3 className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#22ECFF]">
              Páginas
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-indigo-100/75">
              {(
                [
                  { id: 'home', label: 'Início' },
                  { id: 'sobre', label: 'Sobre Nós' },
                  { id: 'servicos', label: 'Serviços' },
                  { id: 'produtos', label: 'Produtos & Loja' },
                  { id: 'contato', label: 'Contato' },
                ] as const
              ).map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => {
                      onNavigate(item.id)
                      scrollToTop()
                    }}
                    className="hover:text-[#22ECFF] transition-colors text-left cursor-pointer"
                  >
                    {item.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Coluna 3: Soluções */}
          <div className="lg:col-span-3">
            <h3 className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#22ECFF]">
              Soluções Oferecidas
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-indigo-100/75">
              <li>
                <button
                  type="button"
                  onClick={() => {
                    onNavigate('servicos')
                    scrollToTop()
                  }}
                  className="hover:text-[#22ECFF] transition-colors text-left cursor-pointer"
                >
                  Suporte Técnico Especializado
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => {
                    onNavigate('servicos')
                    scrollToTop()
                  }}
                  className="hover:text-[#22ECFF] transition-colors text-left cursor-pointer"
                >
                  Outsourcing de Impressão
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => {
                    onNavigate('servicos')
                    scrollToTop()
                  }}
                  className="hover:text-[#22ECFF] transition-colors text-left cursor-pointer"
                >
                  Automação Comercial & PDV
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => {
                    onNavigate('servicos')
                    scrollToTop()
                  }}
                  className="hover:text-[#22ECFF] transition-colors text-left cursor-pointer"
                >
                  Assistência Técnica & Manutenção
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => {
                    onNavigate('produtos')
                    scrollToTop()
                  }}
                  className="hover:text-white transition-colors text-left font-bold text-[#22ECFF] cursor-pointer"
                >
                  Catálogo Brother, Epson, Dell & Zebra
                </button>
              </li>
            </ul>
          </div>

          {/* Coluna 4: Fale Conosco */}
          <div className="lg:col-span-3 space-y-3.5">
            <h3 className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#22ECFF]">
              Fale Conosco
            </h3>

            <div className="space-y-2.5 text-xs text-indigo-100/75 leading-relaxed">
              <a
                href="tel:5546988037656"
                className="flex items-center gap-2 font-bold text-white hover:text-[#22ECFF]"
              >
                <PhoneCall size={14} className="text-[#22ECFF] shrink-0" />
                <span>(46) 9 8803-7656</span>
              </a>

              <a
                href="mailto:atendimento@rottatecnologia.com.br"
                className="flex items-center gap-2 text-indigo-100/80 hover:text-[#22ECFF]"
              >
                <Mail size={14} className="text-[#22ECFF] shrink-0" />
                <span className="truncate">atendimento@rottatecnologia.com.br</span>
              </a>

              <div className="flex items-start gap-2 text-indigo-100/75">
                <MapPin size={14} className="text-[#22ECFF] shrink-0 mt-0.5" />
                <span>{companyInfo.address}, Francisco Beltrão - PR</span>
              </div>

              <div className="flex items-center gap-2 text-indigo-200/60">
                <Clock size={14} className="text-[#22ECFF] shrink-0" />
                <span>Seg - Sex: 8h às 12h e 13h30 às 18h</span>
              </div>
            </div>

            <div className="pt-2">
              <button
                type="button"
                onClick={() => onNavigate('area-cliente')}
                className="rotta-pill border border-white/15 bg-white/10 hover:bg-[#3568FD] hover:border-[#3568FD] px-4 py-2.5 text-xs text-white cursor-pointer"
              >
                <User size={13} className="text-[#22ECFF]" />
                <span>Acessar Portal do Cliente</span>
              </button>
            </div>
          </div>
        </div>

        {/* ─── Linha de Copyright ─── */}
        <div className="mt-12 pt-6 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-indigo-200/60">
          <p>
            Rotta Tecnologia © 2016 - {new Date().getFullYear()} • Todos os direitos reservados.
          </p>

          <button
            type="button"
            onClick={scrollToTop}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 hover:bg-white/15 px-3.5 py-1.5 text-xs font-bold text-indigo-100 transition-colors cursor-pointer"
            aria-label="Voltar ao topo"
          >
            <span>Voltar ao topo</span>
            <ArrowUp size={13} className="text-[#22ECFF]" />
          </button>
        </div>
      </div>
    </footer>
  )
}
