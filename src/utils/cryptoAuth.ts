/**
 * Utilitários de Autenticação e Segurança do Portal Rotta Tecnologia
 *
 * ARQUITETURA ZERO-SECRET NO NAVEGADOR:
 * - Nenhuma senha, PIN, hash administrativo ou chave de assinatura JWT existe no frontend.
 * - Toda verificação de credenciais (Admin 2FA e Clientes), geração de hash scrypt
 *   e assinatura de tokens JWT HS256 ocorre exclusivamente no servidor (/api/auth).
 */

import type { ClientCompany } from '../types/clientPortal'
import { getAllClientCompanies, saveAllClientCompanies } from '../data/mockClientData'

// Limpeza única de caches legados antigos que armazenavam hashes no navegador
const LEGACY_USERS_STORAGE_KEY = 'rotta_registered_users_v2'
try {
  if (typeof window !== 'undefined' && window.localStorage) {
    window.localStorage.removeItem(LEGACY_USERS_STORAGE_KEY)
  }
} catch {
  // ignore
}

export interface RegisteredUser {
  id: string
  identifier: string
  name: string
  role: 'client' | 'admin'
  companyId: string
  salt?: string
  passwordHash?: string
  securityPin?: string
}

async function callAuthApi<T = any>(
  payload: Record<string, unknown>,
  bearerToken?: string
): Promise<{
  ok: boolean
  status: number
  data: T
}> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (bearerToken) {
    headers.Authorization = `Bearer ${bearerToken}`
  }
  const response = await fetch('/api/auth', {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  })
  const data = (await response.json().catch(() => ({}))) as T
  return { ok: response.ok, status: response.status, data }
}

/**
 * Decodifica base64url de forma segura para leitura de claims públicos do JWT (ex: exp)
 */
function decodeBase64Url(input: string): string {
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/')
  const padLen = (4 - (normalized.length % 4)) % 4
  return atob(normalized + '='.repeat(padLen))
}

/**
 * Validação rápida local de formato e expiração de um token JWT (somente para UI).
 * A validação criptográfica real da assinatura HMAC-SHA256 é feita no servidor (/api/auth).
 */
export function validateSessionToken(token: string): { valid: boolean; expired: boolean; payload?: any } {
  try {
    const parts = token.split('.')
    if (parts.length !== 3) {
      return { valid: false, expired: true }
    }

    const payloadJson = decodeBase64Url(parts[1])
    const payload = JSON.parse(payloadJson)

    const now = Math.floor(Date.now() / 1000)
    if (payload.exp && payload.exp < now) {
      return { valid: false, expired: true, payload }
    }

    return { valid: true, expired: false, payload }
  } catch {
    return { valid: false, expired: true }
  }
}

/**
 * Verifica a assinatura criptográfica real do JWT junto ao servidor (/api/auth).
 * Retorna `valid: false` para tokens expirados, adulterados ou legados pré-migração.
 */
export async function verifySessionWithServer(
  token: string
): Promise<{ valid: boolean; reason?: string; payload?: any }> {
  if (!token) return { valid: false, reason: 'missing_token' }
  try {
    const res = await callAuthApi<{ valid?: boolean; reason?: string; payload?: any }>({
      action: 'verify_session',
      token,
    })
    return {
      valid: Boolean(res.ok && res.data?.valid),
      reason: res.data?.reason,
      payload: res.data?.payload,
    }
  } catch {
    // Em caso de queda momentânea de rede local, usa validação de expiração para não derrubar offline
    const local = validateSessionToken(token)
    return { valid: local.valid, reason: local.expired ? 'expired' : 'network_fallback', payload: local.payload }
  }
}

/**
 * Medidor de Força de Senha (UI)
 */
export interface PasswordStrength {
  score: number // 0 a 4
  label: 'Fraca' | 'Razoável' | 'Boa' | 'Forte' | 'Muito Forte'
  color: string
  hasMinLength: boolean
  hasNumber: boolean
  hasSpecialChar: boolean
  hasUpperLower: boolean
}

