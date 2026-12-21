/**
 * Utilitários de padronização de nomes próprios, empresas, cidades e endereços (PT-BR).
 * Transforma entradas como "empresa123" -> "Empresa123", "joao da silva" -> "Joao da Silva",
 * preservando preposições minúsculas e siglas empresariais/estaduais em maiúscula.
 */

const LOWERCASE_CONNECTORS = new Set([
  'de',
  'da',
  'do',
  'dos',
  'das',
  'e',
  'em',
  'na',
  'no',
  'nas',
  'nos',
  'com',
  'por',
  'para',
  'a',
  'o',
  'as',
  'os',
])

const UPPERCASE_ACRONYMS = new Set([
  'LTDA',
  'ME',
  'EPP',
  'EIRELI',
  'MEI',
  'S/A',
  'S.A.',
  'SA',
  'SS',
  'TI',
  'PDV',
  'CNPJ',
  'CPF',
  'CSC',
  'JB',
  'FB',
  'PR',
  'SC',
  'RS',
  'SP',
  'RJ',
  'MG',
  'ES',
  'BA',
  'PE',
  'CE',
  'DF',
  'GO',
  'MT',
  'MS',
  'AM',
  'PA',
  'MA',
  'PB',
  'RN',
  'AL',
  'SE',
  'PI',
  'TO',
  'RO',
  'AC',
  'AP',
  'RR',
])

function capitalizeWord(word: string, isFirst: boolean): string {
  if (!word) return ''
  // Trata palavras compostas com hífen ou parênteses, ex: "(fb)", "sao-paulo", "d'oeste"
  if (word.startsWith('(') && word.endsWith(')') && word.length > 2) {
    return `(${capitalizeWord(word.slice(1, -1), true)})`
  }

  const upper = word.toUpperCase()
  if (UPPERCASE_ACRONYMS.has(upper)) {
    return upper
  }

  const lower = word.toLowerCase()
  if (!isFirst && LOWERCASE_CONNECTORS.has(lower)) {
    return lower
  }

  if (lower.includes("d'") && lower.length > 2) {
    const idx = lower.indexOf("d'")
    return lower.slice(0, idx) + "d'" + lower.charAt(idx + 2).toUpperCase() + lower.slice(idx + 3)
  }

  if (lower.includes('-')) {
    return lower
      .split('-')
      .map((part, idx) => (part ? capitalizeWord(part, idx === 0) : ''))
      .join('-')
  }

  return lower.charAt(0).toUpperCase() + lower.slice(1)
}

/**
 * Formata nome de pessoa, empresa, cidade ou endereço com primeira letra maiúscula inteligente.
 * Ex: "empresa123" -> "Empresa123", "pedro augusto moura" -> "Pedro Augusto Moura"
 */
export function formatProperName(input?: string | null): string {
  const cleaned = String(input || '')
    .trim()
    .replace(/\s+/g, ' ')
  if (!cleaned) return ''

  return cleaned
    .split(' ')
    .map((word, index) => capitalizeWord(word, index === 0))
    .join(' ')
}

/**
 * Formata nome de empresa preservando acronimos comerciais (LTDA, ME, EPP, S/A...)
 */
export function formatCompanyName(input?: string | null): string {
  return formatProperName(input)
}

/**
 * Normaliza string para busca sem acentos (ex: "Francisco Beltrão" -> "francisco beltrao")
 */
export function normalizeForSearch(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}
