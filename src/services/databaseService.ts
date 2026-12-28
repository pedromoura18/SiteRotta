import type {
  ClientCompany,
  ClientContract,
  ClientEquipment,
  ClientTicket,
  SupplyOrder,
  CounterReading,
  ClientInvoice,
  TicketStatus,
  SupplyOrderStatus,
  TicketUpdate,
  TelemetryAlert,
  InventoryItem,
  InventoryMovement,
  InventoryCategory,
  CommercialQuote,
  QuoteStatus,
  QuoteType,
  FinancialExpense,
  ExpenseCategory,
} from '../types/clientPortal'
import {
  getPortalSession,
  getAllClientCompanies,
  getClientContracts,
  getClientEquipments,
  getClientTickets,
  getClientSupplies,
  getClientCounters,
  getClientInvoices,
  getEquipmentImage,
} from '../data/mockClientData'

/**
 * =========================================================================
 * SERVIÇO AUTENTICADO DE DADOS EM NUVEM (ROTTA TECNOLOGIA — ETAPA 2)
 * =========================================================================
 * ZERO acesso anônimo direto ao Supabase pelo navegador!
 * Todas as leituras, gravações e links temporários de PDFs passam pelo
 * gateway autenticado `/api/portal-data`, validado via JWT HS256 e com
 * isolamento rigoroso por cliente (empresa_id) no servidor.
 * =========================================================================
 */

function getSessionToken(): string | null {
  try {
    return getPortalSession()?.token || null
  } catch {
    return null
  }
}

async function callPortalDataApi<T = any>(
  payload: Record<string, unknown>
): Promise<{ ok: boolean; status: number; data: T }> {
  const token = getSessionToken()
  if (!token) {
    return {
      ok: false,
      status: 401,
      data: { ok: false, error: 'Sessão não autenticada.' } as T,
    }
  }

  try {
    const response = await fetch('/api/portal-data', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    })
    const data = (await response.json().catch(() => ({}))) as T
    return { ok: response.ok, status: response.status, data }
  } catch (err) {
    return {
      ok: false,
      status: 0,
      data: {
        ok: false,
        error: err instanceof Error ? err.message : 'Falha de rede ao conectar ao servidor.',
      } as T,
    }
  }
}