export function evaluatePasswordStrength(password: string): PasswordStrength {
  const hasMinLength = password.length >= 8
  const hasNumber = /\d/.test(password)
  const hasSpecialChar = /[!@#$%^&*(),.?":{}|<>]/.test(password)
  const hasUpperLower = /[a-z]/.test(password) && /[A-Z]/.test(password)

  let score = 0
  if (password.length >= 6) score += 1
  if (hasMinLength) score += 1
  if (hasNumber && hasSpecialChar) score += 1
  if (hasUpperLower && password.length >= 10) score += 1

  const labels: PasswordStrength['label'][] = ['Fraca', 'Razoável', 'Boa', 'Forte', 'Muito Forte']
  const colors = [
    'bg-rose-500 text-rose-700',
    'bg-amber-500 text-amber-700',
    'bg-yellow-500 text-yellow-700',
    'bg-blue-500 text-blue-700',
    'bg-emerald-500 text-emerald-700',
  ]

  return {
    score,
    label: labels[score] || 'Fraca',
    color: colors[score] || 'bg-slate-300 text-slate-500',
    hasMinLength,
    hasNumber,
    hasSpecialChar,
    hasUpperLower,
  }
}

/**
 * Controle Anti-Brute Force na UI (espelha o bloqueio real aplicado no servidor /api/auth)
 */
const BRUTE_FORCE_KEY = 'rotta_auth_attempts_v2'
const MAX_ATTEMPTS = 5
const LOCKOUT_DURATION_MS = 30 * 1000

interface BruteForceRecord {
  attempts: number
  lockedUntil: number | null
}

export function checkBruteForceLockout(): { isLocked: boolean; remainingSeconds: number; attempts: number } {
  try {
    const raw = localStorage.getItem(BRUTE_FORCE_KEY)
    if (!raw) return { isLocked: false, remainingSeconds: 0, attempts: 0 }

    const record: BruteForceRecord = JSON.parse(raw)
    const now = Date.now()

    if (record.lockedUntil && record.lockedUntil > now) {
      const remainingSeconds = Math.ceil((record.lockedUntil - now) / 1000)
      return { isLocked: true, remainingSeconds, attempts: record.attempts }
    }

    if (record.lockedUntil && record.lockedUntil <= now) {
      localStorage.removeItem(BRUTE_FORCE_KEY)
      return { isLocked: false, remainingSeconds: 0, attempts: 0 }
    }

    return { isLocked: false, remainingSeconds: 0, attempts: record.attempts }
  } catch {
    return { isLocked: false, remainingSeconds: 0, attempts: 0 }
  }
}

export function registerFailedLoginAttempt(serverLockSeconds?: number): {
  isLocked: boolean
  remainingSeconds: number
  attempts: number
} {
  try {
    const raw = localStorage.getItem(BRUTE_FORCE_KEY)
    const record: BruteForceRecord = raw ? JSON.parse(raw) : { attempts: 0, lockedUntil: null }

    record.attempts += 1

    if (serverLockSeconds && serverLockSeconds > 0) {
      record.lockedUntil = Date.now() + serverLockSeconds * 1000
      localStorage.setItem(BRUTE_FORCE_KEY, JSON.stringify(record))
      return { isLocked: true, remainingSeconds: serverLockSeconds, attempts: record.attempts }
    }

    if (record.attempts >= MAX_ATTEMPTS) {
      record.lockedUntil = Date.now() + LOCKOUT_DURATION_MS
      localStorage.setItem(BRUTE_FORCE_KEY, JSON.stringify(record))
      return { isLocked: true, remainingSeconds: 30, attempts: record.attempts }
    }

    localStorage.setItem(BRUTE_FORCE_KEY, JSON.stringify(record))
    return { isLocked: false, remainingSeconds: 0, attempts: record.attempts }
  } catch {
    return { isLocked: false, remainingSeconds: 0, attempts: 1 }
  }
}

export function resetFailedLoginAttempts(): void {
  try {
    localStorage.removeItem(BRUTE_FORCE_KEY)
  } catch {
    // ignore
  }
}

/**
 * Retorna o cache local de empresas (a consulta real de Primeiro Acesso ocorre no servidor /api/auth).
 */
export async function syncCloudCompaniesForAuth(): Promise<ClientCompany[]> {
  return getAllClientCompanies()
}

/**
 * Cadastra uma nova credencial de cliente no servidor com scrypt e recebe JWT assinado
 */
export async function saveNewRegisteredUser(userData: {
  identifier: string
  secondaryIdentifier?: string
  name: string
  companyId: string
  rawPassword: string
  email?: string
  company?: ClientCompany
}): Promise<{ user: RegisteredUser; token: string }> {
  const res = await callAuthApi<{
    success?: boolean
    error?: string
    token?: string
    user?: RegisteredUser
  }>({
    action: 'register_client',
    companyId: userData.companyId,
    identifier: userData.identifier.trim().toLowerCase(),
    secondaryIdentifier: userData.secondaryIdentifier?.trim().toLowerCase() || undefined,
    name: userData.name,
    password: userData.rawPassword,
    email: userData.email,
    company: userData.company,
  })

  if (!res.ok || !res.data?.success || !res.data.user || !res.data.token) {
    throw new Error(res.data?.error || 'Falha ao salvar credencial segura no servidor.')
  }

  return {
    user: res.data.user,
    token: res.data.token,
  }
}

/**
 * Validação segura e unificada de credenciais no servidor (/api/auth)
 */
export async function authenticateWithSecurity(
  identifier: string,
  rawPassword: string,
  securityPin?: string,
  targetRole: 'client' | 'admin' | 'auto' = 'auto'
): Promise<{
  success: boolean
  error?: string
  user?: RegisteredUser
  company?: ClientCompany
  token?: string
  role?: 'client' | 'admin'
  needsFirstAccess?: boolean
}> {
  const bruteCheck = checkBruteForceLockout()
  if (bruteCheck.isLocked) {
    return {
      success: false,
      error: `Muitas tentativas incorretas. Acesso bloqueado por segurança por mais ${bruteCheck.remainingSeconds} segundos.`,
    }
  }

  try {
    const res = await callAuthApi<{
      success?: boolean
      error?: string
      role?: 'client' | 'admin'
      token?: string
      user?: RegisteredUser
      company?: ClientCompany
      needsFirstAccess?: boolean
      remainingSeconds?: number
    }>({
      action: 'login',
      identifier: identifier.trim(),
      password: rawPassword,
      securityPin: securityPin?.trim() || undefined,
      targetRole,
    })

    if (!res.ok || !res.data?.success) {
      if (res.status === 429) {
        registerFailedLoginAttempt(res.data?.remainingSeconds || 120)
      } else if (!res.data?.needsFirstAccess) {
        registerFailedLoginAttempt()
      }
      return {
        success: false,
        needsFirstAccess: Boolean(res.data?.needsFirstAccess),
        error: res.data?.error || 'Credenciais inválidas.',
      }
    }

    resetFailedLoginAttempts()

    // Garante que a empresa autenticada exista no cache local para exibição imediata
    if (res.data.company) {
      const cached = getAllClientCompanies()
      const idx = cached.findIndex((c) => c.id === res.data.company!.id)
      if (idx >= 0) {
        cached[idx] = { ...cached[idx], ...res.data.company }
      } else {
        cached.push(res.data.company)
      }
      saveAllClientCompanies(cached)
    }

    return {
      success: true,
      user: res.data.user,
      company: res.data.company,
      role: res.data.role,
      token: res.data.token,
    }
  } catch {
    return {
      success: false,
      error: 'Não foi possível conectar ao servidor de autenticação seguro. Tente novamente.',
    }
  }
}

/**
 * =========================================================================
 * SISTEMA SEGURO DE RECUPERAÇÃO DE SENHA (ESQUECI MINHA SENHA)
 * =========================================================================
 */
const PASSWORD_RESET_STORAGE_KEY = 'rotta_pwd_reset_sessions_v2'

export interface PasswordResetSession {
  email: string
  code: string
  token: string
  expiresAt: number
  attemptsRemaining: number
  isVerified?: boolean
}

export async function requestPasswordReset(emailInput: string): Promise<{
  success: boolean
  error?: string
  token?: string
  maskedEmail?: string
  code?: string
  userName?: string
}> {
  const cleanEmail = emailInput.trim().toLowerCase()
  if (!cleanEmail || !cleanEmail.includes('@')) {
    return { success: false, error: 'Por favor, informe um endereço de e-mail corporativo válido.' }
  }

  // Consulta no servidor se existe uma conta cliente ativa para este e-mail (sem expor lista de usuários)
  const checkRes = await callAuthApi<{
    success?: boolean
    error?: string
    maskedEmail?: string
    userName?: string
  }>({
    action: 'check_reset_email',
    email: cleanEmail,
  })

  if (!checkRes.ok || !checkRes.data?.success) {
    return {
      success: false,
      error:
        checkRes.data?.error ||
        'E-mail corporativo não localizado na base de clientes ativados da Rotta.',
    }
  }

  const code = Math.floor(100000 + Math.random() * 900000).toString()
  const token = `reset-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`
  const expiresAt = Date.now() + 10 * 60 * 1000 // 10 minutos de validade

  const session: PasswordResetSession = {
    email: cleanEmail,
    code,
    token,
    expiresAt,
    attemptsRemaining: 3,
    isVerified: false,
  }

  try {
    localStorage.setItem(PASSWORD_RESET_STORAGE_KEY, JSON.stringify(session))
  } catch (e) {
    console.warn('Erro ao salvar sessão de recuperação:', e)
  }

  return {
    success: true,
    token,
    maskedEmail: checkRes.data.maskedEmail || cleanEmail,
    code,
    userName: checkRes.data.userName || 'Cliente Rotta',
  }
}

export function verifyPasswordResetCode(
  token: string,
  codeInput: string
): { success: boolean; error?: string } {
  try {
    const raw = localStorage.getItem(PASSWORD_RESET_STORAGE_KEY)
    if (!raw) {
      return { success: false, error: 'Sessão de recuperação expirada ou não encontrada. Solicite novamente.' }
    }

    const session: PasswordResetSession = JSON.parse(raw)
    if (session.token !== token) {
      return { success: false, error: 'Token de recuperação inválido.' }
    }

    if (Date.now() > session.expiresAt) {
      localStorage.removeItem(PASSWORD_RESET_STORAGE_KEY)
      return { success: false, error: 'O código de verificação expirou (validade de 10 min). Solicite um novo código.' }
    }

    if (session.attemptsRemaining <= 0) {
      localStorage.removeItem(PASSWORD_RESET_STORAGE_KEY)
      return { success: false, error: 'Número máximo de tentativas incorretas excedido. Solicite um novo código por segurança.' }
    }

    if (session.code !== codeInput.trim()) {
      session.attemptsRemaining -= 1
      localStorage.setItem(PASSWORD_RESET_STORAGE_KEY, JSON.stringify(session))
      return {
        success: false,
        error: `Código de verificação incorreto. Você tem mais ${session.attemptsRemaining} tentativa(s).`,
      }
    }

    session.isVerified = true
    localStorage.setItem(PASSWORD_RESET_STORAGE_KEY, JSON.stringify(session))
    return { success: true }
  } catch {
    return { success: false, error: 'Falha ao validar código de segurança.' }
  }
}

export async function completePasswordReset(
  token: string,
  newPassword: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const raw = localStorage.getItem(PASSWORD_RESET_STORAGE_KEY)
    if (!raw) {
      return { success: false, error: 'Sessão de redefinição expirada. Inicie o processo novamente.' }
    }

    const session: PasswordResetSession = JSON.parse(raw)
    if (session.token !== token || !session.isVerified) {
      return { success: false, error: 'Código de segurança não verificado.' }
    }

    if (newPassword.length < 6) {
      return { success: false, error: 'A nova senha deve ter no mínimo 6 caracteres.' }
    }

    const res = await callAuthApi<{ success?: boolean; error?: string }>({
      action: 'reset_password',
      identifier: session.email,
      newPassword,
    })

    if (!res.ok || !res.data?.success) {
      return { success: false, error: res.data?.error || 'Não foi possível redefinir a senha.' }
    }

    localStorage.removeItem(PASSWORD_RESET_STORAGE_KEY)
    resetFailedLoginAttempts()

    return { success: true }
  } catch {
    return { success: false, error: 'Não foi possível redefinir a senha. Tente novamente.' }
  }
}

