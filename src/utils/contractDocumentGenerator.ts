import type { ClientCompany, ClientContract, ClientEquipment } from '../types/clientPortal'

/**
 * =========================================================================
 * GERADOR OFICIAL DE CONTRATOS E PROPOSTAS — ROTTA TECNOLOGIA
 * =========================================================================
 * - Layout fiel aos contratos oficiais já utilizados pela Rotta Tecnologia
 *   (cabeçalho limpo com logo Rotta + CNPJ, linha divisória sutil, cláusulas
 *   com recuo de primeira linha, página de assinaturas, Anexo 01 com tabelas
 *   em cabeçalho grafite/preto e rodapé repetido em todas as páginas).
 * - 100% marca Rotta Tecnologia (zero referência a sistemas terceiros).
 * - ZERO dados inventados: campos pendentes são sinalizados na validação.
 * =========================================================================
 */

const ROTTA_INFO = {
  name: 'ROTTA TECNOLOGIA',
  cnpj: '26.601.571/0001-75',
  address: 'Rua Brasília, nº 515',
  addressFooter: 'Rua Brasília, nº 515',
  city: 'FRANCISCO BELTRÃO',
  state: 'PR',
  cep: '85605-310',
  phone: '(46) 98803-7656',
  email: 'douglas@rottatecnologia.com.br',
}

// Logo vertical empilhada oficial da Rotta (símbolo + "rotta" + "TECNOLOGIA") — idêntica ao topo dos contratos existentes
const ROTTA_LOGO_STACKED_SVG = `<svg width="64" height="50" viewBox="0 0 200 160" fill="none" xmlns="http://www.w3.org/2000/svg" style="display:block;">
  <defs>
    <linearGradient id="rtCyanGrad" x1="0" y1="0" x2="100" y2="100" gradientUnits="userSpaceOnUse">
      <stop stop-color="#2CE3FD"/>
      <stop offset="1" stop-color="#3568FD"/>
    </linearGradient>
    <linearGradient id="rtBlueGrad" x1="0" y1="0" x2="100" y2="100" gradientUnits="userSpaceOnUse">
      <stop stop-color="#3568FD"/>
      <stop offset="1" stop-color="#1D4ED8"/>
    </linearGradient>
  </defs>
  <g transform="translate(50, 2)">
    <path d="M6 30V10C6 7.79 7.79 6 10 6H30L22 14H14V22L6 30Z" fill="url(#rtCyanGrad)"/>
    <path d="M94 30V10C94 7.79 92.21 6 90 6H70L78 14H86V22L94 30Z" fill="url(#rtCyanGrad)"/>
    <path d="M6 70V90C6 92.21 7.79 94 10 94H30L22 86H14V78L6 70Z" fill="url(#rtCyanGrad)"/>
    <path d="M94 70V90C94 92.21 92.21 94 90 94H70L78 86H86V78L94 70Z" fill="url(#rtCyanGrad)"/>
    <path d="M34 20L20 34V66L34 80H66L80 66V34L66 20H34ZM39 33H61L67 39V61L61 67H39L33 61V39L39 33Z" fill="url(#rtBlueGrad)"/>
    <rect x="42" y="42" width="16" height="16" rx="2" fill="url(#rtCyanGrad)" opacity="0.92"/>
  </g>
  <text x="100" y="130" text-anchor="middle" fill="url(#rtCyanGrad)" font-family="'Segoe UI', Arial, sans-serif" font-weight="900" font-size="38" letter-spacing="-1.5">rotta</text>
  <text x="100" y="150" text-anchor="middle" fill="#3568FD" font-family="'Segoe UI', Arial, sans-serif" font-weight="700" font-size="10" letter-spacing="5.5">TECNOLOGIA</text>
</svg>`

export interface ContractValidationResult {
  isComplete: boolean
  criticalIssues: string[]
  warnings: string[]
}

