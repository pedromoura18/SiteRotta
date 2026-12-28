export interface ClientCompany {
  id: string
  name: string // Razão Social
  tradeName: string // Nome Fantasia
  cnpj: string // CNPJ ou CPF
  isNaturalPerson?: boolean
  status?: 'active' | 'inactive'
  createdDate?: string
  contractNumber: string
  plan: string
  contactPerson: string
  email: string
  phone: string
  address: string
  neighborhood?: string
  zipCode?: string
  stateRegistration?: string // Inscrição Estadual (contribuinte, isento ou número)
  city: string
  state: string
  departments?: string[]
  accountManager: string
  managerPhone: string
  slaHours: number
  totalPrinters: number
  monthlyContractValue: number
}

export interface ContractCostRule {
  id: string
  type: string
  quota: number
  quotaCost: number
  costPerPage: number
  costPerSurplusPage: number
}

export interface ContractChangeEntry {
  id: string
  date: string // ISO ou DD/MM/AAAA HH:mm
  type:
    | 'criacao'
    | 'reajuste'
    | 'correcao_mensalidade'
    | 'alteracao_excedente'
    | 'alteracao_franquia'
    | 'adicao_item'
    | 'retirada_item'
    | 'renovacao'
    | 'correcao_termino'
    | 'edicao_dados'
    | 'encerramento'
    | 'transferencia'
    | 'importacao'
  summary: string
  previousValue?: string
  newValue?: string
  author?: string
}

export interface ClientContract {
  id: string
  customerId: string
  customerName: string
  contractNumber?: string // ex: "006/2026"
  contractType?: 'impressoras' | 'equipamentos' | 'servicos'
  identification: string
  billingStartDay: number
  readingDay?: number
  dueDay?: number
  durationMonths?: number
  startMonth: string // ex: "2020-07"
  endMonth?: string | null // ex: "2027-01" ou null (indeterminado)
  startDate?: string // ex: "2024-03-01"
  endDate?: string | null // ex: "2027-01-01"
  franchiseModel?: 'compartilhada' | 'individual'
  franchiseTotal?: number
  surplusMono?: number
  surplusColor?: number | null
  billingDocumentType?: 'fatura' | 'nfse'
  purchaseOrderNumber?: string // Nº do pedido de compra do cliente
  penaltyType?: 'multiplo' | 'aviso_previo' | 'valor_fixo' | 'decrescente' | 'sem_multa'
  penaltyValue?: number // ex: 3 mensalidades, 90 dias, ou R$ fixo
  slaHours?: number // ex: 48
  adjustmentIndex?: 'IGPM-FGV' | 'IPCA' | 'Sem reajuste'
  status?: 'ativo' | 'renovado' | 'encerrado'
  numberOfPrinters: number
  isDefault?: boolean
  automaticFreezing?: boolean
  daysOfTolerance?: number
  monthlyValue: number // Valor base exato calculado a partir das regras reais do contrato
  costs: ContractCostRule[]
  printers: {
    id: string
    serialNumber: string
    modelName: string
    manufacturerName: string
    assetTag?: string
    colorMode?: 'monochrome' | 'colorful'
    technology?: 'Laser' | 'Jato de Tinta'
    franchise?: number
    monthlyPrinterValue?: number
    initialCounterMono?: number
    initialCounterColor?: number
    fixedCost: number
  }[]
  reportEmails?: string[]
  changeHistory?: ContractChangeEntry[]
  attachedPdfUrl?: string // URL do PDF original/assinado anexado no Supabase Storage
  attachedPdfName?: string // Nome original do arquivo PDF anexado
  manuallyEdited?: boolean // Protege campos jurídicos contra sobrescrita do auto-sync PrintWayy
  sourceOrigin?: 'printwayy' | 'manual' | 'imported'
}

export interface ClientEquipment {
  id: string
  companyId: string
  companyName?: string
  model: string
  brand: string
  type: 'impressora' | 'multifuncional' | 'etiquetadora' | 'computador'
  colorMode?: 'monochrome' | 'colorful'
  connectionType?: 'Rede' | 'USB' | 'Desconhecido'
  printwayyStatus?: 'online' | 'offline' | 'inDealer' | 'countManual'
  contractName?: string
  serialNumber: string
  assetTag: string // Patrimônio (PAT)
  department: string // Setor/Localização
  installationDate: string
  status: 'operacional' | 'alerta' | 'manutencao'
  currentCounterMono: number
  currentCounterColor?: number
  tonerBlack: number // 0 a 100%, ou -1 quando não reportado
  tonerCyan?: number
  tonerMagenta?: number
  tonerYellow?: number
  hasSupplyReading?: boolean
  drumLife: number // 0 a 100%, ou -1 quando não reportado
  ipAddress?: string
  macAddress?: string
  snmpStatus?: 'online' | 'offline' | 'warning'
  lastCommunication?: string
  image?: string
}