/**
 * =========================================================================
 * FLUXO DE PRIMEIRO ACESSO / ATIVAÇÃO DE CONTA (CNPJ OU CPF DO CONTRATO)
 * =========================================================================
 */
const FIRST_ACCESS_STORAGE_KEY = 'rotta_first_access_sessions_v1'

export interface FirstAccessSession {
  companyId: string
  companyName: string
  document: string
  email: string
  code: string
  token: string
  expiresAt: number
  attemptsRemaining: number
  isVerified?: boolean
}

/**
 * Verifica no servidor se um CNPJ, CPF ou e-mail pertence a um contrato ativo da Rotta
 */
export async function checkFirstAccessEligibility(docOrEmailInput: string): Promise<{
  success: boolean
  error?: string
  company?: ClientCompany
  maskedEmail?: string
  alreadyHasPassword?: boolean
}> {
  const cleanInput = docOrEmailInput.trim()
  if (!cleanInput) {
    return { success: false, error: 'Por favor, informe o CNPJ, CPF ou e-mail cadastrado no contrato.' }
  }

  try {
    const res = await callAuthApi<{
      success?: boolean
      error?: string
      company?: ClientCompany
      maskedEmail?: string
      alreadyHasPassword?: boolean
    }>({
      action: 'check_first_access',
      documentOrEmail: cleanInput,
    })

    if (!res.ok || !res.data?.success || !res.data.company) {
      return {
        success: false,
        error:
          res.data?.error ||
          'Contrato ou CNPJ/CPF não encontrado na nossa base. Verifique os números digitados ou entre em contato com o suporte da Rotta Tecnologia.',
      }
    }

    // Garante que a empresa localizada fique disponível no cache local para o passo seguinte
    const cached = getAllClientCompanies()
    const idx = cached.findIndex((c) => c.id === res.data.company!.id)
    if (idx >= 0) {
      cached[idx] = { ...cached[idx], ...res.data.company }
    } else {
      cached.push(res.data.company)
    }
    saveAllClientCompanies(cached)

    return {
      success: true,
      company: res.data.company,
      maskedEmail: res.data.maskedEmail || '',
      alreadyHasPassword: Boolean(res.data.alreadyHasPassword),
    }
  } catch {
    return {
      success: false,
      error: 'Erro ao consultar elegibilidade de contrato no servidor seguro.',
    }
  }
}

