import { useState, useEffect } from 'react'
import {
  Lock,
  ShieldCheck,
  ArrowLeft,
  Eye,
  EyeOff,
  AlertTriangle,
  RefreshCw,
  Mail,
} from 'lucide-react'
import { BrandMark } from '../BrandMark'
import {
  authenticateWithSecurity,
  checkBruteForceLockout,
} from '../../utils/cryptoAuth'

interface DirectorLoginProps {
  onLoginAdmin: (token?: string) => void
  onBackToClientLogin: () => void
  onBackToSite: () => void
}

export function DirectorLogin({
  onLoginAdmin,
  onBackToClientLogin,
  onBackToSite,
}: DirectorLoginProps) {
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [adminPin, setAdminPin] = useState('')
  const [showPassword, setShowPassword] = useState(false)

  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [lockoutRemaining, setLockoutRemaining] = useState<number>(0)

  useEffect(() => {
    const check = checkBruteForceLockout()
    if (check.isLocked) {
      setLockoutRemaining(check.remainingSeconds)
    }

    const timer = setInterval(() => {
      const status = checkBruteForceLockout()
      if (status.isLocked) {
        setLockoutRemaining(status.remainingSeconds)
      } else {
        setLockoutRemaining(0)
      }
    }, 1000)

    return () => clearInterval(timer)
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    if (lockoutRemaining > 0) {
      setError(`Acesso bloqueado por segurança. Aguarde ${lockoutRemaining} segundos para tentar novamente.`)
      return
    }

    if (!identifier.trim()) {
      setError('Informe o e-mail master do diretor.')
      return
    }

    if (!password.trim()) {
      setError('Digite sua senha de administrador.')
      return
    }

    if (adminPin.trim().length < 4) {
      setError('Digite o PIN de Segurança Master de 4 dígitos.')
      return
    }

    setIsLoading(true)

    try {
      const authResult = await authenticateWithSecurity(
        identifier,
        password,
        adminPin,
        'admin'
      )

      if (!authResult.success) {
        setError(authResult.error || 'Credenciais inválidas.')
        const status = checkBruteForceLockout()
        if (status.isLocked) {
          setLockoutRemaining(status.remainingSeconds)
        }
        setIsLoading(false)
        return
      }

      onLoginAdmin(authResult.token)
    } catch (err) {
      console.error('Erro na autenticação de diretoria:', err)
      setError('Erro de conexão ao servidor seguro. Tente novamente.')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-white text-slate-800 selection:bg-[#3568FD] selection:text-white">
      {/* ════════════════════════════════════════════════════════════════
          PAINEL ESQUERDO — IDENTIDADE INSTITUCIONAL ROTTA (NAVY + CYAN)
         ════════════════════════════════════════════════════════════════ */}
      <aside
        className="hidden lg:flex flex-col justify-between p-12 xl:p-16 bg-[#18154B] text-white relative overflow-hidden"
        style={{
          backgroundImage:
            'repeating-linear-gradient(-45deg, rgba(255,255,255,0.032) 0px, rgba(255,255,255,0.032) 1px, transparent 1px, transparent 28px)',
        }}
      >
        <div className="pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full bg-[#1F4B8E]/35" />
        <div className="pointer-events-none absolute -bottom-28 -left-24 w-80 h-80 rounded-full bg-[#243B8A]/30" />

        {/* Marca Rotta */}
        <div className="relative z-10 flex items-center gap-3">
          <BrandMark className="h-8 w-8" variant="symbol" theme="white" />
          <span className="text-lg font-extrabold tracking-tight text-white">
            Rotta tecnologia<span className="text-[#00B4F0]">.</span>
          </span>
        </div>

        {/* Headline */}
        <div className="relative z-10 max-w-md space-y-5 my-auto py-10">
          <div className="font-mono text-[11px] font-bold tracking-[0.2em] uppercase text-[#00B4F0]">
            /PAINEL MASTER
          </div>

          <h1 className="text-4xl xl:text-[44px] font-extrabold leading-[1.12] tracking-tight text-white">
            Controle total
            <br />
            do seu parque,
            <br />
            <span className="text-[#00B4F0]">em tempo real.</span>
          </h1>

          <p className="text-sm leading-relaxed text-indigo-100/70 max-w-sm">
            Gestão central de contratos, fechamentos mensais, telemetria PrintWayy Dragon e banco em nuvem Supabase.
          </p>
        </div>

        {/* Métricas */}
        <div className="relative z-10 flex items-center gap-10 pt-6">
          <div>
            <div className="text-xl font-extrabold text-[#00B4F0] leading-none">99.9%</div>
            <div className="text-xs text-indigo-200/60 mt-1.5 font-medium">Uptime SLA</div>
          </div>
          <div>
            <div className="text-xl font-extrabold text-[#00B4F0] leading-none">2FA</div>
            <div className="text-xs text-indigo-200/60 mt-1.5 font-medium">Duplo Fator</div>
          </div>
          <div>
            <div className="text-xl font-extrabold text-[#00B4F0] leading-none">100%</div>
            <div className="text-xs text-indigo-200/60 mt-1.5 font-medium">Seguro</div>
          </div>
        </div>
      </aside>

      {/* ════════════════════════════════════════════════════════════════
          PAINEL DIREITO — AUTENTICAÇÃO MASTER LIMPA
         ════════════════════════════════════════════════════════════════ */}
      <main className="flex flex-col justify-center items-center px-6 sm:px-10 py-10 bg-white min-h-screen">
        <div className="w-full max-w-[385px] mx-auto">
          <div className="flex lg:hidden items-center gap-2.5 mb-8">
            <BrandMark className="h-7 w-7" variant="symbol" theme="dark" />
            <span className="text-base font-extrabold tracking-tight text-[#18154B]">
              Rotta tecnologia<span className="text-[#00B4F0]">.</span>
            </span>
          </div>

          <button
            type="button"
            onClick={onBackToSite}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-[#18154B] transition-colors mb-8 cursor-pointer"
          >
            <ArrowLeft size={14} />
            <span>Voltar ao site</span>
          </button>

          <div className="mb-7">
            <div className="text-[11px] font-bold tracking-[0.14em] uppercase text-[#00A8E8] mb-2">
              GESTÃO MASTER • DIRETORIA
            </div>
            <h2 className="text-[28px] font-extrabold tracking-tight text-[#161242] leading-tight">
              Acesso Administrativo
            </h2>
            <p className="text-sm text-slate-500 mt-1.5">
              Entre com suas credenciais e PIN de segurança
            </p>
          </div>

          {error && (
            <div className="mb-5 rounded-xl bg-rose-50 border border-rose-200 p-3.5 text-xs font-semibold text-rose-700 flex items-start gap-2.5 animate-fadeIn">
              <AlertTriangle size={16} className="text-rose-500 shrink-0 mt-0.5" />
              <div className="flex-1">
                <p>{error}</p>
                {lockoutRemaining > 0 && (
                  <p className="font-mono text-rose-800 font-bold mt-1">
                    Tempo restante de espera: {lockoutRemaining}s
                  </p>
                )}
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-2">E-mail Master</label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <Mail size={16} />
                </div>
                <input
                  type="email"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="douglas@rottatecnologia.com.br"
                  className="w-full rounded-xl border border-slate-300/90 bg-white pl-10 pr-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#00A8E8] focus:outline-none focus:ring-2 focus:ring-[#00A8E8]/20 transition-all"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-2">Senha</label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <Lock size={16} />
                </div>
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-slate-300/90 bg-white pl-10 pr-10 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#00A8E8] focus:outline-none focus:ring-2 focus:ring-[#00A8E8]/20 transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-2">
                PIN de Segurança (4 a 6 dígitos)
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <ShieldCheck size={16} />
                </div>
                <input
                  type="password"
                  required
                  maxLength={6}
                  value={adminPin}
                  onChange={(e) => setAdminPin(e.target.value.replace(/\D/g, ''))}
                  placeholder="••••"
                  className="w-full rounded-xl border border-slate-300/90 bg-white pl-10 pr-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#00A8E8] focus:outline-none focus:ring-2 focus:ring-[#00A8E8]/20 transition-all font-mono tracking-[0.35em]"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading || lockoutRemaining > 0}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#3568FD] hover:bg-[#2754d8] py-3.5 text-sm font-bold text-white shadow-sm shadow-blue-600/20 transition-all active:scale-[0.99] disabled:opacity-50 cursor-pointer"
            >
              {isLoading ? (
                <>
                  <RefreshCw size={16} className="animate-spin" />
                  <span>Autenticando...</span>
                </>
              ) : (
                <span>Acessar Painel Master</span>
              )}
            </button>
          </form>

          <div className="pt-5 mt-5 border-t border-slate-100 text-center text-xs text-slate-500">
            É cliente Rotta?{' '}
            <button
              type="button"
              onClick={onBackToClientLogin}
              className="font-semibold text-[#00A8E8] hover:text-[#3568FD] hover:underline cursor-pointer"
            >
              Ir para a Área do Cliente
            </button>
          </div>

          <div className="mt-8 flex items-center justify-center gap-2 text-[10px] font-bold tracking-[0.16em] uppercase text-slate-400">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            <span>SISTEMA OPERACIONAL</span>
          </div>
        </div>
      </main>
    </div>
  )
}
