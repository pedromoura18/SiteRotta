import { useState, useEffect } from 'react'
import {
  Lock,
  ShieldCheck,
  Building,
  KeyRound,
  ArrowRight,
  CheckCircle2,
  Sparkles,
  ArrowLeft,
  Eye,
  EyeOff,
  AlertTriangle,
  RefreshCw,
  User,
  Phone,
  Mail,
  Check,
  X,
  MessageSquare,
} from 'lucide-react'
import {
  getAllClientCompanies,
  DEFAULT_CLIENT_COMPANY,
  registerNewCompanyAndSetup,
} from '../../data/mockClientData'
import type { ClientCompany } from '../../types/clientPortal'
import { BrandMark } from '../BrandMark'
import { CityAutocompleteInput } from '../CityAutocompleteInput'
import { formatCompanyName, formatProperName } from '../../utils/textFormatters'
import {
  authenticateWithSecurity,
  verifyAdminPinChallenge,
  evaluatePasswordStrength,
  checkBruteForceLockout,
  saveNewRegisteredUser,
  requestPasswordReset,
  verifyPasswordResetCode,
  completePasswordReset,
  requestAdminEmailReset,
  verifyAdminEmailResetCode,
  completeAdminEmailReset,
  checkFirstAccessEligibility,
  requestFirstAccessCode,
  verifyFirstAccessCode,
  completeFirstAccessSetup,
  syncCloudCompaniesForAuth,
} from '../../utils/cryptoAuth'

interface ClientLoginProps {
  onLoginClient?: (company: ClientCompany, token?: string) => void
  onLogin?: (company: ClientCompany, token?: string) => void
  onLoginAdmin?: (token?: string) => void
  onBackToSite: () => void
}