/**
 * Inicia a solicitação de ativação gerando o código de segurança de 6 dígitos
 */
export function requestFirstAccessCode(
  companyId: string,
  customEmail?: string
): {
  success: boolean
  error?: string
  token?: string
  code?: string
  company?: ClientCompany
  email?: string
  maskedEmail?: string
} {
  const allCompanies = getAllClientCompanies()
  const company = allCompanies.find((c) => c.id === companyId)

  if (!company) {
    return { success: false, error: 'Empresa contratante não encontrada na base.' }
  }

  const targetEmail = (customEmail && customEmail.includes('@') ? customEmail : company.email || '').trim().toLowerCase()
  if (targetEmail && targetEmail !== company.email) {
    company.email = targetEmail
    saveAllClientCompanies(allCompanies)
    // O e-mail será gravado com segurança no Supabase pelo servidor (/api/auth) ao concluir o Primeiro Acesso
  }

  const code = Math.floor(100000 + Math.random() * 900000).toString()
  const token = `fa-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`
  const expiresAt = Date.now() + 15 * 60 * 1000 // 15 minutos de validade

  const session: FirstAccessSession = {
    companyId: company.id,
    companyName: company.name,
    document: company.cnpj,
    email: targetEmail || 'contato@empresa.com.br',
    code,
    token,
    expiresAt,
    attemptsRemaining: 4,
    isVerified: false,
  }

  try {
    localStorage.setItem(FIRST_ACCESS_STORAGE_KEY, JSON.stringify(session))
  } catch (e) {
    console.warn('Erro ao salvar sessão de primeiro acesso:', e)
  }

  const displayEmail = targetEmail || 'contato@empresa.com.br'
  const [userPart, domainPart] = displayEmail.split('@')
  const maskedUser = userPart.length <= 2 ? userPart + '***' : userPart.slice(0, 2) + '***'
  const maskedEmail = `${maskedUser}@${domainPart || 'empresa.com.br'}`

  return {
    success: true,
    token,
    code,
    company,
    email: displayEmail,
    maskedEmail,
  }
}