// Sanitiza qualquer placeholder legado (SEM-DOC-... ou (#N)) para nunca poluir UI ou contratos
export function sanitizeDocument(raw?: string | null): string {
  const s = (raw || '').trim()
  if (!s || /^SEM-DOC-/i.test(s)) return ''
  return s.replace(/\s*\(#\d+\)\s*$/, '').trim()
}

// ─── MAPPERS ROW -> FRONTEND ───

function mapCompanyRow(row: Record<string, any>): ClientCompany {
  const rawContact = (row.contato_responsavel || '').trim()
  const cleanContact = rawContact.toLowerCase() === 'responsável' ? '' : rawContact
  const rawSla = Number(row.sla_horas)
  return {
    id: row.id,
    name: row.razao_social,
    tradeName: row.nome_fantasia || row.razao_social,
    cnpj: sanitizeDocument(row.cnpj_cpf),
    contractNumber: row.numero_contrato || '—',
    plan: row.plano || '',
    contactPerson: cleanContact,
    email: row.email || '',
    phone: row.telefone || '',
    address: row.endereco || '',
    neighborhood: row.bairro || '',
    zipCode: row.cep || '',
    stateRegistration: row.inscricao_estadual || '',
    city: row.cidade || '',
    state: row.estado || '',
    accountManager: row.gerente_conta || 'Douglas Rotta',
    managerPhone: '(46) 98803-7656',
    slaHours: rawSla && rawSla !== 4 ? rawSla : 48,
    totalPrinters: 0,
    monthlyContractValue: Number(row.valor_mensal) || 0,
  }
}

function mapContractRowToClientContract(row: Record<string, any>): ClientContract {
  return {
    id: row.id,
    customerId: row.empresa_id,
    customerName: row.cliente_nome || '',
    contractNumber: row.numero_contrato || undefined,
    contractType: (row.tipo_contrato as ClientContract['contractType']) || 'impressoras',
    identification: row.identificacao || row.numero_contrato || 'Principal',
    billingStartDay: Number(row.dia_faturamento) || 1,
    readingDay: row.dia_leitura !== null && row.dia_leitura !== undefined ? Number(row.dia_leitura) : undefined,
    dueDay: row.dia_vencimento !== null && row.dia_vencimento !== undefined ? Number(row.dia_vencimento) : undefined,
    durationMonths: row.prazo_meses !== null && row.prazo_meses !== undefined ? Number(row.prazo_meses) : undefined,
    startMonth: row.mes_inicio || (row.data_inicio ? String(row.data_inicio).slice(0, 7) : ''),
    endMonth: row.mes_termino ?? (row.data_termino ? String(row.data_termino).slice(0, 7) : null),
    startDate: row.data_inicio || undefined,
    endDate: row.data_termino ?? null,
    franchiseModel: (row.modelo_franquia as ClientContract['franchiseModel']) || undefined,
    franchiseTotal:
      row.franquia_total !== null && row.franquia_total !== undefined ? Number(row.franquia_total) : undefined,
    surplusMono:
      row.excedente_mono !== null && row.excedente_mono !== undefined ? Number(row.excedente_mono) : undefined,
    surplusColor:
      row.excedente_cor !== null && row.excedente_cor !== undefined ? Number(row.excedente_cor) : null,
    billingDocumentType: (row.documento_fechamento as ClientContract['billingDocumentType']) || 'fatura',
    purchaseOrderNumber: row.pedido_compra || undefined,
    penaltyType: (row.multa_tipo as ClientContract['penaltyType']) || undefined,
    penaltyValue:
      row.multa_valor !== null && row.multa_valor !== undefined ? Number(row.multa_valor) : undefined,
    slaHours: row.sla_horas !== null && row.sla_horas !== undefined ? Number(row.sla_horas) : undefined,
    adjustmentIndex: (row.indice_reajuste as ClientContract['adjustmentIndex']) || undefined,
    status: (row.status as ClientContract['status']) || 'ativo',
    numberOfPrinters: Number(row.qtd_impressoras) || 0,
    monthlyValue: Number(row.valor_mensal) || 0,
    costs: Array.isArray(row.regras_custo) ? row.regras_custo : [],
    printers: Array.isArray(row.impressoras) ? row.impressoras : [],
    reportEmails: Array.isArray(row.emails_relatorio) ? row.emails_relatorio : [],
    changeHistory: Array.isArray(row.historico_alteracoes) ? row.historico_alteracoes : [],
    attachedPdfUrl: row.pdf_anexo_url || undefined,
    attachedPdfName: row.pdf_anexo_nome || undefined,
    manuallyEdited: Boolean(row.editado_manualmente),
    sourceOrigin: (row.origem_dados as ClientContract['sourceOrigin']) || 'printwayy',
  }
}

function mapEquipmentRow(row: Record<string, any>): ClientEquipment {
  const tonerVal =
    row.toner_preto !== null && row.toner_preto !== undefined ? Number(row.toner_preto) : -1
  const snmp = (row.status_snmp as 'online' | 'offline' | 'warning') || 'online'
  return {
    id: row.id,
    companyId: row.empresa_id,
    companyName: row.empresas?.nome_fantasia || row.empresas?.razao_social || 'Cliente Rotta',
    model: row.modelo,
    brand: row.marca,
    type: row.tipo || 'multifuncional',
    printwayyStatus: snmp === 'offline' ? ('offline' as const) : ('online' as const),
    serialNumber: row.numero_serie,
    assetTag: row.patrimonio,
    department: row.departamento || '—',
    installationDate: row.data_instalacao || '—',
    status: row.status as 'operacional' | 'alerta' | 'manutencao',
    currentCounterMono: Number(row.contador_mono) || 0,
    currentCounterColor: row.contador_color ? Number(row.contador_color) : undefined,
    tonerBlack: tonerVal,
    tonerCyan: row.toner_cyan !== null && row.toner_cyan !== undefined ? Number(row.toner_cyan) : undefined,
    tonerMagenta: row.toner_magenta !== null && row.toner_magenta !== undefined ? Number(row.toner_magenta) : undefined,
    tonerYellow: row.toner_yellow !== null && row.toner_yellow !== undefined ? Number(row.toner_yellow) : undefined,
    hasSupplyReading: tonerVal >= 0,
    drumLife:
      row.vida_cilindro !== null && row.vida_cilindro !== undefined ? Number(row.vida_cilindro) : -1,
    ipAddress: row.ip_rede || undefined,
    macAddress: row.mac_address || undefined,
    snmpStatus: snmp,
    lastCommunication: row.ultima_comunicacao || undefined,
    image: row.imagem || getEquipmentImage(row.modelo),
  }
}

function mapTicketRow(row: Record<string, any>): ClientTicket {
  return {
    id: row.id,
    companyId: row.empresa_id,
    companyName: row.empresas?.razao_social || 'Cliente Rotta',
    protocol: row.protocolo,
    createdAt: new Date(row.created_at).toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }),
    equipmentId: row.equipamento_id || '',
    equipmentName: row.equipamentos
      ? `${row.equipamentos.modelo} (${row.equipamentos.patrimonio})`
      : 'Geral / Outro',
    assetTag: row.equipamentos?.patrimonio || 'PAT-0000',
    department: row.equipamentos?.departamento || 'Setor do Cliente',
    category: 'defeito',
    priority: row.prioridade || 'normal',
    status: row.status as TicketStatus,
    title: row.assunto,
    description: row.descricao,
    requesterName: row.autor_nome || 'Cliente',
    requesterPhone: row.autor_email || '(46) 3524-0000',
    assignedTech: row.nota_tecnica ? 'Douglas Rotta' : undefined,
    updates: Array.isArray(row.updates) ? row.updates : [],
  }
}

function mapSupplyRow(row: Record<string, any>): SupplyOrder {
  return {
    id: row.id,
    companyId: row.empresa_id,
    companyName: row.empresas?.razao_social || 'Cliente Rotta',
    code: row.codigo_pedido,
    createdAt: new Date(row.created_at).toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }),
    equipmentId: row.equipamento_id || '',
    equipmentName: row.equipamentos
      ? `${row.equipamentos.modelo} (${row.equipamentos.patrimonio})`
      : 'Impressora Rotta',
    assetTag: row.equipamentos?.patrimonio || 'PAT-0000',
    items: Array.isArray(row.itens) ? row.itens : [],
    deliveryAddress: row.endereco_entrega || 'Endereço da Empresa',
    status: row.status as SupplyOrderStatus,
    trackingCode: row.codigo_rastreio || undefined,
    estimatedDelivery: row.previsao_entrega || '1 a 2 dias úteis',
  }
}

function mapInvoiceRow(row: Record<string, any>): ClientInvoice {
  return {
    id: row.id,
    companyId: row.empresa_id,
    companyName: row.empresas?.razao_social || 'Cliente Rotta',
    invoiceNumber: row.numero_fatura,
    period: row.periodo,
    dueDate: row.vencimento,
    value: Number(row.valor) || 0,
    status: row.status as 'aberto' | 'pago' | 'vencido',
    pixCode: row.codigo_pix || '',
    barCode: row.codigo_barras || '',
    paidAt: row.data_pagamento || undefined,
  }
}

