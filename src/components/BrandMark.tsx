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
  const getColors = () => {
    switch (theme) {
      case 'white':
        return {
          symbol: '#2CE3FD',
          wordmark: '#FFFFFF',
          subtitle: '#2CE3FD',
        }
      case 'dark':
        // Fundo claro (Header): símbolo ciano/azul vibrante, "rotta" em #25174E, "TECNOLOGIA" em #3568FD
        return {
          symbol: '#00C8EC',
          wordmark: '#25174E',
          subtitle: '#3568FD',
        }
      case 'cyan':
        return {
          symbol: '#2CE3FD',
          wordmark: '#2CE3FD',
          subtitle: '#FFFFFF',
        }
      case 'gradient':
      default:
        // Fundo escuro #25174E (Página 13/16 do Manual): símbolo #2CE3FD + "rotta" #3568FD + "TECNOLOGIA" #2CE3FD
        return {
          symbol: '#2CE3FD',
          wordmark: '#3568FD',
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
    <g id="rotta-official-wordmark" fill={colors.wordmark}>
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
        viewBox="0 0 220 205"
        className={className}
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-label="Rotta Tecnologia"
      >
        <g transform="translate(62, 4) scale(0.96)">
          <SymbolIcon />
        </g>
        <g transform="translate(3, 102)">
          <WordmarkRotta />
        </g>
        <text
          x="110"
          y="198"
          textAnchor="middle"
          fill={colors.subtitle}
          fontFamily="'Montserrat', sans-serif"
          fontWeight="700"
          fontSize="11.5"
          letterSpacing="6.5"
        >
          TECNOLOGIA
        </text>
      </svg>
    )
  }

  // Variant Horizontal com complemento "TECNOLOGIA" alinhado à direita sob "tta" (Página 14 do Manual)
  return (
    <svg
      viewBox="0 0 338 106"
      className={className}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="Rotta Tecnologia"
    >
      <g transform="translate(0, 3) scale(0.98)">
        <SymbolIcon />
      </g>

      <g transform="translate(114, 3)">
        <WordmarkRotta />
        <text
          x="213"
          y="99"
          textAnchor="end"
          fill={colors.subtitle}
          fontFamily="'Montserrat', sans-serif"
          fontWeight="700"
          fontSize="11"
          letterSpacing="5.6"
        >
          TECNOLOGIA
        </text>
      </g>
    </svg>
  )
}