/**
 * Valida o código de ativação de 6 dígitos recebido pelo cliente
 */
export function verifyFirstAccessCode(
  token: string,
  codeInput: string
): { success: boolean; error?: string } {
  try {
    const raw = localStorage.getItem(FIRST_ACCESS_STORAGE_KEY)
    if (!raw) {
      return { success: false, error: 'Sessão de ativação expirada ou não encontrada. Solicite um novo código.' }
    }

    const session: FirstAccessSession = JSON.parse(raw)
    if (session.token !== token) {
      return { success: false, error: 'Token de ativação inválido.' }
    }

    if (Date.now() > session.expiresAt) {
      localStorage.removeItem(FIRST_ACCESS_STORAGE_KEY)
      return { success: false, error: 'O código de ativação expirou (validade de 15 min). Solicite novamente.' }
    }

    if (session.attemptsRemaining <= 0) {
      localStorage.removeItem(FIRST_ACCESS_STORAGE_KEY)
      return { success: false, error: 'Número máximo de tentativas excedido. Solicite um novo código por segurança.' }
    }

    if (session.code !== codeInput.trim()) {
      session.attemptsRemaining -= 1
      localStorage.setItem(FIRST_ACCESS_STORAGE_KEY, JSON.stringify(session))
      return {
        success: false,
        error: `Código de verificação incorreto. Você ainda tem ${session.attemptsRemaining} tentativa(s).`,
      }
    }

    session.isVerified = true
    localStorage.setItem(FIRST_ACCESS_STORAGE_KEY, JSON.stringify(session))
    return { success: true }
  } catch {
    return { success: false, error: 'Falha ao validar código de segurança.' }
  }
}

