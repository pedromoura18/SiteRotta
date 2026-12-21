import { useState, useEffect, useRef, useMemo } from 'react'
import { MapPin, Check } from 'lucide-react'
import { formatProperName, normalizeForSearch } from '../utils/textFormatters'

export interface BrazilianCity {
  name: string
  uf: string
}

// Base instantânea com principais cidades do Sudoeste do PR, Paraná, SC e RS (zero espera!)
const INITIAL_CITIES: BrazilianCity[] = [
  { name: 'Francisco Beltrão', uf: 'PR' },
  { name: 'Pato Branco', uf: 'PR' },
  { name: 'Dois Vizinhos', uf: 'PR' },
  { name: 'Marmeleiro', uf: 'PR' },
  { name: 'Ampére', uf: 'PR' },
  { name: 'Realeza', uf: 'PR' },
  { name: 'Capanema', uf: 'PR' },
  { name: 'Salto do Lontra', uf: 'PR' },
  { name: 'Renascença', uf: 'PR' },
  { name: 'Verê', uf: 'PR' },
  { name: "Itapejara d'Oeste", uf: 'PR' },
  { name: 'Coronel Vivida', uf: 'PR' },
  { name: 'Chopinzinho', uf: 'PR' },
  { name: 'Palmas', uf: 'PR' },
  { name: 'Santo Antônio do Sudoeste', uf: 'PR' },
  { name: 'Barracão', uf: 'PR' },
  { name: 'Enéas Marques', uf: 'PR' },
  { name: 'Nova Esperança do Sudoeste', uf: 'PR' },
  { name: 'Flor da Serra do Sul', uf: 'PR' },
  { name: 'Manfrinópolis', uf: 'PR' },
  { name: 'Pinhal de São Bento', uf: 'PR' },
  { name: 'Pranchita', uf: 'PR' },
  { name: 'Pérola d\'Oeste', uf: 'PR' },
  { name: 'Planalto', uf: 'PR' },
  { name: 'Santa Izabel do Oeste', uf: 'PR' },
  { name: 'São Jorge d\'Oeste', uf: 'PR' },
  { name: 'São João', uf: 'PR' },
  { name: 'Saudade do Iguaçu', uf: 'PR' },
  { name: 'Sulina', uf: 'PR' },
  { name: 'Vitorino', uf: 'PR' },
  { name: 'Clevelândia', uf: 'PR' },
  { name: 'Mangueirinha', uf: 'PR' },
  { name: 'Mariópolis', uf: 'PR' },
  { name: 'Bom Sucesso do Sul', uf: 'PR' },
  { name: 'Cascavel', uf: 'PR' },
  { name: 'Toledo', uf: 'PR' },
  { name: 'Foz do Iguaçu', uf: 'PR' },
  { name: 'Guaíra', uf: 'PR' },
  { name: 'Curitiba', uf: 'PR' },
  { name: 'Londrina', uf: 'PR' },
  { name: 'Maringá', uf: 'PR' },
  { name: 'Ponta Grossa', uf: 'PR' },
  { name: 'Guarapuava', uf: 'PR' },
  { name: 'Chapecó', uf: 'SC' },
  { name: 'São Lourenço do Oeste', uf: 'SC' },
  { name: 'Dionísio Cerqueira', uf: 'SC' },
  { name: 'Xanxerê', uf: 'SC' },
  { name: 'Concórdia', uf: 'SC' },
  { name: 'Joinville', uf: 'SC' },
  { name: 'Florianópolis', uf: 'SC' },
  { name: 'Blumenau', uf: 'SC' },
  { name: 'Porto Alegre', uf: 'RS' },
  { name: 'Passo Fundo', uf: 'RS' },
  { name: 'Erechim', uf: 'RS' },
  { name: 'São Paulo', uf: 'SP' },
]

let cachedIbgeCities: BrazilianCity[] | null = null
let ibgeFetchPromise: Promise<BrazilianCity[]> | null = null

async function loadAllBrazilianCities(): Promise<BrazilianCity[]> {
  if (cachedIbgeCities) return cachedIbgeCities
  try {
    const saved = sessionStorage.getItem('rotta_ibge_cities_v1')
    if (saved) {
      const parsed = JSON.parse(saved)
      if (Array.isArray(parsed) && parsed.length > 100) {
        cachedIbgeCities = parsed
        return parsed
      }
    }
  } catch {
    // ignore
  }

  if (!ibgeFetchPromise) {
    ibgeFetchPromise = fetch(
      'https://servicodados.ibge.gov.br/api/v1/localidades/municipios?orderBy=nome'
    )
      .then((res) => (res.ok ? res.json() : []))
      .then((rows: any[]) => {
        if (!Array.isArray(rows) || rows.length === 0) return INITIAL_CITIES
        const mapped: BrazilianCity[] = rows
          .map((r) => ({
            name: String(r?.nome || '').trim(),
            uf: String(r?.microrregiao?.mesorregiao?.UF?.sigla || r?.['regiao-imediata']?.['regiao-intermediaria']?.UF?.sigla || '').trim(),
          }))
          .filter((c) => c.name && c.uf)
        if (mapped.length > 100) {
          cachedIbgeCities = mapped
          try {
            sessionStorage.setItem('rotta_ibge_cities_v1', JSON.stringify(mapped))
          } catch {
            // ignore quota
          }
          return mapped
        }
        return INITIAL_CITIES
      })
      .catch(() => INITIAL_CITIES)
  }

  return ibgeFetchPromise
}

