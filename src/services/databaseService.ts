import { supabase, isSupabaseConfigured } from './supabaseClient'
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
} from '../types/clientPortal'
import {
  getAllClientCompanies,
  getClientContracts,
  getClientEquipments,
  getClientTickets,
  getClientSupplies,
  getClientCounters,
  getClientInvoices,
  getEquipmentImage,
} from '../data/mockClientData'
import type { RegisteredUser } from '../utils/cryptoAuth'

/**
 * =========================================================================
 * SERVIÇO DE BANCO DE DADOS EM NUVEM (SUPABASE / POSTGRESQL DA ROTTA)
 * =========================================================================
 * Gerencia persistência centralizada de clientes, contratos, impressoras,
 * chamados técnicos, pedidos de suprimentos, faturas, telemetria e contas.
 * =========================================================================
 */

export async function checkSupabaseHealth(): Promise<{
  ok: boolean
  code?: string
  message: string
  companiesCount?: number
}> {
  if (!isSupabaseConfigured()) {
    return { ok: false, message: 'Supabase não configurado no .env.' }
  }
  try {
    const { count, error } = await supabase
      .from('empresas')
      .select('id', { count: 'exact', head: true })

    if (error) {
      return {
        ok: false,
        code: error.code,
        message:
          error.code === '42501'
            ? 'Permissão pendente no Supabase (execute o script GRANT no SQL Editor).'
            : error.message,
      }
    }
    return {
      ok: true,
      companiesCount: count ?? 0,
      message: `Supabase Online (${count ?? 0} empresas na nuvem)`,
    }
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Falha de conexão com Supabase.',
    }
  }
}

