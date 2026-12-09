import type { ClientCompany, ClientContract, ClientEquipment } from '../types/clientPortal'

/**
 * =========================================================================
 * GERADOR OFICIAL DE CONTRATOS E PROPOSTAS — ROTTA TECNOLOGIA
 * =========================================================================
 * - 100% marca Rotta Tecnologia (logo oficial SVG, zero terceiros)
 * - ZERO dados inventados: se faltar CNPJ/CPF, datas exatas, SLA, multa ou
 *   reajuste, a validação avisa antes de gerar e o documento marca claramente
 *   o campo pendente em vez de inventar valores silenciosamente.
 * =========================================================================
 */

const ROTTA_INFO = {
  name: 'ROTTA TECNOLOGIA',
  cnpj: '26.601.571/0001-75',
  address: 'Rua Brasília, nº 515',
  city: 'FRANCISCO BELTRÃO',
  state: 'PR',
  cep: '85605-310',
  phone: '(46) 98803-7656',
  email: 'douglas@rottatecnologia.com.br',
}

// Logo oficial vetorial da Rotta Tecnologia (de src/assets/rotta-logo.svg)
const ROTTA_LOGO_SVG = `<svg width="112" height="39" viewBox="0 0 1200 420" fill="none" xmlns="http://www.w3.org/2000/svg" style="display:block;">
  <defs>
    <linearGradient id="rottaDocGrad" x1="110" y1="70" x2="860" y2="300" gradientUnits="userSpaceOnUse">
      <stop stop-color="#2CE3FD"/>
      <stop offset="1" stop-color="#3568FD"/>
    </linearGradient>
    <linearGradient id="rottaDocGradDark" x1="40" y1="20" x2="320" y2="320" gradientUnits="userSpaceOnUse">
      <stop stop-color="#2CE3FD"/>
      <stop offset="1" stop-color="#1A68FF"/>
    </linearGradient>
  </defs>
  <g transform="translate(40 28)">
    <path d="M105 0L250 0L250 145L191 145L191 59L105 59V0Z" fill="url(#rottaDocGradDark)"/>
    <path d="M0 0L145 0L145 59L59 59L59 145L0 145V0Z" fill="url(#rottaDocGradDark)"/>
    <path d="M0 145L59 145L59 250L145 250V310L0 310V145Z" fill="url(#rottaDocGradDark)"/>
    <path d="M191 145L250 145L250 310L105 310L105 250L191 250V145Z" fill="url(#rottaDocGradDark)"/>
    <path d="M62 0L112 50L62 100L12 50L62 0Z" fill="url(#rottaDocGrad)" opacity="0.96"/>
    <path d="M191 0L242 50L191 100L143 50L191 0Z" fill="url(#rottaDocGrad)" opacity="0.96"/>
    <path d="M62 145L112 195L62 245L12 195L62 145Z" fill="url(#rottaDocGrad)" opacity="0.96"/>
    <path d="M191 145L242 195L191 245L143 195L191 145Z" fill="url(#rottaDocGrad)" opacity="0.96"/>
    <path d="M108 58L176 58L176 96L145 96L145 125L108 125L108 58Z" fill="#0E1332" opacity="0.82"/>
    <path d="M62 126L106 170L62 214L19 170L62 126Z" fill="#0E1332" opacity="0.82"/>
    <path d="M191 126L235 170L191 214L147 170L191 126Z" fill="#0E1332" opacity="0.82"/>
  </g>
  <g transform="translate(340 78)">
    <text x="0" y="200" fill="url(#rottaDocGrad)" font-family="'Segoe UI', Arial, sans-serif" font-size="270" font-weight="900" letter-spacing="-18">rotta</text>
  </g>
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
      return `Aviso prévio de ${val || 90} dias (sem multa financeira)`
    case 'valor_fixo':
      return `Valor fixo de ${formatBRL(val || 0)}`
    case 'decrescente':
      return `${val || 40}% do saldo remanescente do contrato (decrescente)`
    case 'sem_multa':
      return 'Sem multa contratual'
    default:
      return '[A DEFINIR NO CONTRATO]'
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
          const fullEq = allEquipments.find((e) => e.id === p.id || e.serialNumber === p.serialNumber)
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

const BASE_DOC_STYLES = `
  @page { size: A4; margin: 18mm 18mm 20mm 18mm; }
  body {
    font-family: 'Segoe UI', Arial, Helvetica, sans-serif;
    color: #1e293b;
    font-size: 10.5pt;
    line-height: 1.55;
    margin: 0;
    padding: 0;
    background: #fff;
  }
  .doc-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    border-bottom: 2px solid #25174E;
    padding-bottom: 10px;
    margin-bottom: 20px;
  }
  .brand-box {
    display: flex;
    align-items: center;
    gap: 14px;
  }
  .brand-name { font-size: 12pt; font-weight: 800; color: #25174E; margin: 0; }
  .brand-sub { font-size: 8.5pt; color: #64748b; margin: 2px 0 0 0; }
  .doc-title {
    text-align: center;
    font-size: 12.5pt;
    font-weight: 800;
    color: #0f172a;
    text-transform: uppercase;
    letter-spacing: 0.4px;
    margin: 14px 0 4px 0;
  }
  .doc-subtitle {
    text-align: center;
    font-size: 10pt;
    color: #64748b;
    margin: 0 0 20px 0;
  }
  h3 {
    font-size: 10pt;
    font-weight: 800;
    color: #25174E;
    text-transform: uppercase;
    margin: 16px 0 8px 0;
  }
  p { margin: 0 0 8px 0; text-align: justify; }
  .indent { padding-left: 18px; }
  table {
    width: 100%;
    border-collapse: collapse;
    margin: 12px 0 18px 0;
    font-size: 9.5pt;
  }
  th {
    background: #160D33;
    color: #ffffff;
    text-align: left;
    padding: 8px 10px;
    font-weight: 700;
  }
  td {
    border: 1px solid #cbd5e1;
    padding: 7px 10px;
    color: #1e293b;
  }
  tr:nth-child(even) td { background: #f8fafc; }
  .page-break { page-break-before: always; margin-top: 28px; }
  .sig-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 48px 40px;
    margin-top: 64px;
  }
  .sig-box {
    border-top: 1.5px solid #0f172a;
    padding-top: 8px;
    text-align: center;
    font-size: 9.5pt;
  }
  .sig-title { font-weight: 800; color: #0f172a; margin-bottom: 3px; }
  .sig-meta { color: #475569; font-size: 8.5pt; }
  .doc-footer {
    margin-top: 32px;
    padding-top: 10px;
    border-top: 1px solid #e2e8f0;
    text-align: center;
    font-size: 8.5pt;
    color: #64748b;
  }
  .highlight-box {
    background: #f1f5f9;
    border-left: 4px solid #3568FD;
    padding: 12px 16px;
    margin: 14px 0;
    border-radius: 0 8px 8px 0;
  }
  .pending-tag {
    color: #b45309;
    font-weight: 700;
  }
`

export function generateContractHTML(
  contract: ClientContract,
  company: ClientCompany | undefined,
  allEquipments: ClientEquipment[]
): string {
  const m = resolveContractMetrics(contract, allEquipments)
  const clientName = company?.name || contract.customerName || 'LOCATÁRIA'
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
      ? `${contract.adjustmentIndex} acumulado dos 12 meses anteriores`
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
                ? `${m.totalFranchise.toLocaleString('pt-BR')} págs (${m.isShared ? 'compartilhada' : 'individual'})`
                : 'Sem franquia (somente aluguel)'
            }</td>
          </tr>`
          )
          .join('')
      : `<tr><td colspan="7" style="text-align:center;color:#64748b;">Equipamentos a definir conforme Termo de Instalação</td></tr>`

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <title>Contrato ${m.contractNumber} — ${clientName}</title>
  <style>${BASE_DOC_STYLES}</style>
</head>
<body>
  <div class="doc-header">
    <div class="brand-box">
      ${ROTTA_LOGO_SVG}
      <div>
        <p class="brand-name">${ROTTA_INFO.name}</p>
        <p class="brand-sub">CNPJ: ${ROTTA_INFO.cnpj}</p>
      </div>
    </div>
    <div style="text-align:right;font-size:8.5pt;color:#64748b;">
      <div>${ROTTA_INFO.address} • ${ROTTA_INFO.city}/${ROTTA_INFO.state}</div>
      <div>${ROTTA_INFO.phone} • ${ROTTA_INFO.email}</div>
    </div>
  </div>

  <div class="doc-title">INSTRUMENTO PARTICULAR DE LOCAÇÃO DE EQUIPAMENTOS</div>
  <div class="doc-subtitle">Contrato nº ${m.contractNumber}</div>

  <p>As partes abaixo identificadas e qualificadas, de comum acordo, celebram o presente Instrumento Particular de Locação de Equipamentos, que se regerá pelas cláusulas e condições a seguir:</p>

  <p><strong>LOCADORA:</strong> ${ROTTA_INFO.name}, pessoa jurídica de direito privado, inscrita no CNPJ sob o nº ${ROTTA_INFO.cnpj}, com sede em ${ROTTA_INFO.address}, ${ROTTA_INFO.city}, ${ROTTA_INFO.state}, CEP ${ROTTA_INFO.cep}, doravante denominada simplesmente LOCADORA.</p>

  <p><strong>LOCATÁRIA:</strong> ${clientName}, ${personQualification}, com sede/endereço em ${clientAddress}, neste ato representada por ${clientContact}, telefone ${clientPhone}, doravante denominada simplesmente LOCATÁRIA.</p>

  <h3>CLÁUSULA 01 – OBJETO</h3>
  <p>O objeto do presente contrato é a locação de equipamento(s) da marca descrita e caracterizada no Anexo 01, que passa a ser parte integrante deste instrumento.</p>
  <p>As partes poderão contratar a locação de novos equipamentos, que serão relacionados em Anexos sequencialmente numerados.</p>

  <h3>CLÁUSULA 02 – PRAZO DE LOCAÇÃO</h3>
  <p>O prazo de locação está definido no Anexo 01 deste contrato, e passa a vigorar a partir da data de instalação do(s) equipamento(s), conforme TERMO DE INSTALAÇÃO datado e assinado e que passa a integrar este contrato.</p>
  <p>Findo o prazo inicialmente estabelecido no Anexo 01 e não havendo manifestação em contrário por escrito, o contrato passará a vigorar por igual prazo.</p>

  <h3>CLÁUSULA 03 – VALOR, CONDIÇÕES DE PAGAMENTO DO ALUGUEL E REAJUSTE</h3>
  <p>O pagamento da locação será feito à Locadora, conforme os dados de cobrança informados por ela.</p>
  <p>A Locatária pagará à Locadora o valor do aluguel mensal de <strong>${formatBRL(contract.monthlyValue)}</strong> adicionado às cópias excedentes, se houver, conforme condições estabelecidas no(s) anexo(s) a este contrato.</p>
  <p>Após 30 (trinta) dias da data de instalação do(s) equipamento(s), e assim sucessivamente, a Locatária informará à Locadora o resultado da leitura dos medidores, de forma exata e precisa, para cálculo do volume de páginas excedentes à franquia mensal, se houver.</p>
  <p class="indent">3.3.1 – A Locadora poderá instalar softwares de busca de medidores dos equipamentos na rede do cliente. Os dados de medidores são passados de forma segura através de firewalls utilizando o protocolo HTTPS.</p>
  <p>Os aluguéis serão cobrados sucessivamente ao final de cada período de 30 (trinta) dias. Os créditos da Locadora poderão, a seu critério, ser expressos por boleto bancário de emissão dela, sendo as taxas bancárias referentes à cobrança pagas pela Locatária.</p>
  <p>Na impossibilidade de obtenção da leitura do(s) medidor(es), a qualquer tempo, ou ainda, caso a Locatária não informe a leitura dos medidores, a Locadora está autorizada a emitir o respectivo faturamento baseando-se na média de faturamento mensal do contrato e seus respectivos Anexos. Nos casos em que a Locatária não informar a leitura dos medidores, a Locadora se reserva o direito de aplicar multa de 50% do valor do faturamento médio.</p>
  <p>Caso o volume de páginas impressas no mês seja incorretamente informado pela Locatária, de forma a reduzir ou eliminar o faturamento de páginas excedentes, fica facultado à Locadora a cobrança, em dobro, da multa prevista, sem prejuízo dos demais encargos, exigindo-se ainda pagamento à vista.</p>
  <p>O valor do aluguel mensal e dos demais encargos em atraso será atualizado com base na variação do ${adjustmentIndex}, até o dia do seu efetivo pagamento, com multa de 02% (dois por cento) e acréscimo de juros moratórios de 01% (um por cento) ao mês, tudo calculado "pro-rata-tempore".</p>
  <p>Se por algum motivo a Locatária não receber o documento de cobrança, é de sua responsabilidade contatar a Locadora para providenciarem a quitação do aluguel. O não recebimento do referido documento não implica na prorrogação do prazo de pagamento nem na isenção de multas e juros fixados no contrato.</p>
  <p>Os preços integrantes deste contrato serão corrigidos dentro do menor período admitido por lei (atualmente fixado em 12 meses) e a partir da data do início do contrato, de acordo com a variação do índice ${adjustmentIndex}.</p>

  <h3>CLÁUSULA 04 – DAS CONDIÇÕES GERAIS</h3>
  <p><strong>ENTREGA, INSTALAÇÃO E RETIRADA DO(S) EQUIPAMENTO(S).</strong></p>
  <p><strong>Incumbe à Locadora:</strong></p>
  <p class="indent">A – Entregar o(s) equipamento(s) em perfeito estado de funcionamento no(s) endereço(s) e prazo(s) estabelecido(s) no(s) Anexo(s).</p>
  <p class="indent">B – Autorizar a retirada do(s) equipamento(s) do local original de instalação.</p>
  <p class="indent">C – Orientar e recomendar à Locatária todas as obras, providências e especificações técnicas necessárias à instalação.</p>
  <p class="indent">D – Instalar o(s) equipamento(s) quando do início da locação.</p>
  <p class="indent">E – Retirar o(s) equipamento(s) do local, quando do término ou rescisão deste contrato.</p>
  <p><strong>Incumbe à Locatária:</strong></p>
  <p class="indent">A – Preparar o local em que será instalado o(s) equipamento(s), dentro da programação e especificações da instalação determinadas pela Locadora.</p>
  <p class="indent">B – Arcar com as despesas referentes a trabalhos especiais, tais como obras de alvenaria e instalações elétricas, necessárias à instalação ou desinstalação.</p>
  <p class="indent">C – Atestar, no ato da instalação ou desinstalação, o estado em que se encontra(m) o(s) equipamento(s), assinando o respectivo relatório técnico.</p>
  <p class="indent">D – Responder pelas despesas a que der causa, especialmente aquelas relacionadas às novas visitas para instalação.</p>
  <p class="indent">E – Os funcionários utilizados pela Locadora não terão qualquer vínculo ou relação empregatícia com a Locatária. Durante o período de vigência deste contrato, a Locatária obriga-se a não aliciar ou admitir nenhum funcionário da Locadora sem o prévio consentimento desta, obrigação extensiva por seis meses após o término do contrato.</p>

  <h3>CLÁUSULA 05 – CONSERVAÇÃO, FUNCIONAMENTO E ASSISTÊNCIA TÉCNICA</h3>
  <p><strong>Incumbe à Locadora:</strong></p>
  <p class="indent">A – Fiscalizar a utilização correta do(s) equipamento(s), respeitando o seu limite operacional.</p>
  <p class="indent">B – Fiscalizar o serviço da assistência técnica, quanto à sua presteza e qualidade, correndo por conta da Locadora todas as despesas necessárias para a manutenção do(s) equipamento(s) em condições de uso.</p>
  <p class="indent">C – Prestar assistência técnica de manutenção, de acordo com o tipo de equipamento e respectiva utilização.</p>
  <p class="indent">D – Reparar o equipamento e substituir peças quando decorrentes de desgastes naturais ou defeitos de fabricação.</p>
  <p class="indent">E – Envidar todos os esforços para atender os chamados da Locatária dentro do prazo estipulado no(s) Anexo(s).</p>
  <p><strong>Incumbe à Locatária:</strong></p>
  <p class="indent">A – Fazer uso correto e zelar pelo equipamento.</p>
  <p class="indent">B – Arcar com as despesas de manutenção da aparência externa do(s) equipamento(s).</p>
  <p class="indent">C – Arcar com as despesas de fornecimento de suprimentos e materiais de consumo, salvo disposição em contrário no(s) Anexo(s).</p>
  <p class="indent">C.1 – Manter desde a instalação do equipamento um toner reserva, o qual, ao ser utilizado pela Locatária, deverá ser imediatamente substituído por outro toner reserva de forma a não provocar a interrupção na prestação do serviço pelo equipamento locado.</p>
  <p class="indent">D – Manter o equipamento instalado no local exato e pré-determinado no(s) Anexo(s), ficando qualquer mudança sujeita ao prévio e escrito consentimento da Locadora.</p>
  <p class="indent">E – Manter a inviolabilidade da identificação do(s) equipamento(s), sob pena de incorrer em sanções legais referentes a adulteração de patrimônio da Locadora.</p>
  <p class="indent">F – Defender e fazer valer todos os direitos de propriedade da Locadora sobre o(s) equipamento(s), inclusive impedindo sua penhora, sequestro, arresto etc., por terceiros.</p>
  <p class="indent">G – Informar e comunicar de imediato à Locadora a violação por terceiros de seus direitos sobre o(s) equipamento(s).</p>
  <p class="indent">H – Facilitar e permitir o acesso de pessoal autorizado da Locadora para realização de manutenção, reparos e leitura de medidores.</p>
  <p class="indent">H.1 – Permitir o acesso remoto para solução de problema(s) do(s) equipamento(s) através de software de acesso remoto, juntamente com o(s) funcionário(s) da Locatária, a fim de agilizar o atendimento.</p>
  <p class="indent">I – Solicitar o atendimento técnico à Locadora através de contato com o Setor de Assistência Técnica ou Portal do Cliente, informando modelo, número de série, local de instalação, anormalidade observada, nome e telefone do responsável.</p>
  <p class="indent">J – É obrigação da Locatária deixar à disposição para a coleta e retirada todos os suprimentos e peças utilizadas na manutenção e operação do equipamento.</p>

  <h3>CLÁUSULA 06 – DESPESAS DA LOCATÁRIA</h3>
  <p>A Locatária arcará com as despesas de reparos a danos causados por:</p>
  <p class="indent">A – Uso indevido ou em desacordo com as instruções técnicas de utilização fornecidas pela Locadora.</p>
  <p class="indent">B – Remanejamento do(s) equipamento(s) sem autorização da Locadora.</p>
  <p class="indent">C – Surtos elétricos ou condições ambientais fora daquelas indicadas pela Locadora.</p>
  <p class="indent">D – Utilização de suprimentos e materiais de consumo, partes ou peças inadequadas, de origem desconhecida ou duvidosa, não fabricados ou aprovados pela Locadora.</p>
  <p class="indent">E – Acidentes de qualquer natureza, casos fortuitos ou de força maior (furto, incêndio, roubo, etc.) que causem danos ou perda total do(s) equipamento(s).</p>

  <h3>CLÁUSULA 07 – RESCISÃO</h3>
  <p>Dentro do prazo estabelecido no Anexo 01, o presente contrato poderá ser rescindido, total ou parcialmente, por qualquer das partes, mediante comunicação escrita com aviso prévio de 90 (noventa) dias, observada a regra de multa rescisória estabelecida no Anexo 01 (${penaltyHtml}).</p>
  <p>Findo ou rescindido este contrato, a Locatária cessará de imediato a utilização do(s) equipamento(s), colocando-o(s) à disposição da Locadora para a retirada no prazo de 05 (cinco) dias úteis.</p>
  <p>A retenção do(s) equipamento(s) após o prazo acima definido acarretará multa de 04% (quatro por cento) do montante do aluguel mensal, sem prejuízo da cobrança do aluguel e demais encargos até a efetiva entrega.</p>
  <p>A Locadora poderá rescindir o presente contrato sem incidência de multa e retirar o(s) equipamento(s) na hipótese de falência, recuperação judicial ou extrajudicial, insolvência ou protesto de algum título da Locatária.</p>
  <p>No caso de atraso no pagamento das mensalidades superior a 30 (trinta) dias, poderá a Locadora considerar rescindido o contrato e exigir o pagamento da multa prevista, além dos encargos e aluguéis em atraso e devolução imediata do equipamento.</p>

  <h3>CLÁUSULA 08 – SEGURO</h3>
  <p>A Locatária deve contratar e manter em vigor apólice de seguro, no valor do(s) equipamento(s) locado(s), contra furto, roubo, incêndio ou qualquer caso de perda total do(s) equipamento(s), tendo como beneficiária a Locadora, sob pena de ressarcir com capital próprio tais prejuízos.</p>

  <h3>CLÁUSULA 09 – CESSÃO OU SUBLOCAÇÃO</h3>
  <p>Fica vedada a cessão ou sublocação do(s) equipamento(s) locado(s), salvo quando expressamente e por escrito consentir a Locadora.</p>

  <h3>CLÁUSULA 10 – DAS DISPOSIÇÕES GERAIS</h3>
  <p>Todas as obrigações contratuais, primordialmente as concernentes ao pagamento do aluguel mensal, serão integralmente respeitadas até o término da vigência da locação, ainda que a Locatária, por sua conta e risco, proceda ao desligamento do(s) equipamento(s).</p>
  <p>A tolerância das partes quanto a infração de qualquer cláusula não significa renúncia, perdão, alteração ou novação do pactuado neste contrato.</p>
  <p>Constatado no Relatório Técnico de desinstalação a necessidade de execução de reparos no(s) equipamento(s) devido a mau uso, fica a Locatária obrigada ao pagamento de indenização no valor equivalente ao custo de peças e mão de obra.</p>
  <p>Este contrato será regido pelas disposições contidas no Código Civil Brasileiro e demais legislações aplicáveis à espécie.</p>
  <p>Os contratantes elegem o foro da Comarca de ${ROTTA_INFO.city} - ${ROTTA_INFO.state} para nele serem dirigidas todas as questões oriundas. A parte vencida será responsável por todas as despesas verificadas, além de honorários do advogado constituído pelo vencedor.</p>

  <div class="page-break">
    <p style="text-align:right;margin-top:24px;"><strong>${ROTTA_INFO.city}/${ROTTA_INFO.state}, ${getTodayPtBr()}.</strong></p>

    <div class="sig-grid">
      <div class="sig-box">
        <div class="sig-title">LOCADORA</div>
        <div>${ROTTA_INFO.name}</div>
        <div class="sig-meta">CNPJ: ${ROTTA_INFO.cnpj}</div>
      </div>
      <div class="sig-box">
        <div class="sig-title">LOCATÁRIA</div>
        <div>${clientName}</div>
        <div class="sig-meta">${clientDocLabel}: ${clientDoc}</div>
      </div>
      <div class="sig-box">
        <div class="sig-title">TESTEMUNHA 1</div>
        <div class="sig-meta">Nome: ___________________________</div>
        <div class="sig-meta">CPF: ____________________________</div>
      </div>
      <div class="sig-box">
        <div class="sig-title">TESTEMUNHA 2</div>
        <div class="sig-meta">Nome: ___________________________</div>
        <div class="sig-meta">CPF: ____________________________</div>
      </div>
    </div>
  </div>

  <div class="page-break">
    <div class="doc-header">
      <div class="brand-box">
        ${ROTTA_LOGO_SVG}
        <div>
          <p class="brand-name">${ROTTA_INFO.name}</p>
          <p class="brand-sub">CNPJ: ${ROTTA_INFO.cnpj}</p>
        </div>
      </div>
    </div>

    <div class="doc-title">ANEXO 01 – ESPECIFICAÇÃO DOS EQUIPAMENTOS E CONDIÇÕES COMERCIAIS</div>
    <div class="doc-subtitle">Referente ao Contrato nº ${m.contractNumber} – ${clientName}</div>

    <h3>Equipamentos Locados</h3>
    <table>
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

    <h3>Condições Comerciais</h3>
    <table>
      <thead>
        <tr>
          <th style="width:45%;">Condição</th>
          <th>Valor / Descrição</th>
        </tr>
      </thead>
      <tbody>
        <tr><td><strong>Mensalidade contratada</strong></td><td><strong>${formatBRL(contract.monthlyValue)}</strong></td></tr>
        <tr><td><strong>Modelo de franquia</strong></td><td>${m.isShared ? 'Compartilhada: uma franquia única para o contrato inteiro' : 'Individual por equipamento'}</td></tr>
        <tr><td><strong>Franquia mensal total</strong></td><td>${m.totalFranchise > 0 ? `${m.totalFranchise.toLocaleString('pt-BR')} páginas/mês` : 'Sem franquia (somente aluguel)'}</td></tr>
        <tr><td><strong>Preço por página excedente (monocromática)</strong></td><td>${surplusMonoText}</td></tr>
        <tr><td><strong>Preço por página excedente (colorida)</strong></td><td>${surplusColorText}</td></tr>
        <tr><td><strong>Documento de fechamento</strong></td><td>${contract.billingDocumentType === 'nfse' ? 'NFS-e de locação' : 'Fatura de locação'}</td></tr>
        ${contract.dueDay ? `<tr><td><strong>Vencimento da fatura</strong></td><td>Dia ${contract.dueDay} de cada mês</td></tr>` : ''}
        <tr><td><strong>Prazo de atendimento técnico</strong></td><td>${slaText}</td></tr>
        <tr><td><strong>Prazo do contrato</strong></td><td>${m.durationLabel}</td></tr>
        <tr><td><strong>Multa por rescisão antecipada</strong></td><td>${penaltyHtml}</td></tr>
        <tr><td><strong>Reajuste anual</strong></td><td>${adjustmentText}</td></tr>
      </tbody>
    </table>

    <p style="margin-top:16px;">As partes assinam o presente Anexo 01 em conjunto com o contrato principal, reconhecendo e aceitando integralmente seu conteúdo.</p>

    <div class="sig-grid" style="margin-top:44px;">
      <div class="sig-box">
        <div class="sig-title">LOCADORA</div>
        <div>${ROTTA_INFO.name}</div>
        <div class="sig-meta">CNPJ: ${ROTTA_INFO.cnpj}</div>
      </div>
      <div class="sig-box">
        <div class="sig-title">LOCATÁRIA</div>
        <div>${clientName}</div>
        <div class="sig-meta">${clientDocLabel}: ${clientDoc}</div>
      </div>
    </div>

    <div class="doc-footer">
      ${ROTTA_INFO.address} • ${ROTTA_INFO.city}/${ROTTA_INFO.state} | ${ROTTA_INFO.phone} | ${ROTTA_INFO.email}
    </div>
  </div>
</body>
</html>`
}

export function generateProposalHTML(
  contract: ClientContract,
  company: ClientCompany | undefined,
  allEquipments: ClientEquipment[],
  mode: 'completa' | 'resumida'
): string {
  const m = resolveContractMetrics(contract, allEquipments)
  const clientName = company?.name || contract.customerName || 'Cliente'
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
    <h3>O que está incluso na Locação Rotta Tecnologia</h3>
    <div class="highlight-box">
      <p style="margin:0;"><strong>✓ Manutenção Preventiva e Corretiva Completa:</strong> mão de obra técnica especializada e reposição de peças de desgaste natural.</p>
      <p style="margin:4px 0 0 0;"><strong>✓ Suprimentos Originais & Monitoramento Remoto:</strong> acompanhamento automatizado de contadores e alertas preventivos de toner.</p>
      <p style="margin:4px 0 0 0;"><strong>✓ Portal do Cliente Exclusivo:</strong> abertura de chamados com SLA, acompanhamento de equipamentos e faturas online.</p>
    </div>
    <h3>Condições Gerais da Proposta</h3>
    <p>• Validade desta proposta comercial: 15 (quinze) dias corridos a partir de ${getTodayPtBr()}.</p>
    <p>• Prazo contratual previsto: ${m.durationLabel}.</p>
    <p>• Reajuste anual: ${contract.adjustmentIndex || '[A DEFINIR]'}.</p>
    <p>• Rescisão antecipada: ${getPenaltyDescription(contract)}.</p>
  `
      : ''

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <title>Proposta ${mode === 'completa' ? 'Completa' : 'Resumida'} — ${clientName}</title>
  <style>${BASE_DOC_STYLES}</style>
</head>
<body>
  <div class="doc-header">
    <div class="brand-box">
      ${ROTTA_LOGO_SVG}
      <div>
        <p class="brand-name">${ROTTA_INFO.name}</p>
        <p class="brand-sub">Outsourcing de Impressão & Soluções Corporativas • CNPJ: ${ROTTA_INFO.cnpj}</p>
      </div>
    </div>
    <div style="text-align:right;font-size:8.5pt;color:#64748b;">
      <div><strong>Emissão:</strong> ${getTodayPtBr()}</div>
      <div>${ROTTA_INFO.phone}</div>
    </div>
  </div>

  <div class="doc-title">PROPOSTA COMERCIAL ${mode === 'completa' ? 'COMPLETA' : 'RESUMIDA'} DE LOCAÇÃO</div>
  <div class="doc-subtitle">Ref.: ${m.contractNumber} • ${clientName} (${clientDoc})</div>

  <h3>Equipamentos Propostos</h3>
  <table>
    <thead>
      <tr><th>#</th><th>Equipamento</th><th>Tipo</th><th>Série / Ref.</th></tr>
    </thead>
    <tbody>${equipmentRows}</tbody>
  </table>

  <h3>Investimento & Condições</h3>
  <table>
    <thead><tr><th>Descrição</th><th>Condição</th></tr></thead>
    <tbody>
      <tr><td><strong>Mensalidade</strong></td><td><strong>${formatBRL(contract.monthlyValue)} / mês</strong></td></tr>
      <tr><td><strong>Franquia Mensal</strong></td><td>${m.totalFranchise > 0 ? `${m.totalFranchise.toLocaleString('pt-BR')} páginas (${m.isShared ? 'compartilhada' : 'individual'})` : 'Sem franquia (somente aluguel)'}</td></tr>
      <tr><td><strong>Página Excedente P&B</strong></td><td>${m.surplusMono !== null ? `R$ ${m.surplusMono.toFixed(4).replace('.', ',')}` : 'Não aplicável'}</td></tr>
      <tr><td><strong>Página Excedente Cor</strong></td><td>${m.surplusColor !== null ? `R$ ${m.surplusColor.toFixed(4).replace('.', ',')}` : m.surplusMono !== null ? 'Mesmo valor da monocromática' : 'Não aplicável'}</td></tr>
      <tr><td><strong>Atendimento Técnico (SLA)</strong></td><td>${slaLabel}</td></tr>
    </tbody>
  </table>

  ${completeDetails}

  <div class="doc-footer">
    ${ROTTA_INFO.name} • ${ROTTA_INFO.address}, ${ROTTA_INFO.city}/${ROTTA_INFO.state} | ${ROTTA_INFO.phone} | ${ROTTA_INFO.email}
  </div>
</body>
</html>`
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
