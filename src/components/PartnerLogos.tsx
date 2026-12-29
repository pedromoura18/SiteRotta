type LogoProps = {
  className?: string
}

export function KonicaMinoltaLogo({ className = 'h-7 w-auto' }: LogoProps) {
  return (
    <svg viewBox="0 0 270 50" className={className} fill="none" role="img" aria-label="Konica Minolta">
      {/* Globo clássico Konica Minolta com faixas paralelas */}
      <g transform="translate(4, 7)">
        <circle cx="18" cy="18" r="16" fill="#0066B3" />
        <rect x="0" y="9" width="36" height="3.2" fill="#FFFFFF" />
        <rect x="0" y="16.4" width="36" height="3.2" fill="#FFFFFF" />
        <rect x="0" y="23.8" width="36" height="3.2" fill="#FFFFFF" />
      </g>
      <text
        x="48"
        y="32"
        fontFamily="'Montserrat', 'Arial Black', sans-serif"
        fontWeight="900"
        fontSize="21"
        letterSpacing="1.2"
        fill="#0066B3"
      >
        KONICA MINOLTA
      </text>
    </svg>
  )
}

export function BrotherLogo({ className = 'h-7 w-auto' }: LogoProps) {
  return (
    <svg viewBox="0 0 200 50" className={className} fill="none" role="img" aria-label="Brother">
      <text
        x="100"
        y="35"
        textAnchor="middle"
        fontFamily="'Montserrat', 'Arial Black', sans-serif"
        fontWeight="900"
        fontSize="31"
        letterSpacing="2.5"
        fill="#0D2EA0"
      >
        brother
      </text>
    </svg>
  )
}

export function EpsonLogo({ className = 'h-7 w-auto' }: LogoProps) {
  return (
    <svg viewBox="0 0 200 50" className={className} fill="none" role="img" aria-label="Epson">
      <text
        x="100"
        y="35"
        textAnchor="middle"
        fontFamily="'Arial Black', 'Montserrat', sans-serif"
        fontWeight="900"
        fontSize="31"
        letterSpacing="2"
        fill="#002D72"
      >
        EPSON
      </text>
    </svg>
  )
}

export function ZebraLogo({ className = 'h-7 w-auto' }: LogoProps) {
  return (
    <svg viewBox="0 0 210 50" className={className} fill="none" role="img" aria-label="Zebra Technologies">
      <text
        x="105"
        y="35"
        textAnchor="middle"
        fontFamily="'Montserrat', 'Arial Black', sans-serif"
        fontWeight="900"
        fontSize="30"
        letterSpacing="3.5"
        fill="#0F172A"
      >
        ZEBRA
      </text>
    </svg>
  )
}

export function LexmarkLogo({ className = 'h-7 w-auto' }: LogoProps) {
  return (
    <svg viewBox="0 0 220 50" className={className} fill="none" role="img" aria-label="Lexmark">
      {/* Ícone quadrado verde clássico da Lexmark com diamante interno */}
      <g transform="translate(8, 9)">
        <rect x="0" y="0" width="32" height="32" rx="4" fill="#00A651" />
        <polygon points="16,4 28,16 16,28 4,16" fill="#7AC943" />
        <polygon points="16,9 23,16 16,23 9,16" fill="#FFFFFF" />
      </g>
      <text
        x="50"
        y="33"
        fontFamily="'Montserrat', 'Segoe UI', sans-serif"
        fontWeight="600"
        fontSize="27"
        letterSpacing="-0.5"
        fill="#475569"
      >
        Lexmark
      </text>
    </svg>
  )
}

export const partnerBrandList = [
  { id: 'konica-minolta', name: 'Konica Minolta', tag: 'Alta Produção & A3', Component: KonicaMinoltaLogo },
  { id: 'brother', name: 'Brother', tag: 'Impressão & Scanners', Component: BrotherLogo },
  { id: 'epson', name: 'Epson', tag: 'Corporativo & Tanque', Component: EpsonLogo },
  { id: 'zebra', name: 'Zebra', tag: 'Etiquetas Industriais', Component: ZebraLogo },
]

export function PartnerLogos() {
  // 4x repetições (16 itens) para loop infinito contínuo em monitores largos sem lacunas
  const brandsLoop = [
    ...partnerBrandList,
    ...partnerBrandList,
    ...partnerBrandList,
    ...partnerBrandList,
  ]

  return (
    <div className="relative w-full py-2">
      <div className="brand-marquee">
        <div className="brand-track">
          {brandsLoop.map((brand, idx) => {
            const LogoComp = brand.Component
            return (
              <div key={`${brand.id}-${idx}`} className="brand-item group">
                <div className="flex h-9 items-center justify-center">
                  <LogoComp className="h-7 sm:h-8 w-auto transition-transform duration-300 group-hover:scale-105" />
                </div>
                <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400 group-hover:text-[#3568FD] transition-colors">
                  {brand.tag}
                </span>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
