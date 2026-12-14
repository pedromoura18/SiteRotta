import { createClient } from '@sanity/client'
import * as fs from 'fs'
import * as os from 'os'
import * as path from 'path'
import { productsData } from '../src/data/site'

/**
 * =========================================================================
 * SEED SEGURA DE PRODUTOS PARA O SANITY CMS (NÃO SOBRESCREVE FOTOS EXISTENTES)
 * =========================================================================
 * - Verifica todos os produtos já existentes no Sanity (por _id e slug).
 * - Cria APENAS os modelos novos que ainda não existem no Studio, usando
 *   createIfNotExists() para garantir 0% de risco de apagar fotos já enviadas.
 * =========================================================================
 */

function loadEnv() {
  const envPath = path.resolve(process.cwd(), '.env')
  if (!fs.existsSync(envPath)) return
  for (const line of fs.readFileSync(envPath, 'utf-8').split('\n')) {
    const trimmed = line.trim()
    if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
      const [key, ...rest] = trimmed.split('=')
      if (!process.env[key.trim()]) {
        process.env[key.trim()] = rest.join('=').trim()
      }
    }
  }
}

function getSanityCliToken(): string | undefined {
  try {
    const cliCfgPath = path.join(os.homedir(), '.config', 'sanity', 'config.json')
    if (!fs.existsSync(cliCfgPath)) return undefined
    const cfg = JSON.parse(fs.readFileSync(cliCfgPath, 'utf-8'))
    return typeof cfg.authToken === 'string' && cfg.authToken.trim() ? cfg.authToken.trim() : undefined
  } catch {
    return undefined
  }
}

loadEnv()

const projectId = process.env.VITE_SANITY_PROJECT_ID || process.env.SANITY_PROJECT_ID || 'zaro3df8'
const dataset = process.env.VITE_SANITY_DATASET || process.env.SANITY_DATASET || 'production'
const token =
  process.env.SANITY_AUTH_TOKEN ||
  process.env.SANITY_WRITE_TOKEN ||
  getSanityCliToken()

async function runSafeProductSeed() {
  if (!token) {
    console.error('❌ Token do Sanity não encontrado. Faça login com "npx sanity login" ou informe SANITY_AUTH_TOKEN.')
    process.exit(1)
  }

  const client = createClient({
    projectId,
    dataset,
    apiVersion: '2024-03-01',
    token,
    useCdn: false,
  })

  console.log(`📡 Conectado ao Sanity (${projectId} / ${dataset})`)

  const existing = await client.fetch<Array<{ _id: string; slug?: string; title?: string; imgCount?: number }>>(
    `*[_type == "product"]{ _id, "slug": slug.current, title, "imgCount": count(images) }`
  )

  const existingSlugs = new Set(existing.map((e) => (e.slug || '').toLowerCase()).filter(Boolean))
  const existingIds = new Set(existing.map((e) => e._id))

  console.log(`🔎 Produtos já existentes no Sanity: ${existing.length} (todos serão 100% preservados com suas fotos).`)

  let created = 0
  let skipped = 0

  for (let i = 0; i < productsData.length; i++) {
    const p = productsData[i]
    const docId = `product-${p.id}`

    if (existingIds.has(docId) || existingSlugs.has(p.id.toLowerCase())) {
      skipped++
      continue
    }

    await client.createIfNotExists({
      _id: docId,
      _type: 'product',
      title: p.name,
      slug: { _type: 'slug', current: p.id },
      category: p.category,
      categoryLabel: p.categoryLabel,
      brand: p.brand,
      modelType: p.modelType,
      badge: p.badge,
      description: p.description,
      longDescription: p.longDescription,
      features: p.features,
      specs: p.specs.map((s, specIndex) => ({
        _key: `spec-${specIndex}`,
        label: s.label,
        value: s.value,
      })),
      order: i + 1,
    })

    console.log(`  ✅ Criado no Sanity: ${p.name} (slug: ${p.id})`)
    created++
  }

  console.log(`\n🎉 Seed segura concluída!`)
  console.log(`   • Novos produtos criados: ${created}`)
  console.log(`   • Produtos existentes preservados intactos: ${skipped}`)
  console.log(`   • Total agora no Sanity: ${existing.length + created}`)
}

runSafeProductSeed().catch((err) => {
  console.error('❌ Erro ao executar seed de produtos:', err)
  process.exit(1)
})
