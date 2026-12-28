import { useId } from 'react'

type BrandPatternProps = {
  className?: string
  opacity?: number
  variant?: 'mosaic' | 'strip-vertical' | 'strip-horizontal' | 'corner'
  tone?: 'vivid' | 'subtle' | 'light'
}

/**
 * Padrão Geométrico Oficial da Identidade Visual Rotta Tecnologia (Págs. 11, 16-19, 22, 26).
 * Mosaico diagonal estritamente na tríade oficial da marca:
 * - #25174E (Roxo/Marinho Profundo)
 * - #3568FD (Azul Cobalto)
 * - #2CE3FD (Ciano Elétrico)
 */
export function BrandPattern({
  className = '',
  opacity = 1,
  variant = 'mosaic',
  tone = 'vivid',
}: BrandPatternProps) {
  const uid = useId().replace(/:/g, '')
  const patternId = `rotta-mosaic-${uid}`

  const cNavy = tone === 'light' ? '#25174E' : '#25174E'
  const cBlue = tone === 'light' ? '#3568FD' : '#3568FD'
  const cCyan = tone === 'light' ? '#2CE3FD' : '#2CE3FD'
  const baseOpacity = tone === 'subtle' ? 0.24 : tone === 'light' ? 0.16 : 1

  if (variant === 'strip-vertical') {
    // Inspirado na lateral do papel timbrado oficial (Pág. 18 do Manual)
    return (
      <svg
        className={`pointer-events-none select-none ${className}`}
        viewBox="0 0 120 720"
        preserveAspectRatio="xMaxYMid slice"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        style={{ opacity: opacity * baseOpacity }}
        aria-hidden="true"
      >
        <defs>
          <pattern id={patternId} width="120" height="240" patternUnits="userSpaceOnUse">
            {/* Bloco 1 */}
            <polygon points="0,0 60,0 60,60" fill={cBlue} />
            <polygon points="60,0 120,0 60,60" fill={cNavy} />
            <polygon points="120,0 120,60 60,60" fill={cCyan} />
            {/* Bloco 2 */}
            <polygon points="0,60 60,60 60,120" fill={cNavy} />
            <polygon points="60,60 120,120 60,120" fill={cBlue} />
            <polygon points="60,60 120,60 120,120" fill={cCyan} opacity="0.85" />
            {/* Bloco 3 */}
            <polygon points="0,120 60,180 0,180" fill={cCyan} opacity="0.9" />
            <polygon points="60,120 120,120 60,180" fill={cBlue} />
            <polygon points="120,120 120,180 60,180" fill={cNavy} />
            {/* Bloco 4 */}
            <polygon points="0,180 60,180 0,240" fill={cBlue} />
            <polygon points="60,180 120,240 60,240" fill={cNavy} />
            <polygon points="60,180 120,180 120,240" fill={cBlue} opacity="0.85" />
          </pattern>
        </defs>
        <rect width="120" height="720" fill={`url(#${patternId})`} />
      </svg>
    )
  }

  if (variant === 'strip-horizontal') {
    // Faixa horizontal geométrica inspirada na base da pasta / van oficial (Págs. 18 e 26)
    return (
      <svg
        className={`pointer-events-none select-none ${className}`}
        viewBox="0 0 960 64"
        preserveAspectRatio="xMidYMid slice"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        style={{ opacity: opacity * baseOpacity }}
        aria-hidden="true"
      >
        <defs>
          <pattern id={patternId} width="192" height="64" patternUnits="userSpaceOnUse">
            <polygon points="0,0 64,0 0,64" fill={cCyan} />
            <polygon points="64,0 64,64 0,64" fill={cBlue} />
            <polygon points="64,0 128,0 128,64" fill={cNavy} />
            <polygon points="64,0 128,64 64,64" fill={cBlue} />
            <polygon points="128,0 192,0 128,64" fill={cCyan} opacity="0.9" />
            <polygon points="192,0 192,64 128,64" fill={cNavy} />
          </pattern>
        </defs>
        <rect width="960" height="64" fill={`url(#${patternId})`} />
      </svg>
    )
  }

  if (variant === 'corner') {
    // Recorte triangular geométrico de canto (inspirado nos cartões da Pág. 16-17)
    return (
      <svg
        className={`pointer-events-none select-none ${className}`}
        viewBox="0 0 240 240"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        style={{ opacity: opacity * baseOpacity }}
        aria-hidden="true"
      >
        <polygon points="120,0 240,0 240,120" fill={cCyan} opacity="0.85" />
        <polygon points="120,0 180,60 120,60" fill={cBlue} />
        <polygon points="180,60 240,60 240,120" fill={cNavy} />
        <polygon points="60,60 120,60 120,120" fill={cBlue} opacity="0.8" />
        <polygon points="120,60 180,120 120,120" fill={cNavy} opacity="0.9" />
        <polygon points="180,120 240,120 240,180" fill={cBlue} />
        <polygon points="180,120 240,180 180,180" fill={cCyan} opacity="0.7" />
        <polygon points="120,120 180,120 180,180" fill={cNavy} opacity="0.65" />
        <polygon points="180,180 240,180 240,240" fill={cNavy} />
      </svg>
    )
  }

  // Mosaico completo (Pág. 11 do Manual)
  return (
    <svg
      className={`pointer-events-none select-none ${className}`}
      viewBox="0 0 600 240"
      preserveAspectRatio="xMidYMid slice"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      style={{ opacity: opacity * baseOpacity }}
      aria-hidden="true"
    >
      <defs>
        <pattern id={patternId} width="120" height="120" patternUnits="userSpaceOnUse">
          <polygon points="0,0 60,0 0,60" fill={cCyan} />
          <polygon points="60,0 60,60 0,60" fill={cBlue} />
          <polygon points="60,0 120,0 120,60" fill={cNavy} />
          <polygon points="60,0 120,60 60,60" fill={cBlue} />
          <polygon points="0,60 60,60 60,120" fill={cNavy} />
          <polygon points="0,60 60,120 0,120" fill={cBlue} />
          <polygon points="60,60 120,60 60,120" fill={cCyan} />
          <polygon points="120,60 120,120 60,120" fill={cNavy} />
        </pattern>
      </defs>
      <rect width="600" height="240" fill={`url(#${patternId})`} />
    </svg>
  )
}

