import {
  Wrench,
  Package,
  Printer,
  DollarSign,
  AlertTriangle,
  ArrowRight,
  FileText,
  FileCheck2,
  Clock,
  Phone,
  MessageCircle,
  ShieldCheck,
  Building,
} from 'lucide-react'
import type {
  ClientCompany,
  ClientContract,
  ClientEquipment,
  ClientTicket,
  SupplyOrder,
  ClientInvoice,
} from '../../types/clientPortal'
import { getEquipmentImage } from '../../data/mockClientData'
import { formatCompanyName, formatProperName } from '../../utils/textFormatters'

interface ClientDashboardProps {
  company: ClientCompany
  contracts?: ClientContract[]
  equipments: ClientEquipment[]
  tickets: ClientTicket[]
  supplies: SupplyOrder[]
  invoices: ClientInvoice[]
  onOpenNewTicket: () => void
  onOpenNewSupply: () => void
  onNavigateTab: (tab: 'chamados' | 'equipamentos' | 'suprimentos' | 'financeiro' | 'contrato') => void
  onSelectTicket: (ticket: ClientTicket) => void
}

export function ClientDashboard({
  company,
  contracts = [],
  equipments,
  tickets,
  supplies,
  invoices,
  onOpenNewTicket,
  onOpenNewSupply,
  onNavigateTab,
  onSelectTicket,
}: ClientDashboardProps) {
  // Cálculos rápidos com proteção contra valores ausentes (-1)
  const openTickets = tickets.filter((t) => t.status !== 'concluido')
  const inTransitSupplies = supplies.filter((s) => s.status !== 'entregue')
  const lowTonerEquipments = equipments.filter((eq) => eq.tonerBlack >= 0 && eq.tonerBlack < 20)
  const pendingInvoice = invoices.find((inv) => inv.status === 'aberto' || inv.status === 'vencido')
  const activeContract = contracts.find((ct) => ct.status !== 'encerrado') || contracts[0]
  const displayContractNum =
    activeContract?.contractNumber ||
    (company.contractNumber && company.contractNumber !== '—' ? company.contractNumber : 'Ativo')
  const displayCompanyName = formatCompanyName(company.name)
  const displayCompanyTrade = formatCompanyName(company.tradeName || company.name)
  const greetingName = company.contactPerson?.trim()
    ? formatProperName(company.contactPerson.trim().split(' ')[0])
    : displayCompanyTrade

  return (
    <div className="space-y-6">
      {/* Banner Executivo de Boas-Vindas (Mesmo Gradiente do Painel Master) */}
      <div className="rounded-3xl bg-gradient-to-r from-[#160D33] via-[#25174E] to-[#3568FD] p-6 sm:p-8 text-white shadow-xl relative overflow-hidden">
        <div className="absolute -right-16 -top-16 w-72 h-72 rounded-full bg-[#2CE3FD]/20 blur-3xl pointer-events-none" />
        <div className="absolute right-40 -bottom-20 w-56 h-56 rounded-full bg-indigo-400/20 blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2.5">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/10 backdrop-blur-md px-3 py-1 text-[11px] font-bold text-[#2CE3FD] border border-white/15">
              <Building size={13} />
              <span>Contrato: {displayContractNum}</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-black tracking-tight">
              Olá, {greetingName}!
            </h2>
            <p className="text-xs sm:text-sm text-blue-100/85 max-w-xl leading-relaxed">
              Central exclusiva de locação da <strong className="text-white">{displayCompanyName}</strong>.
              Acompanhe seus equipamentos, solicite toners, abra chamados e acesse seu contrato oficial.
            </p>
            <div className="pt-1 flex items-center gap-2.5 flex-wrap">
              <button
                type="button"
                onClick={() => onNavigateTab('contrato')}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#2CE3FD] to-[#608afd] hover:opacity-95 text-[#0E0920] font-black px-4 py-2 text-xs shadow-lg transition-all cursor-pointer"
              >
                <FileCheck2 size={14} />
                <span>Meu Contrato (PDF)</span>
              </button>
              <button
                type="button"
                onClick={onOpenNewTicket}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white font-bold px-3.5 py-2 text-xs backdrop-blur-md transition-colors cursor-pointer"
              >
                <Wrench size={13} className="text-[#2CE3FD]" />
                <span>Abrir Chamado</span>
              </button>
            </div>
          </div>

          {/* SLA e Gestor */}
          <div className="shrink-0 rounded-2xl bg-white/10 backdrop-blur-md p-4 border border-white/15 text-xs space-y-2.5 min-w-[230px]">
            <div className="flex items-center justify-between gap-4">
              <span className="text-indigo-200/80">SLA Contratado:</span>
              <span className="font-extrabold bg-emerald-500/20 text-emerald-300 px-2.5 py-0.5 rounded-full border border-emerald-400/30">
                Até {activeContract?.slaHours || company.slaHours || 48}h úteis
              </span>
            </div>
            <div className="flex items-center justify-between gap-4">
              <span className="text-indigo-200/80">Gestor da Conta:</span>
              <span className="font-bold text-white">{company.accountManager || 'Douglas Rotta'}</span>
            </div>
            <div className="flex items-center justify-between gap-4">
              <span className="text-indigo-200/80">Máquinas Ativas:</span>
              <span className="font-bold text-[#2CE3FD]">{equipments.length} unid.</span>
            </div>
          </div>
        </div>
      </div>

      {/* Alerta Inteligente de Toner Baixo (somente quando há leitura real >= 0 e < 20%) */}
      {lowTonerEquipments.length > 0 && (
        <div className="rounded-2xl bg-amber-50 border border-amber-200/90 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs shadow-2xs">
          <div className="flex items-center gap-3.5">
            <div className="w-14 h-14 rounded-xl bg-white p-1 border border-amber-200/90 shrink-0 flex items-center justify-center overflow-hidden shadow-2xs">
              <img
                src={lowTonerEquipments[0].image || getEquipmentImage(lowTonerEquipments[0].model)}
                alt={lowTonerEquipments[0].model}
                className="w-full h-full object-contain"
                onError={(e) => {
                  ;(e.currentTarget as HTMLImageElement).src = '/products/brother-mfc-l6902dw.jpg'
                }}
              />
            </div>
            <div>
              <div className="flex items-center gap-1.5 text-amber-800 font-bold mb-0.5">
                <AlertTriangle size={15} className="text-amber-600" />
                <h4 className="text-sm font-extrabold text-amber-900">
                  Alerta de Consumível em Nível Baixo
                </h4>
              </div>
              <p className="text-amber-800">
                O equipamento <strong className="font-semibold">{lowTonerEquipments[0].model}</strong> (
                {lowTonerEquipments[0].assetTag} - {lowTonerEquipments[0].department}) está com{' '}
                <strong className="text-rose-700">{lowTonerEquipments[0].tonerBlack}%</strong> de toner
                restante.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenNewSupply}
            className="shrink-0 inline-flex items-center gap-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white px-4 py-2.5 font-bold transition-colors shadow-2xs cursor-pointer"
          >
            <Package size={14} />
            <span>Pedir Reposição Imediata</span>
          </button>
        </div>
      )}

      {/* Grid de Métricas Principais (4 KPIs Executivos com Acento Colorido igual ao Painel Master) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Chamados Abertos */}
        <div
          onClick={() => onNavigateTab('chamados')}
          className="cursor-pointer rounded-3xl bg-white p-5 border border-slate-200/80 shadow-card hover:shadow-card-hover transition-all group relative overflow-hidden"
        >
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#3568FD] to-[#2CE3FD]" />
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-extrabold text-slate-400 uppercase tracking-wider">
              Chamados Ativos
            </span>
            <div className="rounded-xl bg-blue-50 p-2 text-[#3568FD] group-hover:bg-[#3568FD] group-hover:text-white transition-colors">
              <Wrench size={17} />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-black text-[#160D33]">{openTickets.length}</span>
            <span className="text-xs text-slate-500">em andamento</span>
          </div>
          <p className="text-xs text-[#3568FD] mt-2 font-bold flex items-center gap-1">
            <span>Ver central de suporte</span>
            <ArrowRight size={12} />
          </p>
        </div>

        {/* Parque de Equipamentos */}
        <div
          onClick={() => onNavigateTab('equipamentos')}
          className="cursor-pointer rounded-3xl bg-white p-5 border border-slate-200/80 shadow-card hover:shadow-card-hover transition-all group relative overflow-hidden"
        >
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-cyan-500 to-sky-400" />
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-extrabold text-slate-400 uppercase tracking-wider">
              Parque de Máquinas
            </span>
            <div className="rounded-xl bg-cyan-50 p-2 text-cyan-600 group-hover:bg-cyan-600 group-hover:text-white transition-colors">
              <Printer size={17} />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-black text-[#160D33]">{equipments.length}</span>
            <span className="text-xs text-slate-500">equipamentos</span>
          </div>
          <p className="text-xs text-cyan-700 mt-2 font-bold flex items-center gap-1">
            <span>Consultar máquinas</span>
            <ArrowRight size={12} />
          </p>
        </div>

        {/* Suprimentos a Caminho */}
        <div
          onClick={() => onNavigateTab('suprimentos')}
          className="cursor-pointer rounded-3xl bg-white p-5 border border-slate-200/80 shadow-card hover:shadow-card-hover transition-all group relative overflow-hidden"
        >
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-indigo-500 to-violet-500" />
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-extrabold text-slate-400 uppercase tracking-wider">
              Suprimentos
            </span>
            <div className="rounded-xl bg-indigo-50 p-2 text-indigo-600 group-hover:bg-indigo-600 group-hover:text-white transition-colors">
              <Package size={17} />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-black text-[#160D33]">{inTransitSupplies.length}</span>
            <span className="text-xs text-slate-500">pedidos em entrega</span>
          </div>
          <p className="text-xs text-indigo-600 mt-2 font-bold flex items-center gap-1">
            <span>Rastrear pedidos</span>
            <ArrowRight size={12} />
          </p>
        </div>

        {/* Fatura do Mês */}
        <div
          onClick={() => onNavigateTab('financeiro')}
          className="cursor-pointer rounded-3xl bg-white p-5 border border-slate-200/80 shadow-card hover:shadow-card-hover transition-all group relative overflow-hidden"
        >
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-emerald-500 to-teal-400" />
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-extrabold text-slate-400 uppercase tracking-wider">
              Fatura Atual
            </span>
            <div className="rounded-xl bg-emerald-50 p-2 text-emerald-600 group-hover:bg-emerald-600 group-hover:text-white transition-colors">
              <DollarSign size={17} />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-black text-[#160D33]">
              {pendingInvoice
                ? `R$ ${pendingInvoice.value.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`
                : 'Em dia'}
            </span>
          </div>
          <p className="text-xs text-emerald-700 mt-2 font-bold flex items-center gap-1">
            <span>Ver faturas e 2ª via</span>
            <ArrowRight size={12} />
          </p>
        </div>
      </div>

      {/* Ações Rápidas em Destaque */}
      <div className="rounded-3xl bg-white p-6 border border-slate-200/80 shadow-card">
        <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-400 mb-4">
          Atalhos Rápidos
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          <button
            type="button"
            onClick={onOpenNewTicket}
            className="flex flex-col items-center justify-center text-center p-4 rounded-2xl bg-slate-50 hover:bg-blue-50/70 border border-slate-200/80 hover:border-[#3568FD] transition-all group cursor-pointer"
          >
            <div className="rounded-xl bg-blue-100/70 text-[#3568FD] p-2.5 mb-2 group-hover:scale-110 transition-transform">
              <Wrench size={19} />
            </div>
            <span className="text-xs font-extrabold text-[#160D33]">Abrir Chamado</span>
            <span className="text-[10px] text-slate-400 mt-0.5">Suporte técnico</span>
          </button>

          <button
            type="button"
            onClick={onOpenNewSupply}
            className="flex flex-col items-center justify-center text-center p-4 rounded-2xl bg-slate-50 hover:bg-indigo-50/70 border border-slate-200/80 hover:border-indigo-500 transition-all group cursor-pointer"
          >
            <div className="rounded-xl bg-indigo-100/70 text-indigo-600 p-2.5 mb-2 group-hover:scale-110 transition-transform">
              <Package size={19} />
            </div>
            <span className="text-xs font-extrabold text-[#160D33]">Pedir Toner</span>
            <span className="text-[10px] text-slate-400 mt-0.5">Consumíveis</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab('equipamentos')}
            className="flex flex-col items-center justify-center text-center p-4 rounded-2xl bg-slate-50 hover:bg-cyan-50/70 border border-slate-200/80 hover:border-cyan-500 transition-all group cursor-pointer"
          >
            <div className="rounded-xl bg-cyan-100/70 text-cyan-700 p-2.5 mb-2 group-hover:scale-110 transition-transform">
              <Printer size={19} />
            </div>
            <span className="text-xs font-extrabold text-[#160D33]">Equipamentos</span>
            <span className="text-[10px] text-slate-400 mt-0.5">Status & Toners</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab('contrato')}
            className="flex flex-col items-center justify-center text-center p-4 rounded-2xl bg-slate-50 hover:bg-violet-50/70 border border-slate-200/80 hover:border-[#25174E] transition-all group cursor-pointer"
          >
            <div className="rounded-xl bg-violet-100/80 text-[#25174E] p-2.5 mb-2 group-hover:scale-110 transition-transform">
              <FileCheck2 size={19} />
            </div>
            <span className="text-xs font-extrabold text-[#160D33]">Meu Contrato</span>
            <span className="text-[10px] text-slate-400 mt-0.5">Abrir / Baixar PDF</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab('financeiro')}
            className="flex flex-col items-center justify-center text-center p-4 rounded-2xl bg-slate-50 hover:bg-emerald-50/70 border border-slate-200/80 hover:border-emerald-500 transition-all group cursor-pointer col-span-2 sm:col-span-1"
          >
            <div className="rounded-xl bg-emerald-100/70 text-emerald-600 p-2.5 mb-2 group-hover:scale-110 transition-transform">
              <FileText size={19} />
            </div>
            <span className="text-xs font-extrabold text-[#160D33]">2ª Via Fatura</span>
            <span className="text-[10px] text-slate-400 mt-0.5">PDF e Pagamento</span>
          </button>
        </div>
      </div>

      {/* Grid com Últimos Chamados e Contato do Gestor */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Últimos Chamados (7 colunas) */}
        <div className="lg:col-span-7 rounded-3xl bg-white p-6 border border-slate-200/80 shadow-card">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-black text-[#160D33]">Chamados Recentes</h3>
              <p className="text-xs text-slate-500">Histórico de suporte técnico da sua empresa</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('chamados')}
              className="text-xs font-bold text-[#3568FD] hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <span>Ver todos</span>
              <ArrowRight size={12} />
            </button>
          </div>

          {tickets.length === 0 ? (
            <div className="rounded-2xl bg-slate-50 border border-dashed border-slate-200 p-6 text-center space-y-2">
              <p className="text-xs font-bold text-slate-700">Nenhum chamado aberto até o momento</p>
              <p className="text-[11px] text-slate-500">
                Tudo funcionando bem! Se precisar de manutenção ou suporte técnico, abra um chamado em 1 clique.
              </p>
              <button
                type="button"
                onClick={onOpenNewTicket}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#25174E] hover:bg-[#3568FD] text-white px-3.5 py-2 text-xs font-bold transition-colors cursor-pointer"
              >
                <Wrench size={13} />
                Abrir Chamado Técnico
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {tickets.slice(0, 3).map((ticket) => {
                const isClosed = ticket.status === 'concluido'
                const prodImg = getEquipmentImage(ticket.equipmentName || ticket.equipmentId)

                return (
                  <div
                    key={ticket.id}
                    onClick={() => onSelectTicket(ticket)}
                    className="cursor-pointer p-3.5 rounded-2xl border border-slate-100 hover:border-slate-300 hover:bg-slate-50/60 transition-all flex items-center justify-between gap-3 text-xs group"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-12 h-12 rounded-xl bg-slate-50 p-1 border border-slate-200/80 shrink-0 flex items-center justify-center overflow-hidden">
                        <img
                          src={prodImg}
                          alt={ticket.equipmentName}
                          className="w-full h-full object-contain group-hover:scale-105 transition-transform"
                          onError={(e) => {
                            ;(e.currentTarget as HTMLImageElement).src = '/products/brother-mfc-l6902dw.jpg'
                          }}
                        />
                      </div>
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-slate-700 bg-slate-100 px-2 py-0.5 rounded">
                            {ticket.protocol}
                          </span>
                          <span
                            className={`font-semibold px-2 py-0.5 rounded-full text-[10px] ${
                              isClosed
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-blue-50 text-blue-700'
                            }`}
                          >
                            {isClosed ? 'Concluído' : 'Em Atendimento'}
                          </span>
                        </div>
                        <p className="font-bold text-[#160D33] text-sm truncate">{ticket.title}</p>
                        <p className="text-slate-500 text-[11px] truncate">
                          {ticket.equipmentName} • {ticket.department}
                        </p>
                      </div>
                    </div>

                    <span className="text-[11px] text-slate-400 shrink-0">{ticket.createdAt}</span>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        {/* Suporte Dedicado & Contato do Gestor (5 colunas) */}
        <div className="lg:col-span-5 rounded-3xl bg-white p-6 border border-slate-200/80 shadow-card flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#160D33] to-[#3568FD] text-white flex items-center justify-center font-black text-base shadow-sm">
                DR
              </div>
              <div>
                <h4 className="text-sm font-black text-[#160D33]">
                  {company.accountManager || 'Douglas Rotta'}
                </h4>
                <p className="text-xs text-slate-500">Gestor de Atendimento Corporativo</p>
              </div>
            </div>

            <div className="mt-4 space-y-3 text-xs text-slate-600">
              <div className="flex items-center gap-2">
                <ShieldCheck size={16} className="text-emerald-600 shrink-0" />
                <span>Garantia de atendimento prioritário em contrato</span>
              </div>
              <div className="flex items-center gap-2">
                <Clock size={16} className="text-[#3568FD] shrink-0" />
                <span>Horário: Seg a Sex das 8h às 18h</span>
              </div>
              <div className="flex items-center gap-2">
                <Phone size={16} className="text-[#3568FD] shrink-0" />
                <span>Telefone Direto: {company.managerPhone || '(46) 98803-7656'}</span>
              </div>
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-slate-100 space-y-2">
            <a
              href={`https://api.whatsapp.com/send?phone=5546988037656&text=${encodeURIComponent(
                `Olá Douglas Rotta! Sou da ${company.name} e gostaria de um suporte técnico.`
              )}`}
              target="_blank"
              rel="noreferrer"
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white py-2.5 text-xs font-bold transition-colors shadow-2xs"
            >
              <MessageCircle size={16} />
              <span>Chamar Douglas Rotta no WhatsApp</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  )
}