function mapCounterRow(row: Record<string, any>): CounterReading {
  return {
    id: row.id,
    companyId: row.empresa_id,
    companyName: row.empresas?.razao_social || 'Cliente Rotta',
    equipmentId: row.equipamento_id || '',
    equipmentName: row.equipamentos?.modelo || 'Impressora',
    assetTag: row.equipamentos?.patrimonio || 'PAT-0000',
    period: row.periodo,
    monoReading: Number(row.leitura_mono) || 0,
    previousMonoReading: Number(row.leitura_mono_anterior) || 0,
    colorReading: row.leitura_color ? Number(row.leitura_color) : undefined,
    previousColorReading: row.leitura_color_anterior ? Number(row.leitura_color_anterior) : undefined,
    recordedAt: new Date(row.data_leitura).toLocaleDateString('pt-BR'),
    recordedBy: row.registrado_por || 'PrintWayy Dragon (SNMP)',
  }
}

function mapAlertRow(row: Record<string, any>): TelemetryAlert {
  return {
    id: row.id,
    companyId: row.empresa_id || undefined,
    companyName: row.cliente_nome || 'Cliente Rotta',
    equipmentId: row.equipamento_id || undefined,
    printerModel: row.modelo_impressora || undefined,
    serialNumber: row.numero_serie || undefined,
    title: row.titulo,
    description: row.descricao || undefined,
    level: (row.nivel as 'low' | 'medium' | 'high') || 'medium',
    status: (row.status as 'open' | 'closed') || 'open',
    startDate: row.data_inicio ? new Date(row.data_inicio).toLocaleString('pt-BR') : '',
    endDate: row.data_fim ? new Date(row.data_fim).toLocaleString('pt-BR') : undefined,
  }
}

// ─── MAPPERS FRONTEND -> ROW ───

function buildCompanyRecordsForUpsert(
  companies: ClientCompany[],
  origin: 'printwayy' | 'manual' = 'manual'
) {
  return companies.map((c) => {
    const cleanDoc = sanitizeDocument(c.cnpj)
    return {
      id: c.id,
      razao_social: c.name,
      nome_fantasia: c.tradeName,
      cnpj_cpf: cleanDoc || null,
      numero_contrato: c.contractNumber || null,
      plano: c.plan || '',
      contato_responsavel: (c.contactPerson || '').trim(),
      email: (c.email || '').trim(),
      telefone: (c.phone || '').trim(),
      endereco: (c.address || '').trim(),
      bairro: (c.neighborhood || '').trim() || null,
      cep: (c.zipCode || '').trim() || null,
      inscricao_estadual: (c.stateRegistration || '').trim() || null,
      cidade: c.city || '',
      estado: c.state || '',
      gerente_conta: c.accountManager || 'Douglas Rotta',
      sla_horas: c.slaHours && c.slaHours !== 4 ? c.slaHours : 48,
      valor_mensal: Number(c.monthlyContractValue) || 0,
      origem_dados: origin,
      updated_at: new Date().toISOString(),
    }
  })
}

function mapClientContractToRow(ct: ClientContract) {
  return {
    id: ct.id,
    empresa_id: ct.customerId,
    cliente_nome: ct.customerName,
    numero_contrato: ct.contractNumber || null,
    tipo_contrato: ct.contractType || 'impressoras',
    identificacao: ct.identification || null,
    dia_faturamento: Number(ct.billingStartDay) || 1,
    dia_leitura: ct.readingDay ?? null,
    dia_vencimento: ct.dueDay ?? null,
    prazo_meses: ct.durationMonths ?? null,
    mes_inicio: ct.startMonth || (ct.startDate ? ct.startDate.slice(0, 7) : null),
    mes_termino: ct.endMonth ?? (ct.endDate ? ct.endDate.slice(0, 7) : null),
    data_inicio: ct.startDate || null,
    data_termino: ct.endDate ?? null,
    modelo_franquia: ct.franchiseModel || null,
    franquia_total: ct.franchiseTotal ?? null,
    excedente_mono: ct.surplusMono ?? null,
    excedente_cor: ct.surplusColor ?? null,
    documento_fechamento: ct.billingDocumentType || 'fatura',
    pedido_compra: ct.purchaseOrderNumber || null,
    multa_tipo: ct.penaltyType || null,
    multa_valor: ct.penaltyValue ?? null,
    sla_horas: ct.slaHours ?? null,
    indice_reajuste: ct.adjustmentIndex || null,
    status: ct.status || 'ativo',
    qtd_impressoras: Number(ct.numberOfPrinters) || ct.printers.length || 0,
    valor_mensal: Math.round((Number(ct.monthlyValue) || 0) * 100) / 100,
    regras_custo: ct.costs || [],
    impressoras: ct.printers || [],
    emails_relatorio: ct.reportEmails || [],
    historico_alteracoes: ct.changeHistory || [],
    pdf_anexo_url: ct.attachedPdfUrl || null,
    pdf_anexo_nome: ct.attachedPdfName || null,
    editado_manualmente: Boolean(ct.manuallyEdited),
    origem_dados: ct.sourceOrigin || (ct.id.startsWith('ctr-') ? 'manual' : 'printwayy'),
    updated_at: new Date().toISOString(),
  }
}

// ─── HEALTH CHECK & CARGA COMPLETA UNIFICADA ───

export async function checkSupabaseHealth(): Promise<{
  ok: boolean
  code?: string
  message: string
  companiesCount?: number
}> {
  const res = await callPortalDataApi<{
    ok?: boolean
    message?: string
    error?: string
    companiesCount?: number
  }>({ action: 'health' })

  if (!res.ok || !res.data?.ok) {
    return {
      ok: false,
      message: res.data?.message || res.data?.error || 'Falha ao consultar status do servidor.',
    }
  }
  return {
    ok: true,
    companiesCount: res.data.companiesCount ?? 0,
    message: res.data.message || `Supabase Blindado Online (${res.data.companiesCount ?? 0} empresas)`,
  }
}