// Sanitiza qualquer placeholder legado (SEM-DOC-... ou (#N)) para nunca poluir UI ou contratos
export function sanitizeDocument(raw?: string | null): string {
  const s = (raw || '').trim()
  if (!s || /^SEM-DOC-/i.test(s)) return ''
  return s.replace(/\s*\(#\d+\)\s*$/, '').trim()
}

function buildCompanyRecordsForUpsert(
  companies: ClientCompany[],
  origin: 'printwayy' | 'manual' = 'manual',
  options: { includeExtendedAddress?: boolean; legacyUniqueDocFallback?: boolean } = {
    includeExtendedAddress: true,
    legacyUniqueDocFallback: false,
  }
) {
  const seenDocs = new Set<string>()
  return companies.map((c, idx) => {
    const cleanDoc = sanitizeDocument(c.cnpj)
    let docValue: string | null = cleanDoc || null

    // Apenas se o banco legado ainda exigir NOT NULL / UNIQUE antes de rodar o SQL atualizado
    if (options.legacyUniqueDocFallback) {
      if (!docValue || seenDocs.has(docValue)) {
        docValue = docValue ? `${docValue} (#${idx + 1})` : `SEM-DOC-${c.id.slice(0, 8)}`
      }
      seenDocs.add(docValue)
    }

    const base: Record<string, unknown> = {
      id: c.id,
      razao_social: c.name,
      nome_fantasia: c.tradeName,
      cnpj_cpf: docValue,
      numero_contrato: c.contractNumber || null,
      plano: c.plan || '',
      contato_responsavel: (c.contactPerson || '').trim(),
      email: (c.email || '').trim(),
      telefone: (c.phone || '').trim(),
      endereco: (c.address || '').trim(),
      cidade: c.city || '',
      estado: c.state || '',
      gerente_conta: c.accountManager || 'Douglas Rotta',
      sla_horas: c.slaHours && c.slaHours !== 4 ? c.slaHours : 48,
      valor_mensal: Number(c.monthlyContractValue) || 0,
      origem_dados: origin,
      updated_at: new Date().toISOString(),
    }

    if (options.includeExtendedAddress) {
      base.bairro = (c.neighborhood || '').trim() || null
      base.cep = (c.zipCode || '').trim() || null
      base.inscricao_estadual = (c.stateRegistration || '').trim() || null
    }

    return base
  })
}

// ─── EMPRESAS / CLIENTES E CONTRATOS ───

export async function getCompanies(): Promise<ClientCompany[]> {
  if (!isSupabaseConfigured()) {
    return getAllClientCompanies()
  }

  try {
    const { data, error } = await supabase
      .from('empresas')
      .select('*')
      .order('razao_social', { ascending: true })

    if (error || !data || data.length === 0) {
      return getAllClientCompanies()
    }

    return data.map((row) => {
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
    })
  } catch (err) {
    console.warn('Fallback para dados locais de empresas:', err)
    return getAllClientCompanies()
  }
}

export async function saveCompany(company: ClientCompany): Promise<boolean> {
  const res = await saveAllCompanies([company], 'manual')
  return res.ok
}

export async function updateCompanyEmail(companyId: string, email: string): Promise<boolean> {
  if (!isSupabaseConfigured()) return false
  try {
    const { error } = await supabase
      .from('empresas')
      .update({ email: email.trim().toLowerCase(), updated_at: new Date().toISOString() })
      .eq('id', companyId)
    return !error
  } catch {
    return false
  }
}

export async function saveAllCompanies(
  companies: ClientCompany[],
  origin: 'printwayy' | 'manual' = 'manual'
): Promise<{ ok: boolean; error?: string }> {
  if (!isSupabaseConfigured()) return { ok: false, error: 'Supabase não configurado' }
  if (companies.length === 0) return { ok: true }

  try {
    // Tentativa 1: schema completo atualizado (bairro, cep, inscricao_estadual e cnpj_cpf nullable)
    const fullRecords = buildCompanyRecordsForUpsert(companies, origin, {
      includeExtendedAddress: true,
      legacyUniqueDocFallback: false,
    })
    const { error } = await supabase.from('empresas').upsert(fullRecords, { onConflict: 'id' })
    if (!error) return { ok: true }

    // Tentativa 2: fallback automático caso o SQL de migração ainda não tenha sido executado no Supabase
    const isSchemaLag =
      error.code === 'PGRST204' ||
      error.code === '23502' ||
      error.code === '23505' ||
      /column|null value|unique constraint/i.test(error.message)

    if (isSchemaLag) {
      const legacyRecords = buildCompanyRecordsForUpsert(companies, origin, {
        includeExtendedAddress: false,
        legacyUniqueDocFallback: true,
      })
      const retry = await supabase.from('empresas').upsert(legacyRecords, { onConflict: 'id' })
      if (!retry.error) return { ok: true }
      return { ok: false, error: retry.error.message }
    }

    console.warn('Erro ao salvar lote de empresas no Supabase:', error)
    return { ok: false, error: error.message }
  } catch (err) {
    console.warn('Erro ao salvar lote de empresas no Supabase:', err)
    return { ok: false, error: err instanceof Error ? err.message : 'Erro desconhecido' }
  }
}

// ─── CONTRATOS DE LOCAÇÃO (PERSISTÊNCIA OFICIAL EM NUVEM) ───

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

function mapClientContractToRow(ct: ClientContract, includePdfCols = true) {
  const base: Record<string, unknown> = {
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
    editado_manualmente: Boolean(ct.manuallyEdited),
    origem_dados: ct.sourceOrigin || (ct.id.startsWith('ctr-') ? 'manual' : 'printwayy'),
    updated_at: new Date().toISOString(),
  }
  if (includePdfCols) {
    base.pdf_anexo_url = ct.attachedPdfUrl || null
    base.pdf_anexo_nome = ct.attachedPdfName || null
  }
  return base
}

export async function getContracts(): Promise<ClientContract[]> {
  if (!isSupabaseConfigured()) {
    return getClientContracts()
  }

  try {
    const { data, error } = await supabase
      .from('contratos')
      .select('*')
      .order('cliente_nome', { ascending: true })

    if (error || !data || data.length === 0) {
      return getClientContracts()
    }

    return data.map(mapContractRowToClientContract)
  } catch (err) {
    console.warn('Fallback para dados locais de contratos:', err)
    return getClientContracts()
  }
}

export async function saveContract(contract: ClientContract): Promise<{ ok: boolean; error?: string }> {
  return saveAllContracts([contract])
}

export async function saveAllContracts(contracts: ClientContract[]): Promise<{ ok: boolean; error?: string }> {
  if (!isSupabaseConfigured()) return { ok: false, error: 'Supabase não configurado' }
  const validContracts = contracts.filter((c) => Boolean(c.customerId))
  if (validContracts.length === 0) return { ok: true }

  try {
    const records = validContracts.map((c) => mapClientContractToRow(c, true))
    const { error } = await supabase.from('contratos').upsert(records, { onConflict: 'id' })
    if (error) {
      if (error.code === 'PGRST204' && /pdf_anexo/i.test(error.message)) {
        // Fallback automático antes da migração v3
        const legacyRecords = validContracts.map((c) => mapClientContractToRow(c, false))
        const retry = await supabase.from('contratos').upsert(legacyRecords, { onConflict: 'id' })
        return retry.error ? { ok: false, error: retry.error.message } : { ok: true }
      }
      if (error.code === 'PGRST205') {
        return { ok: false, error: 'Tabela public.contratos ainda não criada no Supabase.' }
      }
      return { ok: false, error: error.message }
    }
    return { ok: true }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Erro desconhecido' }
  }
}

export async function uploadContractPdfToStorage(
  contractId: string,
  file: File
): Promise<{ ok: boolean; url?: string; fileName?: string; error?: string }> {
  if (!isSupabaseConfigured()) return { ok: false, error: 'Supabase não configurado.' }
  try {
    const safeName = file.name
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9._-]+/g, '_')
    const storagePath = `${contractId}/${safeName}`
    const { error } = await supabase.storage
      .from('contratos-pdfs')
      .upload(storagePath, file, { contentType: 'application/pdf', upsert: true })

    if (error) {
      return { ok: false, error: error.message }
    }

    const { data } = supabase.storage.from('contratos-pdfs').getPublicUrl(storagePath)
    return { ok: true, url: data.publicUrl, fileName: file.name }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Erro ao enviar PDF.' }
  }
}

