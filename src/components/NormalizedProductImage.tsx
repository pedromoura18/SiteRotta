import { useCallback, useEffect, useRef, useState } from 'react'

interface ContentBounds {
  /** Fração da largura ocupada pelo objeto real (0..1) */
  boxW: number
  /** Fração da altura ocupada pelo objeto real (0..1) */
  boxH: number
  /** Centro horizontal do objeto real (0..1) */
  centerX: number
  /** Centro vertical do objeto real (0..1) */
  centerY: number
  /** Largura natural da imagem */
  natW: number
  /** Altura natural da imagem */
  natH: number
  /** Se o fundo é branco/transparente seguro para recorte visual automático */
  canTrim: boolean
}

const boundsCache = new Map<string, ContentBounds>()

function isBackgroundPixel(r: number, g: number, b: number, a: number): boolean {
  if (a <= 24) return true
  return r >= 242 && g >= 242 && b >= 242
}

function measureImageBounds(img: HTMLImageElement): ContentBounds | null {
  const natW = img.naturalWidth
  const natH = img.naturalHeight
  if (!natW || !natH) return null

  const maxDim = 180
  const scale = Math.min(1, maxDim / Math.max(natW, natH))
  const w = Math.max(1, Math.round(natW * scale))
  const h = Math.max(1, Math.round(natH * scale))

  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) return null

  try {
    ctx.drawImage(img, 0, 0, w, h)
    const { data } = ctx.getImageData(0, 0, w, h)

    const sampleAt = (x: number, y: number) => {
      const idx = (y * w + x) * 4
      return isBackgroundPixel(data[idx], data[idx + 1], data[idx + 2], data[idx + 3])
    }

    // Só aplica normalização automática se as bordas/cantos forem fundo branco ou transparente
    const corners = [
      sampleAt(0, 0),
      sampleAt(w - 1, 0),
      sampleAt(0, h - 1),
      sampleAt(w - 1, h - 1),
    ]
    const bgCornerCount = corners.filter(Boolean).length
    if (bgCornerCount < 3) {
      return { boxW: 1, boxH: 1, centerX: 0.5, centerY: 0.5, natW, natH, canTrim: false }
    }

    let minX = w
    let minY = h
    let maxX = -1
    let maxY = -1

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = (y * w + x) * 4
        if (!isBackgroundPixel(data[idx], data[idx + 1], data[idx + 2], data[idx + 3])) {
          if (x < minX) minX = x
          if (x > maxX) maxX = x
          if (y < minY) minY = y
          if (y > maxY) maxY = y
        }
      }
    }

    if (maxX <= minX || maxY <= minY) {
      return { boxW: 1, boxH: 1, centerX: 0.5, centerY: 0.5, natW, natH, canTrim: false }
    }

    const boxW = (maxX - minX + 1) / w
    const boxH = (maxY - minY + 1) / h
    const centerX = (minX + maxX + 1) / (2 * w)
    const centerY = (minY + maxY + 1) / (2 * h)

    return { boxW, boxH, centerX, centerY, natW, natH, canTrim: true }
  } catch {
    // Fallback silencioso caso alguma imagem externa bloqueie CORS
    return null
  }
}

interface NormalizedProductImageProps {
  src: string
  alt: string
  className?: string
  loading?: 'lazy' | 'eager'
  /** Percentual alvo que o equipamento deve preencher do quadro (padrão 0.92 = padrão MFC-L6902DW) */
  targetFill?: number
}

/**
 * Normaliza visualmente qualquer foto de equipamento (mesmo que tenha margem branca sobrando
 * no arquivo enviado ao CMS), deixando todos os produtos no mesmo tamanho e proporção.
 */
export function NormalizedProductImage({
  src,
  alt,
  className = '',
  loading,
  targetFill = 0.92,
}: NormalizedProductImageProps) {
  const imgRef = useRef<HTMLImageElement | null>(null)
  const [transformStyle, setTransformStyle] = useState<string>('none')
  const [corsFailed, setCorsFailed] = useState(false)

  const computeTransform = useCallback(
    (img: HTMLImageElement, bounds: ContentBounds) => {
      if (!bounds.canTrim) {
        setTransformStyle('none')
        return
      }

      const containerW = img.clientWidth
      const containerH = img.clientHeight
      if (!containerW || !containerH) return

      const containerRatio = containerW / containerH
      const imageRatio = bounds.natW / bounds.natH

      // Tamanho real renderizado da imagem dentro do object-contain
      let dispW: number
      let dispH: number
      if (imageRatio > containerRatio) {
        dispW = containerW
        dispH = containerW / imageRatio
      } else {
        dispH = containerH
        dispW = containerH * imageRatio
      }

      const objW = dispW * bounds.boxW
      const objH = dispH * bounds.boxH
      if (!objW || !objH) return

      const scaleX = (containerW * targetFill) / objW
      const scaleY = (containerH * targetFill) / objH
      const idealScale = Math.min(scaleX, scaleY)

      // Nunca encolhe uma foto já bem enquadrada; limita ampliação máxima a 1.85x
      const finalScale = Math.max(1, Math.min(1.85, idealScale))

      // Centraliza o equipamento caso esteja deslocado no arquivo original
      const centerInContainerX = 0.5 + (bounds.centerX - 0.5) * (dispW / containerW)
      const centerInContainerY = 0.5 + (bounds.centerY - 0.5) * (dispH / containerH)
      const dxPct = (0.5 - centerInContainerX) * 100
      const dyPct = (0.5 - centerInContainerY) * 100

      if (finalScale <= 1.02 && Math.abs(dxPct) < 1 && Math.abs(dyPct) < 1) {
        setTransformStyle('none')
      } else {
        setTransformStyle(
          `scale(${finalScale.toFixed(3)}) translate(${dxPct.toFixed(2)}%, ${dyPct.toFixed(2)}%)`
        )
      }
    },
    [targetFill]
  )

  const handleLoad = useCallback(() => {
    const img = imgRef.current
    if (!img) return

    let bounds = boundsCache.get(src)
    if (!bounds) {
      const measured = measureImageBounds(img)
      if (measured) {
        boundsCache.set(src, measured)
        bounds = measured
      }
    }

    if (bounds) {
      computeTransform(img, bounds)
    } else {
      setTransformStyle('none')
    }
  }, [src, computeTransform])

  // Reinicia ao trocar a URL
  useEffect(() => {
    setCorsFailed(false)
    setTransformStyle('none')
    const img = imgRef.current
    if (img && img.complete && img.naturalWidth > 0) {
      handleLoad()
    }
  }, [src, handleLoad])

  // Recalcula se o container mudar de tamanho (resize de janela)
  useEffect(() => {
    const img = imgRef.current
    if (!img || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(() => {
      const cached = boundsCache.get(src)
      if (cached && imgRef.current) {
        computeTransform(imgRef.current, cached)
      }
    })
    ro.observe(img)
    return () => ro.disconnect()
  }, [src, computeTransform])

  return (
    <img
      ref={imgRef}
      src={src}
      alt={alt}
      loading={loading}
      crossOrigin={corsFailed ? undefined : 'anonymous'}
      onLoad={handleLoad}
      onError={(e) => {
        const target = e.target as HTMLImageElement
        if (!corsFailed && src.startsWith('http')) {
          setCorsFailed(true)
          return
        }
        if (!target.src.includes('placeholder.svg')) {
          target.src = '/placeholder.svg'
        }
      }}
      style={{
        transform: transformStyle,
        transformOrigin: 'center center',
      }}
      className={`h-full w-full object-contain select-none transition-transform duration-200 ${className}`}
    />
  )
}