/**
 * Carrega todos os dados autorizados da sessão em 1 única requisição autenticada.
 * - Diretoria (admin): recebe todas as empresas, contratos, parque e financeiro.
 * - Cliente (client): recebe EXCLUSIVAMENTE os dados da própria empresa.
 */
export async function loadAllPortalData(): Promise<{
  ok: boolean
  companies: ClientCompany[]
  contracts: ClientContract[]
  equipments: ClientEquipment[]
  tickets: ClientTicket[]
  supplies: SupplyOrder[]
  invoices: ClientInvoice[]
  counters: CounterReading[]
  alerts: TelemetryAlert[]
}> {
  const res = await callPortalDataApi<{
    ok?: boolean
    companies?: Record<string, any>[]
    contracts?: Record<string, any>[]
    equipments?: Record<string, any>[]
    tickets?: Record<string, any>[]
    supplies?: Record<string, any>[]
    invoices?: Record<string, any>[]
    counters?: Record<string, any>[]
    alerts?: Record<string, any>[]
  }>({ action: 'load_all' })

  if (!res.ok || !res.data?.ok) {
    return {
      ok: false,
      companies: [],
      contracts: [],
      equipments: [],
      tickets: [],
      supplies: [],
      invoices: [],
      counters: [],
      alerts: [],
    }
  }

  return {
    ok: true,
    companies: (res.data.companies || []).map(mapCompanyRow),
    contracts: (res.data.contracts || []).map(mapContractRowToClientContract),
    equipments: (res.data.equipments || []).map(mapEquipmentRow),
    tickets: (res.data.tickets || []).map(mapTicketRow),
    supplies: (res.data.supplies || []).map(mapSupplyRow),
    invoices: (res.data.invoices || []).map(mapInvoiceRow),
    counters: (res.data.counters || []).map(mapCounterRow),
    alerts: (res.data.alerts || []).map(mapAlertRow),
  }
}

// ─── EMPRESAS / CLIENTES ───

export async function getCompanies(): Promise<ClientCompany[]> {
  const res = await callPortalDataApi<{ ok?: boolean; data?: Record<string, any>[] }>({
    action: 'get_companies',
  })
  if (!res.ok || !Array.isArray(res.data?.data) || res.data.data.length === 0) {
    return getAllClientCompanies()
  }
  return res.data.data.map(mapCompanyRow)
}

export async function saveCompany(company: ClientCompany): Promise<boolean> {
  const res = await saveAllCompanies([company], 'manual')
  return res.ok
}

export async function updateCompanyEmail(companyId: string, email: string): Promise<boolean> {
  const res = await callPortalDataApi<{ ok?: boolean }>({
    action: 'update_company_email',
    companyId,
    email: email.trim().toLowerCase(),
  })
  return Boolean(res.ok && res.data?.ok)
}

export async function saveAllCompanies(
  companies: ClientCompany[],
  origin: 'printwayy' | 'manual' = 'manual'
): Promise<{ ok: boolean; error?: string }> {
  if (companies.length === 0) return { ok: true }
  const records = buildCompanyRecordsForUpsert(companies, origin)
  const res = await callPortalDataApi<{ ok?: boolean; error?: string }>({
    action: 'save_companies',
    records,
  })
  return { ok: Boolean(res.ok && res.data?.ok), error: res.data?.error }
}

// ─── CONTRATOS E STORAGE PRIVADO DE PDFS ───

export async function getContracts(): Promise<ClientContract[]> {
  const res = await callPortalDataApi<{ ok?: boolean; data?: Record<string, any>[] }>({
    action: 'get_contracts',
  })
  if (!res.ok || !Array.isArray(res.data?.data) || res.data.data.length === 0) {
    return getClientContracts()
  }
  return res.data.data.map(mapContractRowToClientContract)
}

export async function saveContract(contract: ClientContract): Promise<{ ok: boolean; error?: string }> {
  return saveAllContracts([contract])
}

export async function saveAllContracts(contracts: ClientContract[]): Promise<{ ok: boolean; error?: string }> {
  const validContracts = contracts.filter((c) => Boolean(c.customerId))
  if (validContracts.length === 0) return { ok: true }
  const records = validContracts.map(mapClientContractToRow)
  const res = await callPortalDataApi<{ ok?: boolean; error?: string }>({
    action: 'save_contracts',
    records,
  })
  return { ok: Boolean(res.ok && res.data?.ok), error: res.data?.error }
}

export async function uploadContractPdfToStorage(
  contractId: string,
  file: File
): Promise<{ ok: boolean; url?: string; fileName?: string; error?: string }> {
  try {
    const base64Data = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(String(reader.result || ''))
      reader.onerror = () => reject(new Error('Falha ao ler o arquivo PDF selecionado.'))
      reader.readAsDataURL(file)
    })

    const res = await callPortalDataApi<{
      ok?: boolean
      url?: string
      fileName?: string
      error?: string
    }>({
      action: 'upload_contract_pdf',
      contractId,
      fileName: file.name,
      base64Data,
    })

    if (!res.ok || !res.data?.ok || !res.data.url) {
      return { ok: false, error: res.data?.error || 'Falha ao enviar PDF ao cofre privado.' }
    }
    return { ok: true, url: res.data.url, fileName: res.data.fileName || file.name }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Erro ao enviar PDF.' }
  }
}

/**
 * Solicita uma URL assinada temporária (validade 5 min) no servidor para abrir ou baixar
 * o PDF privado do contrato (verifica JWT + titularidade do contrato no servidor).
 */
export async function getProtectedContractPdfUrl(
  contractId: string
): Promise<{ ok: boolean; signedUrl?: string; fileName?: string; error?: string }> {
  const res = await callPortalDataApi<{
    ok?: boolean
    signedUrl?: string
    fileName?: string
    error?: string
  }>({
    action: 'get_contract_pdf_url',
    contractId,
  })

  if (!res.ok || !res.data?.ok || !res.data.signedUrl) {
    return { ok: false, error: res.data?.error || 'Não foi possível gerar link seguro para o PDF.' }
  }
  return {
    ok: true,
    signedUrl: res.data.signedUrl,
    fileName: res.data.fileName,
  }
}

