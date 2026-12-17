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
  KeyRound,
  CheckCircle2,
  X,
} from 'lucide-react'
import { BrandMark } from '../BrandMark'
import {
  authenticateWithSecurity,
  checkBruteForceLockout,
  evaluatePasswordStrength,
  requestAdminEmailReset,
  verifyAdminEmailResetCode,
  completeAdminEmailReset,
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

  // Modal de Redefinição / Alteração de Senha e PIN Master via E-mail
  const [showResetModal, setShowResetModal] = useState(false)
  const [resetStep, setResetStep] = useState<1 | 2 | 3 | 4>(1)
  const [resetEmail, setResetEmail] = useState('douglas@rottatecnologia.com.br')
  const [resetMaskedEmail, setResetMaskedEmail] = useState('')
  const [resetChallengeToken, setResetChallengeToken] = useState('')
  const [resetVerifiedToken, setResetVerifiedToken] = useState('')
  const [resetCodeInput, setResetCodeInput] = useState('')
  const [resetNewPassword, setResetNewPassword] = useState('')
  const [resetConfirmPassword, setResetConfirmPassword] = useState('')
  const [resetNewPin, setResetNewPin] = useState('')
  const [resetConfirmPin, setResetConfirmPin] = useState('')
  const [showResetPwd, setShowResetPwd] = useState(false)
  const [resetIsLoading, setResetIsLoading] = useState(false)
  const [resetError, setResetError] = useState<string | null>(null)
  const [resetSuccessMsg, setResetSuccessMsg] = useState<string | null>(null)
  const [resendCooldown, setResendCooldown] = useState(0)

  const resetPwdStrength = evaluatePasswordStrength(resetNewPassword)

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

  useEffect(() => {
    if (resendCooldown <= 0) return
    const t = setInterval(() => {
      setResendCooldown((prev) => (prev > 1 ? prev - 1 : 0))
    }, 1000)
    return () => clearInterval(t)
  }, [resendCooldown])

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
      setError('Digite o PIN de Segurança Master.')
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

  const handleOpenResetModal = () => {
    setResetStep(1)
    setResetEmail(identifier.includes('@') ? identifier.trim() : 'douglas@rottatecnologia.com.br')
    setResetMaskedEmail('')
    setResetChallengeToken('')
    setResetVerifiedToken('')
    setResetCodeInput('')
    setResetNewPassword('')
    setResetConfirmPassword('')
    setResetNewPin('')
    setResetConfirmPin('')
    setResetError(null)
    setResetSuccessMsg(null)
    setShowResetModal(true)
  }

  const handleSendResetCode = async (e?: React.FormEvent) => {
    if (e) e.preventDefault()
    setResetError(null)
    setResetIsLoading(true)

    const res = await requestAdminEmailReset(resetEmail)
    setResetIsLoading(false)

    if (!res.success || !res.challengeToken) {
      setResetError(res.error || 'Não foi possível enviar o código de verificação.')
      return
    }

    setResetMaskedEmail(res.maskedEmail || resetEmail)
    setResetChallengeToken(res.challengeToken)
    setResendCooldown(60)
    setResetStep(2)
  }

  const handleVerifyResetCode = async (e: React.FormEvent) => {
    e.preventDefault()
    setResetError(null)

    if (resetCodeInput.trim().length !== 6) {
      setResetError('Digite o código completo de 6 dígitos enviado para o e-mail.')
      return
    }

    setResetIsLoading(true)
    const res = await verifyAdminEmailResetCode(resetChallengeToken, resetCodeInput)
    setResetIsLoading(false)

    if (!res.success || !res.verifiedToken) {
      setResetError(res.error || 'Código incorreto ou expirado.')
      return
    }

    setResetVerifiedToken(res.verifiedToken)
    setResetStep(3)
  }

  const handleCompleteReset = async (e: React.FormEvent) => {
    e.preventDefault()
    setResetError(null)

    const wantsPassword = resetNewPassword.length > 0 || resetConfirmPassword.length > 0
    const wantsPin = resetNewPin.trim().length > 0 || resetConfirmPin.trim().length > 0

    if (!wantsPassword && !wantsPin) {
      setResetError('Preencha uma nova senha e/ou um novo PIN para atualizar.')
      return
    }

    if (wantsPassword) {
      if (resetNewPassword.length < 8) {
        setResetError('A nova senha Master deve ter no mínimo 8 caracteres.')
        return
      }
      if (resetNewPassword !== resetConfirmPassword) {
        setResetError('A nova senha e a confirmação não coincidem.')
        return
      }
    }

    if (wantsPin) {
      if (!/^\d{4,6}$/.test(resetNewPin.trim())) {
        setResetError('O novo PIN deve conter entre 4 e 6 dígitos numéricos.')
        return
      }
      if (resetNewPin.trim() !== resetConfirmPin.trim()) {
        setResetError('O novo PIN e a confirmação não coincidem.')
        return
      }
    }

    setResetIsLoading(true)
    const res = await completeAdminEmailReset(resetVerifiedToken, {
      newPassword: wantsPassword ? resetNewPassword : undefined,
      newPin: wantsPin ? resetNewPin.trim() : undefined,
    })
    setResetIsLoading(false)

    if (!res.success) {
      setResetError(res.error || 'Não foi possível salvar as novas credenciais.')
      return
    }

    setResetSuccessMsg(res.message || 'Credenciais Master atualizadas com sucesso!')
    setResetStep(4)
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
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs font-semibold text-slate-700">Senha</label>
                <button
                  type="button"
                  onClick={handleOpenResetModal}
                  className="text-xs font-semibold text-[#00A8E8] hover:text-[#3568FD] hover:underline cursor-pointer"
                >
                  Alterar senha / PIN?
                </button>
              </div>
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

      {/* ════════════════════════════════════════════════════════════════
          MODAL DE ALTERAÇÃO / REDEFINIÇÃO DE SENHA E PIN POR E-MAIL
         ════════════════════════════════════════════════════════════════ */}
      {showResetModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-3xl bg-white shadow-2xl border border-slate-200 overflow-hidden animate-fadeIn">
            <div className="bg-[#18154B] px-6 py-5 text-white flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-[#3568FD]/30 border border-white/15 flex items-center justify-center text-[#00B4F0]">
                  <KeyRound size={18} />
                </div>
                <div>
                  <h3 className="text-sm font-extrabold">Redefinir Senha ou PIN Master</h3>
                  <p className="text-[11px] text-indigo-200/80">Verificação segura enviada por e-mail</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowResetModal(false)}
                className="p-1.5 rounded-lg text-indigo-200 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-6 space-y-4">
              {resetError && (
                <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs font-semibold text-rose-700 flex items-start gap-2">
                  <AlertTriangle size={15} className="text-rose-500 shrink-0 mt-0.5" />
                  <span>{resetError}</span>
                </div>
              )}

              {/* PASSO 1: ENVIAR CÓDIGO PARA O E-MAIL MASTER */}
              {resetStep === 1 && (
                <form onSubmit={handleSendResetCode} className="space-y-4">
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Para sua segurança, enviaremos um código numérico de <strong>6 dígitos</strong> diretamente pelo
                    servidor para o e-mail Master autorizado.
                  </p>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">E-mail Master</label>
                    <input
                      type="email"
                      required
                      value={resetEmail}
                      onChange={(e) => setResetEmail(e.target.value)}
                      placeholder="douglas@rottatecnologia.com.br"
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#3568FD] focus:outline-none focus:ring-2 focus:ring-[#3568FD]/20"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={resetIsLoading}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#3568FD] hover:bg-[#2754d8] py-3 text-xs font-bold text-white shadow-sm disabled:opacity-50 cursor-pointer"
                  >
                    {resetIsLoading ? (
                      <>
                        <RefreshCw size={14} className="animate-spin" />
                        Enviando código...
                      </>
                    ) : (
                      <>
                        <Mail size={14} />
                        Enviar Código por E-mail
                      </>
                    )}
                  </button>
                </form>
              )}

              {/* PASSO 2: DIGITAR CÓDIGO DE 6 DÍGITOS */}
              {resetStep === 2 && (
                <form onSubmit={handleVerifyResetCode} className="space-y-4">
                  <div className="rounded-xl bg-blue-50 border border-blue-200 p-3 text-xs text-blue-900">
                    Código enviado para <strong>{resetMaskedEmail}</strong>. Verifique sua caixa de entrada (ou spam) e
                    digite os 6 dígitos abaixo.
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Código de Verificação (6 dígitos)
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      required
                      value={resetCodeInput}
                      onChange={(e) => setResetCodeInput(e.target.value.replace(/\D/g, ''))}
                      placeholder="000000"
                      className="w-full rounded-xl border border-slate-300 px-4 py-3 text-center text-xl font-mono font-bold tracking-[0.4em] text-[#18154B] focus:border-[#3568FD] focus:outline-none focus:ring-2 focus:ring-[#3568FD]/20"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={resetIsLoading}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#3568FD] hover:bg-[#2754d8] py-3 text-xs font-bold text-white shadow-sm disabled:opacity-50 cursor-pointer"
                  >
                    {resetIsLoading ? (
                      <>
                        <RefreshCw size={14} className="animate-spin" />
                        Validando código...
                      </>
                    ) : (
                      <span>Validar Código</span>
                    )}
                  </button>

                  <div className="text-center">
                    <button
                      type="button"
                      disabled={resendCooldown > 0 || resetIsLoading}
                      onClick={() => handleSendResetCode()}
                      className="text-xs font-semibold text-[#00A8E8] hover:underline disabled:text-slate-400 disabled:no-underline cursor-pointer"
                    >
                      {resendCooldown > 0
                        ? `Reenviar código em ${resendCooldown}s`
                        : 'Não recebeu? Reenviar código'}
                    </button>
                  </div>
                </form>
              )}

              {/* PASSO 3: NOVA SENHA E/OU NOVO PIN */}
              {resetStep === 3 && (
                <form onSubmit={handleCompleteReset} className="space-y-4">
                  <p className="text-xs text-slate-600">
                    Código confirmado! Preencha a <strong>nova senha</strong>, o <strong>novo PIN</strong>, ou os dois
                    (o que ficar em branco permanece igual).
                  </p>

                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Nova Senha Master (mín. 8 caracteres)
                      </label>
                      <div className="relative">
                        <input
                          type={showResetPwd ? 'text' : 'password'}
                          value={resetNewPassword}
                          onChange={(e) => setResetNewPassword(e.target.value)}
                          placeholder="Deixe vazio para manter a atual"
                          className="w-full rounded-xl border border-slate-300 px-3.5 pr-10 py-2.5 text-sm text-slate-900 focus:border-[#3568FD] focus:outline-none focus:ring-2 focus:ring-[#3568FD]/20"
                        />
                        <button
                          type="button"
                          onClick={() => setShowResetPwd(!showResetPwd)}
                          className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600 cursor-pointer"
                        >
                          {showResetPwd ? <EyeOff size={15} /> : <Eye size={15} />}
                        </button>
                      </div>
                      {resetNewPassword.length > 0 && (
                        <div className="mt-1.5 flex items-center justify-between text-[11px]">
                          <div className="flex-1 h-1.5 rounded-full bg-slate-100 overflow-hidden mr-2">
                            <div
                              className={`h-full ${resetPwdStrength.color.split(' ')[0]}`}
                              style={{ width: `${Math.max(15, (resetPwdStrength.score / 4) * 100)}%` }}
                            />
                          </div>
                          <span className="font-bold text-slate-600">{resetPwdStrength.label}</span>
                        </div>
                      )}
                    </div>

                    {resetNewPassword.length > 0 && (
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Confirmar Nova Senha
                        </label>
                        <input
                          type={showResetPwd ? 'text' : 'password'}
                          value={resetConfirmPassword}
                          onChange={(e) => setResetConfirmPassword(e.target.value)}
                          placeholder="Repita a nova senha"
                          className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#3568FD] focus:outline-none focus:ring-2 focus:ring-[#3568FD]/20"
                        />
                      </div>
                    )}

                    <div className="pt-2 border-t border-slate-100 grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Novo PIN (4-6 dígitos)
                        </label>
                        <input
                          type="password"
                          maxLength={6}
                          value={resetNewPin}
                          onChange={(e) => setResetNewPin(e.target.value.replace(/\D/g, ''))}
                          placeholder="Opcional"
                          className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm font-mono tracking-[0.2em] placeholder:tracking-normal placeholder:font-sans focus:border-[#3568FD] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Confirmar PIN
                        </label>
                        <input
                          type="password"
                          maxLength={6}
                          value={resetConfirmPin}
                          onChange={(e) => setResetConfirmPin(e.target.value.replace(/\D/g, ''))}
                          placeholder="Repita o PIN"
                          className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm font-mono tracking-[0.2em] placeholder:tracking-normal placeholder:font-sans focus:border-[#3568FD] focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={resetIsLoading}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#3568FD] hover:bg-[#2754d8] py-3 text-xs font-bold text-white shadow-sm disabled:opacity-50 cursor-pointer"
                  >
                    {resetIsLoading ? (
                      <>
                        <RefreshCw size={14} className="animate-spin" />
                        Salvando com scrypt...
                      </>
                    ) : (
                      <span>Salvar Novas Credenciais</span>
                    )}
                  </button>
                </form>
              )}

              {/* PASSO 4: SUCESSO */}
              {resetStep === 4 && (
                <div className="text-center py-3 space-y-4">
                  <div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center mx-auto">
                    <CheckCircle2 size={24} />
                  </div>
                  <div>
                    <h4 className="text-base font-extrabold text-[#18154B]">Credenciais Atualizadas!</h4>
                    <p className="text-xs text-slate-600 mt-1">{resetSuccessMsg}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setShowResetModal(false)
                      setIdentifier(resetEmail)
                      setPassword('')
                      setAdminPin('')
                    }}
                    className="w-full rounded-xl bg-[#18154B] hover:bg-[#241e6b] py-3 text-xs font-bold text-white cursor-pointer"
                  >
                    Voltar para o Login
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