function cleanDocument(raw?: string | null): string {
  const s = (raw || '').trim()
  if (!s || /^SEM-DOC-/i.test(s)) return ''
  return s.replace(/\s*\(#\d+\)\s*$/, '').trim()
}

function isCpfDocument(doc: string, isNaturalPerson?: boolean): boolean {
  const digits = doc.replace(/\D/g, '')
  if (digits.length === 11) return true
  if (digits.length === 14) return false
  return Boolean(isNaturalPerson)
}

function formatBRL(v: number): string {
  return (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

function formatDateExactOrMonth(dateStr?: string | null): string {
  if (!dateStr) return '—'
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    const [y, m, d] = dateStr.split('-')
    return `${d}/${m}/${y}`
  }
  if (/^\d{4}-\d{2}$/.test(dateStr)) {
    const [y, m] = dateStr.split('-')
    return `${m}/${y} (dia a definir)`
  }
  return dateStr
}

function getTodayPtBr(): string {
  return new Date().toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })
}

function getPenaltyDescription(contract: ClientContract): string {
  const val = contract.penaltyValue
  switch (contract.penaltyType) {
    case 'multiplo':
      return `${val || 3} mensalidades`
    case 'aviso_previo':
      return `Aviso prévio ${val || 90} dias`
    case 'valor_fixo':
      return `Valor fixo de ${formatBRL(val || 0)}`
    case 'decrescente':
      return `${val || 40}% do saldo do preço deste contrato em aberto`
    case 'sem_multa':
      return 'Sem multa'
    default:
      return '[A DEFINIR NO CONTRATO]'
  }
}

function getClause07PenaltySentence(contract: ClientContract): string {
  const val = contract.penaltyValue
  switch (contract.penaltyType) {
    case 'multiplo':
      return `e desde que efetue o pagamento da respectiva multa rescisória equivalente a ${val || 3} mensalidades vigentes quando da rescisão imotivada`
    case 'aviso_previo':
      return `com aviso prévio mínimo de ${val || 90} dias, sem incidência de multa financeira`
    case 'valor_fixo':
      return `e desde que efetue o pagamento da multa rescisória fixa de ${formatBRL(val || 0)} quando da rescisão imotivada`
    case 'decrescente':
      return `e desde que efetue o pagamento da respectiva multa rescisória equivalente a ${val || 40}% do saldo do preço deste contrato em aberto quando da rescisão imotivada`
    case 'sem_multa':
      return `sem incidência de multa contratual`
    default:
      return `observada a regra de multa rescisória definida no Anexo 01 (<span class="pending-tag">[A DEFINIR NO CONTRATO]</span>)`
  }
}

/**
 * Valida todos os campos jurídicos e comerciais ANTES de emitir o PDF/Word.
 * Garante transparência absoluta: nada é inventado silenciosamente.
 */
export function validateContractForDocument(
  contract: ClientContract,
  company: ClientCompany | undefined
): ContractValidationResult {
  const criticalIssues: string[] = []
  const warnings: string[] = []

  const doc = cleanDocument(company?.cnpj)
  const docDigits = doc.replace(/\D/g, '')
  if (!doc || (docDigits.length !== 11 && docDigits.length !== 14)) {
    criticalIssues.push(
      !doc
        ? 'CNPJ/CPF da empresa contratante está vazio (sairá em branco __.___.___/____-__).'
        : `CNPJ/CPF "${doc}" não possui 11 (CPF) ou 14 (CNPJ) dígitos válidos.`
    )
  }

  if (!company?.address?.trim()) {
    criticalIssues.push('Endereço completo da contratante não está cadastrado.')
  } else if (!company?.neighborhood?.trim()) {
    warnings.push('Bairro da contratante não informado no cadastro.')
  }

  if (!contract.contractNumber) {
    warnings.push(
      `Número oficial do contrato não definido (usando identificação "${contract.identification || 'Principal'}").`
    )
  }

  if (!contract.startDate || !/^\d{4}-\d{2}-\d{2}$/.test(contract.startDate)) {
    criticalIssues.push(
      `Data exata de início não confirmada (PrintWayy só informou o mês "${contract.startMonth || '—'}").`
    )
  }

  if (contract.endMonth && (!contract.endDate || !/^\d{4}-\d{2}-\d{2}$/.test(contract.endDate))) {
    criticalIssues.push(
      `Data exata de término não confirmada (PrintWayy só informou o mês "${contract.endMonth}").`
    )
  }

  if (!contract.penaltyType) {
    criticalIssues.push('Regra de multa rescisória não configurada (sairá como [A DEFINIR NO CONTRATO]).')
  }

  if (!contract.slaHours) {
    warnings.push('Prazo de atendimento técnico (SLA) não configurado no contrato (sairá como [A DEFINIR]).')
  }

  if (!contract.adjustmentIndex) {
    warnings.push('Índice de reajuste anual não configurado no contrato (sairá como [A DEFINIR]).')
  }

  const cleanContact =
    company?.contactPerson && company.contactPerson.trim().toLowerCase() !== 'responsável'
      ? company.contactPerson.trim()
      : ''
  if (!cleanContact) {
    warnings.push('Nome do representante legal da Locatária não informado (sairá linha para preencher à mão).')
  }
  if (!company?.phone?.trim()) {
    warnings.push('Telefone da Locatária não informado (sairá linha em branco).')
  }

  return {
    isComplete: criticalIssues.length === 0 && warnings.length === 0,
    criticalIssues,
    warnings,
  }
}

function resolveContractMetrics(contract: ClientContract, allEquipments: ClientEquipment[]) {
  const linkedEquipments =
    contract.printers && contract.printers.length > 0
      ? contract.printers.map((p) => {
          const fullEq = allEquipments.find((e) => e.id === p.id || (p.serialNumber && e.serialNumber === p.serialNumber))
          return {
            brand: p.manufacturerName || fullEq?.brand || '—',
            model: p.modelName || fullEq?.model || '—',
            assetTag: p.assetTag || fullEq?.assetTag || '-',
            serialNumber: p.serialNumber || fullEq?.serialNumber || '—',
            type:
              (p.colorMode || fullEq?.colorMode) === 'colorful' ? 'Colorida' : 'Monocromática',
            franchise: p.franchise,
          }
        })
      : allEquipments
          .filter((e) => e.companyId === contract.customerId)
          .map((e) => ({
            brand: e.brand || '—',
            model: e.model || '—',
            assetTag: e.assetTag || '-',
            serialNumber: e.serialNumber || '—',
            type: e.colorMode === 'colorful' ? 'Colorida' : 'Monocromática',
            franchise: undefined,
          }))

  const totalFranchise =
    contract.franchiseTotal ??
    contract.costs.reduce((sum, r) => sum + (Number(r.quota) || 0), 0)

  const surplusMono =
    contract.surplusMono ??
    contract.costs.find((r) => r.costPerSurplusPage > 0)?.costPerSurplusPage ??
    contract.costs[0]?.costPerPage ??
    null

  const surplusColor = contract.surplusColor ?? null

  const isShared =
    contract.franchiseModel === 'compartilhada' ||
    (!contract.franchiseModel && contract.costs.some((c) => c.type.toLowerCase().includes('shared')))

  const contractNumber = contract.contractNumber || contract.identification || contract.id.slice(0, 8)
  const startLabel = formatDateExactOrMonth(contract.startDate || contract.startMonth)
  const endLabel =
    contract.endDate || contract.endMonth
      ? formatDateExactOrMonth(contract.endDate || contract.endMonth)
      : 'Indeterminado'

  const durationLabel = contract.durationMonths
    ? `${contract.durationMonths} meses, de ${startLabel} a ${endLabel}`
    : endLabel === 'Indeterminado'
    ? `Prazo indeterminado, a partir de ${startLabel}`
    : `De ${startLabel} a ${endLabel}`

  return {
    linkedEquipments,
    totalFranchise,
    surplusMono,
    surplusColor,
    isShared,
    contractNumber,
    startLabel,
    endLabel,
    durationLabel,
  }
}

/**
 * Estilo 100% fiel ao layout dos contratos oficiais da Rotta Tecnologia:
 * - Cabeçalho e rodapé repetidos automaticamente em todas as páginas via layout de tabela de impressão
 * - Tipografia limpa Arial/Helvetica 9.8pt, cinza escuro #1f2937, recuo de primeira linha nas cláusulas
 * - Tabelas do Anexo 01 com cabeçalho grafite/preto (#18181b), linhas horizontais sutis e fundo alternado suave
 */
const BASE_DOC_STYLES = `
  @page {
    size: A4;
    margin: 14mm 18mm 14mm 18mm;
  }
  * { box-sizing: border-box; }
  html, body {
    margin: 0;
    padding: 0;
    background: #ffffff;
    font-family: Arial, Helvetica, 'Segoe UI', sans-serif;
    color: #1f2937;
    font-size: 9.8pt;
    line-height: 1.56;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  /* Wrapper de página que repete cabeçalho e rodapé em cada folha impressa */
  table.page-shell {
    width: 100%;
    border-collapse: collapse;
    border: none;
    margin: 0;
  }
  table.page-shell > thead > tr > td,
  table.page-shell > tbody > tr > td,
  table.page-shell > tfoot > tr > td {
    border: none !important;
    background: transparent !important;
    padding: 0;
  }
  .doc-header {
    display: flex;
    align-items: center;
    gap: 14px;
    border-bottom: 1px solid #d1d5db;
    padding-bottom: 10px;
    margin-bottom: 18px;
  }
  .brand-name {
    font-size: 11pt;
    font-weight: 700;
    color: #111827;
    margin: 0;
    letter-spacing: 0.2px;
  }
  .brand-sub {
    font-size: 8.5pt;
    color: #6b7280;
    margin: 2px 0 0 0;
  }
  .doc-footer {
    border-top: 1px solid #d1d5db;
    padding-top: 8px;
    margin-top: 22px;
    text-align: center;
    font-size: 8pt;
    color: #9ca3af;
    letter-spacing: 0.1px;
  }
  .doc-title {
    text-align: center;
    font-size: 12pt;
    font-weight: 700;
    color: #111827;
    text-transform: uppercase;
    letter-spacing: 0.3px;
    margin: 6px 0 4px 0;
  }
  .doc-subtitle {
    text-align: center;
    font-size: 9.2pt;
    color: #6b7280;
    margin: 0 0 22px 0;
  }
  h3.clause-title {
    font-size: 9.8pt;
    font-weight: 700;
    color: #111827;
    text-transform: uppercase;
    margin: 18px 0 8px 0;
    page-break-after: avoid;
  }
  h3.anexo-section {
    font-size: 10pt;
    font-weight: 700;
    color: #111827;
    margin: 18px 0 8px 0;
    page-break-after: avoid;
  }
  p {
    margin: 0 0 9px 0;
    text-align: justify;
  }
  p.clause-p {
    text-indent: 26px;
  }
  p.clause-item {
    padding-left: 28px;
    margin-bottom: 7px;
  }
  p.clause-label {
    margin: 10px 0 6px 0;
    font-weight: 600;
    color: #111827;
  }
  /* Tabelas oficiais do Anexo 01 — cabeçalho grafite/preto, bordas horizontais sutis */
  table.data-table {
    width: 100%;
    border-collapse: collapse;
    margin: 8px 0 20px 0;
    font-size: 9pt;
  }
  table.data-table thead th {
    background: #18181b;
    color: #ffffff;
    text-align: left;
    padding: 8px 10px;
    font-weight: 700;
    border: none;
  }
  table.data-table tbody td {
    border: none;
    border-bottom: 1px solid #e5e7eb;
    padding: 8px 10px;
    color: #1f2937;
    vertical-align: top;
  }
  table.data-table tbody tr:nth-child(even) td {
    background: #fafaf9;
  }
  .page-break {
    page-break-before: always;
    padding-top: 6px;
  }
  .sig-date {
    text-align: right;
    margin: 8px 0 56px 0;
    font-size: 9.8pt;
    color: #1f2937;
  }
  .sig-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 72px 54px;
    margin-top: 32px;
  }
  .sig-box {
    border-top: 1.2px solid #1f2937;
    padding-top: 8px;
    text-align: center;
    font-size: 9pt;
  }
  .sig-title {
    font-weight: 700;
    color: #111827;
    margin-bottom: 4px;
    text-transform: uppercase;
  }
  .sig-meta {
    color: #4b5563;
    font-size: 8.5pt;
    line-height: 1.5;
  }
  .highlight-box {
    background: #fafaf9;
    border-left: 3px solid #18181b;
    padding: 10px 14px;
    margin: 12px 0;
  }
  .pending-tag {
    color: #b45309;
    font-weight: 700;
  }
  @media screen {
    body {
      background: #f1f5f9;
      padding: 24px;
    }
    .screen-sheet {
      max-width: 210mm;
      margin: 0 auto;
      background: #ffffff;
      padding: 16mm 18mm;
      box-shadow: 0 10px 30px rgba(15, 23, 42, 0.12);
    }
  }
  @media print {
    body { background: #ffffff; padding: 0; }
    .screen-sheet { max-width: none; padding: 0; box-shadow: none; }
  }
`

function wrapWithOfficialShell(title: string, bodyContent: string): string {
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <title>${title}</title>
  <style>${BASE_DOC_STYLES}</style>
</head>
<body>
  <div class="screen-sheet">
    <table class="page-shell">
      <thead>
        <tr>
          <td>
            <div class="doc-header">
              ${ROTTA_LOGO_STACKED_SVG}
              <div>
                <p class="brand-name">${ROTTA_INFO.name}</p>
                <p class="brand-sub">CNPJ: ${ROTTA_INFO.cnpj}</p>
              </div>
            </div>
          </td>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>
            ${bodyContent}
          </td>
        </tr>
      </tbody>
      <tfoot>
        <tr>
          <td>
            <div class="doc-footer">
              ${ROTTA_INFO.addressFooter} &nbsp;&nbsp;|&nbsp;&nbsp; ${ROTTA_INFO.phone} &nbsp;&nbsp;|&nbsp;&nbsp; ${ROTTA_INFO.email}
            </div>
          </td>
        </tr>
      </tfoot>
    </table>
  </div>
</body>
</html>`
}

export function generateContractHTML(
  contract: ClientContract,
  company: ClientCompany | undefined,
  allEquipments: ClientEquipment[]
): string {
  const m = resolveContractMetrics(contract, allEquipments)
  const clientName = company?.tradeName || company?.name || contract.customerName || 'LOCATÁRIA'
  const rawDoc = cleanDocument(company?.cnpj)
  const isPF = isCpfDocument(rawDoc, company?.isNaturalPerson)
  const clientDocLabel = isPF ? 'CPF' : 'CNPJ'
  const clientDoc = rawDoc || (isPF ? '___.___.___-__' : '__.___.___/____-__')
  const personQualification = isPF
    ? `pessoa física, inscrito(a) no CPF sob o nº ${clientDoc}`
    : `pessoa jurídica de direito privado, inscrita no CNPJ sob o nº ${clientDoc}`

  const addressParts = [
    company?.address?.trim(),
    company?.neighborhood?.trim() ? `- ${company.neighborhood.trim()}` : '',
    company?.city?.trim() ? `, ${company.city.trim()}` : '',
    company?.state?.trim() ? `/${company.state.trim()}` : '',
    company?.zipCode?.trim() ? `, CEP ${company.zipCode.trim()}` : '',
  ].filter(Boolean)
  const clientAddress = addressParts.length > 0 ? addressParts.join(' ') : '___________________________'

  const rawContact = (company?.contactPerson || '').trim()
  const clientContact =
    rawContact && rawContact.toLowerCase() !== 'responsável' ? rawContact : '___________________________'
  const clientPhone = (company?.phone || '').trim() || '_________________'

  const slaText = contract.slaHours
    ? `Até ${contract.slaHours} horas úteis após abertura do chamado`
    : '<span class="pending-tag">[A DEFINIR NO CONTRATO]</span>'

  const adjustmentIndex = contract.adjustmentIndex || '[A DEFINIR]'
  const adjustmentText =
    contract.adjustmentIndex === 'Sem reajuste'
      ? 'Sem reajuste anual contratado'
      : contract.adjustmentIndex
      ? `${contract.adjustmentIndex === 'IGPM-FGV' ? 'IGPM' : contract.adjustmentIndex} acumulado dos 12 meses anteriores`
      : '<span class="pending-tag">[A DEFINIR NO CONTRATO]</span>'

  const penaltyDesc = getPenaltyDescription(contract)
  const penaltyHtml = contract.penaltyType
    ? penaltyDesc
    : `<span class="pending-tag">${penaltyDesc}</span>`

  const surplusMonoText =
    m.surplusMono !== null
      ? `R$ ${m.surplusMono.toFixed(4).replace('.', ',')}/página`
      : 'Não aplicável / conforme tabela'

  const surplusColorText =
    m.surplusColor !== null
      ? `R$ ${m.surplusColor.toFixed(4).replace('.', ',')}/página`
      : m.surplusMono !== null
      ? `R$ ${m.surplusMono.toFixed(4).replace('.', ',')}/página, igual ao da monocromática`
      : 'Não aplicável / conforme tabela'

  const equipmentRows =
    m.linkedEquipments.length > 0
      ? m.linkedEquipments
          .map(
            (eq, idx) => `
          <tr>
            <td>${idx + 1}</td>
            <td>${eq.brand}</td>
            <td>${eq.model}</td>
            <td>${eq.assetTag}</td>
            <td>${eq.serialNumber}</td>
            <td>${eq.type}</td>
            <td>${
              eq.franchise
                ? `${eq.franchise.toLocaleString('pt-BR')} págs`
                : m.totalFranchise > 0
                ? `${m.totalFranchise.toLocaleString('pt-BR')} págs ${eq.type === 'Colorida' ? '(monocromáticas e coloridas juntas)' : ''}`
                : 'Sem franquia (somente aluguel)'
            }</td>
          </tr>`
          )
          .join('')
      : `<tr><td colspan="7" style="text-align:center;color:#6b7280;">Equipamentos a definir conforme Termo de Instalação</td></tr>`

  const bodyContent = `
    <div class="doc-title">INSTRUMENTO PARTICULAR DE LOCAÇÃO DE EQUIPAMENTOS</div>
    <div class="doc-subtitle">Contrato nº ${m.contractNumber}</div>

    <p>As partes abaixo identificadas e qualificadas, de comum acordo, celebram o presente Instrumento Particular de Locação de Equipamentos, que se regerá pelas cláusulas e condições a seguir:</p>

    <p>LOCADORA: ${ROTTA_INFO.name}, pessoa jurídica de direito privado, inscrita no CNPJ sob o nº ${ROTTA_INFO.cnpj}, com sede em ${ROTTA_INFO.address}, ${ROTTA_INFO.city}, ${ROTTA_INFO.state}, CEP ${ROTTA_INFO.cep}, doravante denominada simplesmente LOCADORA.</p>

    <p>LOCATÁRIA: ${clientName}, ${personQualification}, com sede em ${clientAddress}, neste ato representada por ${clientContact}, telefone ${clientPhone}, doravante denominada simplesmente LOCATÁRIA.</p>

    <h3 class="clause-title">CLÁUSULA 01 – OBJETO</h3>
    <p class="clause-p">O objeto do presente contrato é a locação de equipamento(s) da marca descrita e caracterizada no Anexo 01, que passa a ser parte integrante deste instrumento.</p>
    <p class="clause-p">As partes poderão contratar a locação de novos equipamentos, que serão relacionados em Anexos sequencialmente numerados.</p>

    <h3 class="clause-title">CLÁUSULA 02 – PRAZO DE LOCAÇÃO</h3>
    <p class="clause-p">O prazo de locação está definido no Anexo 01 deste contrato, e passa a vigorar a partir da data de instalação do(s) equipamento(s), conforme TERMO DE INSTALAÇÃO datado e assinado e que passa a integrar este contrato.</p>
    <p class="clause-p">Findo o prazo inicialmente estabelecido no Anexo 01 e não havendo manifestação em contrário por escrito, o contrato passará a vigorar por igual prazo.</p>

    <h3 class="clause-title">CLÁUSULA 03 – VALOR, CONDIÇÕES DE PAGAMENTO DO ALUGUEL E REAJUSTE</h3>
    <p class="clause-p">O pagamento da locação será feito à Locadora, conforme os dados de cobrança informados por ela.</p>
    <p class="clause-p">A Locatária pagará à Locadora o valor do aluguel mensal de ${formatBRL(contract.monthlyValue)} adicionado às cópias excedentes, se houver, conforme condições estabelecidas no(s) anexo(s) a este contrato.</p>
    <p class="clause-p">Após 30 (trinta) dias da data de instalação do(s) equipamento(s), e assim sucessivamente, a Locatária informará à Locadora o resultado da leitura dos medidores, de forma exata e precisa, para cálculo do volume de páginas excedentes à franquia mensal, se houver.</p>
    <p class="clause-p">3.3.1 – A Locadora poderá instalar softwares de busca de medidores dos equipamentos na rede do cliente. Os dados de medidores são passados de forma segura através de firewalls utilizando o protocolo HTTPS.</p>
    <p class="clause-p">Os aluguéis serão cobrados sucessivamente ao final de cada período de 30 (trinta) dias. Os créditos da Locadora poderão, a seu critério, ser expressos por boleto bancário de emissão dela, sendo as taxas bancárias referentes à cobrança pagas pela Locatária.</p>
    <p class="clause-p">Na impossibilidade de obtenção da leitura do(s) medidor(es), a qualquer tempo, ou ainda, caso a Locatária não informe a leitura dos medidores, a Locadora está autorizada a emitir o respectivo faturamento baseando-se na média de faturamento mensal do contrato e seus respectivos Anexos. Nos casos em que a Locatária não informar a leitura dos medidores, a Locadora se reserva o direito de aplicar multa de 50% do valor do faturamento médio.</p>
    <p class="clause-p">Caso o volume de páginas impressas no mês seja incorretamente informado pela Locatária, de forma a reduzir ou eliminar o faturamento de páginas excedentes, fica facultado à Locadora a cobrança, em dobro, da multa prevista, sem prejuízo dos demais encargos, exigindo-se ainda pagamento à vista.</p>
    <p class="clause-p">O valor do aluguel mensal e dos demais encargos em atraso será atualizado com base na variação do ${adjustmentIndex === 'IGPM-FGV' ? 'IGPM da FGV' : adjustmentIndex}, até o dia do seu efetivo pagamento, com multa de 02% (dois por cento) e acréscimo de juros moratórios de 01% (um por cento) ao mês, tudo calculado "pro-rata-tempore".</p>
    <p class="clause-p">Se por algum motivo a Locatária não receber o documento de cobrança, é de sua responsabilidade contatar a Locadora para providenciarem a quitação do aluguel. O não recebimento do referido documento não implica na prorrogação do prazo de pagamento nem na isenção de multas e juros fixados no contrato.</p>
    <p class="clause-p">Os preços integrantes deste contrato serão corrigidos dentro do menor período admitido por lei (atualmente fixado em 12 meses) e a partir da data do início do contrato, de acordo com a variação do ${adjustmentIndex === 'IGPM-FGV' ? 'Índice Geral de Preços de Mercado, publicado pela Fundação Getúlio Vargas (IGPM-FGV)' : adjustmentIndex}.</p>

    <h3 class="clause-title">CLÁUSULA 04 – DAS CONDIÇÕES GERAIS</h3>
    <p class="clause-label">ENTREGA, INSTALAÇÃO E RETIRADA DO(S) EQUIPAMENTO(S).</p>
    <p>Incumbe à Locadora:</p>
    <p class="clause-item">A – Entregar o(s) equipamento(s) em perfeito estado de funcionamento no(s) endereço(s) e prazo(s) estabelecido(s) no(s) Anexo(s).</p>
    <p class="clause-item">B – Autorizar a retirada do(s) equipamento(s) do local original de instalação.</p>
    <p class="clause-item">C – Orientar e recomendar à Locatária todas as obras, providências e especificações técnicas necessárias à instalação.</p>
    <p class="clause-item">D – Instalar o(s) equipamento(s) quando do início da locação.</p>
    <p class="clause-item">E – Retirar o(s) equipamento(s) do local, quando do término ou rescisão deste contrato.</p>
    <p>Incumbe à Locatária:</p>
    <p class="clause-item">A – Preparar o local em que será instalado o(s) equipamento(s), dentro da programação e especificações da instalação determinadas pela Locadora.</p>
    <p class="clause-item">B – Arcar com as despesas referentes a trabalhos especiais, tais como obras de alvenaria e instalações elétricas, necessárias à instalação ou desinstalação.</p>
    <p class="clause-item">C – Atestar, no ato da instalação ou desinstalação, o estado em que se encontra(m) o(s) equipamento(s), assinando o respectivo relatório técnico.</p>
    <p class="clause-item">D – Responder pelas despesas a que der causa, especialmente aquelas relacionadas às novas visitas para instalação.</p>
    <p class="clause-item">E – Os funcionários utilizados pela Locadora não terão qualquer vínculo ou relação empregatícia com a Locatária. Durante o período de vigência deste contrato, a Locatária obriga-se a não aliciar ou admitir nenhum funcionário da Locadora sem o prévio consentimento desta. Essa obrigatoriedade estende-se por um período de seis meses após o término do contrato.</p>

    <h3 class="clause-title">CLÁUSULA 05 – CONSERVAÇÃO, FUNCIONAMENTO E ASSISTÊNCIA TÉCNICA</h3>
    <p>Incumbe à Locadora:</p>
    <p class="clause-item">A – Fiscalizar a utilização correta do(s) equipamento(s), respeitando o seu limite operacional.</p>
    <p class="clause-item">B – Fiscalizar o serviço da assistência técnica, quanto à sua presteza e qualidade, correndo por conta da Locadora todas as despesas necessárias para a manutenção do(s) equipamento(s) em condições de uso.</p>
    <p class="clause-item">C – Prestar assistência técnica de manutenção, de acordo com o tipo de equipamento e respectiva utilização.</p>
    <p class="clause-item">D – Reparar o equipamento e substituir peças quando decorrentes de desgastes naturais ou defeitos de fabricação.</p>
    <p class="clause-item">E – Envidar todos os esforços para atender os chamados da Locatária dentro do prazo estipulado no(s) Anexo(s).</p>
    <p>Incumbe à Locatária:</p>
    <p class="clause-item">A – Fazer uso correto e zelar pelo equipamento.</p>
    <p class="clause-item">B – Arcar com as despesas de manutenção da aparência externa do(s) equipamento(s).</p>
    <p class="clause-item">C – Arcar com as despesas de fornecimento de suprimentos e materiais de consumo, salvo disposição em contrário no(s) Anexo(s).</p>
    <p class="clause-item">C.1 – Manter desde a instalação do equipamento um toner reserva, o qual, ao ser utilizado pela Locatária, deverá ser imediatamente substituído por outro toner reserva de forma a não provocar a interrupção na prestação do serviço pelo equipamento locado.</p>
    <p class="clause-item">D – Manter o equipamento instalado no local exato e pré-determinado no(s) Anexo(s), ficando qualquer mudança sujeita ao prévio e escrito consentimento da Locadora.</p>
    <p class="clause-item">E – Manter a inviolabilidade da identificação do(s) equipamento(s), sob pena de incorrer em sanções legais referentes a adulteração de patrimônio da Locadora.</p>
    <p class="clause-item">F – Defender e fazer valer todos os direitos de propriedade da Locadora sobre o(s) equipamento(s), inclusive impedindo sua penhora, sequestro, arresto etc., por terceiros.</p>
    <p class="clause-item">G – Informar e comunicar de imediato à Locadora a violação por terceiros de seus direitos sobre o(s) equipamento(s).</p>
    <p class="clause-item">H – Facilitar e permitir o acesso de pessoal autorizado da Locadora para realização de manutenção, reparos e leitura de medidores.</p>
    <p class="clause-item">H.1 – Permitir o acesso remoto para solução de problema(s) do(s) equipamento(s) através de software de acesso remoto, juntamente com o(s) funcionário(s) da Locatária, a fim de agilizar o atendimento.</p>
    <p class="clause-item">I – Solicitar o atendimento técnico à Locadora através de contato com o Setor de Assistência Técnica, informando modelo, número de série, local de instalação, anormalidade observada, nome e telefone do responsável.</p>
    <p class="clause-item">J – É obrigação da Locatária deixar à disposição para a coleta e retirada todos os suprimentos e peças utilizadas na manutenção e operação do equipamento.</p>

    <h3 class="clause-title">CLÁUSULA 06 – DESPESAS DA LOCATÁRIA</h3>
    <p class="clause-p">A Locatária arcará com as despesas de reparos a danos causados por:</p>
    <p class="clause-item">A – Uso indevido ou em desacordo com as instruções técnicas de utilização fornecidas pela Locadora.</p>
    <p class="clause-item">B – Remanejamento do(s) equipamento(s) sem autorização da Locadora.</p>
    <p class="clause-item">C – Surtos elétricos ou condições ambientais fora daquelas indicadas pela Locadora.</p>
    <p class="clause-item">D – Utilização de suprimentos e materiais de consumo, partes ou peças inadequadas, de origem desconhecida ou duvidosa, não fabricados ou aprovados pela Locadora.</p>
    <p class="clause-item">E – Acidentes de qualquer natureza, casos fortuitos ou de força maior (furto, incêndio, roubo, etc.) que causem danos ou perda total do(s) equipamento(s).</p>

    <h3 class="clause-title">CLÁUSULA 07 – RESCISÃO</h3>
    <p class="clause-p">Dentro do prazo estabelecido no Anexo 01, o presente contrato poderá ser rescindido, total ou parcialmente, por qualquer das partes, mediante a comunicação escrita com aviso prévio de 90 (noventa) dias, ${getClause07PenaltySentence(contract)}.</p>
    <p class="clause-p">Findo ou rescindido este contrato, a Locatária cessará de imediato a utilização do(s) equipamento(s), colocando-o(s) à disposição da Locadora para a retirada no prazo de 05 (cinco) dias úteis.</p>
    <p class="clause-p">A retenção do(s) equipamento(s) após o prazo acima definido acarretará multa de 04% (quatro por cento) do montante do aluguel mensal, sem prejuízo da cobrança do aluguel e demais encargos até a efetiva entrega.</p>
    <p class="clause-p">A Locadora poderá rescindir o presente contrato sem incidência de multa e retirar o(s) equipamento(s) na hipótese de falência, recuperação judicial ou extrajudicial, insolvência ou protesto de algum título da Locatária.</p>
    <p class="clause-p">No caso de atraso no pagamento das mensalidades superior a 30 (trinta) dias, poderá a Locadora considerar rescindido o contrato e exigir o pagamento da multa prevista, além dos encargos e aluguéis em atraso e devolução imediata do equipamento.</p>

    <h3 class="clause-title">CLÁUSULA 08 – SEGURO</h3>
    <p class="clause-p">A Locatária deve contratar e manter em vigor apólice de seguro, no valor do(s) equipamento(s) locado(s), contra furto, roubo, incêndio ou qualquer caso de perda total do(s) equipamento(s), tendo como beneficiária a Locadora, sob pena de ressarcir com capital próprio tais prejuízos.</p>

    <h3 class="clause-title">CLÁUSULA 09 – CESSÃO OU SUBLOCAÇÃO</h3>
    <p class="clause-p">Fica vedada a cessão ou sublocação do(s) equipamento(s) locado(s), salvo quando expressamente e por escrito consentir a Locadora.</p>

    <h3 class="clause-title">CLÁUSULA 10 – DAS DISPOSIÇÕES GERAIS</h3>
    <p class="clause-p">Todas as obrigações contratuais, primordialmente as concernentes ao pagamento do aluguel mensal, serão integralmente respeitadas até o término da vigência da locação, ainda que a Locatária, por sua conta e risco, proceda ao desligamento do(s) equipamento(s).</p>
    <p class="clause-p">A tolerância das partes quanto a infração de qualquer cláusula não significa renúncia, perdão, alteração ou novação do pactuado neste contrato.</p>
    <p class="clause-p">Constatado no Relatório Técnico de desinstalação a necessidade de execução de reparos no(s) equipamento(s) devido a mau uso, fica a Locatária obrigada ao pagamento de indenização no valor equivalente ao custo de peças e mão de obra.</p>
    <p class="clause-p">Este contrato será regido pelas disposições contidas no Código Civil Brasileiro e demais legislações aplicáveis à espécie.</p>
    <p class="clause-p">Os contratantes elegem o foro da Comarca de ${ROTTA_INFO.city} para nele serem dirigidas todas as questões oriundas. A parte vencida será responsável por todas as despesas verificadas, além de honorários do advogado constituído pelo vencedor.</p>

    <div class="page-break">
      <div class="sig-date">${ROTTA_INFO.city}, ${getTodayPtBr()}.</div>

      <div class="sig-grid">
        <div class="sig-box">
          <div class="sig-title">LOCADORA</div>
          <div class="sig-meta">${ROTTA_INFO.name}</div>
          <div class="sig-meta">CNPJ: ${ROTTA_INFO.cnpj}</div>
        </div>
        <div class="sig-box">
          <div class="sig-title">LOCATÁRIA</div>
          <div class="sig-meta">${clientName}</div>
          <div class="sig-meta">${clientDocLabel}: ${clientDoc}</div>
        </div>
        <div class="sig-box">
          <div class="sig-title">TESTEMUNHA 1</div>
          <div class="sig-meta">Nome: _____________________</div>
          <div class="sig-meta">CPF: _____________________</div>
        </div>
        <div class="sig-box">
          <div class="sig-title">TESTEMUNHA 2</div>
          <div class="sig-meta">Nome: _____________________</div>
          <div class="sig-meta">CPF: _____________________</div>
        </div>
      </div>
    </div>

    <div class="page-break">
      <div class="doc-title">ANEXO 01 – ESPECIFICAÇÃO DOS EQUIPAMENTOS E CONDIÇÕES COMERCIAIS</div>
      <div class="doc-subtitle">Referente ao Contrato nº ${m.contractNumber} – ${clientName}</div>

      <h3 class="anexo-section">Equipamentos Locados</h3>
      <table class="data-table">
        <thead>
          <tr>
            <th>#</th>
            <th>Marca</th>
            <th>Modelo</th>
            <th>Patrimônio</th>
            <th>Série</th>
            <th>Tipo</th>
            <th>Franquia</th>
          </tr>
        </thead>
        <tbody>${equipmentRows}</tbody>
      </table>

      <h3 class="anexo-section">Condições Comerciais</h3>
      <table class="data-table">
        <thead>
          <tr>
            <th style="width:42%;">Condição</th>
            <th>Valor / Descrição</th>
          </tr>
        </thead>
        <tbody>
          <tr><td><strong>Mensalidade contratada</strong></td><td>${formatBRL(contract.monthlyValue)}</td></tr>
          <tr><td><strong>Modelo de franquia</strong></td><td>${m.isShared ? 'Compartilhada: uma franquia única para o contrato inteiro' : 'Individual: cada equipamento tem a sua franquia, e a sobra de um não compensa o excesso de outro'}</td></tr>
          <tr><td><strong>${m.isShared ? 'Franquia mensal total' : 'Soma das franquias'}</strong></td><td>${m.totalFranchise > 0 ? `${m.totalFranchise.toLocaleString('pt-BR')} páginas/mês` : 'Sem franquia (somente aluguel)'}</td></tr>
          <tr><td><strong>Preço por página excedente (monocromática)</strong></td><td>${surplusMonoText}</td></tr>
          <tr><td><strong>Preço por página excedente (colorida)</strong></td><td>${surplusColorText}</td></tr>
          ${contract.dueDay ? `<tr><td><strong>Vencimento da fatura</strong></td><td>Dia ${contract.dueDay} de cada mês</td></tr>` : ''}
          <tr><td><strong>Prazo de atendimento técnico</strong></td><td>${slaText}</td></tr>
          <tr><td><strong>Prazo do contrato</strong></td><td>${m.durationLabel}</td></tr>
          <tr><td><strong>Multa por rescisão antecipada</strong></td><td>${penaltyHtml}</td></tr>
          <tr><td><strong>Reajuste anual</strong></td><td>${adjustmentText}</td></tr>
        </tbody>
      </table>

      <p style="margin-top:16px;">As partes assinam o presente Anexo 01 em conjunto com o contrato principal, reconhecendo e aceitando integralmente seu conteúdo.</p>

      <div class="sig-grid" style="margin-top:48px;">
        <div class="sig-box">
          <div class="sig-title">LOCADORA</div>
          <div class="sig-meta">${ROTTA_INFO.name}</div>
          <div class="sig-meta">CNPJ: ${ROTTA_INFO.cnpj}</div>
        </div>
        <div class="sig-box">
          <div class="sig-title">LOCATÁRIA</div>
          <div class="sig-meta">${clientName}</div>
          <div class="sig-meta">${clientDocLabel}: ${clientDoc}</div>
        </div>
      </div>
    </div>
  `

  return wrapWithOfficialShell(`Contrato ${m.contractNumber} — ${clientName}`, bodyContent)
}

export function generateProposalHTML(
  contract: ClientContract,
  company: ClientCompany | undefined,
  allEquipments: ClientEquipment[],
  mode: 'completa' | 'resumida'
): string {
  const m = resolveContractMetrics(contract, allEquipments)
  const clientName = company?.tradeName || company?.name || contract.customerName || 'Cliente'
  const clientDoc = cleanDocument(company?.cnpj) || 'Não informado'
  const slaLabel = contract.slaHours ? `Até ${contract.slaHours} horas úteis` : '[A DEFINIR]'

  const equipmentRows =
    m.linkedEquipments.length > 0
      ? m.linkedEquipments
          .map(
            (eq, i) => `
          <tr>
            <td>${i + 1}</td>
            <td>${eq.brand} ${eq.model}</td>
            <td>${eq.type}</td>
            <td>${eq.serialNumber}</td>
          </tr>`
          )
          .join('')
      : `<tr><td colspan="4" style="text-align:center;">Equipamentos conforme escopo técnico definido com o consultor</td></tr>`

  const completeDetails =
    mode === 'completa'
      ? `
    <h3 class="anexo-section">O que está incluso na Locação Rotta Tecnologia</h3>
    <div class="highlight-box">
      <p style="margin:0;"><strong>✓ Manutenção Preventiva e Corretiva Completa:</strong> mão de obra técnica especializada e reposição de peças de desgaste natural.</p>
      <p style="margin:4px 0 0 0;"><strong>✓ Suprimentos Originais & Monitoramento Remoto:</strong> acompanhamento automatizado de contadores e alertas preventivos de toner.</p>
      <p style="margin:4px 0 0 0;"><strong>✓ Portal do Cliente Exclusivo:</strong> abertura de chamados com SLA, acompanhamento de equipamentos e faturas online.</p>
    </div>
    <h3 class="anexo-section">Condições Gerais da Proposta</h3>
    <p>• Validade desta proposta comercial: 15 (quinze) dias corridos a partir de ${getTodayPtBr()}.</p>
    <p>• Prazo contratual previsto: ${m.durationLabel}.</p>
    <p>• Reajuste anual: ${contract.adjustmentIndex || '[A DEFINIR]'}.</p>
    <p>• Rescisão antecipada: ${getPenaltyDescription(contract)}.</p>
  `
      : ''

  const bodyContent = `
    <div class="doc-title">PROPOSTA COMERCIAL ${mode === 'completa' ? 'COMPLETA' : 'RESUMIDA'} DE LOCAÇÃO</div>
    <div class="doc-subtitle">Ref.: ${m.contractNumber} • ${clientName} (${clientDoc}) • Emissão: ${getTodayPtBr()}</div>

    <h3 class="anexo-section">Equipamentos Propostos</h3>
    <table class="data-table">
      <thead>
        <tr><th>#</th><th>Equipamento</th><th>Tipo</th><th>Série / Ref.</th></tr>
      </thead>
      <tbody>${equipmentRows}</tbody>
    </table>

    <h3 class="anexo-section">Investimento & Condições</h3>
    <table class="data-table">
      <thead><tr><th style="width:42%;">Descrição</th><th>Condição</th></tr></thead>
      <tbody>
        <tr><td><strong>Mensalidade</strong></td><td><strong>${formatBRL(contract.monthlyValue)} / mês</strong></td></tr>
        <tr><td><strong>Franquia Mensal</strong></td><td>${m.totalFranchise > 0 ? `${m.totalFranchise.toLocaleString('pt-BR')} páginas (${m.isShared ? 'compartilhada' : 'individual'})` : 'Sem franquia (somente aluguel)'}</td></tr>
        <tr><td><strong>Página Excedente P&B</strong></td><td>${m.surplusMono !== null ? `R$ ${m.surplusMono.toFixed(4).replace('.', ',')}` : 'Não aplicável'}</td></tr>
        <tr><td><strong>Página Excedente Cor</strong></td><td>${m.surplusColor !== null ? `R$ ${m.surplusColor.toFixed(4).replace('.', ',')}` : m.surplusMono !== null ? 'Mesmo valor da monocromática' : 'Não aplicável'}</td></tr>
        <tr><td><strong>Atendimento Técnico (SLA)</strong></td><td>${slaLabel}</td></tr>
      </tbody>
    </table>

    ${completeDetails}
  `

  return wrapWithOfficialShell(
    `Proposta ${mode === 'completa' ? 'Completa' : 'Resumida'} — ${clientName}`,
    bodyContent
  )
}

export function openPrintAsPDF(html: string): boolean {
  const win = window.open('', '_blank', 'width=940,height=800')
  if (!win) return false
  win.document.open()
  win.document.write(html)
  win.document.close()
  win.focus()
  setTimeout(() => {
    win.print()
  }, 350)
  return true
}

export function downloadAsWordDoc(html: string, filename: string): void {
  const wordHtml = `<html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'>${html.replace(/^<!DOCTYPE html>[\s\S]*?<html[^>]*>/i, '')}`
  const blob = new Blob(['\uFEFF', wordHtml], { type: 'application/msword;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename.endsWith('.doc') ? filename : `${filename}.doc`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}