export async function openProtectedContractPdf(
  contractId: string,
  options?: { download?: boolean; fallbackFileName?: string }
): Promise<{ ok: boolean; error?: string }> {
  // Abre a janela síncrona antes do await para evitar bloqueio de pop-up do navegador
  const popup = !options?.download ? window.open('about:blank', '_blank', 'noopener,noreferrer') : null
  const res = await getProtectedContractPdfUrl(contractId)

  if (!res.ok || !res.signedUrl) {
    if (popup && !popup.closed) popup.close()
    return { ok: false, error: res.error || 'PDF indisponível.' }
  }

  if (options?.download) {
    try {
      const pdfResp = await fetch(res.signedUrl)
      const blob = await pdfResp.blob()
      const blobUrl = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = blobUrl
      a.download = res.fileName || options.fallbackFileName || `contrato-${contractId}.pdf`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      setTimeout(() => URL.revokeObjectURL(blobUrl), 5000)
      return { ok: true }
    } catch {
      window.open(res.signedUrl, '_blank', 'noopener,noreferrer')
      return { ok: true }
    }
  }

  if (popup && !popup.closed) {
    popup.location.href = res.signedUrl
  } else {
    window.open(res.signedUrl, '_blank', 'noopener,noreferrer')
  }
  return { ok: true }
}

// ─── EQUIPAMENTOS / IMPRESSORAS ───

export async function getEquipments(): Promise<ClientEquipment[]> {
  const res = await callPortalDataApi<{ ok?: boolean; data?: Record<string, any>[] }>({
    action: 'get_equipments',
  })
  if (!res.ok || !Array.isArray(res.data?.data) || res.data.data.length === 0) {
    return getClientEquipments()
  }
  return res.data.data.map(mapEquipmentRow)
}

export async function saveEquipment(eq: ClientEquipment): Promise<boolean> {
  const res = await saveAllEquipments([eq])
  return res.ok
}

export async function saveAllEquipments(equipments: ClientEquipment[]): Promise<{ ok: boolean; error?: string }> {
  const linked = equipments.filter((eq) => Boolean(eq.companyId))
  if (linked.length === 0) return { ok: true }

  const records = linked.map((eq) => ({
    id: eq.id,
    empresa_id: eq.companyId,
    modelo: eq.model,
    marca: eq.brand,
    tipo: eq.type,
    numero_serie: eq.serialNumber,
    patrimonio: eq.assetTag,
    departamento: eq.department,
    data_instalacao: eq.installationDate,
    status: eq.status,
    contador_mono: eq.currentCounterMono,
    contador_color: eq.currentCounterColor || 0,
    toner_preto: eq.tonerBlack >= 0 ? eq.tonerBlack : 0,
    toner_cyan: eq.tonerCyan ?? null,
    toner_magenta: eq.tonerMagenta ?? null,
    toner_yellow: eq.tonerYellow ?? null,
    vida_cilindro: eq.drumLife >= 0 ? eq.drumLife : 0,
    ip_rede: eq.ipAddress || null,
    mac_address: eq.macAddress || null,
    status_snmp: eq.snmpStatus || 'online',
    ultima_comunicacao: eq.lastCommunication || null,
    imagem: eq.image || null,
    updated_at: new Date().toISOString(),
  }))

  const res = await callPortalDataApi<{ ok?: boolean; error?: string }>({
    action: 'save_equipments',
    records,
  })
  return { ok: Boolean(res.ok && res.data?.ok), error: res.data?.error }
}

// ─── CHAMADOS TÉCNICOS ───

export async function getTickets(): Promise<ClientTicket[]> {
  const res = await callPortalDataApi<{ ok?: boolean; data?: Record<string, any>[] }>({
    action: 'get_tickets',
  })
  if (!res.ok || !Array.isArray(res.data?.data) || res.data.data.length === 0) {
    return getClientTickets()
  }
  return res.data.data.map(mapTicketRow)
}

export async function saveTicket(ticket: ClientTicket): Promise<boolean> {
  const res = await callPortalDataApi<{ ok?: boolean }>({
    action: 'save_ticket',
    record: {
      id: ticket.id,
      empresa_id: ticket.companyId,
      equipamento_id: ticket.equipmentId || null,
      protocolo: ticket.protocol,
      assunto: ticket.title,
      descricao: ticket.description,
      prioridade: ticket.priority,
      status: ticket.status,
      autor_nome: ticket.requesterName,
      autor_email: ticket.requesterPhone,
      updates: ticket.updates || [],
      updated_at: new Date().toISOString(),
    },
  })
  return Boolean(res.ok && res.data?.ok)
}

export async function updateTicketStatus(
  ticketId: string,
  status: TicketStatus,
  techNote?: string
): Promise<boolean> {
  const res = await callPortalDataApi<{ ok?: boolean }>({
    action: 'update_ticket_status',
    ticketId,
    status,
    techNote,
  })
  return Boolean(res.ok && res.data?.ok)
}

export async function addTicketUpdate(ticketId: string, update: TicketUpdate): Promise<boolean> {
  const res = await callPortalDataApi<{ ok?: boolean }>({
    action: 'add_ticket_update',
    ticketId,
    update,
  })
  return Boolean(res.ok && res.data?.ok)
}

// ─── PEDIDOS DE SUPRIMENTOS ───

export async function getSupplies(): Promise<SupplyOrder[]> {
  const res = await callPortalDataApi<{ ok?: boolean; data?: Record<string, any>[] }>({
    action: 'get_supplies',
  })
  if (!res.ok || !Array.isArray(res.data?.data) || res.data.data.length === 0) {
    return getClientSupplies()
  }
  return res.data.data.map(mapSupplyRow)
}

