import type { ClientContract, ClientEquipment } from '../types/clientPortal'

export interface CatalogModelEntry {
  key: string
  brand: string
  model: string
  colorMode: 'monochrome' | 'colorful'
  technology: 'Laser' | 'Jato de Tinta'
  inStockCount: number
  inUseCount: number
  stockUnits: ClientEquipment[]
}

export function inferTechnology(brand: string, model: string): 'Laser' | 'Jato de Tinta' {
  const s = `${brand} ${model}`.toLowerCase()
  if (
    s.includes('epson') ||
    s.includes('ecotank') ||
    /dcp-t\d|mfc-t\d|wf-|l\d{4}/.test(s)
  ) {
    return 'Jato de Tinta'
  }
  return 'Laser'
}

/**
 * Monta a lista unificada de TODOS os equipamentos/modelos que a Rotta loca:
 * 1) Unidades físicas em Estoque (printwayyStatus === 'inDealer' ou sem companyId)
 * 2) Todos os modelos únicos já locados em clientes (PrintWayy + Contratos),
 *    indicando quantos estão em estoque e quantos estão em uso (sob encomenda).
 */
export function buildRottaEquipmentCatalog(
  equipments: ClientEquipment[],
  contracts: ClientContract[] = []
): {
  stockUnits: ClientEquipment[]
  catalogModels: CatalogModelEntry[]
} {
  const stockUnits = equipments.filter(
    (e) => e.printwayyStatus === 'inDealer' || !e.companyId
  )

  const map = new Map<string, CatalogModelEntry>()

  const upsertModel = (
    rawBrand: string,
    rawModel: string,
    colorMode: 'monochrome' | 'colorful',
    isStock: boolean,
    stockUnit?: ClientEquipment
  ) => {
    const brand = (rawBrand || '').trim()
    const model = (rawModel || '').trim()
    if (!model || model === '—') return

    const key = `${brand.toLowerCase()}::${model.toLowerCase()}`
    const existing = map.get(key)
    if (existing) {
      if (isStock) {
        existing.inStockCount += 1
        if (stockUnit) existing.stockUnits.push(stockUnit)
      } else {
        existing.inUseCount += 1
      }
      if (colorMode === 'colorful') existing.colorMode = 'colorful'
    } else {
      map.set(key, {
        key,
        brand: brand || 'Equipamento',
        model,
        colorMode,
        technology: inferTechnology(brand, model),
        inStockCount: isStock ? 1 : 0,
        inUseCount: isStock ? 0 : 1,
        stockUnits: stockUnit ? [stockUnit] : [],
      })
    }
  }

  for (const eq of equipments) {
    const isStock = eq.printwayyStatus === 'inDealer' || !eq.companyId
    upsertModel(
      eq.brand,
      eq.model,
      eq.colorMode === 'colorful' ? 'colorful' : 'monochrome',
      isStock,
      isStock ? eq : undefined
    )
  }

  // Garante que modelos presentes em contratos fora do PrintWayy (ex: CUSTON P3, CONTROL ID PRINT ID TOUCH) também apareçam
  const seenEquipmentIds = new Set(equipments.map((e) => e.id))
  for (const ct of contracts) {
    for (const pr of ct.printers || []) {
      if (seenEquipmentIds.has(pr.id)) continue
      upsertModel(
        pr.manufacturerName,
        pr.modelName,
        pr.colorMode === 'colorful' ? 'colorful' : 'monochrome',
        false
      )
    }
  }

  // Ordena: modelos com unidades em estoque primeiro, depois mais usados no parque
  const catalogModels = Array.from(map.values()).sort((a, b) => {
    if (b.inStockCount !== a.inStockCount) return b.inStockCount - a.inStockCount
    if (b.inUseCount !== a.inUseCount) return b.inUseCount - a.inUseCount
    return `${a.brand} ${a.model}`.localeCompare(`${b.brand} ${b.model}`)
  })

  return { stockUnits, catalogModels }
}
