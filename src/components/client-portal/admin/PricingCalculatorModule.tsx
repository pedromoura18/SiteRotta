import { useState, useMemo } from 'react'
import {
  Calculator,
  TrendingUp,
  Clock,
  DollarSign,
  FileCheck2,
  Printer,
  Sparkles,
} from 'lucide-react'
import type { ClientEquipment } from '../../../types/clientPortal'

interface PricingCalculatorModuleProps {
  equipments: ClientEquipment[]
  onStartContract?: () => void
  onShowToast: (msg: string) => void
}

function formatBRL(v: number) {
  return `R$ ${(Number(v) || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

export function PricingCalculatorModule({
  equipments,
  onStartContract,
  onShowToast,
}: PricingCalculatorModuleProps) {
  const uniqueModels = useMemo(() => {
    const set = new Set<string>()
    for (const e of equipments) {
      const label = `${e.brand} ${e.model}`.trim()
      if (label) set.add(label)
    }
    return Array.from(set).sort()
  }, [equipments])

  const [selectedModel, setSelectedModel] = useState(uniqueModels[0] || 'Brother DCP-L5652DN')
  const [machinePurchaseCost, setMachinePurchaseCost] = useState(3800)
  const [contractMonths, setContractMonths] = useState(24)
  const [residualPct, setResidualPct] = useState(20) // % valor residual da máquina ao fim do contrato
  const [franchisePages, setFranchisePages] = useState(2500)
  const [expectedUsagePct, setExpectedUsagePct] = useState(85)

  // Custos de consumíveis para cálculo do Custo Real por Página (CPP)
  const [tonerCost, setTonerCost] = useState(85)
  const [tonerYield, setTonerYield] = useState(8000)
  const [drumCost, setDrumCost] = useState(140)
  const [drumYield, setDrumYield] = useState(30000)

  // Custos operacionais & margem
  const [monthlyMaintenance, setMonthlyMaintenance] = useState(25)
  const [taxPct, setTaxPct] = useState(6) // Ex: Simples Nacional 6%
  const [desiredMarginPct, setDesiredMarginPct] = useState(40)

  const calc = useMemo(() => {
    const months = Math.max(1, contractMonths)
    const cppToner = tonerYield > 0 ? tonerCost / tonerYield : 0
    const cppDrum = drumYield > 0 ? drumCost / drumYield : 0
    const cppTotal = cppToner + cppDrum

    // Depreciação mensal considerando valor residual da máquina
    const depreciableValue = machinePurchaseCost * (1 - Math.min(80, Math.max(0, residualPct)) / 100)
    const monthlyDepreciation = depreciableValue / months

    // Consumo mensal estimado
    const expectedPages = Math.round(franchisePages * (Math.min(150, Math.max(10, expectedUsagePct)) / 100))
    const monthlySuppliesCost = expectedPages * cppTotal

    // Custo operacional mensal antes do imposto
    const monthlyDirectCost = monthlyDepreciation + monthlySuppliesCost + monthlyMaintenance

    // Preço sugerido com imposto + margem sobre faturamento (markup real)
    const totalRate = Math.min(0.85, (taxPct + desiredMarginPct) / 100)
    const suggestedMonthly = totalRate < 0.9 ? monthlyDirectCost / (1 - totalRate) : monthlyDirectCost * 2
    const minMonthly = monthlyDirectCost / Math.max(0.15, 1 - (taxPct + 15) / 100)
    const premiumMonthly = monthlyDirectCost / Math.max(0.15, 1 - (taxPct + desiredMarginPct + 12) / 100)

    const monthlyTaxValue = suggestedMonthly * (taxPct / 100)
    const totalMonthlyCostWithTax = monthlyDirectCost + monthlyTaxValue
    const monthlyNetProfit = suggestedMonthly - totalMonthlyCostWithTax
    const totalContractRevenue = suggestedMonthly * months
    const totalContractProfit = monthlyNetProfit * months

    // Payback: em quantos meses o fluxo de caixa líquido (lucro + depreciação) recupera o valor da máquina
    const monthlyCashRecovery = monthlyNetProfit + monthlyDepreciation
    const paybackMonths =
      monthlyCashRecovery > 0 && machinePurchaseCost > 0
        ? machinePurchaseCost / monthlyCashRecovery
        : 0

    // Preço sugerido por página excedente (CPP × margem + imposto)
    const suggestedSurplusPage = Math.max(0.05, cppTotal / Math.max(0.2, 1 - (taxPct + 55) / 100))

    return {
      cppTotal,
      monthlyDepreciation,
      expectedPages,
      monthlySuppliesCost,
      monthlyDirectCost,
      monthlyTaxValue,
      totalMonthlyCostWithTax,
      suggestedMonthly,
      minMonthly,
      premiumMonthly,
      monthlyNetProfit,
      totalContractRevenue,
      totalContractProfit,
      paybackMonths,
      suggestedSurplusPage,
    }
  }, [
    machinePurchaseCost,
    contractMonths,
    residualPct,
    franchisePages,
    expectedUsagePct,
    tonerCost,
    tonerYield,
    drumCost,
    drumYield,
    monthlyMaintenance,
    taxPct,
    desiredMarginPct,
  ])

  const handleCopySummary = () => {
    const summary = `Precificação Rotta (${selectedModel}) | Prazo: ${contractMonths}m | Franquia: ${franchisePages.toLocaleString('pt-BR')} págs/mês | Mensalidade sugerida: ${formatBRL(calc.suggestedMonthly)} | Excedente: R$ ${calc.suggestedSurplusPage.toFixed(4).replace('.', ',')}/pág | Lucro líquido: ${formatBRL(calc.monthlyNetProfit)}/mês | Payback: ${calc.paybackMonths.toFixed(1)} meses.`
    navigator.clipboard.writeText(summary)
    onShowToast('Resumo da precificação copiado!')
  }

  return (
    <div className="space-y-5">
      {/* Cabeçalho */}
      <div className="rounded-3xl bg-gradient-to-r from-[#160D33] via-[#25174E] to-[#3568FD] p-6 text-white shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] font-bold text-[#2CE3FD] mb-2">
            <Sparkles size={12} />
            <span>Precifica Rotta • Simulador de Rentabilidade</span>
          </div>
          <h3 className="text-xl sm:text-2xl font-black tracking-tight">
            Calculadora de Mensalidade & Payback
          </h3>
          <p className="text-xs text-blue-100/85 mt-1 max-w-2xl">
            Simule o valor ideal da locação considerando custo do equipamento, rendimento real de toner/cilindro,
            impostos e margem líquida antes de fechar o contrato.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          <button
            type="button"
            onClick={handleCopySummary}
            className="px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-xs font-bold text-white cursor-pointer"
          >
            Copiar Simulação
          </button>
          {onStartContract && (
            <button
              type="button"
              onClick={onStartContract}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#2CE3FD] to-[#608afd] text-[#0E0920] text-xs font-black shadow-lg cursor-pointer"
            >
              <FileCheck2 size={14} />
              Ir para Novo Contrato
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* COLUNA ESQUERDA: PARÂMETROS (7 colunas) */}
        <div className="xl:col-span-7 space-y-4">
          {/* Bloco 1: Equipamento e Prazo */}
          <div className="rounded-3xl bg-white p-6 border border-slate-200/80 shadow-card space-y-4 text-xs">
            <h4 className="text-sm font-black text-[#160D33] flex items-center gap-2">
              <Printer size={16} className="text-[#3568FD]" />
              1. Equipamento & Prazo do Contrato
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block font-bold text-slate-700 mb-1">Modelo de Referência</label>
                <input
                  list="rotta-fleet-models"
                  value={selectedModel}
                  onChange={(e) => setSelectedModel(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#3568FD] focus:outline-none"
                />
                <datalist id="rotta-fleet-models">
                  {uniqueModels.map((m) => (
                    <option key={m} value={m} />
                  ))}
                </datalist>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Valor da Máquina (R$)</label>
                <input
                  type="number"
                  min={0}
                  step={100}
                  value={machinePurchaseCost}
                  onChange={(e) => setMachinePurchaseCost(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-mono font-bold"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Prazo (Meses)</label>
                <div className="flex items-center gap-1.5">
                  {[12, 24, 36, 48].map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setContractMonths(m)}
                      className={`flex-1 py-2.5 rounded-xl font-bold text-xs border cursor-pointer ${
                        contractMonths === m
                          ? 'bg-[#160D33] text-white border-[#160D33]'
                          : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {m}m
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Franquia Mensal (páginas)</label>
                <input
                  type="number"
                  min={0}
                  step={500}
                  value={franchisePages}
                  onChange={(e) => setFranchisePages(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-mono font-bold"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Uso Estimado da Franquia ({expectedUsagePct}% = {calc.expectedPages.toLocaleString('pt-BR')} págs)
                </label>
                <input
                  type="range"
                  min={20}
                  max={100}
                  step={5}
                  value={expectedUsagePct}
                  onChange={(e) => setExpectedUsagePct(Number(e.target.value))}
                  className="w-full accent-[#3568FD] mt-2"
                />
              </div>
            </div>
          </div>

          {/* Bloco 2: Suprimentos e Custos */}
          <div className="rounded-3xl bg-white p-6 border border-slate-200/80 shadow-card space-y-4 text-xs">
            <h4 className="text-sm font-black text-[#160D33] flex items-center gap-2">
              <Calculator size={16} className="text-[#3568FD]" />
              2. Custos de Suprimentos, Imposto & Margem
            </h4>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Custo Toner (R$)</label>
                <input
                  type="number"
                  min={0}
                  value={tonerCost}
                  onChange={(e) => setTonerCost(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Rend. Toner (págs)</label>
                <input
                  type="number"
                  min={100}
                  step={500}
                  value={tonerYield}
                  onChange={(e) => setTonerYield(Math.max(100, Number(e.target.value) || 100))}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Custo Cilindro (R$)</label>
                <input
                  type="number"
                  min={0}
                  value={drumCost}
                  onChange={(e) => setDrumCost(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Rend. Cilindro</label>
                <input
                  type="number"
                  min={1000}
                  step={1000}
                  value={drumYield}
                  onChange={(e) => setDrumYield(Math.max(1000, Number(e.target.value) || 1000))}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Manutenção (R$/mês)</label>
                <input
                  type="number"
                  min={0}
                  value={monthlyMaintenance}
                  onChange={(e) => setMonthlyMaintenance(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Imposto (%)</label>
                <input
                  type="number"
                  min={0}
                  max={35}
                  step={0.5}
                  value={taxPct}
                  onChange={(e) => setTaxPct(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Valor Residual (%)</label>
                <input
                  type="number"
                  min={0}
                  max={60}
                  value={residualPct}
                  onChange={(e) => setResidualPct(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Margem Líquida (%)</label>
                <input
                  type="number"
                  min={5}
                  max={75}
                  value={desiredMarginPct}
                  onChange={(e) => setDesiredMarginPct(Math.max(5, Number(e.target.value) || 5))}
                  className="w-full rounded-xl border border-indigo-300 bg-indigo-50/40 px-3 py-2 text-sm font-mono font-bold text-[#160D33]"
                />
              </div>
            </div>
          </div>
        </div>

        {/* COLUNA DIREITA: RESULTADO FINANCEIRO EM TEMPO REAL (5 colunas) */}
        <div className="xl:col-span-5 space-y-4">
          <div className="rounded-3xl bg-white p-6 border border-slate-200/80 shadow-card space-y-5">
            <div className="text-center p-5 rounded-2xl bg-gradient-to-br from-[#160D33] to-[#25174E] text-white space-y-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#2CE3FD]">
                Mensalidade Ideal Sugerida
              </span>
              <div className="text-4xl font-black font-mono tracking-tight">
                {formatBRL(calc.suggestedMonthly)}
              </div>
              <span className="text-[11px] text-indigo-200 block">
                Excedente sugerido:{' '}
                <strong className="text-white">
                  R$ {calc.suggestedSurplusPage.toFixed(4).replace('.', ',')}/pág
                </strong>
              </span>
            </div>

            {/* Faixas de negociação */}
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3.5 rounded-2xl bg-amber-50/70 border border-amber-200/80">
                <span className="text-[10px] font-bold uppercase text-amber-700 block">Piso Mínimo (15%)</span>
                <span className="text-base font-black font-mono text-amber-900 mt-0.5 block">
                  {formatBRL(calc.minMonthly)}
                </span>
              </div>
              <div className="p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-200/80">
                <span className="text-[10px] font-bold uppercase text-emerald-700 block">Faixa Premium</span>
                <span className="text-base font-black font-mono text-emerald-900 mt-0.5 block">
                  {formatBRL(calc.premiumMonthly)}
                </span>
              </div>
            </div>

            {/* Indicadores de retorno */}
            <div className="grid grid-cols-3 gap-2.5 text-xs">
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/70 text-center">
                <TrendingUp size={15} className="text-emerald-600 mx-auto mb-1" />
                <span className="text-[10px] text-slate-400 font-bold block">Lucro/Mês</span>
                <strong className="font-mono text-emerald-700 text-xs">{formatBRL(calc.monthlyNetProfit)}</strong>
              </div>
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/70 text-center">
                <Clock size={15} className="text-[#3568FD] mx-auto mb-1" />
                <span className="text-[10px] text-slate-400 font-bold block">Payback</span>
                <strong className="font-mono text-[#160D33] text-xs">
                  {calc.paybackMonths > 0 ? `${calc.paybackMonths.toFixed(1)} meses` : '—'}
                </strong>
              </div>
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/70 text-center">
                <DollarSign size={15} className="text-indigo-600 mx-auto mb-1" />
                <span className="text-[10px] text-slate-400 font-bold block">CPP Real</span>
                <strong className="font-mono text-[#160D33] text-xs">
                  R$ {calc.cppTotal.toFixed(4).replace('.', ',')}
                </strong>
              </div>
            </div>

            {/* Composição transparente de custos */}
            <div className="space-y-2 pt-3 border-t border-slate-100 text-xs">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 block">
                Composição Mensal (Transparência Total)
              </span>
              <div className="flex justify-between text-slate-600">
                <span>Depreciação do equipamento ({contractMonths}m):</span>
                <strong className="font-mono text-slate-800">{formatBRL(calc.monthlyDepreciation)}</strong>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Suprimentos ({calc.expectedPages.toLocaleString('pt-BR')} págs × CPP):</span>
                <strong className="font-mono text-slate-800">{formatBRL(calc.monthlySuppliesCost)}</strong>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Reserva de manutenção técnica:</span>
                <strong className="font-mono text-slate-800">{formatBRL(monthlyMaintenance)}</strong>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Impostos ({taxPct}%):</span>
                <strong className="font-mono text-slate-800">{formatBRL(calc.monthlyTaxValue)}</strong>
              </div>
              <div className="flex justify-between pt-2 border-t border-slate-100 font-extrabold text-[#160D33]">
                <span>Projeção Total ({contractMonths} meses):</span>
                <span className="font-mono">{formatBRL(calc.totalContractRevenue)}</span>
              </div>
              <div className="flex justify-between font-extrabold text-emerald-700">
                <span>Lucro Líquido Total no Contrato:</span>
                <span className="font-mono">{formatBRL(calc.totalContractProfit)}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