export async function saveSupplyOrder(order: SupplyOrder): Promise<boolean> {
  const res = await callPortalDataApi<{ ok?: boolean }>({
    action: 'save_supply_order',
    record: {
      id: order.id,
      empresa_id: order.companyId,
      equipamento_id: order.equipmentId || null,
      codigo_pedido: order.code,
      itens: order.items,
      endereco_entrega: order.deliveryAddress,
      status: order.status,
      codigo_rastreio: order.trackingCode || null,
      previsao_entrega: order.estimatedDelivery || null,
      updated_at: new Date().toISOString(),
    },
  })
  return Boolean(res.ok && res.data?.ok)
}

export async function updateSupplyStatus(
  orderId: string,
  status: SupplyOrderStatus,
  trackingCode?: string
): Promise<boolean> {
  const res = await callPortalDataApi<{ ok?: boolean }>({
    action: 'update_supply_status',
    orderId,
    status,
    trackingCode,
  })
  return Boolean(res.ok && res.data?.ok)
}

// ─── FATURAS / FINANCEIRO ───

export async function getInvoices(): Promise<ClientInvoice[]> {
  const res = await callPortalDataApi<{ ok?: boolean; data?: Record<string, any>[] }>({
    action: 'get_invoices',
  })
  if (!res.ok || !Array.isArray(res.data?.data) || res.data.data.length === 0) {
    return getClientInvoices()
  }
  return res.data.data.map(mapInvoiceRow)
}

export async function saveInvoice(invoice: ClientInvoice): Promise<boolean> {
  const res = await saveAllInvoices([invoice])
  return res.ok
}

export async function saveAllInvoices(invoices: ClientInvoice[]): Promise<{ ok: boolean; error?: string }> {
  if (invoices.length === 0) return { ok: true }
  const records = invoices.map((inv) => ({
    id: inv.id,
    empresa_id: inv.companyId,
    numero_fatura: inv.invoiceNumber,
    periodo: inv.period,
    vencimento: inv.dueDate,
    valor: inv.value,
    status: inv.status,
    codigo_pix: inv.pixCode || null,
    codigo_barras: inv.barCode || null,
    data_pagamento: inv.paidAt || null,
    updated_at: new Date().toISOString(),
  }))
  const res = await callPortalDataApi<{ ok?: boolean; error?: string }>({
    action: 'save_invoices',
    records,
  })
  return { ok: Boolean(res.ok && res.data?.ok), error: res.data?.error }
}

export async function updateInvoiceStatus(
  invoiceId: string,
  status: 'aberto' | 'pago' | 'vencido',
  paidAt?: string
): Promise<boolean> {
  const res = await callPortalDataApi<{ ok?: boolean }>({
    action: 'update_invoice_status',
    invoiceId,
    status,
    paidAt,
  })
  return Boolean(res.ok && res.data?.ok)
}

// ─── LEITURAS DE CONTADORES ───

export async function getCounters(): Promise<CounterReading[]> {
  const res = await callPortalDataApi<{ ok?: boolean; data?: Record<string, any>[] }>({
    action: 'get_counters',
  })
  if (!res.ok || !Array.isArray(res.data?.data) || res.data.data.length === 0) {
    return getClientCounters()
  }
  return res.data.data.map(mapCounterRow)
}

export async function saveAllCounters(counters: CounterReading[]): Promise<{ ok: boolean; error?: string }> {
  if (counters.length === 0) return { ok: true }
  const records = counters.map((c) => ({
    id: c.id,
    empresa_id: c.companyId,
    equipamento_id: c.equipmentId || null,
    periodo: c.period,
    leitura_mono: c.monoReading,
    leitura_mono_anterior: c.previousMonoReading,
    leitura_color: c.colorReading || 0,
    leitura_color_anterior: c.previousColorReading || 0,
    registrado_por: c.recordedBy,
  }))
  const res = await callPortalDataApi<{ ok?: boolean; error?: string }>({
    action: 'save_counters',
    records,
  })
  return { ok: Boolean(res.ok && res.data?.ok), error: res.data?.error }
}

// ─── ALERTAS DE TELEMETRIA ───

export async function getTelemetryAlerts(): Promise<TelemetryAlert[]> {
  const res = await callPortalDataApi<{ ok?: boolean; data?: Record<string, any>[] }>({
    action: 'get_alerts',
  })
  if (!res.ok || !Array.isArray(res.data?.data)) return []
  return res.data.data.map(mapAlertRow)
}

export async function saveTelemetryAlerts(alerts: TelemetryAlert[]): Promise<boolean> {
  if (alerts.length === 0) return false
  const records = alerts.map((a) => ({
    id: a.id,
    empresa_id: a.companyId || null,
    equipamento_id: a.equipmentId || null,
    titulo: a.title,
    descricao: a.description || null,
    nivel: a.level,
    status: a.status,
    cliente_nome: a.companyName,
    modelo_impressora: a.printerModel || null,
    numero_serie: a.serialNumber || null,
    updated_at: new Date().toISOString(),
  }))
  const res = await callPortalDataApi<{ ok?: boolean }>({
    action: 'save_alerts',
    records,
  })
  return Boolean(res.ok && res.data?.ok)
}

// ─── PERSISTÊNCIA EM LOTE DA SINCRONIZAÇÃO PRINTWAYY ───

export async function persistPrintWayySyncToSupabase(payload: {
  companies: ClientCompany[]
  contracts?: ClientContract[]
  equipments: ClientEquipment[]
  invoices: ClientInvoice[]
  counters: CounterReading[]
  alerts: TelemetryAlert[]
}): Promise<{ ok: boolean; error?: string }> {
  const compRes = await saveAllCompanies(payload.companies, 'printwayy')
  if (!compRes.ok) {
    return { ok: false, error: compRes.error }
  }

  const eqRes = await saveAllEquipments(payload.equipments)
  if (!eqRes.ok) {
    return { ok: false, error: eqRes.error }
  }

  await Promise.all([
    payload.contracts && payload.contracts.length > 0
      ? saveAllContracts(payload.contracts)
      : Promise.resolve({ ok: true }),
    saveAllInvoices(payload.invoices),
    saveAllCounters(payload.counters),
    saveTelemetryAlerts(payload.alerts),
  ])

  return { ok: true }
}

