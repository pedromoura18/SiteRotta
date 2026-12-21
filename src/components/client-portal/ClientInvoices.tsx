import { useState } from 'react'
import {
  Copy,
  Check,
  Download,
  CheckCircle2,
  Clock,
  AlertTriangle,
  QrCode,
  FileText,
} from 'lucide-react'
import type { ClientCompany, ClientInvoice } from '../../types/clientPortal'
import { openPrintAsPDF } from '../../utils/contractDocumentGenerator'

interface ClientInvoicesProps {
  company?: ClientCompany | null
  invoices: ClientInvoice[]
  onShowToast: (msg: string) => void
}

const ROTTA_OFFICIAL = {
  name: 'ROTTA TECNOLOGIA',
  cnpj: '26.601.571/0001-75',
  address: 'Rua Brasília, nº 515 — Francisco Beltrão - PR — CEP 85605-310',
  phone: '(46) 98803-7656',
  email: 'douglas@rottatecnologia.com.br',
}

function escapeHtml(raw?: string | null): string {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function buildInvoiceDemonstrativoHtml(inv: ClientInvoice, company?: ClientCompany | null): string {
  const statusLabel =
    inv.status === 'pago'
      ? `PAGO${inv.paidAt ? ` EM ${inv.paidAt}` : ''}`
      : inv.status === 'vencido'
        ? 'VENCIDO / EM ATRASO'
        : 'EM ABERTO'
  const statusColor =
    inv.status === 'pago' ? '#047857' : inv.status === 'vencido' ? '#be123c' : '#b45309'
  const statusBg =
    inv.status === 'pago' ? '#ecfdf5' : inv.status === 'vencido' ? '#fff1f2' : '#fffbeb'

  const clientName = company?.name || inv.companyName || 'Cliente Rotta Tecnologia'
  const clientCnpj = company?.cnpj ? `CNPJ/CPF: ${company.cnpj}` : ''
  const clientCity = [company?.city, company?.state].filter(Boolean).join(' - ')
  const valueFormatted = `R$ ${inv.value.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
  const issuedAt = new Date().toLocaleString('pt-BR')

  const hasPix = Boolean(inv.pixCode && inv.pixCode.trim())
  const hasBar = Boolean(inv.barCode && inv.barCode.trim())

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <title>Demonstrativo de Fatura ${escapeHtml(inv.invoiceNumber)} - Rotta Tecnologia</title>
  <style>
    @page { size: A4; margin: 18mm; }
    * { box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
      color: #0f172a;
      margin: 0;
      padding: 24px;
      background: #ffffff;
    }
    .sheet {
      max-width: 760px;
      margin: 0 auto;
      border: 1px solid #e2e8f0;
      border-radius: 16px;
      overflow: hidden;
    }
    .header {
      background: #18154B;
      color: #ffffff;
      padding: 24px 28px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 16px;
    }
    .brand { font-size: 20px; font-weight: 900; letter-spacing: -0.02em; }
    .brand span { color: #00B4F0; }
    .sub { font-size: 11px; color: #cbd5e1; margin-top: 4px; }
    .badge {
      display: inline-block;
      padding: 6px 12px;
      border-radius: 999px;
      font-size: 11px;
      font-weight: 800;
      letter-spacing: 0.04em;
      background: ${statusBg};
      color: ${statusColor};
    }
    .body { padding: 28px; }
    .grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 16px;
      margin-bottom: 22px;
    }
    .box {
      border: 1px solid #e2e8f0;
      border-radius: 12px;
      padding: 14px 16px;
      background: #f8fafc;
    }
    .label {
      font-size: 10px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      color: #64748b;
      margin-bottom: 6px;
    }
    .val { font-size: 14px; font-weight: 700; color: #0f172a; }
    .small { font-size: 12px; color: #475569; margin-top: 3px; }
    table { width: 100%; border-collapse: collapse; margin-top: 10px; }
    th {
      text-align: left;
      font-size: 11px;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      background: #1e293b;
      color: #ffffff;
      padding: 10px 14px;
    }
    td {
      padding: 12px 14px;
      border-bottom: 1px solid #e2e8f0;
      font-size: 13px;
    }
    .right { text-align: right; }
    .total-row td {
      font-size: 16px;
      font-weight: 900;
      background: #f1f5f9;
      color: #18154B;
    }
    .pay-box {
      margin-top: 20px;
      border: 1px solid #cbd5e1;
      border-radius: 12px;
      padding: 14px 16px;
      background: #ffffff;
    }
    .code {
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 11px;
      word-break: break-all;
      background: #f8fafc;
      border: 1px dashed #cbd5e1;
      border-radius: 8px;
      padding: 10px;
      margin-top: 6px;
      color: #0f172a;
    }
    .footer {
      border-top: 1px solid #e2e8f0;
      padding: 16px 28px;
      background: #f8fafc;
      font-size: 11px;
      color: #64748b;
      display: flex;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
    }
    @media print {
      body { padding: 0; }
      .sheet { border: none; }
    }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="header">
      <div>
        <div class="brand">ROTTA <span>TECNOLOGIA</span></div>
        <div class="sub">Demonstrativo Financeiro / 2ª Via • CNPJ ${ROTTA_OFFICIAL.cnpj}</div>
      </div>
      <div class="badge">${escapeHtml(statusLabel)}</div>
    </div>

    <div class="body">
      <div class="grid">
        <div class="box">
          <div class="label">Cliente / Contratante</div>
          <div class="val">${escapeHtml(clientName)}</div>
          ${clientCnpj ? `<div class="small">${escapeHtml(clientCnpj)}</div>` : ''}
          ${clientCity ? `<div class="small">${escapeHtml(clientCity)}</div>` : ''}
        </div>
        <div class="box">
          <div class="label">Dados da Fatura</div>
          <div class="val">Nº ${escapeHtml(inv.invoiceNumber)}</div>
          <div class="small">Competência: <strong>${escapeHtml(inv.period)}</strong></div>
          <div class="small">Vencimento: <strong>${escapeHtml(inv.dueDate)}</strong></div>
        </div>
      </div>

      <table>
        <thead>
          <tr>
            <th>Descrição do Serviço</th>
            <th>Competência</th>
            <th class="right">Valor</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Locação de Equipamentos & Outsourcing de Impressão</td>
            <td>${escapeHtml(inv.period)}</td>
            <td class="right">${escapeHtml(valueFormatted)}</td>
          </tr>
          <tr class="total-row">
            <td colspan="2">TOTAL DA FATURA</td>
            <td class="right">${escapeHtml(valueFormatted)}</td>
          </tr>
        </tbody>
      </table>

      ${
        hasPix || hasBar
          ? `<div class="pay-box">
              <div class="label">Dados para Pagamento</div>
              ${hasPix ? `<div class="small"><strong>Pix Copia e Cola:</strong></div><div class="code">${escapeHtml(inv.pixCode)}</div>` : ''}
              ${hasBar ? `<div class="small" style="margin-top:10px;"><strong>Linha Digitável do Boleto:</strong></div><div class="code">${escapeHtml(inv.barCode)}</div>` : ''}
            </div>`
          : `<div class="pay-box">
              <div class="label">Pagamento / Cobrança</div>
              <div class="small">Para emissão de boleto bancário ou confirmação de chave Pix desta fatura, fale com o financeiro da Rotta Tecnologia pelo WhatsApp <strong>${ROTTA_OFFICIAL.phone}</strong>.</div>
            </div>`
      }
    </div>

    <div class="footer">
      <div>${ROTTA_OFFICIAL.name} • ${ROTTA_OFFICIAL.address}</div>
      <div>WhatsApp: ${ROTTA_OFFICIAL.phone} • Emitido em ${escapeHtml(issuedAt)}</div>
    </div>
  </div>
</body>
</html>`
}

export function ClientInvoices({ company, invoices, onShowToast }: ClientInvoicesProps) {
  const [copiedPixId, setCopiedPixId] = useState<string | null>(null)
  const [copiedBarId, setCopiedBarId] = useState<string | null>(null)

  const handleCopyPix = (inv: ClientInvoice) => {
    if (!inv.pixCode?.trim()) {
      onShowToast('Chave Pix ainda não vinculada a esta fatura. Fale com o financeiro pelo WhatsApp (46) 98803-7656.')
      return
    }
    navigator.clipboard.writeText(inv.pixCode)
    setCopiedPixId(inv.id)
    onShowToast(`Código Pix Copia e Cola da fatura ${inv.invoiceNumber} copiado!`)
    setTimeout(() => setCopiedPixId(null), 2500)
  }

  const handleCopyBar = (inv: ClientInvoice) => {
    if (!inv.barCode?.trim()) {
      onShowToast('Linha digitável do boleto ainda não vinculada a esta fatura.')
      return
    }
    navigator.clipboard.writeText(inv.barCode)
    setCopiedBarId(inv.id)
    onShowToast(`Linha digitável do boleto da fatura ${inv.invoiceNumber} copiada!`)
    setTimeout(() => setCopiedBarId(null), 2500)
  }

  const handleDownloadInvoice = (inv: ClientInvoice) => {
    const html = buildInvoiceDemonstrativoHtml(inv, company)
    openPrintAsPDF(html)
    onShowToast(`Demonstrativo em PDF da fatura ${inv.invoiceNumber} aberto para impressão/download!`)
  }

  const hasOverdue = invoices.some((inv) => inv.status === 'vencido')
  const openCount = invoices.filter((inv) => inv.status === 'aberto').length

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight">
            Faturas & 2ª Via Financeira
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Consulte o histórico de mensalidades da sua locação, copie dados de pagamento e baixe o demonstrativo em PDF.
          </p>
        </div>

        <div
          className={`rounded-xl border px-3.5 py-1.5 text-xs font-bold self-start sm:self-auto flex items-center gap-1.5 ${
            hasOverdue
              ? 'bg-rose-50 border-rose-200 text-rose-700'
              : openCount > 0
                ? 'bg-amber-50 border-amber-200 text-amber-800'
                : 'bg-emerald-50 border-emerald-200/80 text-emerald-800'
          }`}
        >
          {hasOverdue ? (
            <>
              <AlertTriangle size={14} className="text-rose-600" />
              <span>Pendência Financeira</span>
            </>
          ) : openCount > 0 ? (
            <>
              <Clock size={14} className="text-amber-600" />
              <span>{openCount} fatura(s) em aberto</span>
            </>
          ) : (
            <>
              <CheckCircle2 size={14} className="text-emerald-600" />
              <span>Faturamento em Dia</span>
            </>
          )}
        </div>
      </div>

      {/* Estado Vazio */}
      {invoices.length === 0 ? (
        <div className="rounded-3xl bg-white p-10 border border-slate-200/90 text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
            <FileText size={22} />
          </div>
          <h3 className="text-sm font-extrabold text-slate-800">Nenhuma fatura lançada ainda</h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Assim que o fechamento mensal do seu contrato for gerado pela Rotta Tecnologia, suas faturas aparecerão aqui.
          </p>
        </div>
      ) : (
        /* Lista de Faturas */
        <div className="space-y-4">
          {invoices.map((inv) => {
            const isOpen = inv.status === 'aberto' || inv.status === 'vencido'
            const isPaid = inv.status === 'pago'
            const isOverdue = inv.status === 'vencido'
            const hasPix = Boolean(inv.pixCode && inv.pixCode.trim())
            const hasBar = Boolean(inv.barCode && inv.barCode.trim())

            return (
              <div
                key={inv.id}
                className={`rounded-3xl bg-white p-6 border transition-all ${
                  isOverdue
                    ? 'border-rose-300 shadow-md shadow-rose-50/50'
                    : isOpen
                      ? 'border-rotta-blue/40 shadow-md shadow-blue-50/50'
                      : 'border-slate-200/90 shadow-2xs'
                }`}
              >
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-100">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-xs font-extrabold bg-slate-100 text-slate-800 px-2.5 py-1 rounded-lg">
                        {inv.invoiceNumber}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${
                          isPaid
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : isOverdue
                              ? 'bg-rose-50 text-rose-700 border-rose-200'
                              : 'bg-amber-50 text-amber-700 border-amber-200'
                        }`}
                      >
                        {isPaid ? (
                          <>
                            <CheckCircle2 size={12} />
                            <span>Pago{inv.paidAt ? ` (${inv.paidAt})` : ''}</span>
                          </>
                        ) : isOverdue ? (
                          <>
                            <AlertTriangle size={12} />
                            <span>Vencido</span>
                          </>
                        ) : (
                          <>
                            <Clock size={12} />
                            <span>Aberto / A Vencer</span>
                          </>
                        )}
                      </span>
                    </div>

                    <h3 className="text-base font-bold text-slate-900 mt-1">
                      Locação de Equipamentos & Outsourcing • {inv.period}
                    </h3>
                  </div>

                  <div className="text-left md:text-right">
                    <span className="text-xs text-slate-400 block">Valor da Fatura:</span>
                    <span className="text-2xl font-extrabold text-slate-900">
                      R$ {inv.value.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                    </span>
                    <span className="text-xs text-slate-500 block">
                      Vencimento: <strong className="text-slate-800">{inv.dueDate}</strong>
                    </span>
                  </div>
                </div>

                {/* Ações Rápidas de Pagamento / Download */}
                <div className="pt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2 flex-wrap">
                    {isOpen && hasPix && (
                      <button
                        type="button"
                        onClick={() => handleCopyPix(inv)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 px-3.5 py-2 text-xs font-bold hover:bg-emerald-100 transition-colors cursor-pointer"
                      >
                        {copiedPixId === inv.id ? (
                          <>
                            <Check size={14} className="text-emerald-600" />
                            <span>Código Pix Copiado!</span>
                          </>
                        ) : (
                          <>
                            <QrCode size={14} className="text-emerald-600" />
                            <span>Pagar com Pix (Copia e Cola)</span>
                          </>
                        )}
                      </button>
                    )}

                    {isOpen && hasBar && (
                      <button
                        type="button"
                        onClick={() => handleCopyBar(inv)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-slate-50 text-slate-700 border border-slate-200 px-3.5 py-2 text-xs font-bold hover:bg-slate-100 transition-colors cursor-pointer"
                      >
                        {copiedBarId === inv.id ? (
                          <>
                            <Check size={14} className="text-rotta-blue" />
                            <span>Código Copiado!</span>
                          </>
                        ) : (
                          <>
                            <Copy size={14} className="text-slate-500" />
                            <span>Copiar Linha do Boleto</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleDownloadInvoice(inv)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:border-rotta-blue hover:text-rotta-blue transition-colors shadow-2xs self-end sm:self-auto cursor-pointer"
                  >
                    <Download size={14} />
                    <span>Baixar 2ª Via (PDF)</span>
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
