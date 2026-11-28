import { supabase, isSupabaseConfigured } from './supabaseClient'
import type {
  ClientCompany,
  ClientEquipment,
  ClientTicket,
  SupplyOrder,
  CounterReading,
  ClientInvoice,
  TicketStatus,
  SupplyOrderStatus,
  TicketUpdate,
} from '../types/clientPortal'
import {
  getAllClientCompanies,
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
 * chamados técnicos, pedidos de suprimentos, faturas e contas de acesso.
 * =========================================================================
 */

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

    return data.map((row) => ({
      id: row.id,
      name: row.razao_social,
      tradeName: row.nome_fantasia || row.razao_social,
      cnpj: row.cnpj_cpf,
      contractNumber: row.numero_contrato || 'ROT-2026-0001',
      plan: row.plano || 'Outsourcing Corporativo + Manutenção & Suprimentos',
      contactPerson: row.contato_responsavel || 'Responsável',
      email: row.email || '',
      phone: row.telefone || '',
      address: row.endereco || '',
      city: row.cidade || 'Francisco Beltrão',
      state: row.estado || 'PR',
      accountManager: row.gerente_conta || 'Douglas Rotta',
      managerPhone: '(46) 98803-7656',
      slaHours: Number(row.sla_horas) || 4,
      totalPrinters: 0,
      monthlyContractValue: Number(row.valor_mensal) || 0,
    }))
  } catch (err) {
    console.warn('Fallback para dados locais de empresas:', err)
    return getAllClientCompanies()
  }
}

export async function saveCompany(company: ClientCompany): Promise<boolean> {
  if (!isSupabaseConfigured()) return false

  try {
    const { error } = await supabase.from('empresas').upsert({
      id: company.id,
      razao_social: company.name,
      nome_fantasia: company.tradeName,
      cnpj_cpf: company.cnpj,
      numero_contrato: company.contractNumber,
      plano: company.plan,
      contato_responsavel: company.contactPerson,
      email: company.email,
      telefone: company.phone,
      endereco: company.address,
      cidade: company.city,
      estado: company.state,
      gerente_conta: company.accountManager,
      sla_horas: company.slaHours,
      valor_mensal: company.monthlyContractValue,
      updated_at: new Date().toISOString(),
    })
    return !error
  } catch (err) {
    console.warn('Erro ao salvar empresa no Supabase:', err)
    return false
  }
}

export async function saveAllCompanies(companies: ClientCompany[]): Promise<boolean> {
  if (!isSupabaseConfigured()) return false

  try {
    const records = companies.map((c) => ({
      id: c.id,
      razao_social: c.name,
      nome_fantasia: c.tradeName,
      cnpj_cpf: c.cnpj,
      numero_contrato: c.contractNumber,
      plano: c.plan,
      contato_responsavel: c.contactPerson,
      email: c.email,
      telefone: c.phone,
      endereco: c.address,
      cidade: c.city,
      estado: c.state,
      gerente_conta: c.accountManager,
      sla_horas: c.slaHours,
      valor_mensal: c.monthlyContractValue,
      updated_at: new Date().toISOString(),
    }))

    const { error } = await supabase.from('empresas').upsert(records)
    return !error
  } catch (err) {
    console.warn('Erro ao salvar lote de empresas no Supabase:', err)
    return false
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
      .select('*, empresas(razao_social)')
      .order('patrimonio', { ascending: true })

    if (error || !data || data.length === 0) {
      return getClientEquipments()
    }

    return data.map((row) => ({
      id: row.id,
      companyId: row.empresa_id,
      companyName: row.empresas?.razao_social || 'Alpha Logística',
      model: row.modelo,
      brand: row.marca,
      type: row.tipo || 'multifuncional',
      serialNumber: row.numero_serie,
      assetTag: row.patrimonio,
      department: row.departamento || 'Operacional',
      installationDate: row.data_instalacao || '01/01/2026',
      status: row.status as 'operacional' | 'alerta' | 'manutencao',
      currentCounterMono: Number(row.contador_mono) || 0,
      currentCounterColor: row.contador_color ? Number(row.contador_color) : undefined,
      tonerBlack: Number(row.toner_preto) || 80,
      tonerCyan: row.toner_cyan ? Number(row.toner_cyan) : undefined,
      tonerMagenta: row.toner_magenta ? Number(row.toner_magenta) : undefined,
      tonerYellow: row.toner_yellow ? Number(row.toner_yellow) : undefined,
      drumLife: Number(row.vida_cilindro) || 90,
      ipAddress: row.ip_rede || '192.168.1.150',
      snmpStatus: 'online',
      image: row.imagem || getEquipmentImage(row.modelo),
    }))
  } catch (err) {
    console.warn('Fallback para dados locais de equipamentos:', err)
    return getClientEquipments()
  }
}