// ─── EQUIPAMENTOS / IMPRESSORAS ───

export async function getEquipments(): Promise<ClientEquipment[]> {
  if (!isSupabaseConfigured()) {
    return getClientEquipments()
  }

  try {
    const { data, error } = await supabase
      .from('equipamentos')
      .select('*, empresas(razao_social, nome_fantasia)')
      .order('patrimonio', { ascending: true })

    if (error || !data || data.length === 0) {
      return getClientEquipments()
    }

    return data.map((row) => {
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
    })
  } catch (err) {
    console.warn('Fallback para dados locais de equipamentos:', err)
    return getClientEquipments()
  }
}

export async function saveEquipment(eq: ClientEquipment): Promise<boolean> {
  if (!isSupabaseConfigured()) return false

  try {
    const { error } = await supabase.from('equipamentos').upsert(
      {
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
        toner_preto: eq.tonerBlack,
        toner_cyan: eq.tonerCyan ?? null,
        toner_magenta: eq.tonerMagenta ?? null,
        toner_yellow: eq.tonerYellow ?? null,
        vida_cilindro: eq.drumLife,
        ip_rede: eq.ipAddress || null,
        mac_address: eq.macAddress || null,
        status_snmp: eq.snmpStatus || 'online',
        ultima_comunicacao: eq.lastCommunication || null,
        imagem: eq.image || null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'id' }
    )
    return !error
  } catch (err) {
    console.warn('Erro ao salvar equipamento no Supabase:', err)
    return false
  }
}

export async function saveAllEquipments(equipments: ClientEquipment[]): Promise<{ ok: boolean; error?: string }> {
  if (!isSupabaseConfigured()) return { ok: false, error: 'Supabase não configurado' }

  try {
    // Somente equipamentos vinculados a uma empresa válida respeitam a FK empresa_id no Supabase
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

    const { error } = await supabase.from('equipamentos').upsert(records, { onConflict: 'id' })
    if (error) return { ok: false, error: error.message }
    return { ok: true }
  } catch (err) {
    console.warn('Erro ao salvar lote de equipamentos no Supabase:', err)
    return { ok: false, error: err instanceof Error ? err.message : 'Erro desconhecido' }
  }
}

// ─── CHAMADOS TÉCNICOS ───

export async function getTickets(): Promise<ClientTicket[]> {
  if (!isSupabaseConfigured()) {
    return getClientTickets()
  }

  try {
    const { data, error } = await supabase
      .from('chamados')
      .select('*, empresas(razao_social), equipamentos(modelo, patrimonio, departamento)')
      .order('created_at', { ascending: false })

    if (error || !data || data.length === 0) {
      return getClientTickets()
    }

    return data.map((row) => ({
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
    }))
  } catch (err) {
    console.warn('Fallback para dados locais de chamados:', err)
    return getClientTickets()
  }
}

export async function saveTicket(ticket: ClientTicket): Promise<boolean> {
  if (!isSupabaseConfigured()) return false

  try {
    const { error } = await supabase.from('chamados').upsert({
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
    })
    return !error
  } catch (err) {
    console.warn('Erro ao salvar chamado no Supabase:', err)
    return false
  }
}