export interface TelemetryAlert {
  id: string
  companyId?: string
  companyName: string
  equipmentId?: string
  printerModel?: string
  serialNumber?: string
  title: string
  description?: string
  level: 'low' | 'medium' | 'high'
  status: 'open' | 'closed'
  startDate: string
  endDate?: string
}

export type InventoryCategory = 'toner' | 'cilindro' | 'peca' | 'tinta' | 'acessorio'

export interface InventoryItem {
  id: string
  sku: string
  name: string
  category: InventoryCategory
  compatibleModels: string
  quantity: number
  minQuantity: number
  unitCost: number
  location?: string
  supplier?: string
  updatedAt?: string
}

export interface InventoryMovement {
  id: string
  itemId: string
  itemName: string
  type: 'entrada' | 'saida'
  quantity: number
  reason: string
  companyId?: string
  companyName?: string
  createdAt: string
  author?: string
}

export type QuoteType = 'locacao' | 'assistencia'
export type QuoteStatus = 'rascunho' | 'enviado' | 'aprovado' | 'recusado' | 'convertido'

export interface QuoteItem {
  id: string
  description: string
  quantity: number
  unitPrice: number
}

export interface CommercialQuote {
  id: string
  number: string
  type: QuoteType
  status: QuoteStatus
  companyId?: string
  customerName: string
  customerDocument?: string
  customerContact?: string
  customerPhone?: string
  customerEmail?: string
  validityDays: number
  items: QuoteItem[]
  discount: number
  totalValue: number
  notes?: string
  createdAt: string
}

export type ExpenseCategory =
  | 'suprimentos'
  | 'pecas'
  | 'operacional'
  | 'impostos'
  | 'combustivel'
  | 'equipamentos'
  | 'outros'

export interface FinancialExpense {
  id: string
  description: string
  category: ExpenseCategory
  supplier?: string
  value: number
  dueDate: string // 'YYYY-MM-DD'
  status: 'pendente' | 'pago'
  paidAt?: string
  companyId?: string
  companyName?: string
  notes?: string
  createdAt?: string
}

export type TicketCategory =
  | 'defeito'
  | 'qualidade'
  | 'atolamento'
  | 'rede'
  | 'barulho'
  | 'suprimento'
  | 'outro'

export type TicketPriority = 'baixa' | 'normal' | 'alta' | 'critica'

export type TicketStatus = 'aberto' | 'em_atendimento' | 'aguardando_peca' | 'concluido'

export interface TicketUpdate {
  id: string
  date: string
  author: string
  role: 'tecnico' | 'sistema' | 'cliente'
  text: string
}

export interface ClientTicket {
  id: string
  companyId: string
  companyName?: string
  protocol: string
  createdAt: string
  equipmentId: string
  equipmentName: string
  assetTag: string
  department: string
  category: TicketCategory
  priority: TicketPriority
  status: TicketStatus
  title: string
  description: string
  requesterName: string
  requesterPhone: string
  assignedTech?: string
  estimatedResolution?: string
  updates: TicketUpdate[]
}

export interface SupplyItem {
  id: string
  name: string
  code: string
  color?: 'black' | 'cyan' | 'magenta' | 'yellow'
  compatibleModels: string[]
  yieldPages: string
}

export type SupplyOrderStatus = 'solicitado' | 'separacao' | 'em_transito' | 'entregue'

export interface SupplyOrder {
  id: string
  companyId: string
  companyName?: string
  code: string
  createdAt: string
  equipmentId: string
  equipmentName: string
  assetTag: string
  items: {
    itemName: string
    quantity: number
  }[]
  deliveryAddress: string
  status: SupplyOrderStatus
  trackingCode?: string
  estimatedDelivery: string
}

export interface CounterReading {
  id: string
  companyId: string
  companyName?: string
  equipmentId: string
  equipmentName: string
  assetTag: string
  period: string // ex: "12/2026"
  monoReading: number
  colorReading?: number
  previousMonoReading: number
  previousColorReading?: number
  recordedAt: string
  recordedBy: string
}

export interface ClientInvoice {
  id: string
  companyId: string
  companyName?: string
  contractId?: string
  contractName?: string
  invoiceNumber: string
  period: string // ex: "Dezembro / 2026"
  periodRange?: string // ex: "01/12 a 31/12"
  monthKey?: string // ex: "2026-12"
  dueDate: string
  value: number
  status: 'aberto' | 'pago' | 'vencido'
  rawStatus?: string // ex: "processing", "closed"
  pagesMono?: number
  pagesColor?: number
  pagesScan?: number
  printersCount?: number
  pixCode: string // Apenas se configurado de verdade (vazio por padrão — nunca inventado)
  barCode: string // Apenas se configurado de verdade (vazio por padrão — nunca inventado)
  paidAt?: string
}

export type PortalSessionRole = 'client' | 'admin'

export interface PortalSession {
  role: PortalSessionRole
  company: ClientCompany // Empresa selecionada para visualização
  adminName?: string // "Douglas Rotta"
  token?: string // Token seguro JWT com assinatura criptográfica
  expiresAt?: number // Timestamp de expiração
  loginTimestamp?: string
}