export async function saveEquipment(eq: ClientEquipment): Promise<boolean> {
  if (!isSupabaseConfigured()) return false

  try {
    const { error } = await supabase.from('equipamentos').upsert({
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
      toner_cyan: eq.tonerCyan || null,
      toner_magenta: eq.tonerMagenta || null,
      toner_yellow: eq.tonerYellow || null,
      vida_cilindro: eq.drumLife,
      ip_rede: eq.ipAddress || null,
      imagem: eq.image || null,
      updated_at: new Date().toISOString(),
    })
    return !error
  } catch (err) {
    console.warn('Erro ao salvar equipamento no Supabase:', err)
    return false
  }
}

export async function saveAllEquipments(equipments: ClientEquipment[]): Promise<boolean> {
  if (!isSupabaseConfigured()) return false

  try {
    const records = equipments.map((eq) => ({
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
      toner_cyan: eq.tonerCyan || null,
      toner_magenta: eq.tonerMagenta || null,
      toner_yellow: eq.tonerYellow || null,
      vida_cilindro: eq.drumLife,
      ip_rede: eq.ipAddress || null,
      imagem: eq.image || null,
      updated_at: new Date().toISOString(),
    }))

    const { error } = await supabase.from('equipamentos').upsert(records)
    return !error
  } catch (err) {
    console.warn('Erro ao salvar lote de equipamentos no Supabase:', err)
    return false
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
      requesterPhone: '(46) 3524-0000',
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
    const payload: any = {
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
    const payload: any = {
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
      .order('vencimento', { ascending: false })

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

export async function updateInvoiceStatus(
  invoiceId: string,
  status: 'aberto' | 'pago' | 'vencido',
  paidAt?: string
): Promise<boolean> {
  if (!isSupabaseConfigured()) return false

  try {
    const payload: any = {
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

export async function saveCounterReading(counter: CounterReading): Promise<boolean> {
  if (!isSupabaseConfigured()) return false

  try {
    const { error } = await supabase.from('leituras_contadores').upsert({
      id: counter.id,
      empresa_id: counter.companyId,
      equipamento_id: counter.equipmentId || null,
      periodo: counter.period,
      leitura_mono: counter.monoReading,
      leitura_mono_anterior: counter.previousMonoReading,
      leitura_color: counter.colorReading || 0,
      leitura_color_anterior: counter.previousColorReading || 0,
      registrado_por: counter.recordedBy,
    })
    return !error
  } catch (err) {
    console.warn('Erro ao salvar leitura no Supabase:', err)
    return false
  }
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
    const { error } = await supabase.from('usuarios_portal').upsert({
      id: user.id,
      empresa_id: user.companyId,
      identifier: user.identifier.toLowerCase().trim(),
      name: user.name,
      role: user.role,
      salt: user.salt,
      password_hash: user.passwordHash,
      security_pin: user.securityPin || null,
      updated_at: new Date().toISOString(),
    })
    return !error
  } catch (err) {
    console.warn('Erro ao salvar usuário no Supabase:', err)
    return false
  }
}