export async function updateTicketStatus(
  ticketId: string,
  status: TicketStatus,
  techNote?: string
): Promise<boolean> {
  if (!isSupabaseConfigured()) return false

  try {
    const payload: Record<string, unknown> = {
      status,
      updated_at: new Date().toISOString(),
    }
    if (techNote !== undefined) payload.nota_tecnica = techNote

    const { error } = await supabase.from('chamados').update(payload).eq('id', ticketId)
    return !error
  } catch (err) {
    console.warn('Erro ao atualizar status do chamado:', err)
    return false
  }
}

export async function addTicketUpdate(ticketId: string, update: TicketUpdate): Promise<boolean> {
  if (!isSupabaseConfigured()) return false

  try {
    const { data, error: fetchErr } = await supabase
      .from('chamados')
      .select('updates')
      .eq('id', ticketId)
      .single()

    if (fetchErr) return false

    const currentUpdates: TicketUpdate[] = Array.isArray(data?.updates) ? data.updates : []
    const updatedList = [...currentUpdates, update]

    const { error: updateErr } = await supabase
      .from('chamados')
      .update({ updates: updatedList, updated_at: new Date().toISOString() })
      .eq('id', ticketId)

    return !updateErr
  } catch (err) {
    console.warn('Erro ao adicionar mensagem no chamado:', err)
    return false
  }
}

// ─── PEDIDOS DE SUPRIMENTOS ───

export async function getSupplies(): Promise<SupplyOrder[]> {
  if (!isSupabaseConfigured()) {
    return getClientSupplies()
  }

  try {
    const { data, error } = await supabase
      .from('pedidos_suprimento')
      .select('*, empresas(razao_social), equipamentos(modelo, patrimonio)')
      .order('created_at', { ascending: false })

    if (error || !data || data.length === 0) {
      return getClientSupplies()
    }

    return data.map((row) => ({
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
    }))
  } catch (err) {
    console.warn('Fallback para dados locais de suprimentos:', err)
    return getClientSupplies()
  }
}

export async function saveSupplyOrder(order: SupplyOrder): Promise<boolean> {
  if (!isSupabaseConfigured()) return false

  try {
    const { error } = await supabase.from('pedidos_suprimento').upsert({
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
    })
    return !error
  } catch (err) {
    console.warn('Erro ao salvar pedido de suprimento no Supabase:', err)
    return false
  }
}

export async function updateSupplyStatus(
  orderId: string,
  status: SupplyOrderStatus,
  trackingCode?: string
): Promise<boolean> {
  if (!isSupabaseConfigured()) return false

  try {
    const payload: Record<string, unknown> = {
      status,
      updated_at: new Date().toISOString(),
    }
    if (trackingCode !== undefined) payload.codigo_rastreio = trackingCode

    const { error } = await supabase.from('pedidos_suprimento').update(payload).eq('id', orderId)
    return !error
  } catch (err) {
    console.warn('Erro ao atualizar pedido de suprimento:', err)
    return false
  }
}

// ─── FATURAS / FINANCEIRO ───

export async function getInvoices(): Promise<ClientInvoice[]> {
  if (!isSupabaseConfigured()) {
    return getClientInvoices()
  }

  try {
    const { data, error } = await supabase
      .from('faturas')
      .select('*, empresas(razao_social)')
      .order('created_at', { ascending: false })

    if (error || !data || data.length === 0) {
      return getClientInvoices()
    }

    return data.map((row) => ({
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
    }))
  } catch (err) {
    console.warn('Fallback para dados locais de faturas:', err)
    return getClientInvoices()
  }
}

export async function saveInvoice(invoice: ClientInvoice): Promise<boolean> {
  if (!isSupabaseConfigured()) return false

  try {
    const { error } = await supabase.from('faturas').upsert({
      id: invoice.id,
      empresa_id: invoice.companyId,
      numero_fatura: invoice.invoiceNumber,
      periodo: invoice.period,
      vencimento: invoice.dueDate,
      valor: invoice.value,
      status: invoice.status,
      codigo_pix: invoice.pixCode || null,
      codigo_barras: invoice.barCode || null,
      data_pagamento: invoice.paidAt || null,
      updated_at: new Date().toISOString(),
    })
    return !error
  } catch (err) {
    console.warn('Erro ao salvar fatura no Supabase:', err)
    return false
  }
}