export function ClientLogin({
  onLoginClient,
  onLogin,
  onLoginAdmin,
  onBackToSite,
}: ClientLoginProps) {
  // Alternância entre Login e Registro
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login')

  // Campos de Login
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)

  // Campos de Registro de Empresa
  const [regCompanyName, setRegCompanyName] = useState('')
  const [regTradeName, setRegTradeName] = useState('')
  const [regCnpjCpf, setRegCnpjCpf] = useState('')
  const [regContactPerson, setRegContactPerson] = useState('')
  const [regEmail, setRegEmail] = useState('')
  const [regPhone, setRegPhone] = useState('')
  const [regCity, setRegCity] = useState('')
  const [regState, setRegState] = useState('PR')
  const [regAddress, setRegAddress] = useState('')
  const [regPassword, setRegPassword] = useState('')
  const [regConfirmPassword, setRegConfirmPassword] = useState('')
  const [regShowPassword, setRegShowPassword] = useState(false)

  // Estados de segurança e carregamento
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)
  const [lockoutRemaining, setLockoutRemaining] = useState<number>(0)

  // Modal de Verificação em 2 Etapas (PIN Master — abre automaticamente para o e-mail do Douglas)
  const [showAdminPinModal, setShowAdminPinModal] = useState(false)
  const [adminPinChallengeToken, setAdminPinChallengeToken] = useState('')
  const [adminPinName, setAdminPinName] = useState('Douglas Rotta')
  const [adminPinInput, setAdminPinInput] = useState('')
  const [adminPinError, setAdminPinError] = useState<string | null>(null)
  const [adminPinLoading, setAdminPinLoading] = useState(false)

  // Modal de Recuperação de Senha Segura (100% Server-Side — suporta Cliente e Master Admin)
  const [showForgotModal, setShowForgotModal] = useState(false)
  const [resetIsAdminMode, setResetIsAdminMode] = useState(false)
  const [resetStep, setResetStep] = useState<1 | 2 | 3 | 4>(1)
  const [resetEmail, setResetEmail] = useState('')
  const [resetMaskedEmail, setResetMaskedEmail] = useState('')
  const [resetChallengeToken, setResetChallengeToken] = useState('')
  const [resetVerifiedToken, setResetVerifiedToken] = useState('')
  const [resetCodeInput, setResetCodeInput] = useState('')
  const [resetNewPassword, setResetNewPassword] = useState('')
  const [resetConfirmPassword, setResetConfirmPassword] = useState('')
  const [resetNewPin, setResetNewPin] = useState('')
  const [resetConfirmPin, setResetConfirmPin] = useState('')
  const [resetShowPassword, setResetShowPassword] = useState(false)
  const [resetError, setResetError] = useState<string | null>(null)
  const [resetIsLoading, setResetIsLoading] = useState(false)
  const [resendCooldown, setResendCooldown] = useState<number>(0)

  // Estados do Modal de Primeiro Acesso (Ativação de Conta por CNPJ/CPF — 100% Server-Side)
  const [showFirstAccessModal, setShowFirstAccessModal] = useState(false)
  const [faStep, setFaStep] = useState<1 | 2 | 3 | 4>(1)
  const [faDocumentInput, setFaDocumentInput] = useState('')
  const [faCustomEmailInput, setFaCustomEmailInput] = useState('')
  const [faFoundCompany, setFaFoundCompany] = useState<ClientCompany | null>(null)
  const [faMaskedEmail, setFaMaskedEmail] = useState('')
  const [faChallengeToken, setFaChallengeToken] = useState('')
  const [faVerifiedToken, setFaVerifiedToken] = useState('')
  const [faCodeInput, setFaCodeInput] = useState('')
  const [faPassword, setFaPassword] = useState('')
  const [faConfirmPassword, setFaConfirmPassword] = useState('')
  const [faShowPassword, setFaShowPassword] = useState(false)
  const [faError, setFaError] = useState<string | null>(null)
  const [faIsLoading, setFaIsLoading] = useState(false)
  const [faCooldown, setFaCooldown] = useState<number>(0)

  // Sincroniza empresas e credenciais do Supabase ao abrir a tela de Login
  useEffect(() => {
    syncCloudCompaniesForAuth().catch(() => {})
  }, [])

  // Temporizador para reenvio de código de primeiro acesso
  useEffect(() => {
    if (faCooldown <= 0) return
    const timer = setInterval(() => {
      setFaCooldown((prev) => (prev > 0 ? prev - 1 : 0))
    }, 1000)
    return () => clearInterval(timer)
  }, [faCooldown])

  // Temporizador para reenvio de código (cooldown de 60 segundos)
  useEffect(() => {
    if (resendCooldown <= 0) return
    const timer = setInterval(() => {
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0))
    }, 1000)
    return () => clearInterval(timer)
  }, [resendCooldown])

  // Avaliação de força de senha
  const currentPasswordForStrength = authMode === 'login' ? password : regPassword
  const passwordStrength = evaluatePasswordStrength(currentPasswordForStrength)

  // Formatação automática de CNPJ / CPF
  const handleCnpjCpfChange = (val: string) => {
    const raw = val.replace(/\D/g, '')
    if (raw.length <= 11) {
      // CPF: 000.000.000-00
      const formatted = raw
        .replace(/(\d{3})(\d)/, '$1.$2')
        .replace(/(\d{3})(\d)/, '$1.$2')
        .replace(/(\d{3})(\d{1,2})$/, '$1-$2')
      setRegCnpjCpf(formatted)
    } else {
      // CNPJ: 00.000.000/0000-00
      const formatted = raw
        .slice(0, 14)
        .replace(/(\d{2})(\d)/, '$1.$2')
        .replace(/(\d{3})(\d)/, '$1.$2')
        .replace(/(\d{3})(\d)/, '$1/$2')
        .replace(/(\d{4})(\d{1,2})$/, '$1-$2')
      setRegCnpjCpf(formatted)
    }
  }

  // Formatação automática de telefone com DDD
  const handlePhoneChange = (val: string) => {
    const raw = val.replace(/\D/g, '').slice(0, 11)
    if (raw.length <= 10) {
      setRegPhone(raw.replace(/(\d{2})(\d{4})(\d{0,4})/, '($1) $2-$3').replace(/-$/, ''))
    } else {
      setRegPhone(raw.replace(/(\d{2})(\d{5})(\d{0,4})/, '($1) $2-$3').replace(/-$/, ''))
    }
  }

  // Verifica bloqueio anti-brute force a cada 1 segundo se estiver bloqueado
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

  const handleClientLogin = onLoginClient || onLogin || (() => {})

  // Submissão de Login
  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setSuccessMessage(null)

    if (lockoutRemaining > 0) {
      setError(`Acesso temporariamente bloqueado. Aguarde ${lockoutRemaining} segundos para tentar novamente.`)
      return
    }

    if (!identifier.trim()) {
      setError('Por favor, informe seu CNPJ ou E-mail cadastrado.')
      return
    }

    if (!password.trim()) {
      setError('Por favor, digite sua senha de acesso.')
      return
    }

    setIsLoading(true)

    try {
      const authResult = await authenticateWithSecurity(
        identifier,
        password,
        undefined,
        'auto'
      )

      if (authResult.requiresPin && authResult.pinChallengeToken) {
        setAdminPinChallengeToken(authResult.pinChallengeToken)
        setAdminPinName(authResult.adminName || 'Douglas Rotta')
        setAdminPinInput('')
        setAdminPinError(null)
        setShowAdminPinModal(true)
        setIsLoading(false)
        return
      }

      if (!authResult.success) {
        if (authResult.needsFirstAccess) {
          setError(authResult.error || 'Primeiro acesso pendente. Clique em "Ativar com CNPJ/CPF".')
        } else {
          setError(authResult.error || 'Credenciais inválidas.')
        }
        const status = checkBruteForceLockout()
        if (status.isLocked) {
          setLockoutRemaining(status.remainingSeconds)
        }
        setIsLoading(false)
        return
      }

      // Se for Administrador Master (Douglas Rotta)
      if (authResult.role === 'admin' || authResult.user?.role === 'admin') {
        setSuccessMessage('Acesso Master de Administrador reconhecido! Abrindo Painel Gerencial...')
        setTimeout(() => {
          if (onLoginAdmin) {
            onLoginAdmin(authResult.token)
          }
        }, 500)
        return
      }

      const allCompanies = getAllClientCompanies()
      const foundCompany =
        authResult.company ||
        allCompanies.find((c) => c.id === authResult.user?.companyId) ||
        DEFAULT_CLIENT_COMPANY
      handleClientLogin(foundCompany, authResult.token)
    } catch (err) {
      console.error('Erro de autenticação:', err)
      setError('Ocorreu um erro no servidor de autenticação. Tente novamente.')
    } finally {
      setIsLoading(false)
    }
  }

  // Submissão da 2ª etapa: Confirmação de PIN Master
  const handleAdminPinSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setAdminPinError(null)

    if (adminPinInput.trim().length < 4) {
      setAdminPinError('Digite o PIN de Segurança Master (4 a 6 dígitos).')
      return
    }

    setAdminPinLoading(true)
    try {
      const res = await verifyAdminPinChallenge(adminPinChallengeToken, adminPinInput)
      if (!res.success || !res.token) {
        setAdminPinError(res.error || 'PIN incorreto.')
        const status = checkBruteForceLockout()
        if (status.isLocked) {
          setLockoutRemaining(status.remainingSeconds)
        }
        setAdminPinLoading(false)
        return
      }

      setShowAdminPinModal(false)
      setSuccessMessage(`Acesso Master confirmado, ${adminPinName}! Abrindo Painel Gerencial...`)
      setTimeout(() => {
        if (onLoginAdmin) {
          onLoginAdmin(res.token)
        }
      }, 350)
    } catch {
      setAdminPinError('Erro de conexão ao validar o PIN.')
    } finally {
      setAdminPinLoading(false)
    }
  }

  // Submissão de Registro de Nova Empresa
  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setSuccessMessage(null)

    if (!regCompanyName.trim()) {
      setError('Por favor, informe a Razão Social ou Nome da sua empresa.')
      return
    }

    if (!regCnpjCpf.trim()) {
      setError('Por favor, informe o CNPJ ou CPF da sua empresa.')
      return
    }

    if (!regContactPerson.trim()) {
      setError('Por favor, informe o nome do responsável pelo contato.')
      return
    }

    if (!regEmail.trim() || !regEmail.includes('@')) {
      setError('Por favor, informe um e-mail corporativo válido.')
      return
    }

    if (!regPhone.trim()) {
      setError('Por favor, informe o telefone ou WhatsApp com DDD.')
      return
    }

    if (!regPassword || regPassword.length < 6) {
      setError('A senha deve ter no mínimo 6 caracteres.')
      return
    }

    if (regPassword !== regConfirmPassword) {
      setError('As senhas digitadas não coincidem.')
      return
    }

    setIsLoading(true)

    try {
      const formattedName = formatCompanyName(regCompanyName)
      const formattedTradeName = formatCompanyName(regTradeName || regCompanyName)
      const formattedContact = formatProperName(regContactPerson)
      const formattedCity = formatProperName(regCity || 'Francisco Beltrão')
      const formattedAddress = formatProperName(regAddress)
      const formattedState = (regState || 'PR').trim().toUpperCase().slice(0, 2)

      // 1. Cria a nova empresa com nomes devidamente capitalizados
      const setupResult = registerNewCompanyAndSetup({
        name: formattedName,
        tradeName: formattedTradeName,
        cnpj: regCnpjCpf.trim(),
        contactPerson: formattedContact,
        email: regEmail.trim().toLowerCase(),
        phone: regPhone.trim(),
        city: formattedCity,
        state: formattedState,
        address: formattedAddress,
      })

      // 2. Salva o usuário e a nova empresa no servidor com hash scrypt e recebe JWT assinado
      const cleanRegDoc = regCnpjCpf.replace(/\D/g, '')
      const { token } = await saveNewRegisteredUser({
        identifier: regEmail.trim().toLowerCase(),
        secondaryIdentifier: cleanRegDoc.length >= 11 ? cleanRegDoc : undefined,
        name: formattedContact,
        companyId: setupResult.company.id,
        rawPassword: regPassword,
        email: regEmail.trim().toLowerCase(),
        company: setupResult.company,
      })

      setSuccessMessage('Empresa cadastrada com sucesso! Inicializando portal...')

      // 3. Loga o cliente automaticamente com o token JWT do servidor
      setTimeout(() => {
        handleClientLogin(setupResult.company, token)
      }, 700)
    } catch (err) {
      console.error('Erro no cadastro:', err)
      setError('Não foi possível concluir o cadastro da empresa. Tente novamente.')
      setIsLoading(false)
    }
  }

  // Preenchimento rápido para demonstração de clientes
  const resetPasswordStrength = evaluatePasswordStrength(resetNewPassword)

  // Handlers do Modal de Recuperação de Senha (Cliente e Master Admin)
  const handleOpenForgotModal = (prefillEmail?: string) => {
    setResetStep(1)
    const initialEmail =
      typeof prefillEmail === 'string'
        ? prefillEmail
        : identifier.includes('@')
          ? identifier.trim()
          : ''
    setResetEmail(initialEmail)
    setResetIsAdminMode(initialEmail.toLowerCase() === 'douglas@rottatecnologia.com.br')
    setResetError(null)
    setResetCodeInput('')
    setResetNewPassword('')
    setResetConfirmPassword('')
    setResetNewPin('')
    setResetConfirmPin('')
    setShowForgotModal(true)
  }

  const handleRequestResetCode = async (e?: React.FormEvent) => {
    if (e) e.preventDefault()
    setResetError(null)
    setResetIsLoading(true)

    const clean = resetEmail.trim().toLowerCase()
    const isAdminMail = clean === 'douglas@rottatecnologia.com.br'
    setResetIsAdminMode(isAdminMail)

    const res = isAdminMail
      ? await requestAdminEmailReset(clean)
      : await requestPasswordReset(clean)
    setResetIsLoading(false)

    if (!res.success || !res.challengeToken) {
      setResetError(res.error || 'Erro ao enviar código de recuperação.')
      return
    }

    setResetChallengeToken(res.challengeToken)
    setResetMaskedEmail(res.maskedEmail || resetEmail)
    setResendCooldown(60)
    setResetStep(2)
  }

  const handleVerifyResetCode = async (e: React.FormEvent) => {
    e.preventDefault()
    setResetError(null)

    if (resetCodeInput.trim().length !== 6) {
      setResetError('O código de segurança deve ter exatamente 6 dígitos.')
      return
    }

    setResetIsLoading(true)
    const res = resetIsAdminMode
      ? await verifyAdminEmailResetCode(resetChallengeToken, resetCodeInput)
      : await verifyPasswordResetCode(resetChallengeToken, resetCodeInput)
    setResetIsLoading(false)

    if (!res.success || !res.verifiedToken) {
      setResetError(res.error || 'Código incorreto.')
      return
    }

    setResetVerifiedToken(res.verifiedToken)
    setResetStep(3)
  }

  const handleCompleteReset = async (e: React.FormEvent) => {
    e.preventDefault()
    setResetError(null)

    if (resetIsAdminMode) {
      const wantsPwd = resetNewPassword.length > 0 || resetConfirmPassword.length > 0
      const wantsPin = resetNewPin.trim().length > 0 || resetConfirmPin.trim().length > 0

      if (!wantsPwd && !wantsPin) {
        setResetError('Preencha uma nova senha e/ou um novo PIN para atualizar.')
        return
      }
      if (wantsPwd) {
        if (resetNewPassword.length < 8) {
          setResetError('A nova senha Master deve ter no mínimo 8 caracteres.')
          return
        }
        if (resetNewPassword !== resetConfirmPassword) {
          setResetError('As senhas digitadas não coincidem.')
          return
        }
      }
      if (wantsPin) {
        if (!/^\d{4,6}$/.test(resetNewPin.trim())) {
          setResetError('O novo PIN deve conter entre 4 e 6 dígitos numéricos.')
          return
        }
        if (resetNewPin.trim() !== resetConfirmPin.trim()) {
          setResetError('Os PINs digitados não coincidem.')
          return
        }
      }

      setResetIsLoading(true)
      const res = await completeAdminEmailReset(resetVerifiedToken, {
        newPassword: wantsPwd ? resetNewPassword : undefined,
        newPin: wantsPin ? resetNewPin.trim() : undefined,
      })
      setResetIsLoading(false)

      if (!res.success) {
        setResetError(res.error || 'Falha ao atualizar credenciais Master.')
        return
      }

      setResetStep(4)
      setIdentifier(resetEmail)
      if (wantsPwd) setPassword(resetNewPassword)
      return
    }

    if (resetNewPassword.length < 6) {
      setResetError('A nova senha deve ter no mínimo 6 caracteres.')
      return
    }

    if (resetNewPassword !== resetConfirmPassword) {
      setResetError('As senhas digitadas não coincidem.')
      return
    }

    setResetIsLoading(true)
    const res = await completePasswordReset(resetVerifiedToken, resetNewPassword)
    setResetIsLoading(false)

    if (!res.success) {
      setResetError(res.error || 'Falha ao redefinir a senha.')
      return
    }

    setResetStep(4)
    setIdentifier(resetEmail)
    setPassword(resetNewPassword)
  }

  const faPasswordStrength = evaluatePasswordStrength(faPassword)

  // Handlers do Modal de Primeiro Acesso (Ativação por CNPJ/CPF — 100% Server-Side)
  const handleOpenFirstAccessModal = () => {
    setFaStep(1)
    setFaDocumentInput(identifier || '')
    setFaCustomEmailInput('')
    setFaFoundCompany(null)
    setFaMaskedEmail('')
    setFaChallengeToken('')
    setFaVerifiedToken('')
    setFaCodeInput('')
    setFaPassword('')
    setFaConfirmPassword('')
    setFaError(null)
    setShowFirstAccessModal(true)
  }

  const handleFaCheckDocument = async (e: React.FormEvent) => {
    e.preventDefault()
    setFaError(null)
    setFaIsLoading(true)

    let check = await checkFirstAccessEligibility(faDocumentInput)
    if (!check.success) {
      await syncCloudCompaniesForAuth()
      check = await checkFirstAccessEligibility(faDocumentInput)
    }

    if (!check.success || !check.company) {
      setFaIsLoading(false)
      setFaError(check.error || 'Contrato ou CNPJ/CPF não encontrado.')
      return
    }

    const companyEmail = (check.company.email || '').trim()
    const customEmail = faCustomEmailInput.trim()
    const targetEmail = companyEmail.includes('@') ? companyEmail : customEmail

    if (!targetEmail || !targetEmail.includes('@')) {
      setFaIsLoading(false)
      setFaError(
        `Contrato localizado (${check.company.name})! Informe abaixo um e-mail corporativo para receber o código de ativação.`
      )
      return
    }

    setFaFoundCompany({ ...check.company, email: targetEmail })

    // Dispara código de 6 dígitos diretamente pelo servidor (nunca exposto ao navegador)
    const codeReq = await requestFirstAccessCode(check.company.id, targetEmail)
    setFaIsLoading(false)

    if (!codeReq.success || !codeReq.challengeToken) {
      setFaError(codeReq.error || 'Erro ao enviar código de segurança por e-mail.')
      return
    }

    setFaMaskedEmail(codeReq.maskedEmail || targetEmail)
    setFaChallengeToken(codeReq.challengeToken)
    setFaCooldown(60)
    setFaStep(2)
  }

  const handleFaResendCode = async () => {
    if (faCooldown > 0 || !faFoundCompany) return
    setFaIsLoading(true)
    setFaError(null)

    const codeReq = await requestFirstAccessCode(faFoundCompany.id, faFoundCompany.email)
    setFaIsLoading(false)

    if (!codeReq.success || !codeReq.challengeToken) {
      setFaError(codeReq.error || 'Erro ao reenviar código.')
      return
    }

    setFaChallengeToken(codeReq.challengeToken)
    setFaCooldown(60)
  }

  const handleFaVerifyCode = async (e: React.FormEvent) => {
    e.preventDefault()
    setFaError(null)

    if (!faCodeInput.trim() || faCodeInput.trim().length !== 6) {
      setFaError('Por favor, informe o código de 6 dígitos.')
      return
    }

    setFaIsLoading(true)
    const res = await verifyFirstAccessCode(faChallengeToken, faCodeInput.trim())
    setFaIsLoading(false)

    if (!res.success || !res.verifiedToken) {
      setFaError(res.error || 'Código incorreto.')
      return
    }

    setFaVerifiedToken(res.verifiedToken)
    setFaStep(3)
  }

  const handleFaComplete = async (e: React.FormEvent) => {
    e.preventDefault()
    setFaError(null)

    if (faPassword.length < 6) {
      setFaError('A senha deve ter no mínimo 6 caracteres.')
      return
    }

    if (faPassword !== faConfirmPassword) {
      setFaError('As senhas digitadas não coincidem.')
      return
    }

    setFaIsLoading(true)
    const res = await completeFirstAccessSetup(faVerifiedToken, faPassword)
    setFaIsLoading(false)

    if (!res.success || !res.company) {
      setFaError(res.error || 'Falha ao ativar a conta.')
      return
    }

    setFaStep(4)
    setTimeout(() => {
      setShowFirstAccessModal(false)
      handleClientLogin(res.company!, res.sessionToken)
    }, 1500)
  }

  return (
    <div className="min-h-[100dvh] grid lg:grid-cols-2 bg-white text-slate-800 selection:bg-[#3568FD] selection:text-white">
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
        {/* Esferas sutis de profundidade nos cantos */}
        <div className="pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full bg-[#1F4B8E]/35" />
        <div className="pointer-events-none absolute -bottom-28 -left-24 w-80 h-80 rounded-full bg-[#243B8A]/30" />

        {/* Topo: Marca Rotta */}
        <div className="relative z-10 flex items-center gap-3">
          <BrandMark className="h-8 w-8" variant="symbol" theme="white" />
          <span className="text-lg font-extrabold tracking-tight text-white">
            Rotta tecnologia<span className="text-[#00B4F0]">.</span>
          </span>
        </div>

        {/* Centro: Headline de alto impacto */}
        <div className="relative z-10 max-w-md space-y-5 my-auto py-10">
          <div className="font-mono text-[11px] font-bold tracking-[0.2em] uppercase text-[#00B4F0]">
            /ÁREA DO CLIENTE
          </div>

          <h1 className="text-4xl xl:text-[44px] font-extrabold leading-[1.12] tracking-tight text-white">
            Gestão inteligente
            <br />
            de impressão,
            <br />
            <span className="text-[#00B4F0]">na palma da mão.</span>
          </h1>

          <p className="text-sm leading-relaxed text-indigo-100/70 max-w-sm">
            Acesse relatórios, controle de frota, chamados e muito mais na sua área exclusiva.
          </p>
        </div>

        {/* Base: Métricas de confiança */}
        <div className="relative z-10 flex items-center gap-10 pt-6">
          <div>
            <div className="text-xl font-extrabold text-[#00B4F0] leading-none">99.9%</div>
            <div className="text-xs text-indigo-200/60 mt-1.5 font-medium">Uptime SLA</div>
          </div>
          <div>
            <div className="text-xl font-extrabold text-[#00B4F0] leading-none">24h</div>
            <div className="text-xs text-indigo-200/60 mt-1.5 font-medium">Suporte</div>
          </div>
          <div>
            <div className="text-xl font-extrabold text-[#00B4F0] leading-none">100%</div>
            <div className="text-xs text-indigo-200/60 mt-1.5 font-medium">Seguro</div>
          </div>
        </div>
      </aside>

      {/* ════════════════════════════════════════════════════════════════
          PAINEL DIREITO — FORMULÁRIO LIMPO SOBRE FUNDO BRANCO
         ════════════════════════════════════════════════════════════════ */}
      <main className="flex flex-col justify-center items-center px-4 sm:px-10 py-8 sm:py-10 bg-white min-h-[100dvh] pb-safe">
        <div
          className={`w-full ${
            authMode === 'register' ? 'max-w-lg' : 'max-w-[385px]'
          } mx-auto transition-all duration-300`}
        >
          {/* Marca visível apenas no Mobile */}
          <div className="flex lg:hidden items-center gap-2.5 mb-8">
            <BrandMark className="h-7 w-7" variant="symbol" theme="dark" />
            <span className="text-base font-extrabold tracking-tight text-[#18154B]">
              Rotta tecnologia<span className="text-[#00B4F0]">.</span>
            </span>
          </div>

          {/* Link Voltar ao site */}
          <button
            type="button"
            onClick={onBackToSite}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-[#18154B] transition-colors mb-8 cursor-pointer"
          >
            <ArrowLeft size={14} />
            <span>Voltar ao site</span>
          </button>

          {/* Cabeçalho limpo do formulário */}
          <div className="mb-7">
            <div className="text-[11px] font-bold tracking-[0.14em] uppercase text-[#00A8E8] mb-2">
              {authMode === 'login' ? 'ÁREA DO CLIENTE' : 'CADASTRO CORPORATIVO'}
            </div>
            <h2 className="text-[28px] font-extrabold tracking-tight text-[#161242] leading-tight">
              {authMode === 'login' ? 'Bem-vindo de volta' : 'Cadastre sua empresa'}
            </h2>
            <p className="text-sm text-slate-500 mt-1.5">
              {authMode === 'login'
                ? 'Entre com suas credenciais de acesso'
                : 'Preencha os dados abaixo para criar sua conta no portal'}
            </p>
          </div>

          {/* Alerta de Erro ou Bloqueio */}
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

          {/* Mensagem de Sucesso */}
          {successMessage && (
            <div className="mb-5 rounded-xl bg-emerald-50 border border-emerald-200 p-3.5 text-xs font-semibold text-emerald-800 flex items-center gap-2 animate-fadeIn">
              <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
              <span>{successMessage}</span>
            </div>
          )}

          {/* =========================================
              MODO 1: LOGIN (CLEAN SPLIT-SCREEN)
             ========================================= */}
          {authMode === 'login' ? (
            <form onSubmit={handleLoginSubmit} className="space-y-5">
              {/* E-mail ou CNPJ/CPF */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-2">
                  E-mail ou CNPJ/CPF
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                    <Mail size={16} />
                  </div>
                  <input
                    type="text"
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="seu@email.com ou CNPJ"
                    className="w-full rounded-xl border border-slate-300/90 bg-white pl-10 pr-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#00A8E8] focus:outline-none focus:ring-2 focus:ring-[#00A8E8]/20 transition-all"
                  />
                </div>
              </div>

              {/* Senha */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="block text-xs font-semibold text-slate-700">Senha</label>
                  <button
                    type="button"
                    onClick={() => handleOpenForgotModal()}
                    className="text-xs font-medium text-[#00A8E8] hover:text-[#3568FD] hover:underline cursor-pointer"
                  >
                    Esqueceu a senha?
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
                    title={showPassword ? 'Ocultar senha' : 'Exibir senha'}
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              {/* Botão Principal */}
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
                  <span>Entrar na Área do Cliente</span>
                )}
              </button>

              {/* Links Secundários Limpos */}
              <div className="pt-5 mt-5 border-t border-slate-100 text-center space-y-2.5 text-xs text-slate-500">
                <p>
                  Já tem contrato e é seu primeiro acesso?{' '}
                  <button
                    type="button"
                    onClick={handleOpenFirstAccessModal}
                    className="font-semibold text-[#00A8E8] hover:text-[#3568FD] hover:underline cursor-pointer"
                  >
                    Ativar com CNPJ/CPF
                  </button>
                </p>
                <p>
                  Ainda não tem acesso?{' '}
                  <a
                    href="https://api.whatsapp.com/send?phone=5546988037656&text=Ol%C3%A1%20Douglas!%20Gostaria%20de%20solicitar%20uma%20proposta%20de%20loca%C3%A7%C3%A3o%20com%20a%20Rotta%20Tecnologia."
                    target="_blank"
                    rel="noreferrer"
                    className="font-semibold text-[#00A8E8] hover:text-[#3568FD] hover:underline"
                  >
                    Solicite uma proposta
                  </a>
                  <span className="mx-1.5 text-slate-300">•</span>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode('register')
                      setError(null)
                      setSuccessMessage(null)
                    }}
                    className="font-medium text-slate-500 hover:text-slate-800 hover:underline cursor-pointer"
                  >
                    Criar cadastro
                  </button>
                </p>
              </div>
            </form>
          ) : (
            /* =========================================
                MODO 2: CADASTRO DE NOVA EMPRESA
               ========================================= */
            <form onSubmit={handleRegisterSubmit} className="space-y-4 animate-fadeIn">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Razão Social / Nome da Empresa <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                      <Building size={15} />
                    </div>
                    <input
                      type="text"
                      required
                      value={regCompanyName}
                      onChange={(e) => setRegCompanyName(e.target.value)}
                      onBlur={() => setRegCompanyName((v) => formatCompanyName(v))}
                      placeholder="Ex: Comercial Beltrão de Alimentos Ltda"
                      className="w-full rounded-xl border border-slate-300/90 bg-white pl-9 pr-3 py-2.5 text-xs sm:text-sm text-slate-900 focus:border-[#00A8E8] focus:outline-none focus:ring-2 focus:ring-[#00A8E8]/20"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Nome Fantasia (Opcional)
                  </label>
                  <input
                    type="text"
                    value={regTradeName}
                    onChange={(e) => setRegTradeName(e.target.value)}
                    onBlur={() => setRegTradeName((v) => formatCompanyName(v))}
                    placeholder="Ex: Beltrão Alimentos"
                    className="w-full rounded-xl border border-slate-300/90 bg-white px-3 py-2.5 text-xs sm:text-sm text-slate-900 focus:border-[#00A8E8] focus:outline-none focus:ring-2 focus:ring-[#00A8E8]/20"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    CNPJ ou CPF <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={regCnpjCpf}
                    onChange={(e) => handleCnpjCpfChange(e.target.value)}
                    placeholder="00.000.000/0000-00"
                    className="w-full rounded-xl border border-slate-300/90 bg-white px-3 py-2.5 text-xs sm:text-sm text-slate-900 font-mono focus:border-[#00A8E8] focus:outline-none focus:ring-2 focus:ring-[#00A8E8]/20"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Responsável / Contato <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                      <User size={15} />
                    </div>
                    <input
                      type="text"
                      required
                      value={regContactPerson}
                      onChange={(e) => setRegContactPerson(e.target.value)}
                      onBlur={() => setRegContactPerson((v) => formatProperName(v))}
                      placeholder="Ex: Carlos Eduardo"
                      className="w-full rounded-xl border border-slate-300/90 bg-white pl-9 pr-3 py-2.5 text-xs sm:text-sm text-slate-900 focus:border-[#00A8E8] focus:outline-none focus:ring-2 focus:ring-[#00A8E8]/20"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    E-mail Corporativo <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                      <Mail size={15} />
                    </div>
                    <input
                      type="email"
                      required
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                      placeholder="contato@empresa.com.br"
                      className="w-full rounded-xl border border-slate-300/90 bg-white pl-9 pr-3 py-2.5 text-xs sm:text-sm text-slate-900 focus:border-[#00A8E8] focus:outline-none focus:ring-2 focus:ring-[#00A8E8]/20"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Telefone / WhatsApp <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                      <Phone size={15} />
                    </div>
                    <input
                      type="text"
                      required
                      value={regPhone}
                      onChange={(e) => handlePhoneChange(e.target.value)}
                      placeholder="(46) 99999-9999"
                      className="w-full rounded-xl border border-slate-300/90 bg-white pl-9 pr-3 py-2.5 text-xs sm:text-sm text-slate-900 font-mono focus:border-[#00A8E8] focus:outline-none focus:ring-2 focus:ring-[#00A8E8]/20"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Cidade & Estado
                  </label>
                  <CityAutocompleteInput
                    city={regCity}
                    state={regState}
                    onChangeCityState={(newCity, newUf) => {
                      setRegCity(newCity)
                      if (newUf) setRegState(newUf)
                    }}
                    placeholder="Digite sua cidade..."
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Endereço da Empresa
                  </label>
                  <input
                    type="text"
                    value={regAddress}
                    onChange={(e) => setRegAddress(e.target.value)}
                    onBlur={() => setRegAddress((v) => formatProperName(v))}
                    placeholder="Rua, número, bairro ou sala comercial"
                    className="w-full rounded-xl border border-slate-300/90 bg-white px-3 py-2.5 text-xs sm:text-sm text-slate-900 focus:border-[#00A8E8] focus:outline-none focus:ring-2 focus:ring-[#00A8E8]/20"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Senha <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                      <KeyRound size={15} />
                    </div>
                    <input
                      type={regShowPassword ? 'text' : 'password'}
                      required
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      placeholder="Mínimo 6 dígitos"
                      className="w-full rounded-xl border border-slate-300/90 bg-white pl-9 pr-8 py-2.5 text-xs sm:text-sm text-slate-900 focus:border-[#00A8E8] focus:outline-none focus:ring-2 focus:ring-[#00A8E8]/20"
                    />
                    <button
                      type="button"
                      onClick={() => setRegShowPassword(!regShowPassword)}
                      className="absolute inset-y-0 right-0 pr-2.5 flex items-center text-slate-400 hover:text-slate-600 cursor-pointer"
                    >
                      {regShowPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Confirmar Senha <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                      <KeyRound size={15} />
                    </div>
                    <input
                      type={regShowPassword ? 'text' : 'password'}
                      required
                      value={regConfirmPassword}
                      onChange={(e) => setRegConfirmPassword(e.target.value)}
                      placeholder="Repita a senha"
                      className="w-full rounded-xl border border-slate-300/90 bg-white pl-9 pr-3 py-2.5 text-xs sm:text-sm text-slate-900 focus:border-[#00A8E8] focus:outline-none focus:ring-2 focus:ring-[#00A8E8]/20"
                    />
                  </div>
                </div>
              </div>

              {regPassword.length > 0 && (
                <div className="space-y-1 pt-1">
                  <div className="flex items-center justify-between text-[10px]">
                    <span className="text-slate-500 font-medium">Segurança da Senha:</span>
                    <span className="font-bold text-slate-700">{passwordStrength.label}</span>
                  </div>
                  <div className="h-1 w-full bg-slate-100 rounded-full overflow-hidden flex gap-0.5">
                    <div className={`h-full transition-all duration-300 ${passwordStrength.score >= 1 ? 'bg-amber-500 w-1/4' : 'w-0'}`} />
                    <div className={`h-full transition-all duration-300 ${passwordStrength.score >= 2 ? 'bg-yellow-400 w-1/4' : 'w-0'}`} />
                    <div className={`h-full transition-all duration-300 ${passwordStrength.score >= 3 ? 'bg-blue-400 w-1/4' : 'w-0'}`} />
                    <div className={`h-full transition-all duration-300 ${passwordStrength.score >= 4 ? 'bg-emerald-500 w-1/4' : 'w-0'}`} />
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={isLoading}
                className="w-full mt-2 inline-flex items-center justify-center gap-2 rounded-xl bg-[#3568FD] hover:bg-[#2754d8] py-3.5 text-sm font-bold text-white shadow-sm shadow-blue-600/20 transition-all disabled:opacity-50 cursor-pointer"
              >
                {isLoading ? (
                  <>
                    <RefreshCw size={16} className="animate-spin" />
                    <span>Criando conta da empresa...</span>
                  </>
                ) : (
                  <>
                    <Check size={16} />
                    <span>Concluir Cadastro & Acessar Portal</span>
                  </>
                )}
              </button>

              <div className="pt-4 border-t border-slate-100 text-center text-xs text-slate-500">
                Já possui acesso?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('login')
                    setError(null)
                    setSuccessMessage(null)
                  }}
                  className="font-semibold text-[#00A8E8] hover:text-[#3568FD] hover:underline cursor-pointer"
                >
                  Voltar para o login
                </button>
              </div>
            </form>
          )}

          {/* Indicador minimalista de status na base */}
          <div className="mt-8 flex items-center justify-center gap-2 text-[10px] font-bold tracking-[0.16em] uppercase text-slate-400">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            <span>SISTEMA OPERACIONAL</span>
          </div>
        </div>
      </main>

      {/* ── Modal Seguro de Redefinição de Senha (Multi-Etapas) ── */}
      {showForgotModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-3 sm:p-4 animate-fadeIn">
          <div className="w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-3xl bg-white p-5 sm:p-7 shadow-2xl border border-slate-200 relative">
            <div className="absolute top-0 inset-x-0 h-1.5 bg-gradient-to-r from-rotta-blue via-cyan-500 to-indigo-600" />

            {/* Cabeçalho do Modal */}
            <div className="flex items-center justify-between pb-3.5 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-blue-50 text-rotta-blue flex items-center justify-center border border-blue-100">
                  <KeyRound size={18} />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900 leading-snug">
                    Recuperação Segura de Senha
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Etapa {resetStep} de 3 • Verificação Segura no Servidor
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowForgotModal(false)}
                className="rounded-xl p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {/* Barra de Progresso das Etapas */}
            <div className="grid grid-cols-3 gap-1.5 my-4">
              <div
                className={`h-1.5 rounded-full transition-all ${
                  resetStep >= 1 ? 'bg-rotta-blue' : 'bg-slate-100'
                }`}
              />
              <div
                className={`h-1.5 rounded-full transition-all ${
                  resetStep >= 2 ? 'bg-rotta-blue' : 'bg-slate-100'
                }`}
              />
              <div
                className={`h-1.5 rounded-full transition-all ${
                  resetStep >= 3 ? 'bg-rotta-blue' : 'bg-slate-100'
                }`}
              />
            </div>

            {/* Alerta de Erro */}
            {resetError && (
              <div className="mb-4 rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs font-semibold text-rose-700 flex items-start gap-2 animate-fadeIn">
                <AlertTriangle size={15} className="text-rose-500 shrink-0 mt-0.5" />
                <span>{resetError}</span>
              </div>
            )}

            {/* ETAPA 1: SOLICITAR CÓDIGO VIA E-MAIL */}
            {resetStep === 1 && (
              <form onSubmit={handleRequestResetCode} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    E-mail Corporativo Cadastrado <span className="text-rose-500">*</span>
                  </label>
                  <p className="text-xs text-slate-500 mb-2.5 leading-relaxed">
                    Informe o e-mail da sua empresa. O sistema verificará se o e-mail está registrado na base da Rotta e gerará um código seguro de 6 dígitos.
                  </p>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                      <Mail size={16} />
                    </div>
                    <input
                      type="email"
                      required
                      value={resetEmail}
                      onChange={(e) => setResetEmail(e.target.value)}
                      placeholder="ex: ti@alphalogistica.com.br"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white pl-9 pr-3 py-2.5 text-xs sm:text-sm text-slate-900 focus:border-rotta-blue focus:outline-none focus:ring-2 focus:ring-rotta-blue/10"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowForgotModal(false)}
                    className="rounded-xl px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={resetIsLoading}
                    className="inline-flex items-center gap-2 rounded-xl bg-rotta-blue hover:bg-blue-700 px-4 py-2 text-xs font-bold text-white shadow-xs transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {resetIsLoading ? (
                      <>
                        <RefreshCw size={13} className="animate-spin" />
                        <span>Verificando base...</span>
                      </>
                    ) : (
                      <>
                        <span>Gerar Código de Segurança</span>
                        <ArrowRight size={13} />
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}

            {/* ETAPA 2: VALIDAR CÓDIGO (6 DÍGITOS) */}
            {resetStep === 2 && (
              <form onSubmit={handleVerifyResetCode} className="space-y-4">
                <div>
                  <div className="rounded-2xl bg-emerald-50/90 border border-emerald-200/90 p-4 mb-3 text-xs text-emerald-900 space-y-2">
                    <div className="flex items-center gap-1.5 font-bold text-emerald-800">
                      <CheckCircle2 size={16} className="text-emerald-600" />
                      <span>E-mail com Código de Segurança Enviado!</span>
                    </div>
                    <p className="text-[11px] text-emerald-700 leading-relaxed">
                      Enviamos a mensagem com o código de 6 dígitos diretamente pelo servidor para:{' '}
                      <strong>{resetMaskedEmail}</strong>.
                    </p>
                    <div className="p-2.5 rounded-xl bg-white/80 border border-emerald-200 text-[11px] text-emerald-800">
                      <span>⏳ O código é válido por <strong>10 minutos</strong>. Verifique sua Caixa de Entrada e Pasta de Spam.</span>
                    </div>
                    <div className="pt-1 flex items-center justify-between text-[11px]">
                      <span className="text-emerald-700/80">Não tem acesso a esse e-mail?</span>
                      <a
                        href={`https://api.whatsapp.com/send?phone=5546988037656&text=${encodeURIComponent(
                          `Olá Rotta Tecnologia, preciso de ajuda para atualizar o e-mail de acesso da minha empresa (${resetEmail}).`
                        )}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-emerald-800 font-bold hover:underline"
                      >
                        <MessageSquare size={12} />
                        <span>Falar no WhatsApp</span>
                      </a>
                    </div>
                  </div>

                  <label className="block text-xs font-bold text-slate-700 mb-1.5 text-center">
                    Digite o Código de Verificação
                  </label>
                  <input
                    type="text"
                    maxLength={6}
                    required
                    value={resetCodeInput}
                    onChange={(e) => setResetCodeInput(e.target.value.replace(/\D/g, ''))}
                    placeholder="000000"
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-center text-xl sm:text-2xl font-mono tracking-widest font-black text-rotta-navy focus:border-rotta-blue focus:outline-none focus:ring-4 focus:ring-rotta-blue/10"
                    autoFocus
                  />

                  {/* Reenviar Código */}
                  <div className="mt-2 text-center">
                    {resendCooldown > 0 ? (
                      <span className="text-[11px] text-slate-400 font-medium">
                        Reenviar código em <strong>{resendCooldown}s</strong>
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={resetIsLoading}
                        onClick={() => handleRequestResetCode()}
                        className="text-[11px] font-bold text-rotta-blue hover:underline cursor-pointer disabled:opacity-50"
                      >
                        Não recebeu? Reenviar código
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setResetStep(1)
                      setResetError(null)
                    }}
                    className="text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
                  >
                    ← Alterar E-mail
                  </button>

                  <button
                    type="submit"
                    disabled={resetIsLoading || resetCodeInput.length !== 6}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-rotta-blue hover:bg-blue-700 px-4 py-2 text-xs font-bold text-white shadow-xs transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {resetIsLoading ? (
                      <>
                        <RefreshCw size={13} className="animate-spin" />
                        <span>Validando...</span>
                      </>
                    ) : (
                      <>
                        <span>Validar Código</span>
                        <ArrowRight size={13} />
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}

            {/* ETAPA 3: DEFINIR NOVA SENHA */}
            {resetStep === 3 && (
              <form onSubmit={handleCompleteReset} className="space-y-4">
                <div>
                  <p className="text-xs text-slate-500 mb-3">
                    Código validado com sucesso! Crie uma nova senha para o acesso corporativo da sua empresa.
                  </p>

                  <div className="space-y-3">
                    {/* Nova Senha */}
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        {resetIsAdminMode ? 'Nova Senha Master (mín. 8 caracteres — opcional)' : 'Nova Senha'}{' '}
                        {!resetIsAdminMode && <span className="text-rose-500">*</span>}
                      </label>
                      <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                          <KeyRound size={15} />
                        </div>
                        <input
                          type={resetShowPassword ? 'text' : 'password'}
                          required={!resetIsAdminMode}
                          value={resetNewPassword}
                          onChange={(e) => setResetNewPassword(e.target.value)}
                          placeholder={resetIsAdminMode ? 'Deixe vazio para manter a senha atual' : 'Mínimo 6 caracteres'}
                          className="w-full rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white pl-9 pr-9 py-2 text-xs sm:text-sm text-slate-900 focus:border-rotta-blue focus:outline-none focus:ring-2 focus:ring-rotta-blue/10"
                        />
                        <button
                          type="button"
                          onClick={() => setResetShowPassword(!resetShowPassword)}
                          className="absolute inset-y-0 right-0 pr-2.5 flex items-center text-slate-400 hover:text-slate-600 cursor-pointer"
                        >
                          {resetShowPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                        </button>
                      </div>

                      {/* Medidor de Força */}
                      {resetNewPassword.length > 0 && (
                        <div className="mt-2 space-y-1">
                          <div className="flex justify-between text-[11px] font-semibold text-slate-500">
                            <span>Segurança:</span>
                            <span className="font-bold">{resetPasswordStrength.label}</span>
                          </div>
                          <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden flex gap-1">
                            <div
                              className={`h-full transition-all duration-300 ${
                                resetPasswordStrength.score >= 1 ? 'bg-amber-500 w-1/4' : 'w-0'
                              }`}
                            />
                            <div
                              className={`h-full transition-all duration-300 ${
                                resetPasswordStrength.score >= 2 ? 'bg-yellow-400 w-1/4' : 'w-0'
                              }`}
                            />
                            <div
                              className={`h-full transition-all duration-300 ${
                                resetPasswordStrength.score >= 3 ? 'bg-blue-400 w-1/4' : 'w-0'
                              }`}
                            />
                            <div
                              className={`h-full transition-all duration-300 ${
                                resetPasswordStrength.score >= 4 ? 'bg-emerald-500 w-1/4' : 'w-0'
                              }`}
                            />
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Confirmar Nova Senha */}
                    {(!resetIsAdminMode || resetNewPassword.length > 0) && (
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          Confirmar Nova Senha <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type={resetShowPassword ? 'text' : 'password'}
                          required={!resetIsAdminMode || resetNewPassword.length > 0}
                          value={resetConfirmPassword}
                          onChange={(e) => setResetConfirmPassword(e.target.value)}
                          placeholder="Repita a nova senha"
                          className="w-full rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white px-3 py-2 text-xs sm:text-sm text-slate-900 focus:border-rotta-blue focus:outline-none focus:ring-2 focus:ring-rotta-blue/10"
                        />
                      </div>
                    )}

                    {/* Novo PIN (somente quando for e-mail Master do Douglas) */}
                    {resetIsAdminMode && (
                      <div className="pt-2 border-t border-slate-100 grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1">
                            Novo PIN (4-6 dígitos)
                          </label>
                          <input
                            type="password"
                            maxLength={6}
                            value={resetNewPin}
                            onChange={(e) => setResetNewPin(e.target.value.replace(/\D/g, ''))}
                            placeholder="Opcional"
                            className="w-full rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white px-3 py-2 text-xs sm:text-sm font-mono tracking-[0.2em] placeholder:tracking-normal placeholder:font-sans text-slate-900 focus:border-rotta-blue focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1">
                            Confirmar PIN
                          </label>
                          <input
                            type="password"
                            maxLength={6}
                            value={resetConfirmPin}
                            onChange={(e) => setResetConfirmPin(e.target.value.replace(/\D/g, ''))}
                            placeholder="Repita o PIN"
                            className="w-full rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white px-3 py-2 text-xs sm:text-sm font-mono tracking-[0.2em] placeholder:tracking-normal placeholder:font-sans text-slate-900 focus:border-rotta-blue focus:outline-none"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="submit"
                    disabled={resetIsLoading}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-4 py-2 text-xs font-bold text-white shadow-xs transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {resetIsLoading ? (
                      <>
                        <RefreshCw size={13} className="animate-spin" />
                        <span>Criptografando...</span>
                      </>
                    ) : (
                      <>
                        <Check size={14} />
                        <span>Salvar Nova Senha</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}

            {/* ETAPA 4: SUCESSO TOTAL & ACESSO */}
            {resetStep === 4 && (
              <div className="text-center py-3 space-y-3 animate-fadeIn">
                <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto border border-emerald-100">
                  <CheckCircle2 size={30} />
                </div>
                <div className="space-y-1">
                  <h4 className="text-base font-extrabold text-slate-900">
                    Senha Redefinida com Sucesso!
                  </h4>
                  <p className="text-xs text-slate-500 max-w-xs mx-auto leading-relaxed">
                    Sua nova credencial foi gravada e protegida com criptografia scrypt no servidor. Os campos de login já foram atualizados.
                  </p>
                </div>
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowForgotModal(false)
                      setSuccessMessage('Senha atualizada! Clique em "Entrar no Portal do Cliente" para acessar.')
                    }}
                    className="inline-flex items-center justify-center gap-2 w-full rounded-xl bg-rotta-blue hover:bg-blue-700 py-2.5 text-xs font-bold text-white shadow-xs transition-colors cursor-pointer"
                  >
                    <span>Prosseguir para o Login</span>
                    <ArrowRight size={14} />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── 🌟 NOVO MODAL DE PRIMEIRO ACESSO / ATIVAÇÃO DE CONTA POR CNPJ/CPF ── */}
      {showFirstAccessModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-3 sm:p-4 animate-fadeIn">
          <div className="w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-3xl bg-white p-5 sm:p-7 shadow-2xl border border-slate-200 relative">
            <div className="absolute top-0 inset-x-0 h-1.5 bg-gradient-to-r from-amber-500 via-orange-500 to-emerald-500" />

            {/* Cabeçalho do Modal */}
            <div className="flex items-center justify-between pb-3.5 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center border border-amber-200/80">
                  <Sparkles size={18} />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900 leading-snug">
                    Primeiro Acesso ao Portal
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Ative a conta da sua empresa usando o CNPJ ou CPF
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowFirstAccessModal(false)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 flex items-center justify-center transition-colors cursor-pointer"
              >
                <X size={15} />
              </button>
            </div>

            {/* Indicador de Passos */}
            <div className="flex items-center justify-center gap-2 pt-4 pb-1">
              {[
                { step: 1, label: 'Contrato' },
                { step: 2, label: 'Validação' },
                { step: 3, label: 'Criar Senha' },
              ].map((s) => (
                <div key={s.step} className="flex items-center gap-1.5 text-xs">
                  <span
                    className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold transition-all ${
                      faStep === s.step
                        ? 'bg-amber-500 text-white shadow-xs'
                        : faStep > s.step
                        ? 'bg-emerald-500 text-white'
                        : 'bg-slate-100 text-slate-400'
                    }`}
                  >
                    {faStep > s.step ? '✓' : s.step}
                  </span>
                  <span
                    className={`hidden sm:inline text-[11px] font-semibold ${
                      faStep === s.step ? 'text-slate-900' : 'text-slate-400'
                    }`}
                  >
                    {s.label}
                  </span>
                  {s.step < 3 && <span className="text-slate-300 mx-1">›</span>}
                </div>
              ))}
            </div>

            {/* Mensagem de Erro do Modal */}
            {faError && (
              <div className="mt-3 p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-start gap-2 animate-fadeIn">
                <AlertTriangle size={15} className="shrink-0 mt-0.5 text-rose-500" />
                <span className="leading-snug">{faError}</span>
              </div>
            )}

            {/* ETAPA 1: LOCALIZAR CONTRATO POR CNPJ/CPF */}
            {faStep === 1 && (
              <form onSubmit={handleFaCheckDocument} className="space-y-4 pt-3 animate-fadeIn">
                <p className="text-xs text-slate-600 leading-relaxed">
                  Digite o <strong>CNPJ ou CPF</strong> da empresa que possui contrato ou impressoras alugadas com a Rotta Tecnologia.
                </p>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    CNPJ ou CPF da Empresa
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                      <Building size={15} />
                    </div>
                    <input
                      type="text"
                      required
                      value={faDocumentInput}
                      onChange={(e) => setFaDocumentInput(e.target.value)}
                      placeholder="00.000.000/0001-00 ou e-mail"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-4 py-2.5 text-xs text-slate-900 focus:bg-white focus:border-amber-500 focus:outline-none font-mono"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    E-mail Corporativo para Código (opcional se já cadastrado)
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                      <Mail size={15} />
                    </div>
                    <input
                      type="email"
                      value={faCustomEmailInput}
                      onChange={(e) => setFaCustomEmailInput(e.target.value)}
                      placeholder="financeiro@suaempresa.com.br"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-4 py-2.5 text-xs text-slate-900 focus:bg-white focus:border-amber-500 focus:outline-none"
                    />
                  </div>
                  <p className="text-[10px] text-slate-400 mt-1">
                    Se o seu contrato veio do PrintWayy apenas com CNPJ/CPF, informe seu e-mail para vincular à conta.
                  </p>
                </div>

                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-600 space-y-1">
                  <p className="font-bold text-slate-800">Como funciona a ativação:</p>
                  <p>
                    Digite apenas os números ou com pontuação do <strong>CNPJ ou CPF</strong> cadastrado no seu contrato com a Rotta Tecnologia. O sistema localiza automaticamente suas impressoras e libera a criação da sua senha.
                  </p>
                </div>

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowFirstAccessModal(false)}
                    className="rounded-xl px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={faIsLoading}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white px-5 py-2.5 text-xs font-bold transition-all shadow-xs cursor-pointer disabled:opacity-50"
                  >
                    {faIsLoading ? (
                      <>
                        <RefreshCw size={13} className="animate-spin" />
                        <span>Buscando Contrato...</span>
                      </>
                    ) : (
                      <>
                        <span>Localizar Contrato</span>
                        <ArrowRight size={13} />
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}

            {/* ETAPA 2: VALIDAR CÓDIGO DE 6 DÍGITOS */}
            {faStep === 2 && faFoundCompany && (
              <form onSubmit={handleFaVerifyCode} className="space-y-3.5 pt-3 animate-fadeIn">
                <div className="p-3.5 rounded-2xl bg-amber-50/80 border border-amber-200 text-xs text-amber-950 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-extrabold text-slate-900 text-xs">
                      🏢 {faFoundCompany.name}
                    </span>
                    <span className="text-[10px] font-mono bg-white/80 px-2 py-0.5 rounded border border-amber-300 font-bold">
                      {faFoundCompany.contractNumber}
                    </span>
                  </div>
                  <p className="text-[11px] text-amber-800">
                    Contrato ativo localizado! Enviamos um código de segurança de 6 dígitos para o e-mail cadastrado:
                  </p>
                  <p className="font-mono font-bold text-slate-900 bg-white/90 px-2.5 py-1 rounded-lg border border-amber-200 inline-block">
                    {faMaskedEmail}
                  </p>
                  <p className="text-[11px] text-amber-900 pt-0.5">
                    ✓ Código enviado diretamente pelo servidor seguro. Verifique sua Caixa de Entrada e Spam (válido por 15 minutos).
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Digite o Código de 6 Dígitos
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={6}
                    value={faCodeInput}
                    onChange={(e) => setFaCodeInput(e.target.value.replace(/\D/g, ''))}
                    placeholder="000000"
                    className="w-full text-center tracking-widest font-mono text-xl font-bold rounded-xl border border-slate-200 bg-slate-50 py-2.5 text-slate-900 focus:bg-white focus:border-amber-500 focus:outline-none"
                  />
                </div>

                <div className="flex items-center justify-between pt-1 text-xs">
                  <button
                    type="button"
                    disabled={faCooldown > 0 || faIsLoading}
                    onClick={handleFaResendCode}
                    className="font-semibold text-amber-700 hover:underline cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {faCooldown > 0
                      ? `Reenviar código em ${faCooldown}s`
                      : 'Reenviar código'}
                  </button>

                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white px-5 py-2.5 text-xs font-bold transition-all shadow-xs cursor-pointer"
                  >
                    <span>Validar Código</span>
                    <ArrowRight size={13} />
                  </button>
                </div>
              </form>
            )}

            {/* ETAPA 3: CRIAÇÃO DA NOVA SENHA */}
            {faStep === 3 && (
              <form onSubmit={handleFaComplete} className="space-y-3.5 pt-3 animate-fadeIn">
                <p className="text-xs text-slate-600 leading-relaxed">
                  Identidade verificada! Crie abaixo a senha de acesso da sua empresa ao Portal da Rotta Tecnologia.
                </p>

                {/* Campo Nova Senha */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Criar Senha de Acesso
                  </label>
                  <div className="relative">
                    <input
                      type={faShowPassword ? 'text' : 'password'}
                      required
                      value={faPassword}
                      onChange={(e) => setFaPassword(e.target.value)}
                      placeholder="Mínimo 6 caracteres"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-3.5 pr-10 py-2 text-xs text-slate-900 focus:bg-white focus:border-amber-500 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setFaShowPassword(!faShowPassword)}
                      className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600 cursor-pointer"
                    >
                      {faShowPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>

                  {/* Medidor de Força */}
                  {faPassword.length > 0 && (
                    <div className="mt-1.5 space-y-1">
                      <div className="flex items-center justify-between text-[10px]">
                        <span className="text-slate-500">Força da Senha:</span>
                        <span className="font-bold text-slate-700">
                          {faPasswordStrength.label}
                        </span>
                      </div>
                      <div className="h-1 w-full bg-slate-100 rounded-full overflow-hidden flex gap-0.5">
                        <div
                          className={`h-full transition-all duration-300 ${
                            faPasswordStrength.score >= 1 ? 'bg-amber-500 w-1/4' : 'w-0'
                          }`}
                        />
                        <div
                          className={`h-full transition-all duration-300 ${
                            faPasswordStrength.score >= 2 ? 'bg-yellow-400 w-1/4' : 'w-0'
                          }`}
                        />
                        <div
                          className={`h-full transition-all duration-300 ${
                            faPasswordStrength.score >= 3 ? 'bg-blue-400 w-1/4' : 'w-0'
                          }`}
                        />
                        <div
                          className={`h-full transition-all duration-300 ${
                            faPasswordStrength.score >= 4 ? 'bg-emerald-500 w-1/4' : 'w-0'
                          }`}
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Campo Confirmar Senha */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Confirmar Senha
                  </label>
                  <input
                    type={faShowPassword ? 'text' : 'password'}
                    required
                    value={faConfirmPassword}
                    onChange={(e) => setFaConfirmPassword(e.target.value)}
                    placeholder="Repita a senha criada"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-900 focus:bg-white focus:border-amber-500 focus:outline-none"
                  />
                </div>

                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={faIsLoading}
                    className="inline-flex items-center justify-center gap-1.5 w-full rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white py-2.5 text-xs font-bold transition-all shadow-xs cursor-pointer disabled:opacity-50"
                  >
                    {faIsLoading ? (
                      <>
                        <RefreshCw size={13} className="animate-spin" />
                        <span>Criptografando & Ativando Acesso...</span>
                      </>
                    ) : (
                      <>
                        <Check size={14} />
                        <span>Ativar Conta e Entrar no Portal</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}

            {/* ETAPA 4: SUCESSO TOTAL & ENTRADA IMEDIATA */}
            {faStep === 4 && (
              <div className="text-center py-4 space-y-3 animate-fadeIn">
                <div className="w-16 h-16 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto border border-emerald-100">
                  <CheckCircle2 size={36} />
                </div>
                <div className="space-y-1">
                  <h4 className="text-base font-extrabold text-slate-900">
                    Conta Ativada com Sucesso!
                  </h4>
                  <p className="text-xs text-slate-600 max-w-xs mx-auto leading-relaxed">
                    Sua senha foi registrada com segurança. Redirecionando para o painel com suas impressoras e contratos...
                  </p>
                </div>
                <div className="pt-2 flex items-center justify-center gap-2 text-xs text-rotta-blue font-bold">
                  <RefreshCw size={14} className="animate-spin" />
                  <span>Carregando Portal do Cliente...</span>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── 🔐 MODAL DE VERIFICAÇÃO EM 2 ETAPAS: PIN MASTER (DOUGLAS ROTTA) ── */}
      {showAdminPinModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/65 backdrop-blur-xs p-3 sm:p-4 animate-fadeIn">
          <div className="w-full max-w-sm max-h-[92dvh] overflow-y-auto rounded-3xl bg-white shadow-2xl border border-slate-200">
            <div className="bg-[#18154B] px-6 py-5 text-white flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#3568FD]/30 border border-white/15 flex items-center justify-center text-[#00B4F0]">
                  <ShieldCheck size={20} />
                </div>
                <div>
                  <h3 className="text-sm font-extrabold leading-snug">Verificação de Diretoria</h3>
                  <p className="text-[11px] text-indigo-200/80">Olá, {adminPinName}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowAdminPinModal(false)
                  setAdminPinInput('')
                  setAdminPinError(null)
                }}
                className="p-1.5 rounded-lg text-indigo-200 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                title="Fechar"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleAdminPinSubmit} className="p-6 space-y-4">
              <p className="text-xs text-slate-600 leading-relaxed">
                Senha confirmada! Digite seu <strong>PIN de Segurança Master</strong> para acessar o Painel de Gestão.
              </p>

              {adminPinError && (
                <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs font-semibold text-rose-700 flex items-start gap-2">
                  <AlertTriangle size={15} className="text-rose-500 shrink-0 mt-0.5" />
                  <span>{adminPinError}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5 text-center">
                  PIN de Segurança (4 a 6 dígitos)
                </label>
                <input
                  type="password"
                  inputMode="numeric"
                  autoFocus
                  required
                  maxLength={6}
                  value={adminPinInput}
                  onChange={(e) => setAdminPinInput(e.target.value.replace(/\D/g, ''))}
                  placeholder="••••"
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 focus:bg-white px-4 py-3 text-center text-2xl font-mono font-black tracking-[0.45em] text-[#18154B] focus:border-[#3568FD] focus:outline-none focus:ring-2 focus:ring-[#3568FD]/20"
                />
              </div>

              <button
                type="submit"
                disabled={adminPinLoading || adminPinInput.length < 4 || lockoutRemaining > 0}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#3568FD] hover:bg-[#2754d8] py-3 text-xs font-bold text-white shadow-sm transition-all disabled:opacity-50 cursor-pointer"
              >
                {adminPinLoading ? (
                  <>
                    <RefreshCw size={14} className="animate-spin" />
                    <span>Validando PIN...</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck size={15} />
                    <span>Confirmar PIN e Entrar</span>
                  </>
                )}
              </button>

              <div className="pt-2 border-t border-slate-100 text-center">
                <button
                  type="button"
                  onClick={() => {
                    setShowAdminPinModal(false)
                    handleOpenForgotModal(identifier.includes('@') ? identifier.trim() : 'douglas@rottatecnologia.com.br')
                  }}
                  className="text-xs font-semibold text-[#00A8E8] hover:text-[#3568FD] hover:underline cursor-pointer"
                >
                  Alterar senha ou PIN por e-mail?
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Rodapé Simples e Limpo (Mobile) ── */}
      <footer className="lg:hidden w-full px-4 py-4 text-center text-xs text-slate-400 pb-safe">
        © 2016-{new Date().getFullYear()} Rotta Tecnologia • Francisco Beltrão - PR
      </footer>
    </div>
  )
}