interface CityAutocompleteInputProps {
  city: string
  state: string
  onChangeCityState: (city: string, state: string) => void
  placeholder?: string
}

export function CityAutocompleteInput({
  city,
  state,
  onChangeCityState,
  placeholder = 'Digite a cidade (ex: Francisco Beltrão)',
}: CityAutocompleteInputProps) {
  const [cities, setCities] = useState<BrazilianCity[]>(cachedIbgeCities || INITIAL_CITIES)
  const [inputValue, setInputValue] = useState(city)
  const [isOpen, setIsOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(0)
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    setInputValue(city)
  }, [city])

  useEffect(() => {
    let mounted = true
    loadAllBrazilianCities().then((list) => {
      if (mounted && list.length > 0) setCities(list)
    })
    return () => {
      mounted = false
    }
  }, [])

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const suggestions = useMemo(() => {
    const q = normalizeForSearch(inputValue)
    if (!q) {
      // Ao focar vazio, mostra as principais cidades da região primeiro
      return INITIAL_CITIES.slice(0, 8)
    }

    const startsWithPR: BrazilianCity[] = []
    const startsWithOther: BrazilianCity[] = []
    const containsAny: BrazilianCity[] = []

    for (const item of cities) {
      const normName = normalizeForSearch(item.name)
      const normFull = `${normName} ${item.uf.toLowerCase()}`
      if (normName.startsWith(q)) {
        if (item.uf === 'PR') startsWithPR.push(item)
        else startsWithOther.push(item)
      } else if (normFull.includes(q)) {
        containsAny.push(item)
      }
      if (startsWithPR.length + startsWithOther.length + containsAny.length >= 25) break
    }

    return [...startsWithPR, ...startsWithOther, ...containsAny].slice(0, 8)
  }, [cities, inputValue])

  const handleSelect = (item: BrazilianCity) => {
    setInputValue(item.name)
    onChangeCityState(item.name, item.uf)
    setIsOpen(false)
    setActiveIndex(0)
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!isOpen || suggestions.length === 0) return
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActiveIndex((prev) => (prev + 1) % suggestions.length)
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActiveIndex((prev) => (prev - 1 + suggestions.length) % suggestions.length)
    } else if (e.key === 'Enter') {
      e.preventDefault()
      handleSelect(suggestions[activeIndex] || suggestions[0])
    } else if (e.key === 'Escape') {
      setIsOpen(false)
    }
  }

  return (
    <div ref={containerRef} className="relative">
      <div className="relative flex items-center">
        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
          <MapPin size={15} />
        </div>
        <input
          type="text"
          value={inputValue}
          onFocus={() => setIsOpen(true)}
          onChange={(e) => {
            const val = e.target.value
            setInputValue(val)
            onChangeCityState(val, state)
            setIsOpen(true)
            setActiveIndex(0)
          }}
          onBlur={() => {
            if (inputValue.trim()) {
              const formatted = formatProperName(inputValue)
              setInputValue(formatted)
              onChangeCityState(formatted, state)
            }
          }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          autoComplete="off"
          className="w-full rounded-xl border border-slate-300/90 bg-white pl-9 pr-14 py-2.5 text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#00A8E8] focus:outline-none focus:ring-2 focus:ring-[#00A8E8]/20 transition-all"
        />
        {state && (
          <span className="absolute right-2.5 px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-[11px] font-mono font-extrabold text-[#18154B] pointer-events-none">
            {state.toUpperCase()}
          </span>
        )}
      </div>

      {isOpen && suggestions.length > 0 && (
        <div className="absolute left-0 right-0 mt-1.5 z-50 rounded-2xl bg-white border border-slate-200 shadow-xl overflow-hidden py-1 max-h-60 overflow-y-auto">
          {suggestions.map((item, idx) => {
            const isSelected =
              normalizeForSearch(item.name) === normalizeForSearch(city) && item.uf === state
            const isHighlighted = idx === activeIndex
            return (
              <button
                key={`${item.name}-${item.uf}`}
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault()
                  handleSelect(item)
                }}
                onMouseEnter={() => setActiveIndex(idx)}
                className={`w-full px-3.5 py-2 text-left text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                  isHighlighted
                    ? 'bg-blue-50 text-[#18154B] font-bold'
                    : 'text-slate-700 hover:bg-slate-50 font-medium'
                }`}
              >
                <span className="flex items-center gap-2 truncate">
                  <MapPin size={13} className={isHighlighted ? 'text-[#3568FD]' : 'text-slate-400'} />
                  <span className="truncate">{item.name}</span>
                </span>
                <span className="flex items-center gap-1.5 shrink-0">
                  <span className="px-1.5 py-0.5 rounded bg-slate-100 text-[10px] font-mono font-bold text-slate-600">
                    {item.uf}
                  </span>
                  {isSelected && <Check size={13} className="text-emerald-600" />}
                </span>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
