import { useState } from 'react'
import {
  FileCheck2,
  ExternalLink,
  Download,
  Printer,
  Calendar,
  ShieldCheck,
  Building2,
  Phone,
  MessageCircle,
  FileText,
  RefreshCw,
} from 'lucide-react'
import type { ClientCompany, ClientContract, ClientEquipment } from '../../types/clientPortal'
import { openProtectedContractPdf } from '../../services/databaseService'
import { formatCompanyName } from '../../utils/textFormatters'

interface ClientContractsProps {
  company: ClientCompany
  contracts: ClientContract[]
  equipments: ClientEquipment[]
  onShowToast: (msg: string) => void
}

function formatDateBr(raw?: string | null): string {
  if (!raw) return 'Indeterminado'
  if (/^\d{4}-\d{2}-\d{2}/.test(raw)) {
    const [y, m, d] = raw.slice(0, 10).split('-')
    return `${d}/${m}/${y}`
  }
  if (/^\d{4}-\d{2}$/.test(raw)) {
    const [y, m] = raw.split('-')
    return `${m}/${y}`
  }
  return raw
}

export function ClientContracts({
  company,
  contracts,
  equipments,
  onShowToast,
}: ClientContractsProps) {
  const [loadingPdfKey, setLoadingPdfKey] = useState<string | null>(null)
  const displayCompanyName = formatCompanyName(company.name)

  const handleOpenPdf = async (contract: ClientContract, download = false) => {
    const key = `${contract.id}-${download ? 'dl' : 'open'}`
    setLoadingPdfKey(key)
    const res = await openProtectedContractPdf(contract.id, {
      download,
      fallbackFileName:
        contract.attachedPdfName ||
        `Contrato_${(contract.contractNumber || contract.identification || contract.id).replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf`,
    })
    setLoadingPdfKey(null)
    if (!res.ok) {
      onShowToast(res.error || 'Não foi possível abrir o PDF do contrato.')
    } else if (download) {
      onShowToast('Download do seu contrato em PDF iniciado!')
    }
  }

  return (
    <div className="space-y-6">
      {/* Cabeçalho */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-black text-[#160D33] tracking-tight">Meu Contrato</h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Consulte as condições da sua locação, equipamentos vinculados e baixe o documento oficial em PDF.
          </p>
        </div>
        <div className="inline-flex items-center gap-2 rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2 text-xs font-bold text-emerald-800 self-start sm:self-auto">
          <ShieldCheck size={15} className="text-emerald-600" />
          <span>Documento protegido • Acesso exclusivo</span>
        </div>
      </div>

      {/* Lista de Contratos do Cliente */}
      {contracts.length === 0 ? (
        <div className="rounded-3xl bg-white p-8 border border-slate-200/80 shadow-card text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-[#3568FD] flex items-center justify-center mx-auto">
            <FileText size={22} />
          </div>
          <h3 className="text-base font-extrabold text-[#160D33]">
            Contrato {company.contractNumber && company.contractNumber !== '—' ? company.contractNumber : 'em sincronização'}
          </h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
            Seu contrato digital ainda está sendo vinculado pela equipe da Rotta Tecnologia. Caso precise da via em PDF
            agora mesmo, solicite direto no nosso WhatsApp.
          </p>
          <a
            href={`https://api.whatsapp.com/send?phone=5546988037656&text=${encodeURIComponent(
              `Olá Douglas Rotta! Sou da empresa ${company.name} e gostaria da cópia em PDF do meu contrato de locação.`
            )}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2.5 text-xs font-bold shadow-xs transition-colors"
          >
            <MessageCircle size={14} />
            Solicitar Cópia no WhatsApp
          </a>
        </div>
      ) : (
        <div className="space-y-5">
          {contracts.map((ct) => {
            const totalFranchise =
              ct.franchiseTotal ??
              ct.costs.reduce((acc, c) => acc + (Number(c.quota) || 0), 0)
            const isOpening = loadingPdfKey === `${ct.id}-open`
            const isDownloading = loadingPdfKey === `${ct.id}-dl`

            return (
              <div
                key={ct.id}
                className="rounded-3xl bg-white border border-slate-200/80 shadow-card overflow-hidden"
              >
                {/* Topo Escuro Premium (Mesmo Gradiente do Painel Master) */}
                <div className="bg-gradient-to-r from-[#160D33] via-[#25174E] to-[#3568FD] p-6 text-white flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/10 border border-white/15 font-mono text-xs font-extrabold text-[#2CE3FD]">
                        <FileCheck2 size={13} />
                        Contrato {ct.contractNumber || ct.identification || 'Principal'}
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                          ct.status === 'encerrado'
                            ? 'bg-rose-500/20 text-rose-200 border-rose-400/30'
                            : 'bg-emerald-500/20 text-emerald-300 border-emerald-400/30'
                        }`}
                      >
                        {ct.status === 'encerrado' ? 'Encerrado' : 'Ativo'}
                      </span>
                    </div>
                    <h3 className="text-lg font-black tracking-tight">{displayCompanyName}</h3>
                    <p className="text-xs text-indigo-200/80">
                      {company.cnpj ? `CNPJ/CPF: ${company.cnpj}` : 'Locação Corporativa de Impressão'}
                      {ct.identification && ct.contractNumber && ct.identification !== ct.contractNumber
                        ? ` • ${ct.identification}`
                        : ''}
                    </p>
                  </div>

                  {/* Botões de PDF Seguro (Link Assinado 5 min) */}
                  <div className="flex items-center gap-2 flex-wrap shrink-0">
                    {ct.attachedPdfUrl ? (
                      <>
                        <button
                          type="button"
                          disabled={isOpening}
                          onClick={() => handleOpenPdf(ct, false)}
                          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#3568FD] to-[#2CE3FD] hover:opacity-95 text-[#0E0920] font-black px-4 py-2.5 text-xs shadow-sm transition-all disabled:opacity-60 cursor-pointer"
                        >
                          {isOpening ? (
                            <RefreshCw size={14} className="animate-spin" />
                          ) : (
                            <ExternalLink size={14} />
                          )}
                          <span>Abrir Contrato (PDF)</span>
                        </button>
                        <button
                          type="button"
                          disabled={isDownloading}
                          onClick={() => handleOpenPdf(ct, true)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white font-bold px-3.5 py-2.5 text-xs transition-colors disabled:opacity-60 cursor-pointer"
                        >
                          {isDownloading ? (
                            <RefreshCw size={14} className="animate-spin" />
                          ) : (
                            <Download size={14} />
                          )}
                          <span>Baixar PDF</span>
                        </button>
                      </>
                    ) : (
                      <a
                        href={`https://api.whatsapp.com/send?phone=5546988037656&text=${encodeURIComponent(
                          `Olá Rotta Tecnologia! Gostaria da cópia em PDF do contrato ${ct.contractNumber || ct.identification} da empresa ${company.name}.`
                        )}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white font-bold px-4 py-2.5 text-xs transition-colors"
                      >
                        <MessageCircle size={14} className="text-[#2CE3FD]" />
                        <span>Solicitar PDF no WhatsApp</span>
                      </a>
                    )}
                  </div>
                </div>

                {/* Condições Contratuais */}
                <div className="p-6 space-y-5">
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                    <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/70">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                        Mensalidade Contratada
                      </span>
                      <span className="text-lg font-black text-[#160D33] mt-1 block">
                        R$ {ct.monthlyValue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                      </span>
                      <span className="text-[11px] text-slate-500">
                        {ct.dueDay ? `Vencimento dia ${ct.dueDay}` : `Faturamento dia ${ct.billingStartDay}`}
                      </span>
                    </div>

                    <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/70">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                        Franquia Mensal
                      </span>
                      <span className="text-lg font-black text-[#160D33] mt-1 block">
                        {totalFranchise > 0 ? `${totalFranchise.toLocaleString('pt-BR')} págs` : 'Sob consulta'}
                      </span>
                      <span className="text-[11px] text-slate-500">
                        {ct.surplusMono
                          ? `Excedente: R$ ${ct.surplusMono.toFixed(4).replace('.', ',')}/pág`
                          : ct.franchiseModel === 'individual'
                            ? 'Por equipamento'
                            : 'Compartilhada'}
                      </span>
                    </div>

                    <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/70">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                        Vigência
                      </span>
                      <span className="text-sm font-black text-[#160D33] mt-1.5 flex items-center gap-1.5">
                        <Calendar size={14} className="text-[#3568FD] shrink-0" />
                        <span>{formatDateBr(ct.startDate || ct.startMonth)}</span>
                      </span>
                      <span className="text-[11px] text-slate-500 block mt-0.5">
                        até {formatDateBr(ct.endDate || ct.endMonth)}
                      </span>
                    </div>

                    <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/70">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                        SLA de Atendimento
                      </span>
                      <span className="text-lg font-black text-emerald-700 mt-1 block">
                        Até {ct.slaHours || company.slaHours || 48}h úteis
                      </span>
                      <span className="text-[11px] text-slate-500">Suporte técnico Rotta</span>
                    </div>
                  </div>

                  {/* Equipamentos vinculados ao contrato */}
                  {(ct.printers.length > 0 || equipments.length > 0) && (
                    <div className="space-y-2.5">
                      <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                        <Printer size={13} className="text-[#3568FD]" />
                        Equipamentos Inclusos no Contrato ({ct.printers.length || equipments.length})
                      </h4>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                        {(ct.printers.length > 0
                          ? ct.printers.map((p, idx) => ({
                              key: p.id || `${ct.id}-p-${idx}`,
                              title: `${p.manufacturerName ? `${p.manufacturerName} ` : ''}${p.modelName}`,
                              serial: p.serialNumber,
                              location: p.assetTag ? `Patrimônio ${p.assetTag}` : 'Equipamento em Locação',
                            }))
                          : equipments.map((eq) => ({
                              key: eq.id,
                              title: `${eq.brand} ${eq.model}`,
                              serial: eq.serialNumber,
                              location: eq.department || 'Local do Cliente',
                            }))
                        ).map((item) => (
                          <div
                            key={item.key}
                            className="flex items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-slate-50/80 border border-slate-200/70 text-xs"
                          >
                            <div className="min-w-0">
                              <p className="font-extrabold text-[#160D33] truncate">{item.title}</p>
                              <p className="text-[11px] text-slate-500 truncate">{item.location}</p>
                            </div>
                            {item.serial && (
                              <span className="font-mono text-[10px] font-bold text-slate-600 bg-white px-2 py-1 rounded-lg border border-slate-200 shrink-0">
                                S/N {item.serial}
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Card de Dados Cadastrais & Contato Direto da Rotta */}
      <div className="rounded-3xl bg-white p-6 border border-slate-200/80 shadow-card grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
        <div className="space-y-2">
          <div className="flex items-center gap-2 font-extrabold text-[#160D33] text-sm">
            <Building2 size={16} className="text-[#3568FD]" />
            <span>Dados Cadastrais da Empresa</span>
          </div>
          <p className="text-slate-600">
            <strong className="text-slate-800">Razão Social:</strong> {displayCompanyName}
          </p>
          {company.cnpj && (
            <p className="text-slate-600">
              <strong className="text-slate-800">CNPJ/CPF:</strong> <span className="font-mono">{company.cnpj}</span>
            </p>
          )}
          {(company.address || company.city) && (
            <p className="text-slate-600">
              <strong className="text-slate-800">Endereço:</strong>{' '}
              {[company.address, company.neighborhood, company.city && `${company.city}/${company.state || 'PR'}`]
                .filter(Boolean)
                .join(' • ')}
            </p>
          )}
          {company.email && (
            <p className="text-slate-600">
              <strong className="text-slate-800">E-mail cadastrado:</strong> {company.email}
            </p>
          )}
        </div>

        <div className="space-y-2.5 md:border-l md:border-slate-100 md:pl-6 flex flex-col justify-between">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 font-extrabold text-[#160D33] text-sm">
              <Phone size={15} className="text-emerald-600" />
              <span>Gestão Comercial & Renovação</span>
            </div>
            <p className="text-slate-600 leading-relaxed">
              Precisa alterar franquia, adicionar uma nova impressora ou atualizar dados cadastrais? Fale direto com{' '}
              <strong className="text-slate-800">{company.accountManager || 'Douglas Rotta'}</strong>.
            </p>
          </div>
          <div>
            <a
              href={`https://api.whatsapp.com/send?phone=5546988037656&text=${encodeURIComponent(
                `Olá Douglas Rotta! Sou da empresa ${company.name} e gostaria de falar sobre nosso contrato de locação.`
              )}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2.5 text-xs font-bold transition-colors"
            >
              <MessageCircle size={14} />
              Falar no WhatsApp (46) 98803-7656
            </a>
          </div>
        </div>
      </div>
    </div>
  )
}