// ─── ESTOQUE DE TONERS, PEÇAS & MOVIMENTAÇÕES (ADMIN ONLY + FALLBACK LOCAL) ───

const INVENTORY_ITEMS_KEY = 'rotta_inventory_items_v1'
const INVENTORY_MOVS_KEY = 'rotta_inventory_movs_v1'

export function getLocalInventory(): { items: InventoryItem[]; movements: InventoryMovement[] } {
  try {
    const itemsRaw = localStorage.getItem(INVENTORY_ITEMS_KEY)
    const movsRaw = localStorage.getItem(INVENTORY_MOVS_KEY)
    return {
      items: itemsRaw ? JSON.parse(itemsRaw) : [],
      movements: movsRaw ? JSON.parse(movsRaw) : [],
    }
  } catch {
    return { items: [], movements: [] }
  }
}

export function saveLocalInventory(items: InventoryItem[], movements: InventoryMovement[]) {
  try {
    localStorage.setItem(INVENTORY_ITEMS_KEY, JSON.stringify(items))
    localStorage.setItem(INVENTORY_MOVS_KEY, JSON.stringify(movements))
  } catch {
    // ignore
  }
}

export async function getCloudInventory(): Promise<{
  ok: boolean
  tableMissing?: boolean
  items: InventoryItem[]
  movements: InventoryMovement[]
}> {
  const res = await callPortalDataApi<{
    ok?: boolean
    tableMissing?: boolean
    items?: Record<string, any>[]
    movements?: Record<string, any>[]
  }>({ action: 'get_inventory' })

  if (!res.ok || !res.data?.ok) {
    const local = getLocalInventory()
    return {
      ok: false,
      tableMissing: Boolean(res.data?.tableMissing),
      items: local.items,
      movements: local.movements,
    }
  }

  const items: InventoryItem[] = (res.data.items || []).map((row) => ({
    id: row.id,
    sku: row.sku || '',
    name: row.nome,
    category: (row.categoria as InventoryCategory) || 'toner',
    compatibleModels: row.modelos_compativeis || '',
    quantity: Number(row.quantidade) || 0,
    minQuantity: Number(row.quantidade_minima) || 0,
    unitCost: Number(row.custo_unitario) || 0,
    location: row.localizacao || '',
    supplier: row.fornecedor || '',
    updatedAt: row.updated_at || undefined,
  }))

  const movements: InventoryMovement[] = (res.data.movements || []).map((row) => ({
    id: row.id,
    itemId: row.item_id,
    itemName: row.item_nome,
    type: row.tipo === 'saida' ? 'saida' : 'entrada',
    quantity: Number(row.quantidade) || 0,
    reason: row.motivo || '',
    companyId: row.empresa_id || undefined,
    companyName: row.empresa_nome || undefined,
    createdAt: row.created_at
      ? new Date(row.created_at).toLocaleString('pt-BR', {
          day: '2-digit',
          month: '2-digit',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        })
      : '',
    author: row.autor || 'Douglas Rotta',
  }))

  saveLocalInventory(items, movements)
  return { ok: true, items, movements }
}

export async function saveInventoryItemCloud(item: InventoryItem): Promise<boolean> {
  const res = await callPortalDataApi<{ ok?: boolean }>({
    action: 'save_inventory_item',
    record: {
      id: item.id,
      sku: item.sku || null,
      nome: item.name,
      categoria: item.category,
      modelos_compativeis: item.compatibleModels || '',
      quantidade: item.quantity,
      quantidade_minima: item.minQuantity,
      custo_unitario: item.unitCost,
      localizacao: item.location || '',
      fornecedor: item.supplier || '',
      updated_at: new Date().toISOString(),
    },
  })
  return Boolean(res.ok && res.data?.ok)
}

export async function deleteInventoryItemCloud(itemId: string): Promise<boolean> {
  const res = await callPortalDataApi<{ ok?: boolean }>({
    action: 'delete_inventory_item',
    itemId,
  })
  return Boolean(res.ok && res.data?.ok)
}

export async function recordInventoryMovementCloud(
  updatedItem: InventoryItem,
  movement: InventoryMovement
): Promise<boolean> {
  const res = await callPortalDataApi<{ ok?: boolean }>({
    action: 'record_inventory_movement',
    itemRecord: {
      id: updatedItem.id,
      sku: updatedItem.sku || null,
      nome: updatedItem.name,
      categoria: updatedItem.category,
      modelos_compativeis: updatedItem.compatibleModels || '',
      quantidade: updatedItem.quantity,
      quantidade_minima: updatedItem.minQuantity,
      custo_unitario: updatedItem.unitCost,
      localizacao: updatedItem.location || '',
      fornecedor: updatedItem.supplier || '',
      updated_at: new Date().toISOString(),
    },
    movementRecord: {
      id: movement.id,
      item_id: movement.itemId,
      item_nome: movement.itemName,
      tipo: movement.type,
      quantidade: movement.quantity,
      motivo: movement.reason,
      empresa_id: movement.companyId || null,
      empresa_nome: movement.companyName || null,
      autor: movement.author || 'Douglas Rotta',
      created_at: new Date().toISOString(),
    },
  })
  return Boolean(res.ok && res.data?.ok)
}

// ─── ORÇAMENTOS / PROPOSTAS COMERCIAIS (ADMIN ONLY + FALLBACK LOCAL) ───

const QUOTES_STORAGE_KEY = 'rotta_quotes_v1'

