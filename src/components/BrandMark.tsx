type BrandMarkProps = {
  className?: string
  variant?: 'symbol' | 'horizontal' | 'vertical'
  theme?: 'gradient' | 'white' | 'dark' | 'cyan'
}

export function BrandMark({
  className = 'h-10 w-auto',
  variant = 'horizontal',
  theme = 'gradient',
}: BrandMarkProps) {
  const getColors = () => {
    switch (theme) {
      case 'white':
        return {
          symbol: '#22ECFF',
          wordmark: '#FFFFFF',
          subtitle: '#C7D2FE',
        }
      case 'dark':
        return {
          symbol: '#06C7F2',
          wordmark: '#3568FD',
          subtitle: '#1E1445',
        }
      case 'cyan':
        return {
          symbol: '#22ECFF',
          wordmark: '#22ECFF',
          subtitle: '#FFFFFF',
        }
      case 'gradient':
      default:
        return {
          symbol: '#22ECFF',
          wordmark: '#3B6BFF',
          subtitle: '#A5B4FC',
        }
    }
  }

  const colors = getColors()

  // Símbolo Oficial Rotta: 4 cantoneiras chanfradas em 45° + anel octogonal oco (quadrado central vazado)
  const SymbolIcon = () => (
    <g id="rotta-official-symbol" fill={colors.symbol}>
      {/* Canto Superior Esquerdo */}
      <path d="M6 6 H35 L48 19 H19 V48 L6 35 Z" />
      {/* Canto Superior Direito */}
      <path d="M94 6 H65 L52 19 H81 V48 L94 35 Z" />
      {/* Canto Inferior Esquerdo */}
      <path d="M6 94 H35 L48 81 H19 V52 L6 65 Z" />
      {/* Canto Inferior Direito */}
      <path d="M94 94 H65 L52 81 H81 V52 L94 65 Z" />
      {/* Anel Octogonal Central com quadrado interno vazado */}
      <path
        fillRule="evenodd"
        d="M39 27 H61 L73 39 V61 L61 73 H39 L27 61 V39 Z M40 40 V60 H60 V40 Z"
      />
    </g>
  )

  // Wordmark Geométrico Oficial "rotta" (chanfros em 45°, ligadura "tt" e recorte diagonal no "a")
  const WordmarkRotta = () => (
    <g id="rotta-official-wordmark" fill={colors.wordmark}>
      {/* r */}
      <path d="M0 39 L13 26 H44 L31 39 H13 V80 H0 Z" />
      {/* o */}
      <path
        fillRule="evenodd"
        d="M55 26 H79 L92 39 V67 L79 80 H55 L42 67 V39 Z M55 39 V67 H79 V39 Z"
      />
      {/* t + t com barra superior conectada e chanfro final em 45° */}
      <path d="M100 10 H113 V67 H126 V80 H113 L100 67 Z" />
      <path d="M132 10 H145 V67 H158 V80 H145 L132 67 Z" />
      <path d="M100 26 H170 L157 39 H100 Z" />
      {/* a com recorte triangular 45° na base direita */}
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
          fontWeight="800"
          fontSize="11.5"
          letterSpacing="8.5"
        >
          TECNOLOGIA
        </text>
      </svg>
    )
  }

  // Variant Horizontal (Padrão Oficial)
  return (
    <svg
      viewBox="0 0 338 106"
      className={className}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="Rotta Tecnologia"
    >
      {/* Símbolo oficial à esquerda */}
      <g transform="translate(0, 3) scale(0.98)">
        <SymbolIcon />
      </g>

      {/* Wordmark oficial "rotta" + "TECNOLOGIA" */}
      <g transform="translate(114, 3)">
        <WordmarkRotta />
        <text
          x="2"
          y="99"
          fill={colors.subtitle}
          fontFamily="'Montserrat', sans-serif"
          fontWeight="800"
          fontSize="11.5"
          letterSpacing="9.4"
        >
          TECNOLOGIA
        </text>
      </g>
    </svg>
  )
}
