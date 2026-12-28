import { useId } from 'react'

type BrandMarkProps = {
  className?: string
  variant?: 'symbol' | 'horizontal' | 'vertical'
  theme?: 'gradient' | 'white' | 'dark' | 'cyan'
}

/**
 * Logotipo Oficial Rotta Tecnologia — Manual de Identidade Visual (Agência Mosca)
 * Paleta oficial:
 * - Roxo/Marinho Profundo: #25174E
 * - Azul Cobalto:          #3568FD
 * - Ciano Elétrico:        #2CE3FD
 */
export function BrandMark({
  className = 'h-10 w-auto',
  variant = 'horizontal',
  theme = 'gradient',
}: BrandMarkProps) {
  const uid = useId().replace(/:/g, '')
  const wordGradId = `rotta-word-grad-${uid}`

  const isLightSurface = theme === 'dark'

  const getColors = () => {
    switch (theme) {
      case 'white':
        return {
          symbol: '#2CE3FD',
          wordStart: '#FFFFFF',
          wordEnd: '#E0E7FF',
          subtitle: '#2CE3FD',
        }
      case 'dark':
        return {
          symbol: '#00C4EB',
          wordStart: '#25174E',
          wordEnd: '#3568FD',
          subtitle: '#3568FD',
        }
      case 'cyan':
        return {
          symbol: '#2CE3FD',
          wordStart: '#2CE3FD',
          wordEnd: '#FFFFFF',
          subtitle: '#FFFFFF',
        }
      case 'gradient':
      default:
        return {
          symbol: '#2CE3FD',
          wordStart: '#5282FF',
          wordEnd: '#2CE3FD',
          subtitle: '#2CE3FD',
        }
    }
  }

  const colors = getColors()

  // Símbolo Oficial Rotta (Pág. 8 do Manual): 4 setas/cantoneiras 45° + anel octogonal com centro vazado
  const SymbolIcon = () => (
    <g id="rotta-official-symbol" fill={colors.symbol}>
      <path d="M6 6 H35 L48 19 H19 V48 L6 35 Z" />
      <path d="M94 6 H65 L52 19 H81 V48 L94 35 Z" />
      <path d="M6 94 H35 L48 81 H19 V52 L6 65 Z" />
      <path d="M94 94 H65 L52 81 H81 V52 L94 65 Z" />
      <path
        fillRule="evenodd"
        d="M39 27 H61 L73 39 V61 L61 73 H39 L27 61 V39 Z M40 40 V60 H60 V40 Z"
      />
    </g>
  )

  // Letreiro Oficial "rotta" (Pág. 9 do Manual)
  const WordmarkRotta = () => (
    <g id="rotta-official-wordmark" fill={`url(#${wordGradId})`}>
      {/* r */}
      <path d="M0 39 L13 26 H44 L31 39 H13 V80 H0 Z" />
      {/* o */}
      <path
        fillRule="evenodd"
        d="M55 26 H79 L92 39 V67 L79 80 H55 L42 67 V39 Z M55 39 V67 H79 V39 Z"
      />
      {/* tt conectado com corte diagonal 45° */}
      <path d="M100 10 H113 V67 H126 V80 H113 L100 67 Z" />
      <path d="M132 10 H145 V67 H158 V80 H145 L132 67 Z" />
      <path d="M100 26 H170 L157 39 H100 Z" />
      {/* a com recorte diagonal 45° na base direita */}
      <path
        fillRule="evenodd"
        d="M177 26 H201 L214 39 V80 H201 V67 L188 80 H177 L164 67 V39 Z M177 39 V67 H201 V39 Z"
      />
    </g>
  )

  if (variant === 'symbol') {
    return (
      <svg
        viewBox="0 0 100 100"
        className={className}
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-label="Rotta Tecnologia"
      >
        <SymbolIcon />
      </svg>
    )
  }

  if (variant === 'vertical') {
    return (
      <svg
        viewBox="0 0 260 236"
        className={className}
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-label="Rotta Tecnologia"
      >
        <defs>
          <linearGradient id={wordGradId} x1="0" y1="0" x2="220" y2="80" gradientUnits="userSpaceOnUse">
            <stop stopColor={colors.wordStart} />
            <stop offset="1" stopColor={colors.wordEnd} />
          </linearGradient>
        </defs>
        <g transform="translate(82, 4) scale(0.96)">
          <SymbolIcon />
        </g>
        <g transform="translate(8, 102) scale(1.14)">
          <WordmarkRotta />
        </g>
        <text
          x="130"
          y="224"
          textAnchor="middle"
          fill={isLightSurface ? '#3568FD' : colors.subtitle}
          fontFamily="'Montserrat', sans-serif"
          fontWeight="800"
          fontSize="15"
          letterSpacing="6.5"
        >
          TECNOLOGIA
        </text>
      </svg>
    )
  }

  // Variant Horizontal — Símbolo limpo sem moldura + "rotta" grande + "TECNOLOGIA" bem espaçado abaixo
  return (
    <svg
      viewBox="0 0 388 124"
      className={className}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="Rotta Tecnologia"
    >
      <defs>
        <linearGradient id={wordGradId} x1="0" y1="10" x2="214" y2="80" gradientUnits="userSpaceOnUse">
          <stop stopColor={colors.wordStart} />
          <stop offset="1" stopColor={colors.wordEnd} />
        </linearGradient>
      </defs>

      {/* Símbolo oficial livre (sem caixa/moldura) */}
      <g transform="translate(0, 10) scale(1.02)">
        <SymbolIcon />
      </g>

      {/* Escrita "rotta" ampliada */}
      <g transform="translate(118, -6) scale(1.22)">
        <WordmarkRotta />
      </g>

      {/* "TECNOLOGIA" com respiro confortável abaixo de "rotta" */}
      <text
        x="379"
        y="117"
        textAnchor="end"
        fill={colors.subtitle}
        fontFamily="'Montserrat', sans-serif"
        fontWeight="800"
        fontSize="15.5"
        letterSpacing="5.8"
      >
        TECNOLOGIA
      </text>
    </svg>
  )
}