export function getLocalQuotes(): CommercialQuote[] {
  try {
    const raw = localStorage.getItem(QUOTES_STORAGE_KEY)
    return raw ? JSON.parse(raw) : []
  } catch {
    return []
  }
}

export function saveLocalQuotes(quotes: CommercialQuote[]) {
  try {
    localStorage.setItem(QUOTES_STORAGE_KEY, JSON.stringify(quotes))
  } catch {
    // ignore
  }
}

export async function getCloudQuotes(): Promise<{
  ok: boolean
  tableMissing?: boolean
  data: CommercialQuote[]
}> {
  const res = await callPortalDataApi<{
    ok?: boolean
    tableMissing?: boolean
    data?: Record<string, any>[]
  }>({ action: 'get_quotes' })

  if (!res.ok || !res.data?.ok) {
    return { ok: false, tableMissing: Boolean(res.data?.tableMissing), data: getLocalQuotes() }
  }

  const mapped: CommercialQuote[] = (res.data.data || []).map((row) => ({
    id: row.id,
    number: row.numero || 'ORC-001',
    type: (row.tipo as QuoteType) || 'locacao',
    status: (row.status as QuoteStatus) || 'rascunho',
    companyId: row.empresa_id || undefined,
    customerName: row.cliente_nome || '',
    customerDocument: row.cliente_documento || '',
    customerContact: row.cliente_contato || '',
    customerPhone: row.cliente_telefone || '',
    customerEmail: row.cliente_email || '',
    validityDays: Number(row.validade_dias) || 15,
    items: Array.isArray(row.itens) ? row.itens : [],
    discount: Number(row.desconto) || 0,
    totalValue: Number(row.valor_total) || 0,
    notes: row.observacoes || '',
    createdAt: row.created_at
      ? new Date(row.created_at).toLocaleDateString('pt-BR')
      : new Date().toLocaleDateString('pt-BR'),
  }))

  saveLocalQuotes(mapped)
  return { ok: true, data: mapped }
}

export async function saveQuoteCloud(quote: CommercialQuote): Promise<boolean> {
  const res = await callPortalDataApi<{ ok?: boolean }>({
    action: 'save_quote',
    record: {
      id: quote.id,
      numero: quote.number,
      tipo: quote.type,
      status: quote.status,
      empresa_id: quote.companyId || null,
      cliente_nome: quote.customerName,
      cliente_documento: quote.customerDocument || '',
      cliente_contato: quote.customerContact || '',
      cliente_telefone: quote.customerPhone || '',
      cliente_email: quote.customerEmail || '',
      validade_dias: quote.validityDays,
      itens: quote.items,
      desconto: quote.discount,
      valor_total: quote.totalValue,
      observacoes: quote.notes || '',
      updated_at: new Date().toISOString(),
    },
  })
  return Boolean(res.ok && res.data?.ok)
}

export async function deleteQuoteCloud(quoteId: string): Promise<boolean> {
  const res = await callPortalDataApi<{ ok?: boolean }>({
    action: 'delete_quote',
    quoteId,
  })
  return Boolean(res.ok && res.data?.ok)
}

// ─── DESPESAS / CONTAS A PAGAR (ADMIN ONLY + FALLBACK LOCAL) ───

const EXPENSES_STORAGE_KEY = 'rotta_expenses_v1'

export function getLocalExpenses(): FinancialExpense[] {
  try {
    const raw = localStorage.getItem(EXPENSES_STORAGE_KEY)
    return raw ? JSON.parse(raw) : []
  } catch {
    return []
  }
}

export function saveLocalExpenses(expenses: FinancialExpense[]) {
  try {
    localStorage.setItem(EXPENSES_STORAGE_KEY, JSON.stringify(expenses))
  } catch {
    // ignore
  }
}

export async function getCloudExpenses(): Promise<{
  ok: boolean
  tableMissing?: boolean
  data: FinancialExpense[]
}> {
  const res = await callPortalDataApi<{
    ok?: boolean
    tableMissing?: boolean
    data?: Record<string, any>[]
  }>({ action: 'get_expenses' })

  if (!res.ok || !res.data?.ok) {
    return { ok: false, tableMissing: Boolean(res.data?.tableMissing), data: getLocalExpenses() }
  }

  const mapped: FinancialExpense[] = (res.data.data || []).map((row) => ({
    id: row.id,
    description: row.descricao || '',
    category: (row.categoria as ExpenseCategory) || 'operacional',
    supplier: row.fornecedor || '',
    value: Number(row.valor) || 0,
    dueDate: row.vencimento || '',
    status: row.status === 'pago' ? 'pago' : 'pendente',
    paidAt: row.data_pagamento || undefined,
    companyId: row.empresa_id || undefined,
    companyName: row.empresa_nome || undefined,
    notes: row.observacoes || '',
    createdAt: row.created_at || undefined,
  }))

  saveLocalExpenses(mapped)
  return { ok: true, data: mapped }
}

export async function saveExpenseCloud(expense: FinancialExpense): Promise<boolean> {
  const res = await callPortalDataApi<{ ok?: boolean }>({
    action: 'save_expense',
    record: {
      id: expense.id,
      descricao: expense.description,
      categoria: expense.category,
      fornecedor: expense.supplier || '',
      valor: expense.value,
      vencimento: expense.dueDate,
      status: expense.status,
      data_pagamento: expense.paidAt || null,
      empresa_id: expense.companyId || null,
      empresa_nome: expense.companyName || null,
      observacoes: expense.notes || '',
      updated_at: new Date().toISOString(),
    },
  })
  return Boolean(res.ok && res.data?.ok)
}

export async function deleteExpenseCloud(expenseId: string): Promise<boolean> {
  const res = await callPortalDataApi<{ ok?: boolean }>({
    action: 'delete_expense',
    expenseId,
  })
  return Boolean(res.ok && res.data?.ok)
}
