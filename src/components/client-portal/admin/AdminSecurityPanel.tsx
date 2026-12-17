import { useState, useEffect } from 'react'
import {
  ShieldCheck,
  Lock,
  KeyRound,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Check,
} from 'lucide-react'
import {
  evaluatePasswordStrength,
  getAdminSecurityStatus,
  changeAdminCredentials,
} from '../../../utils/cryptoAuth'
import { getPortalSession, savePortalSession } from '../../../data/mockClientData'

interface AdminSecurityPanelProps {
  onShowToast: (msg: string) => void
}

export function AdminSecurityPanel({ onShowToast }: AdminSecurityPanelProps) {
  const [statusLoading, setStatusLoading] = useState(true)
  const [adminEmail, setAdminEmail] = useState('douglas@rottatecnologia.com.br')
  const [credSource, setCredSource] = useState<'database' | 'env'>('env')
  const [lastUpdatedAt, setLastUpdatedAt] = useState<string | null>(null)

  const [currentPassword, setCurrentPassword] = useState('')
  const [currentPin, setCurrentPin] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [newPin, setNewPin] = useState('')
  const [confirmPin, setConfirmPin] = useState('')

  const [showCurrentPwd, setShowCurrentPwd] = useState(false)
  const [showNewPwd, setShowNewPwd] = useState(false)

  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)

  const pwdStrength = evaluatePasswordStrength(newPassword)

  const loadStatus = async () => {
    const session = getPortalSession()
    if (!session?.token) {
      setStatusLoading(false)
      return
    }
    setStatusLoading(true)
    const res = await getAdminSecurityStatus(session.token)
    if (res.success) {
      if (res.email) setAdminEmail(res.email)
      if (res.source) setCredSource(res.source)
      setLastUpdatedAt(res.updatedAt || null)
    }
    setStatusLoading(false)
  }

  useEffect(() => {
    loadStatus()
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setSuccessMsg(null)

    const session = getPortalSession()
    if (!session?.token) {
      setError('Sessão de Diretoria não encontrada. Faça login novamente.')
      return
    }

    if (!currentPassword.trim() || currentPin.trim().length < 4) {
      setError('Informe sua senha atual e seu PIN atual para confirmar a alteração.')
      return
    }

    const wantsPasswordChange = newPassword.length > 0 || confirmPassword.length > 0
    const wantsPinChange = newPin.trim().length > 0 || confirmPin.trim().length > 0

    if (!wantsPasswordChange && !wantsPinChange) {
      setError('Preencha uma nova senha e/ou um novo PIN para atualizar.')
      return
    }

    if (wantsPasswordChange) {
      if (newPassword.length < 8) {
        setError('A nova senha Master deve ter no mínimo 8 caracteres.')
        return
      }
      if (newPassword !== confirmPassword) {
        setError('A nova senha e a confirmação não coincidem.')
        return
      }
    }

    if (wantsPinChange) {
      if (!/^\d{4,6}$/.test(newPin.trim())) {
        setError('O novo PIN deve conter entre 4 e 6 dígitos numéricos.')
        return
      }
      if (newPin.trim() !== confirmPin.trim()) {
        setError('O novo PIN e a confirmação não coincidem.')
        return
      }
    }

    setIsSaving(true)
    const result = await changeAdminCredentials(session.token, {
      currentPassword,
      currentPin: currentPin.trim(),
      newPassword: wantsPasswordChange ? newPassword : undefined,
      newPin: wantsPinChange ? newPin.trim() : undefined,
    })
    setIsSaving(false)

    if (!result.success) {
      setError(result.error || 'Falha ao atualizar credenciais.')
      return
    }

    // Atualiza o token JWT na sessão atual sem desconectar o diretor
    if (result.token) {
      savePortalSession({
        ...session,
        token: result.token,
      })
    }

    setCredSource('database')
    setLastUpdatedAt(result.updatedAt || new Date().toISOString())
    setCurrentPassword('')
    setCurrentPin('')
    setNewPassword('')
    setConfirmPassword('')
    setNewPin('')
    setConfirmPin('')

    const msg = result.message || 'Credenciais Master atualizadas com sucesso!'
    setSuccessMsg(msg)
    onShowToast(msg)
  }

  const formattedUpdatedAt = lastUpdatedAt
    ? new Date(lastUpdatedAt).toLocaleString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : null

  return (
    <div className="space-y-5">
      {/* Cabeçalho & Status Criptográfico */}
      <div className="rounded-3xl bg-white p-6 border border-slate-200/80 shadow-card">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-100">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#18154B] to-[#3568FD] text-white flex items-center justify-center shrink-0 shadow-sm">
              <ShieldCheck size={20} />
            </div>
            <div>
              <h3 className="text-base font-black text-[#160D33]">Segurança & Credenciais Master</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Altere sua senha de diretoria e/ou PIN 2FA a qualquer momento. A proteção usa criptografia{' '}
                <span className="font-semibold text-slate-700">scrypt</span> no servidor e vale imediatamente.
              </p>
            </div>
          </div>

          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-bold self-start sm:self-center shrink-0">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            Protegido no Servidor (JWT + scrypt)
          </div>
        </div>

        {/* Cards de Status Atual */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mt-5 text-xs">
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/70">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Conta Master</span>
            <p className="font-extrabold text-[#160D33] mt-1 truncate">{adminEmail}</p>
          </div>
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/70">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Origem da Senha Ativa</span>
            <p className="font-extrabold text-[#160D33] mt-1">
              {statusLoading
                ? 'Verificando...'
                : credSource === 'database'
                  ? 'Personalizada (Banco Trancado)'
                  : 'Inicial (Variáveis do Servidor)'}
            </p>
          </div>
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/70">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Última Alteração</span>
            <p className="font-extrabold text-[#160D33] mt-1">
              {statusLoading ? 'Verificando...' : formattedUpdatedAt || 'Ainda não alterada pelo painel'}
            </p>
          </div>
        </div>
      </div>

      {/* Formulário de Troca de Senha / PIN */}
      <form
        onSubmit={handleSubmit}
        className="rounded-3xl bg-white p-6 border border-slate-200/80 shadow-card space-y-6"
      >
        <div>
          <h4 className="text-sm font-black text-[#160D33]">Alterar Senha Master ou PIN 2FA</h4>
          <p className="text-xs text-slate-500 mt-0.5">
            Você pode alterar apenas a senha, apenas o PIN, ou os dois juntos. Nenhum dado é gravado em texto puro.
          </p>
        </div>

        {error && (
          <div className="rounded-2xl bg-rose-50 border border-rose-200 p-3.5 text-xs font-semibold text-rose-700 flex items-start gap-2.5">
            <AlertTriangle size={16} className="text-rose-500 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {successMsg && (
          <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-3.5 text-xs font-semibold text-emerald-700 flex items-start gap-2.5">
            <CheckCircle2 size={16} className="text-emerald-600 shrink-0 mt-0.5" />
            <span>{successMsg}</span>
          </div>
        )}

        {/* Passo 1: Confirmação Atual */}
        <div className="p-4 rounded-2xl bg-slate-50/90 border border-slate-200/80 space-y-3.5">
          <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#18154B] flex items-center gap-2">
            <Lock size={13} className="text-[#3568FD]" />
            1. Confirme suas credenciais atuais
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Senha Atual *</label>
              <div className="relative">
                <input
                  type={showCurrentPwd ? 'text' : 'password'}
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Digite sua senha atual"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 pr-10 py-2.5 text-sm text-slate-900 focus:border-[#3568FD] focus:outline-none focus:ring-2 focus:ring-[#3568FD]/20"
                />
                <button
                  type="button"
                  onClick={() => setShowCurrentPwd(!showCurrentPwd)}
                  className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  {showCurrentPwd ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">PIN Atual *</label>
              <input
                type="password"
                required
                maxLength={6}
                value={currentPin}
                onChange={(e) => setCurrentPin(e.target.value.replace(/\D/g, ''))}
                placeholder="••••"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 font-mono tracking-[0.3em] focus:border-[#3568FD] focus:outline-none focus:ring-2 focus:ring-[#3568FD]/20"
              />
            </div>
          </div>
        </div>

        {/* Passo 2: Nova Senha (Opcional) */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="p-4 rounded-2xl border border-slate-200/80 space-y-3.5">
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#18154B] flex items-center gap-2">
              <KeyRound size={13} className="text-[#3568FD]" />
              2. Nova Senha Master (opcional)
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Nova Senha (mín. 8 caracteres)</label>
              <div className="relative">
                <input
                  type={showNewPwd ? 'text' : 'password'}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Deixe em branco para manter a atual"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 pr-10 py-2.5 text-sm text-slate-900 focus:border-[#3568FD] focus:outline-none focus:ring-2 focus:ring-[#3568FD]/20"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPwd(!showNewPwd)}
                  className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  {showNewPwd ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>

            {newPassword.length > 0 && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-500">Força da senha:</span>
                  <span className="font-bold text-slate-700">{pwdStrength.label}</span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className={`h-full transition-all ${pwdStrength.color.split(' ')[0]}`}
                    style={{ width: `${Math.max(15, (pwdStrength.score / 4) * 100)}%` }}
                  />
                </div>
                <div className="flex flex-wrap gap-x-3 gap-y-1 text-[10px] text-slate-500 pt-0.5">
                  <span className={pwdStrength.hasMinLength ? 'text-emerald-600 font-semibold' : ''}>
                    • 8+ caracteres
                  </span>
                  <span className={pwdStrength.hasUpperLower ? 'text-emerald-600 font-semibold' : ''}>
                    • Maiúscula/Minúscula
                  </span>
                  <span className={pwdStrength.hasNumber ? 'text-emerald-600 font-semibold' : ''}>• Número</span>
                  <span className={pwdStrength.hasSpecialChar ? 'text-emerald-600 font-semibold' : ''}>
                    • Símbolo (!@#$)
                  </span>
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Confirmar Nova Senha</label>
              <input
                type={showNewPwd ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Repita a nova senha"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#3568FD] focus:outline-none focus:ring-2 focus:ring-[#3568FD]/20"
              />
            </div>
          </div>

          {/* Passo 3: Novo PIN 2FA (Opcional) */}
          <div className="p-4 rounded-2xl border border-slate-200/80 space-y-3.5">
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#18154B] flex items-center gap-2">
              <ShieldCheck size={13} className="text-[#3568FD]" />
              3. Novo PIN de Segurança 2FA (opcional)
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Novo PIN (4 a 6 dígitos numéricos)
              </label>
              <input
                type="password"
                maxLength={6}
                value={newPin}
                onChange={(e) => setNewPin(e.target.value.replace(/\D/g, ''))}
                placeholder="Deixe em branco para manter o atual"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 font-mono tracking-[0.25em] placeholder:tracking-normal placeholder:font-sans focus:border-[#3568FD] focus:outline-none focus:ring-2 focus:ring-[#3568FD]/20"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Confirmar Novo PIN</label>
              <input
                type="password"
                maxLength={6}
                value={confirmPin}
                onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, ''))}
                placeholder="Repita o novo PIN"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 font-mono tracking-[0.25em] placeholder:tracking-normal placeholder:font-sans focus:border-[#3568FD] focus:outline-none focus:ring-2 focus:ring-[#3568FD]/20"
              />
            </div>

            <div className="rounded-xl bg-indigo-50/70 border border-indigo-100 p-3 text-[11px] text-slate-600 leading-relaxed">
              <strong className="text-[#18154B]">Dica de segurança:</strong> evite sequências óbvias como{' '}
              <code>1234</code> ou datas de nascimento. O PIN é sempre salvo com hash <code>scrypt</code> no servidor.
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-100">
          <p className="text-[11px] text-slate-500">
            Após salvar, a nova senha/PIN passa a valer imediatamente no próximo login em <code>/#/diretoria</code>.
          </p>
          <button
            type="submit"
            disabled={isSaving}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#18154B] to-[#3568FD] hover:opacity-95 text-white px-5 py-2.5 text-xs font-bold shadow-sm transition-all disabled:opacity-50 cursor-pointer shrink-0"
          >
            {isSaving ? (
              <>
                <RefreshCw size={14} className="animate-spin" />
                Salvando com scrypt...
              </>
            ) : (
              <>
                <Check size={14} />
                Salvar Novas Credenciais
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  )
}