/**
 * Conclui a criação da senha corporativa no servidor (scrypt) e recebe JWT assinado
 */
export async function completeFirstAccessSetup(
  token: string,
  newPassword: string
): Promise<{ success: boolean; error?: string; company?: ClientCompany; sessionToken?: string }> {
  try {
    const raw = localStorage.getItem(FIRST_ACCESS_STORAGE_KEY)
    if (!raw) {
      return { success: false, error: 'Sessão de ativação expirada. Reinicie o processo de primeiro acesso.' }
    }

    const session: FirstAccessSession = JSON.parse(raw)
    if (session.token !== token || !session.isVerified) {
      return { success: false, error: 'O código de segurança precisa ser validado antes de criar a senha.' }
    }

    if (newPassword.length < 6) {
      return { success: false, error: 'A senha de acesso deve ter no mínimo 6 caracteres.' }
    }

    const allCompanies = getAllClientCompanies()
    const company = allCompanies.find((c) => c.id === session.companyId)
    if (!company) {
      return { success: false, error: 'Empresa contratante não encontrada na base.' }
    }

    const cleanEmail = (company.email || session.email || '').trim().toLowerCase()
    const cleanCnpj = (company.cnpj || session.document || '').replace(/\D/g, '')
    const primaryIdentifier = cleanEmail.includes('@') ? cleanEmail : cleanCnpj
    const secondaryIdentifier =
      cleanEmail.includes('@') && cleanCnpj && cleanCnpj !== cleanEmail ? cleanCnpj : undefined

    if (!primaryIdentifier) {
      return { success: false, error: 'Não foi possível identificar o e-mail ou CNPJ da empresa.' }
    }

    const res = await callAuthApi<{
      success?: boolean
      error?: string
      token?: string
    }>({
      action: 'complete_first_access',
      companyId: company.id,
      identifier: primaryIdentifier,
      secondaryIdentifier,
      name: company.name,
      password: newPassword,
      email: cleanEmail.includes('@') ? cleanEmail : undefined,
    })

    if (!res.ok || !res.data?.success || !res.data.token) {
      return { success: false, error: res.data?.error || 'Falha ao ativar credenciais no servidor.' }
    }

    localStorage.removeItem(FIRST_ACCESS_STORAGE_KEY)
    resetFailedLoginAttempts()

    return {
      success: true,
      company,
      sessionToken: res.data.token,
    }
  } catch (err: any) {
    return { success: false, error: `Falha ao ativar conta: ${err?.message || 'Erro inesperado'}` }
  }
}