/**
 * 4 Cantoneiras Oficiais da Rotta enquadrando uma seção (Pág. 2 do Manual)
 */
export function BrandCornerBrackets({
  color = '#25174E',
  className = '',
}: {
  color?: string
  className?: string
}) {
  return (
    <div className={`pointer-events-none select-none absolute inset-4 sm:inset-6 ${className}`} aria-hidden="true">
      {/* Top Left */}
      <svg className="absolute top-0 left-0 w-7 h-7 sm:w-9 sm:h-9" viewBox="0 0 40 40" fill={color}>
        <path d="M0 0 H30 L40 10 H10 V40 L0 30 Z" />
      </svg>
      {/* Top Right */}
      <svg className="absolute top-0 right-0 w-7 h-7 sm:w-9 sm:h-9" viewBox="0 0 40 40" fill={color}>
        <path d="M40 0 H10 L0 10 H30 V40 L40 30 Z" />
      </svg>
      {/* Bottom Left */}
      <svg className="absolute bottom-0 left-0 w-7 h-7 sm:w-9 sm:h-9" viewBox="0 0 40 40" fill={color}>
        <path d="M0 40 H30 L40 30 H10 V0 L0 10 Z" />
      </svg>
      {/* Bottom Right */}
      <svg className="absolute bottom-0 right-0 w-7 h-7 sm:w-9 sm:h-9" viewBox="0 0 40 40" fill={color}>
        <path d="M40 40 H10 L0 30 H30 V0 L40 10 Z" />
      </svg>
    </div>
  )
}

/**
 * Anéis Orbitais Concêntricos sutis (Pág. 4 do Manual — Atributos da Marca)
 */
export function BrandOrbitalRings({ className = '' }: { className?: string }) {
  return (
    <svg
      className={`pointer-events-none select-none ${className}`}
      viewBox="0 0 600 600"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <circle cx="300" cy="300" r="120" stroke="#FFFFFF" strokeOpacity="0.12" strokeWidth="1" />
      <circle cx="300" cy="300" r="205" stroke="#2CE3FD" strokeOpacity="0.14" strokeWidth="1" />
      <circle cx="300" cy="300" r="290" stroke="#FFFFFF" strokeOpacity="0.08" strokeWidth="1" />
      <circle cx="300" cy="180" r="3.5" fill="#2CE3FD" fillOpacity="0.8" />
      <circle cx="505" cy="300" r="3.5" fill="#FFFFFF" fillOpacity="0.7" />
      <circle cx="155" cy="445" r="3.5" fill="#2CE3FD" fillOpacity="0.6" />
    </svg>
  )
}
