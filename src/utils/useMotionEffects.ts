import { useEffect, useRef, useState } from 'react'

/**
 * Efeito 3D de empilhamento de cartões ao rolar (inspirado em interfaces editoriais modernas):
 * Quando o próximo cartão sobe sobre o cartão atual (sticky), o cartão de trás recua suavemente
 * com perspectiva 3D (rotateX + scale + escurecimento sutil).
 * Desativa automaticamente em telas mobile (< 1024px) e quando prefers-reduced-motion está ativo.
 */
export function useStickyCardStack(selector = '.rotta-stack-card') {
  useEffect(() => {
    if (typeof window === 'undefined') return
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduceMotion) return

    const wideScreen = window.matchMedia('(min-width: 1024px)')
    let rafId = 0

    const updateCards = () => {
      rafId = 0
      const cards = Array.from(document.querySelectorAll<HTMLElement>(selector))
      if (cards.length < 2) return

      cards.forEach((card, i) => {
        const next = cards[i + 1]
        if (!next || !wideScreen.matches) {
          card.style.transform = ''
          card.style.filter = ''
          return
        }

        const stickTop = parseFloat(getComputedStyle(card).top) || 96
        const h = card.offsetHeight || 480
        const nextTop = next.getBoundingClientRect().top
        // 0 quando o próximo ainda está longe; 1 quando cobre totalmente este cartão
        const p = Math.min(1, Math.max(0, 1 - (nextTop - stickTop) / h))

        card.style.transform = `perspective(1400px) rotateX(${(p * 10).toFixed(2)}deg) scale(${(1 - p * 0.065).toFixed(4)})`
        card.style.filter = `brightness(${(1 - p * 0.24).toFixed(3)})`
      })
    }

    const onScrollOrResize = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(updateCards)
      }
    }

    window.addEventListener('scroll', onScrollOrResize, { passive: true })
    window.addEventListener('resize', onScrollOrResize)
    updateCards()

    return () => {
      window.removeEventListener('scroll', onScrollOrResize)
      window.removeEventListener('resize', onScrollOrResize)
      if (rafId) window.cancelAnimationFrame(rafId)
      document.querySelectorAll<HTMLElement>(selector).forEach((card) => {
        card.style.transform = ''
        card.style.filter = ''
      })
    }
  }, [selector])
}

/**
 * Contador numérico animado ao entrar na tela (ex: "+10", "500+", "40%", "99.9%").
 * Preserva prefixos e sufixos automaticamente.
 */
export function useAnimatedMetric(rawValue: string, durationMs = 1100) {
  const [display, setDisplay] = useState(rawValue)
  const ref = useRef<HTMLDivElement | null>(null)
  const hasAnimatedRef = useRef(false)

  useEffect(() => {
    const el = ref.current
    if (!el || typeof window === 'undefined') return

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const match = rawValue.match(/^([^0-9]*)(\d+(?:[.,]\d+)?)(.*)$/)
    if (reduceMotion || !match) {
      setDisplay(rawValue)
      return
    }

    const [, prefix, numStr, suffix] = match
    const usesComma = numStr.includes(',')
    const decimals = numStr.includes('.') || numStr.includes(',')
      ? (numStr.split(/[.,]/)[1]?.length || 0)
      : 0
    const target = parseFloat(numStr.replace(',', '.'))

    if (!Number.isFinite(target)) {
      setDisplay(rawValue)
      return
    }

    const startAnimation = () => {
      if (hasAnimatedRef.current) return
      hasAnimatedRef.current = true
      const startTime = performance.now()

      const tick = (now: number) => {
        const progress = Math.min(1, (now - startTime) / durationMs)
        // easeOutExpo
        const eased = progress === 1 ? 1 : 1 - Math.pow(2, -10 * progress)
        const current = target * eased
        let formatted = decimals > 0 ? current.toFixed(decimals) : String(Math.round(current))
        if (usesComma) formatted = formatted.replace('.', ',')
        setDisplay(`${prefix}${formatted}${suffix}`)
        if (progress < 1) {
          requestAnimationFrame(tick)
        } else {
          setDisplay(rawValue)
        }
      }

      requestAnimationFrame(tick)
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          startAnimation()
          observer.disconnect()
        }
      },
      { threshold: 0.3 }
    )

    observer.observe(el)
    return () => observer.disconnect()
  }, [rawValue, durationMs])

  return { ref, display }
}

/**
 * Efeito spotlight sutil que acompanha o ponteiro do mouse em containers escuros (desktop apenas).
 */
export function useMouseSpotlight() {
  const [pos, setPos] = useState<{ x: number; y: number; active: boolean }>({
    x: 50,
    y: 50,
    active: false,
  })

  const handlers = {
    onMouseMove: (e: React.MouseEvent<HTMLElement>) => {
      const rect = e.currentTarget.getBoundingClientRect()
      const x = ((e.clientX - rect.left) / rect.width) * 100
      const y = ((e.clientY - rect.top) / rect.height) * 100
      setPos({ x, y, active: true })
    },
    onMouseLeave: () => setPos((prev) => ({ ...prev, active: false })),
  }

  return { pos, handlers }
}