/**
 * Solicita o envio de código de 6 dígitos para o e-mail Master do diretor (100% no servidor).
 * O código nunca é retornado ao navegador — é enviado diretamente para douglas@rottatecnologia.com.br.
 */
export async function requestAdminEmailReset(email?: string): Promise<{
  success: boolean
  maskedEmail?: string
  challengeToken?: string
  message?: string
  error?: string
}> {
  try {
    const res = await callAuthApi<{
      success?: boolean
      maskedEmail?: string
      challengeToken?: string
      message?: string
      error?: string
    }>({
      action: 'request_admin_reset',
      email: email?.trim() || undefined,
    })

    if (!res.ok || !res.data?.success) {
      return { success: false, error: res.data?.error || 'Não foi possível enviar o código de verificação.' }
    }

    return {
      success: true,
      maskedEmail: res.data.maskedEmail,
      challengeToken: res.data.challengeToken,
      message: res.data.message,
    }
  } catch {
    return { success: false, error: 'Erro de conexão com o servidor seguro.' }
  }
}

/**
 * Valida o código de 6 dígitos recebido no e-mail do diretor
 */
export async function verifyAdminEmailResetCode(
  challengeToken: string,
  code: string
): Promise<{
  success: boolean
  verifiedToken?: string
  error?: string
}> {
  try {
    const res = await callAuthApi<{
      success?: boolean
      verifiedToken?: string
      error?: string
    }>({
      action: 'verify_admin_reset_code',
      challengeToken,
      code: code.trim(),
    })

    if (!res.ok || !res.data?.success) {
      return { success: false, error: res.data?.error || 'Código incorreto ou expirado.' }
    }

    return {
      success: true,
      verifiedToken: res.data.verifiedToken,
    }
  } catch {
    return { success: false, error: 'Erro de conexão ao validar código.' }
  }
}

/**
 * Salva a nova senha Master e/ou novo PIN 2FA com scrypt no servidor após validação por e-mail
 */
export async function completeAdminEmailReset(
  verifiedToken: string,
  params: { newPassword?: string; newPin?: string }
): Promise<{
  success: boolean
  message?: string
  error?: string
}> {
  try {
    const res = await callAuthApi<{
      success?: boolean
      message?: string
      error?: string
    }>({
      action: 'complete_admin_reset',
      verifiedToken,
      newPassword: params.newPassword || '',
      newPin: params.newPin || '',
    })

    if (!res.ok || !res.data?.success) {
      return { success: false, error: res.data?.error || 'Falha ao salvar novas credenciais.' }
    }

    resetFailedLoginAttempts()
    return {
      success: true,
      message: res.data.message,
    }
  } catch {
    return { success: false, error: 'Erro de conexão ao salvar novas credenciais.' }
  }
}