export async function saveAllInvoices(invoices: ClientInvoice[]): Promise<{ ok: boolean; error?: string }> {
  if (!isSupabaseConfigured()) return { ok: false, error: 'Supabase não configurado' }
  if (invoices.length === 0) return { ok: true }

  try {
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
    const { error } = await supabase.from('faturas').upsert(records, { onConflict: 'id' })
    if (error) return { ok: false, error: error.message }
    return { ok: true }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Erro desconhecido' }
  }
}

export async function updateInvoiceStatus(
  invoiceId: string,
  status: 'aberto' | 'pago' | 'vencido',
  paidAt?: string
): Promise<boolean> {
  if (!isSupabaseConfigured()) return false

  try {
    const payload: Record<string, unknown> = {
      status,
      data_pagamento: paidAt || null,
      updated_at: new Date().toISOString(),
    }
    const { error } = await supabase.from('faturas').update(payload).eq('id', invoiceId)
    return !error
  } catch (err) {
    console.warn('Erro ao atualizar status da fatura:', err)
    return false
  }
}

// ─── LEITURAS DE CONTADORES ───

export async function getCounters(): Promise<CounterReading[]> {
  if (!isSupabaseConfigured()) {
    return getClientCounters()
  }

  try {
    const { data, error } = await supabase
      .from('leituras_contadores')
      .select('*, empresas(razao_social), equipamentos(modelo, patrimonio)')
      .order('data_leitura', { ascending: false })

    if (error || !data || data.length === 0) {
      return getClientCounters()
    }

    return data.map((row) => ({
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
    }))
  } catch (err) {
    console.warn('Fallback para dados locais de contadores:', err)
    return getClientCounters()
  }
}

export async function saveAllCounters(counters: CounterReading[]): Promise<{ ok: boolean; error?: string }> {
  if (!isSupabaseConfigured()) return { ok: false, error: 'Supabase não configurado' }
  if (counters.length === 0) return { ok: true }

  try {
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
    const { error } = await supabase.from('leituras_contadores').upsert(records, { onConflict: 'id' })
    if (error) return { ok: false, error: error.message }
    return { ok: true }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Erro desconhecido' }
  }
}

// ─── ALERTAS DE TELEMETRIA (PRINTWAYY) ───

export async function getTelemetryAlerts(): Promise<TelemetryAlert[]> {
  if (!isSupabaseConfigured()) return []
  try {
    const { data, error } = await supabase
      .from('alertas_telemetria')
      .select('*')
      .order('updated_at', { ascending: false })
      .limit(100)

    if (error || !data) return []

    return data.map((row) => ({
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
    }))
  } catch {
    return []
  }
}

export async function saveTelemetryAlerts(alerts: TelemetryAlert[]): Promise<boolean> {
  if (!isSupabaseConfigured() || alerts.length === 0) return false
  try {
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
    const { error } = await supabase.from('alertas_telemetria').upsert(records, { onConflict: 'id' })
    return !error
  } catch {
    return false
  }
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

// ─── USUÁRIOS & CREDENCIAIS DE ACESSO DO PORTAL ───

export async function getPortalUsers(): Promise<RegisteredUser[]> {
  if (!isSupabaseConfigured()) return []

  try {
    const { data, error } = await supabase.from('usuarios_portal').select('*')
    if (error || !data) return []

    return data.map((row) => ({
      id: row.id,
      identifier: row.identifier,
      name: row.name,
      role: row.role as 'client' | 'admin',
      companyId: row.empresa_id,
      salt: row.salt,
      passwordHash: row.password_hash,
      securityPin: row.security_pin || undefined,
    }))
  } catch (err) {
    console.warn('Fallback ao buscar usuários do portal:', err)
    return []
  }
}

export async function savePortalUser(user: RegisteredUser): Promise<boolean> {
  if (!isSupabaseConfigured()) return false

  try {
    const { error } = await supabase.from('usuarios_portal').upsert(
      {
        id: user.id,
        empresa_id: user.companyId,
        identifier: user.identifier.toLowerCase().trim(),
        name: user.name,
        role: user.role,
        salt: user.salt,
        password_hash: user.passwordHash,
        security_pin: user.securityPin || null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'identifier' }
    )
    return !error
  } catch (err) {
    console.warn('Erro ao salvar usuário no Supabase:', err)
    return false
  }
}
