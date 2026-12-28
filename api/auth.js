import crypto from 'node:crypto'
import {
  hashSecretScrypt,
  verifySecretScrypt,
  verifyLegacySaltedSha256,
  signJwt,
  verifyJwt,
  extractBearerToken,
  checkServerRateLimit,
  recordServerLoginFailure,
  clearServerLoginFailures,
} from './_authUtils.js'

/**
 * =========================================================================
 * ROTTA TECNOLOGIA — SERVIDOR DE AUTENTICAÇÃO SEGURA (/api/auth)
 * =========================================================================
 * Toda validação de senha (admin e clientes), geração de hash scrypt e
 * emissão de JWT ocorre 100% no servidor, usando SUPABASE_SERVICE_ROLE_KEY
 * e AUTH_JWT_SECRET (nunca expostos no código do navegador).
 * =========================================================================
 */

function getServerEnv() {
  const supabaseUrl = process.env.VITE_SUPABASE_URL || 'https://hdfjmnkdumhfnfxdxfmo.supabase.co'
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY || ''
  const jwtSecret = process.env.AUTH_JWT_SECRET || ''
  const adminEmail = (process.env.ADMIN_EMAIL || 'douglas@rottatecnologia.com.br').trim().toLowerCase()
  const adminPasswordHash = process.env.ADMIN_PASSWORD_HASH || ''
  const adminPinHash = process.env.ADMIN_PIN_HASH || ''
  const emailjsServiceId = process.env.EMAILJS_SERVICE_ID || process.env.VITE_EMAILJS_SERVICE_ID || ''
  const emailjsTemplateId = process.env.EMAILJS_TEMPLATE_ID || process.env.VITE_EMAILJS_TEMPLATE_ID || ''
  const emailjsPublicKey = process.env.EMAILJS_PUBLIC_KEY || process.env.VITE_EMAILJS_PUBLIC_KEY || ''
  const emailjsPrivateKey = process.env.EMAILJS_PRIVATE_KEY || ''
  return {
    supabaseUrl,
    serviceKey,
    jwtSecret,
    adminEmail,
    adminPasswordHash,
    adminPinHash,
    emailjsServiceId,
    emailjsTemplateId,
    emailjsPublicKey,
    emailjsPrivateKey,
  }
}

async function readJsonBody(req) {
  if (req.body && typeof req.body === 'object') return req.body
  return new Promise((resolve) => {
    let raw = ''
    req.on('data', (chunk) => {
      raw += chunk
      if (raw.length > 100_000) req.destroy()
    })
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {})
      } catch {
        resolve({})
      }
    })
    req.on('error', () => resolve({}))
  })
}

function sendJson(res, statusCode, payload) {
  res.statusCode = statusCode
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store, max-age=0')
  res.end(JSON.stringify(payload))
}

function sanitizeDoc(raw) {
  const s = String(raw || '').trim()
  if (!s || /^SEM-DOC-/i.test(s)) return ''
  return s.replace(/\s*\(#\d+\)\s*$/, '').trim()
}

function mapEmpresaRow(row) {
  const rawContact = (row.contato_responsavel || '').trim()
  return {
    id: row.id,
    name: row.razao_social,
    tradeName: row.nome_fantasia || row.razao_social,
    cnpj: sanitizeDoc(row.cnpj_cpf),
    contractNumber: row.numero_contrato || '—',
    plan: row.plano || '',
    contactPerson: rawContact.toLowerCase() === 'responsável' ? '' : rawContact,
    email: row.email || '',
    phone: row.telefone || '',
    address: row.endereco || '',
    neighborhood: row.bairro || '',
    zipCode: row.cep || '',
    stateRegistration: row.inscricao_estadual || '',
    city: row.cidade || '',
    state: row.estado || '',
    accountManager: row.gerente_conta || 'Douglas Rotta',
    managerPhone: '(46) 98803-7656',
    slaHours: Number(row.sla_horas) && Number(row.sla_horas) !== 4 ? Number(row.sla_horas) : 48,
    totalPrinters: 0,
    monthlyContractValue: Number(row.valor_mensal) || 0,
  }
}

async function supaFetch(env, path, opts = {}) {
  const res = await fetch(`${env.supabaseUrl}/rest/v1/${path}`, {
    method: opts.method || 'GET',
    headers: {
      apikey: env.serviceKey,
      Authorization: `Bearer ${env.serviceKey}`,
      'Content-Type': 'application/json',
      ...(opts.headers || {}),
    },
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  })
  const text = await res.text()
  let data = null
  try {
    data = text ? JSON.parse(text) : null
  } catch {
    data = text
  }
  return { ok: res.ok, status: res.status, data }
}

function maskEmail(email) {
  if (!email || !email.includes('@')) return ''
  const [user, domain] = email.split('@')
  return `${user.slice(0, Math.min(2, user.length))}***@${domain}`
}

async function sendVerificationEmailServer(env, { toEmail, toName, code, expiresMinutes = 10, portalUrl }) {
  if (!env.emailjsServiceId || !env.emailjsTemplateId || !env.emailjsPublicKey) {
    return {
      ok: false,
      status: 500,
      error: 'Serviço EmailJS não configurado nas variáveis de ambiente do servidor.',
    }
  }

  const emailPayload = {
    service_id: env.emailjsServiceId,
    template_id: env.emailjsTemplateId,
    user_id: env.emailjsPublicKey,
    ...(env.emailjsPrivateKey ? { accessToken: env.emailjsPrivateKey } : {}),
    template_params: {
      to_email: toEmail,
      to_name: toName,
      verification_code: code,
      expires_minutes: expiresMinutes,
      company_name: 'Rotta Tecnologia',
      support_phone: '(46) 98803-7656',
      portal_url: portalUrl || 'https://rottatecnologia.com.br/#/portal',
    },
  }

  const emailRes = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(emailPayload),
  })

  if (!emailRes.ok) {
    const errText = await emailRes.text().catch(() => '')
    const isNonBrowserBlocked =
      emailRes.status === 403 || errText.toLowerCase().includes('non-browser')
    return {
      ok: false,
      status: 502,
      error: isNonBrowserBlocked
        ? 'No painel do EmailJS (Account → Security), ative o modo "Hybrid" e configure EMAILJS_PRIVATE_KEY no servidor para envio seguro.'
        : `Não foi possível enviar o e-mail de verificação (${emailRes.status}). Tente novamente em instantes.`,
    }
  }

  return { ok: true, status: 200 }
}

/**
 * Carrega as credenciais ativas do Administrador Master.
 * Prioriza a tabela trancada `admin_credenciais` no Supabase (atualizada pelo próprio diretor);
 * se ainda não houver alteração personalizada, usa o fallback seguro das variáveis de ambiente.
 */
async function loadActiveAdminCredentials(env) {
  try {
    const res = await supaFetch(env, 'admin_credenciais?id=eq.master-admin&select=email,name,password_hash,pin_hash,updated_at')
    if (res.ok && Array.isArray(res.data) && res.data.length > 0) {
      const row = res.data[0]
      if (row.password_hash && row.pin_hash) {
        return {
          source: 'database',
          email: String(row.email || env.adminEmail).trim().toLowerCase(),
          name: String(row.name || 'Douglas Rotta').trim(),
          passwordHash: String(row.password_hash),
          pinHash: String(row.pin_hash),
          updatedAt: row.updated_at || null,
        }
      }
    }
  } catch {
    // Fallback automático para env vars se a tabela ainda não foi criada
  }

  return {
    source: 'env',
    email: env.adminEmail,
    name: 'Douglas Rotta',
    passwordHash: env.adminPasswordHash,
    pinHash: env.adminPinHash,
    updatedAt: null,
  }
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization')

  if (req.method === 'OPTIONS') {
    res.statusCode = 204
    res.end()
    return
  }

  if (req.method !== 'POST') {
    return sendJson(res, 405, { success: false, error: 'Method not allowed' })
  }

  const env = getServerEnv()
  if (!env.jwtSecret) {
    return sendJson(res, 500, {
      success: false,
      error: 'AUTH_JWT_SECRET não configurado nas variáveis de ambiente do servidor.',
    })
  }

  const body = await readJsonBody(req)
  const action = String(body.action || '').trim()
  const clientIp =
    String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'local').split(',')[0].trim()

  try {
    // ── 1. VERIFICAR SESSÃO / TOKEN ──
    if (action === 'verify_session') {
      const token = body.token || extractBearerToken(req)
      const result = verifyJwt(token, env.jwtSecret)
      return sendJson(res, result.valid ? 200 : 401, {
        valid: result.valid,
        reason: result.reason,
        payload: result.valid ? result.payload : undefined,
      })
    }

    // ── 2. LOGIN UNIFICADO (ADMIN COM 2FA PIN + CLIENTES COM SCRYPT) ──
    if (action === 'login') {
      const identifier = String(body.identifier || '').trim()
      const rawPassword = String(body.password || '')
      const securityPin = body.securityPin !== undefined ? String(body.securityPin).trim() : ''
      const targetRole = String(body.targetRole || 'auto')

      const rateKey = `${clientIp}:${identifier.toLowerCase()}`
      const rateCheck = checkServerRateLimit(rateKey)
      if (rateCheck.locked) {
        return sendJson(res, 429, {
          success: false,
          error: `Muitas tentativas incorretas. Aguarde ${rateCheck.remainingSeconds} segundos.`,
          remainingSeconds: rateCheck.remainingSeconds,
        })
      }

      const cleanId = identifier.toLowerCase().replace(/[^a-z0-9@.]/g, '')
      const isAdminEmail = cleanId === env.adminEmail || cleanId === 'douglas' || cleanId === 'admin'

      // 2A. Autenticação Master (Diretoria — exige senha scrypt + PIN 2FA)
      if (targetRole === 'admin' || isAdminEmail) {
        const adminCreds = await loadActiveAdminCredentials(env)

        if (!adminCreds.passwordHash || !adminCreds.pinHash) {
          return sendJson(res, 500, {
            success: false,
            error: 'Credenciais de administrador (ADMIN_PASSWORD_HASH / ADMIN_PIN_HASH) não configuradas no servidor.',
          })
        }

        if (cleanId !== adminCreds.email && cleanId !== env.adminEmail && cleanId !== 'douglas') {
          recordServerLoginFailure(rateKey)
          return sendJson(res, 401, {
            success: false,
            error: 'Identificador de administrador não autorizado.',
          })
        }

        // 1º fator: valida a senha Master com scrypt antes de qualquer etapa de PIN
        const passOk = verifySecretScrypt(rawPassword, adminCreds.passwordHash)
        if (!passOk) {
          const fail = recordServerLoginFailure(rateKey)
          return sendJson(res, 401, {
            success: false,
            error: fail.locked
              ? 'Muitas tentativas incorretas. Acesso bloqueado por 2 minutos.'
              : `Credenciais incorretas. Restam ${fail.remainingAttempts} tentativa(s).`,
          })
        }

        // Login unificado pela tela padrão: senha válida, mas PIN ainda não informado → abre desafio de PIN (3 min)
        if (!securityPin) {
          const pinChallengeToken = signJwt(
            {
              purpose: 'admin_pin_challenge',
              email: adminCreds.email,
              name: adminCreds.name,
            },
            env.jwtSecret,
            3 * 60
          )
          return sendJson(res, 200, {
            success: false,
            requiresPin: true,
            pinChallengeToken,
            adminName: adminCreds.name,
          })
        }

        // 2º fator: valida PIN Master com scrypt
        const pinOk = verifySecretScrypt(securityPin, adminCreds.pinHash)
        if (!pinOk) {
          const fail = recordServerLoginFailure(rateKey)
          return sendJson(res, 401, {
            success: false,
            error: fail.locked
              ? 'Muitas tentativas incorretas. Acesso bloqueado por 2 minutos.'
              : `PIN de segurança incorreto. Restam ${fail.remainingAttempts} tentativa(s).`,
          })
        }

        clearServerLoginFailures(rateKey)
        const token = signJwt(
          {
            sub: 'user-douglas',
            role: 'admin',
            companyId: 'rotta-admin-context',
            name: adminCreds.name,
          },
          env.jwtSecret,
          24 * 3600
        )

        return sendJson(res, 200, {
          success: true,
          role: 'admin',
          token,
          user: {
            id: 'user-douglas',
            identifier: adminCreds.email,
            name: adminCreds.name,
            role: 'admin',
            companyId: 'rotta-admin-context',
          },
        })
      }

      // 2B. Autenticação de Cliente (busca usuarios_portal e empresas no servidor)
      const [usersRes, companiesRes] = await Promise.all([
        supaFetch(env, 'usuarios_portal?select=*'),
        supaFetch(env, 'empresas?select=*'),
      ])

      const allUsers = Array.isArray(usersRes.data) ? usersRes.data : []
      const allCompanies = Array.isArray(companiesRes.data) ? companiesRes.data : []
      const numericInput = identifier.replace(/\D/g, '')

      let matchedCompanyRow = null
      let matchedUserRow = allUsers.find((u) => {
        if (u.role !== 'client') return false
        const uClean = String(u.identifier || '').toLowerCase().trim()
        const uNum = uClean.replace(/\D/g, '')
        if (uClean === cleanId) return true
        if (numericInput.length >= 11 && uNum && uNum === numericInput) return true
        return false
      })

      if (!matchedUserRow && numericInput.length >= 11) {
        matchedCompanyRow = allCompanies.find(
          (c) => sanitizeDoc(c.cnpj_cpf).replace(/\D/g, '') === numericInput
        )
        if (matchedCompanyRow) {
          matchedUserRow = allUsers.find(
            (u) => u.role === 'client' && u.empresa_id === matchedCompanyRow.id
          )
        }
      }

      if (!matchedUserRow) {
        // Verifica se a empresa existe mas ainda não ativou Primeiro Acesso
        const compByEmailOrDoc =
          matchedCompanyRow ||
          allCompanies.find((c) => {
            const cDoc = sanitizeDoc(c.cnpj_cpf).replace(/\D/g, '')
            const cEmail = String(c.email || '').toLowerCase().trim()
            return (
              (numericInput.length >= 11 && cDoc === numericInput) ||
              (cleanId.includes('@') && cEmail === cleanId)
            )
          })

        if (compByEmailOrDoc) {
          return sendJson(res, 401, {
            success: false,
            needsFirstAccess: true,
            companyName: compByEmailOrDoc.nome_fantasia || compByEmailOrDoc.razao_social,
            error: `Identificamos o contrato da empresa ${compByEmailOrDoc.nome_fantasia || compByEmailOrDoc.razao_social}! Clique em "Ativar com CNPJ/CPF" abaixo para criar sua senha.`,
          })
        }

        recordServerLoginFailure(rateKey)
        return sendJson(res, 401, {
          success: false,
          error: 'CNPJ, CPF ou E-mail não localizado ou senha ainda não ativada. Use "Ativar com CNPJ/CPF".',
        })
      }

      // Verifica senha com scrypt (ou migra automaticamente contas legadas SHA-256)
      let passValid = false
      let needsUpgradeToScrypt = false
      if (String(matchedUserRow.password_hash || '').startsWith('scrypt$')) {
        passValid = verifySecretScrypt(rawPassword, matchedUserRow.password_hash)
      } else {
        passValid = verifyLegacySaltedSha256(rawPassword, matchedUserRow.salt, matchedUserRow.password_hash)
        needsUpgradeToScrypt = passValid
      }

      if (!passValid) {
        const fail = recordServerLoginFailure(rateKey)
        return sendJson(res, 401, {
          success: false,
          error: fail.locked
            ? 'Muitas tentativas incorretas. Acesso bloqueado por 2 minutos.'
            : `Senha incorreta. Restam ${fail.remainingAttempts} tentativa(s).`,
        })
      }

      // Auto-upgrade silencioso de SHA-256 legado para scrypt
      if (needsUpgradeToScrypt) {
        const upgradedHash = hashSecretScrypt(rawPassword)
        supaFetch(env, `usuarios_portal?id=eq.${encodeURIComponent(matchedUserRow.id)}`, {
          method: 'PATCH',
          body: {
            salt: 'scrypt-embedded',
            password_hash: upgradedHash,
            updated_at: new Date().toISOString(),
          },
        }).catch(() => {})
      }

      clearServerLoginFailures(rateKey)

      const companyRow =
        matchedCompanyRow || allCompanies.find((c) => c.id === matchedUserRow.empresa_id)
      const company = companyRow ? mapEmpresaRow(companyRow) : null

      const token = signJwt(
        {
          sub: matchedUserRow.id,
          role: 'client',
          companyId: matchedUserRow.empresa_id,
          name: matchedUserRow.name,
        },
        env.jwtSecret,
        24 * 3600
      )

      return sendJson(res, 200, {
        success: true,
        role: 'client',
        token,
        company,
        user: {
          id: matchedUserRow.id,
          identifier: matchedUserRow.identifier,
          name: matchedUserRow.name,
          role: 'client',
          companyId: matchedUserRow.empresa_id,
        },
      })
    }

    // ── 2C. VERIFICAR PIN MASTER (2º FATOR DO LOGIN UNIFICADO) ──
    if (action === 'verify_admin_pin') {
      const rateKey = `${clientIp}:admin-pin`
      const rateCheck = checkServerRateLimit(rateKey)
      if (rateCheck.locked) {
        return sendJson(res, 429, {
          success: false,
          error: `Muitas tentativas incorretas. Aguarde ${rateCheck.remainingSeconds} segundos.`,
          remainingSeconds: rateCheck.remainingSeconds,
        })
      }

      const pinChallengeToken = String(body.pinChallengeToken || '')
      const securityPin = String(body.securityPin || '').trim()

      const verified = verifyJwt(pinChallengeToken, env.jwtSecret)
      if (!verified.valid || verified.payload?.purpose !== 'admin_pin_challenge') {
        return sendJson(res, 401, {
          success: false,
          error: 'Sessão de confirmação expirada. Digite seu e-mail e senha novamente.',
        })
      }

      if (!/^\d{4,6}$/.test(securityPin)) {
        return sendJson(res, 400, {
          success: false,
          error: 'Digite o PIN de Segurança Master (4 a 6 dígitos).',
        })
      }

      const adminCreds = await loadActiveAdminCredentials(env)
      if (!adminCreds.pinHash) {
        return sendJson(res, 500, {
          success: false,
          error: 'PIN Master não configurado no servidor.',
        })
      }

      const pinOk = verifySecretScrypt(securityPin, adminCreds.pinHash)
      if (!pinOk) {
        const fail = recordServerLoginFailure(rateKey)
        return sendJson(res, 401, {
          success: false,
          error: fail.locked
            ? 'Muitas tentativas incorretas. Acesso bloqueado por 2 minutos.'
            : `PIN incorreto. Restam ${fail.remainingAttempts} tentativa(s).`,
        })
      }

      clearServerLoginFailures(rateKey)
      clearServerLoginFailures(`${clientIp}:${adminCreds.email}`)

      const token = signJwt(
        {
          sub: 'user-douglas',
          role: 'admin',
          companyId: 'rotta-admin-context',
          name: adminCreds.name,
        },
        env.jwtSecret,
        24 * 3600
      )

      return sendJson(res, 200, {
        success: true,
        role: 'admin',
        token,
        user: {
          id: 'user-douglas',
          identifier: adminCreds.email,
          name: adminCreds.name,
          role: 'admin',
          companyId: 'rotta-admin-context',
        },
      })
    }

    // ── 3. VERIFICAR ELEGIBILIDADE DE PRIMEIRO ACESSO (CNPJ/CPF) ──
    if (action === 'check_first_access') {
      const input = String(body.documentOrEmail || '').trim()
      const cleanDoc = input.replace(/\D/g, '')
      const cleanEmail = input.toLowerCase()

      if (!input || (cleanDoc.length < 11 && !cleanEmail.includes('@'))) {
        return sendJson(res, 400, {
          success: false,
          error: 'Informe o CNPJ (14 dígitos), CPF (11 dígitos) ou e-mail cadastrado no contrato.',
        })
      }

      const [companiesRes, usersRes] = await Promise.all([
        supaFetch(env, 'empresas?select=*'),
        supaFetch(env, 'usuarios_portal?select=id,empresa_id,identifier,role'),
      ])
      const allCompanies = Array.isArray(companiesRes.data) ? companiesRes.data : []
      const allUsers = Array.isArray(usersRes.data) ? usersRes.data : []

      const foundComp = allCompanies.find((c) => {
        const compDoc = sanitizeDoc(c.cnpj_cpf).replace(/\D/g, '')
        const compEmail = String(c.email || '').toLowerCase().trim()
        if (cleanDoc.length >= 11 && compDoc === cleanDoc) return true
        if (cleanEmail.includes('@') && compEmail === cleanEmail) return true
        return false
      })

      if (!foundComp) {
        return sendJson(res, 404, {
          success: false,
          error:
            'Contrato ou CNPJ/CPF não encontrado na base da Rotta Tecnologia. Verifique os números ou fale com nosso suporte.',
        })
      }

      const compDocClean = sanitizeDoc(foundComp.cnpj_cpf).replace(/\D/g, '')
      const alreadyHasPassword = allUsers.some(
        (u) =>
          u.role === 'client' &&
          (u.empresa_id === foundComp.id ||
            (compDocClean.length >= 11 && String(u.identifier || '').replace(/\D/g, '') === compDocClean))
      )

      const company = mapEmpresaRow(foundComp)
      return sendJson(res, 200, {
        success: true,
        alreadyHasPassword,
        hasEmail: Boolean(company.email && company.email.includes('@')),
        maskedEmail: maskEmail(company.email),
        company,
      })
    }

    // ── 3B. ENVIAR CÓDIGO DE 6 DÍGITOS PARA PRIMEIRO ACESSO DO CLIENTE (100% SERVER-SIDE) ──
    if (action === 'send_first_access_code') {
      const rateKey = `${clientIp}:client-fa-send`
      const rateCheck = checkServerRateLimit(rateKey)
      if (rateCheck.locked) {
        return sendJson(res, 429, {
          success: false,
          error: `Muitas solicitações seguidas. Aguarde ${rateCheck.remainingSeconds} segundos.`,
        })
      }

      const companyId = String(body.companyId || '').trim()
      const customEmail = String(body.email || '').trim().toLowerCase()
      if (!companyId) {
        return sendJson(res, 400, { success: false, error: 'Empresa contratante não informada.' })
      }

      const compRes = await supaFetch(env, `empresas?id=eq.${encodeURIComponent(companyId)}&select=*`)
      const compRow = Array.isArray(compRes.data) ? compRes.data[0] : null
      if (!compRow) {
        return sendJson(res, 404, { success: false, error: 'Empresa contratante não encontrada.' })
      }

      const registeredEmail = String(compRow.email || '').trim().toLowerCase()
      // Segurança: se a empresa JÁ tem e-mail oficial no contrato, o código vai SEMPRE para o e-mail oficial!
      // Só permite informar um novo e-mail se o cadastro da empresa ainda não tiver e-mail cadastrado.
      const targetEmail = registeredEmail.includes('@')
        ? registeredEmail
        : customEmail.includes('@')
          ? customEmail
          : ''

      if (!targetEmail) {
        return sendJson(res, 400, {
          success: false,
          error: 'Informe um e-mail corporativo válido para receber o código de ativação.',
        })
      }

      const code = String(crypto.randomInt(100000, 1000000))
      const codeHash = hashSecretScrypt(code)
      const companyName = compRow.nome_fantasia || compRow.razao_social || 'Cliente Rotta'

      const mailRes = await sendVerificationEmailServer(env, {
        toEmail: targetEmail,
        toName: `${compRow.contato_responsavel || companyName} (${companyName})`,
        code,
        expiresMinutes: 15,
        portalUrl: 'https://rottatecnologia.com.br/#/portal',
      })

      if (!mailRes.ok) {
        return sendJson(res, mailRes.status, { success: false, error: mailRes.error })
      }

      const challengeToken = signJwt(
        {
          purpose: 'client_fa_challenge',
          companyId: compRow.id,
          email: targetEmail,
          codeHash,
        },
        env.jwtSecret,
        15 * 60
      )

      return sendJson(res, 200, {
        success: true,
        maskedEmail: maskEmail(targetEmail),
        challengeToken,
        message: `Código de ativação enviado para ${maskEmail(targetEmail)}. Válido por 15 minutos.`,
      })
    }

    // ── 3C. VALIDAR CÓDIGO DE 6 DÍGITOS DO PRIMEIRO ACESSO NO SERVIDOR ──
    if (action === 'verify_first_access_code') {
      const rateKey = `${clientIp}:client-fa-verify`
      const rateCheck = checkServerRateLimit(rateKey)
      if (rateCheck.locked) {
        return sendJson(res, 429, {
          success: false,
          error: `Muitas tentativas incorretas. Aguarde ${rateCheck.remainingSeconds} segundos e solicite um novo código.`,
        })
      }

      const challengeToken = String(body.challengeToken || '')
      const codeInput = String(body.code || '').trim()

      const verified = verifyJwt(challengeToken, env.jwtSecret)
      if (!verified.valid || verified.payload?.purpose !== 'client_fa_challenge') {
        return sendJson(res, 401, {
          success: false,
          error: 'O código de ativação expirou (validade de 15 min). Solicite um novo código.',
        })
      }

      if (!/^\d{6}$/.test(codeInput)) {
        return sendJson(res, 400, {
          success: false,
          error: 'Digite os 6 dígitos numéricos enviados para o seu e-mail.',
        })
      }

      const codeOk = verifySecretScrypt(codeInput, verified.payload.codeHash)
      if (!codeOk) {
        const fail = recordServerLoginFailure(rateKey)
        return sendJson(res, 401, {
          success: false,
          error: fail.locked
            ? 'Número máximo de tentativas excedido. Solicite um novo código por segurança.'
            : `Código de verificação incorreto. Restam ${fail.remainingAttempts} tentativa(s).`,
        })
      }

      clearServerLoginFailures(rateKey)
      const verifiedToken = signJwt(
        {
          purpose: 'client_fa_verified',
          companyId: verified.payload.companyId,
          email: verified.payload.email,
        },
        env.jwtSecret,
        15 * 60
      )

      return sendJson(res, 200, { success: true, verifiedToken })
    }

    // ── 3D. ENVIAR CÓDIGO DE 6 DÍGITOS PARA RECUPERAÇÃO DE SENHA DO CLIENTE (100% SERVER-SIDE) ──
    if (action === 'send_client_reset_code') {
      const rateKey = `${clientIp}:client-reset-send`
      const rateCheck = checkServerRateLimit(rateKey)
      if (rateCheck.locked) {
        return sendJson(res, 429, {
          success: false,
          error: `Muitas solicitações seguidas. Aguarde ${rateCheck.remainingSeconds} segundos.`,
        })
      }

      const cleanEmail = String(body.email || '').trim().toLowerCase()
      if (!cleanEmail || !cleanEmail.includes('@')) {
        return sendJson(res, 400, {
          success: false,
          error: 'Por favor, informe um endereço de e-mail corporativo válido.',
        })
      }

      const usersRes = await supaFetch(env, 'usuarios_portal?select=id,empresa_id,identifier,name,role')
      const allUsers = Array.isArray(usersRes.data) ? usersRes.data : []
      const foundUser = allUsers.find(
        (u) => u.role === 'client' && String(u.identifier || '').toLowerCase().trim() === cleanEmail
      )

      if (!foundUser) {
        return sendJson(res, 404, {
          success: false,
          error:
            'E-mail corporativo não localizado na base de clientes ativados da Rotta. Verifique o endereço ou use "Ativar com CNPJ/CPF".',
        })
      }

      const code = String(crypto.randomInt(100000, 1000000))
      const codeHash = hashSecretScrypt(code)

      const mailRes = await sendVerificationEmailServer(env, {
        toEmail: cleanEmail,
        toName: foundUser.name || 'Cliente Rotta Tecnologia',
        code,
        expiresMinutes: 10,
        portalUrl: 'https://rottatecnologia.com.br/#/portal',
      })

      if (!mailRes.ok) {
        return sendJson(res, mailRes.status, { success: false, error: mailRes.error })
      }

      const challengeToken = signJwt(
        {
          purpose: 'client_reset_challenge',
          email: cleanEmail,
          userId: foundUser.id,
          empresaId: foundUser.empresa_id || '',
          codeHash,
        },
        env.jwtSecret,
        10 * 60
      )

      return sendJson(res, 200, {
        success: true,
        maskedEmail: maskEmail(cleanEmail),
        challengeToken,
        message: `Código de verificação enviado para ${maskEmail(cleanEmail)}. Válido por 10 minutos.`,
      })
    }

    // ── 3E. VALIDAR CÓDIGO DE 6 DÍGITOS DA RECUPERAÇÃO DE SENHA DO CLIENTE ──
    if (action === 'verify_client_reset_code') {
      const rateKey = `${clientIp}:client-reset-verify`
      const rateCheck = checkServerRateLimit(rateKey)
      if (rateCheck.locked) {
        return sendJson(res, 429, {
          success: false,
          error: `Muitas tentativas incorretas. Aguarde ${rateCheck.remainingSeconds} segundos e solicite um novo código.`,
        })
      }

      const challengeToken = String(body.challengeToken || '')
      const codeInput = String(body.code || '').trim()

      const verified = verifyJwt(challengeToken, env.jwtSecret)
      if (!verified.valid || verified.payload?.purpose !== 'client_reset_challenge') {
        return sendJson(res, 401, {
          success: false,
          error: 'O código de verificação expirou (validade de 10 min). Solicite um novo código.',
        })
      }

      if (!/^\d{6}$/.test(codeInput)) {
        return sendJson(res, 400, {
          success: false,
          error: 'Digite os 6 dígitos numéricos enviados para o seu e-mail.',
        })
      }

      const codeOk = verifySecretScrypt(codeInput, verified.payload.codeHash)
      if (!codeOk) {
        const fail = recordServerLoginFailure(rateKey)
        return sendJson(res, 401, {
          success: false,
          error: fail.locked
            ? 'Número máximo de tentativas excedido. Solicite um novo código por segurança.'
            : `Código de verificação incorreto. Restam ${fail.remainingAttempts} tentativa(s).`,
        })
      }

      clearServerLoginFailures(rateKey)
      const verifiedToken = signJwt(
        {
          purpose: 'client_reset_verified',
          email: verified.payload.email,
          userId: verified.payload.userId,
          empresaId: verified.payload.empresaId || '',
        },
        env.jwtSecret,
        10 * 60
      )

      return sendJson(res, 200, { success: true, verifiedToken })
    }

    // ── 4. CONCLUIR PRIMEIRO ACESSO (EXIGE verifiedToken ASSINADO) OU AUTO-CADASTRO NOVO ──
    if (action === 'complete_first_access') {
      const verifiedToken = String(body.verifiedToken || '')
      const rawPassword = String(body.password || '')

      const verified = verifyJwt(verifiedToken, env.jwtSecret)
      if (!verified.valid || verified.payload?.purpose !== 'client_fa_verified') {
        return sendJson(res, 401, {
          success: false,
          error: 'Validação por e-mail expirada ou ausente. Valide o código de 6 dígitos novamente.',
        })
      }

      if (rawPassword.length < 6) {
        return sendJson(res, 400, {
          success: false,
          error: 'A senha deve ter no mínimo 6 caracteres.',
        })
      }

      const companyId = String(verified.payload.companyId || '').trim()
      const verifiedEmail = String(verified.payload.email || '').trim().toLowerCase()

      const compRes = await supaFetch(env, `empresas?id=eq.${encodeURIComponent(companyId)}&select=*`)
      const compRow = Array.isArray(compRes.data) ? compRes.data[0] : null
      if (!compRow) {
        return sendJson(res, 404, { success: false, error: 'Empresa contratante não encontrada.' })
      }

      const company = mapEmpresaRow(compRow)
      const cleanCnpj = sanitizeDoc(compRow.cnpj_cpf).replace(/\D/g, '')
      const primaryIdentifier = verifiedEmail.includes('@') ? verifiedEmail : cleanCnpj
      const secondaryIdentifier =
        verifiedEmail.includes('@') && cleanCnpj && cleanCnpj !== verifiedEmail ? cleanCnpj : ''

      const passwordHash = hashSecretScrypt(rawPassword)
      const nowIso = new Date().toISOString()
      const baseTs = Date.now()
      const userId = `user-${baseTs}`

      const rowsToUpsert = [
        {
          id: userId,
          empresa_id: companyId,
          identifier: primaryIdentifier,
          name: company.name,
          role: 'client',
          salt: 'scrypt-embedded',
          password_hash: passwordHash,
          updated_at: nowIso,
        },
      ]

      if (secondaryIdentifier) {
        rowsToUpsert.push({
          id: `user-${baseTs}-doc`,
          empresa_id: companyId,
          identifier: secondaryIdentifier,
          name: company.name,
          role: 'client',
          salt: 'scrypt-embedded',
          password_hash: passwordHash,
          updated_at: nowIso,
        })
      }

      const upsertRes = await supaFetch(env, 'usuarios_portal?on_conflict=identifier', {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: rowsToUpsert,
      })

      if (!upsertRes.ok) {
        return sendJson(res, 500, {
          success: false,
          error: 'Falha ao salvar credencial segura no banco de dados.',
        })
      }

      if (verifiedEmail.includes('@') && !String(compRow.email || '').includes('@')) {
        await supaFetch(env, `empresas?id=eq.${encodeURIComponent(companyId)}`, {
          method: 'PATCH',
          body: { email: verifiedEmail, updated_at: nowIso },
        }).catch(() => {})
        company.email = verifiedEmail
      }

      const token = signJwt(
        { sub: userId, role: 'client', companyId, name: company.name },
        env.jwtSecret,
        24 * 3600
      )

      return sendJson(res, 200, {
        success: true,
        token,
        company,
        user: { id: userId, identifier: primaryIdentifier, name: company.name, role: 'client', companyId },
      })
    }

    if (action === 'register_client') {
      const companyId = String(body.companyId || '').trim()
      const identifier = String(body.identifier || '').trim().toLowerCase()
      const secondaryIdentifier = String(body.secondaryIdentifier || '').trim().toLowerCase()
      const name = String(body.name || 'Cliente Rotta').trim()
      const rawPassword = String(body.password || '')
      const emailToSave = String(body.email || '').trim().toLowerCase()

      if (!companyId || !identifier || rawPassword.length < 6) {
        return sendJson(res, 400, {
          success: false,
          error: 'Dados inválidos. A senha deve ter no mínimo 6 caracteres.',
        })
      }

      // Impede sobrescrever conta existente de outra empresa pelo endpoint de cadastro aberto
      const existingUsersRes = await supaFetch(env, 'usuarios_portal?select=id,identifier,empresa_id')
      const existingUsers = Array.isArray(existingUsersRes.data) ? existingUsersRes.data : []
      const conflict = existingUsers.find((u) => {
        const uId = String(u.identifier || '').toLowerCase().trim()
        return uId === identifier || (secondaryIdentifier && uId === secondaryIdentifier)
      })
      if (conflict) {
        return sendJson(res, 409, {
          success: false,
          error: 'Já existe uma conta cadastrada com este e-mail ou CNPJ/CPF. Faça login ou recupere a senha.',
        })
      }

      const passwordHash = hashSecretScrypt(rawPassword)
      const nowIso = new Date().toISOString()
      const baseTs = Date.now()
      const userId = `user-${baseTs}`

      if (body.company && typeof body.company === 'object') {
        const c = body.company
        await supaFetch(env, 'empresas?on_conflict=id', {
          method: 'POST',
          headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
          body: {
            id: companyId,
            razao_social: String(c.name || name).trim(),
            nome_fantasia: String(c.tradeName || c.name || name).trim(),
            cnpj_cpf: sanitizeDoc(c.cnpj) || null,
            numero_contrato: c.contractNumber || null,
            plano: c.plan || '',
            contato_responsavel: String(c.contactPerson || name).trim(),
            email: emailToSave || String(c.email || '').trim().toLowerCase(),
            telefone: String(c.phone || '').trim(),
            endereco: String(c.address || '').trim(),
            cidade: String(c.city || '').trim(),
            estado: String(c.state || '').trim(),
            gerente_conta: 'Douglas Rotta',
            sla_horas: 48,
            valor_mensal: 0,
            origem_dados: 'manual',
            updated_at: nowIso,
          },
        }).catch(() => {})
      }

      const rowsToUpsert = [
        {
          id: userId,
          empresa_id: companyId,
          identifier,
          name,
          role: 'client',
          salt: 'scrypt-embedded',
          password_hash: passwordHash,
          updated_at: nowIso,
        },
      ]

      if (secondaryIdentifier && secondaryIdentifier !== identifier) {
        rowsToUpsert.push({
          id: `user-${baseTs}-doc`,
          empresa_id: companyId,
          identifier: secondaryIdentifier,
          name,
          role: 'client',
          salt: 'scrypt-embedded',
          password_hash: passwordHash,
          updated_at: nowIso,
        })
      }

      const upsertRes = await supaFetch(env, 'usuarios_portal?on_conflict=identifier', {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: rowsToUpsert,
      })

      if (!upsertRes.ok) {
        return sendJson(res, 500, {
          success: false,
          error: 'Falha ao salvar credencial segura no banco de dados.',
        })
      }

      const token = signJwt(
        { sub: userId, role: 'client', companyId, name },
        env.jwtSecret,
        24 * 3600
      )

      return sendJson(res, 200, {
        success: true,
        token,
        user: { id: userId, identifier, name, role: 'client', companyId },
      })
    }

    // ── 5. REDEFINIR SENHA DE CLIENTE COM SCRYPT NO SERVIDOR (EXIGE verifiedToken ASSINADO) ──
    if (action === 'reset_password') {
      const verifiedToken = String(body.verifiedToken || '')
      const newPassword = String(body.newPassword || '')

      const verified = verifyJwt(verifiedToken, env.jwtSecret)
      if (!verified.valid || verified.payload?.purpose !== 'client_reset_verified') {
        return sendJson(res, 401, {
          success: false,
          error: 'Validação de código expirada ou ausente. Solicite um novo código por e-mail.',
        })
      }

      if (newPassword.length < 6) {
        return sendJson(res, 400, {
          success: false,
          error: 'A nova senha deve ter no mínimo 6 caracteres.',
        })
      }

      const newHash = hashSecretScrypt(newPassword)
      const empresaId = String(verified.payload.empresaId || '').trim()
      const userId = String(verified.payload.userId || '').trim()

      const filterQuery = empresaId
        ? `usuarios_portal?empresa_id=eq.${encodeURIComponent(empresaId)}&role=eq.client`
        : `usuarios_portal?id=eq.${encodeURIComponent(userId)}&role=eq.client`

      const patchRes = await supaFetch(env, filterQuery, {
        method: 'PATCH',
        body: {
          salt: 'scrypt-embedded',
          password_hash: newHash,
          updated_at: new Date().toISOString(),
        },
      })

      if (!patchRes.ok) {
        return sendJson(res, 500, { success: false, error: 'Erro ao atualizar senha.' })
      }

      return sendJson(res, 200, { success: true })
    }

    // ── 6. SOLICITAR REDEFINIÇÃO DE SENHA / PIN MASTER POR E-MAIL (100% SERVER-SIDE) ──
    // O código de 6 dígitos é gerado no servidor e enviado diretamente para o e-mail
    // do administrador via EmailJS — NUNCA é devolvido na resposta HTTP para o navegador.
    if (action === 'request_admin_reset') {
      const rateKey = `${clientIp}:admin-reset-send`
      const rateCheck = checkServerRateLimit(rateKey)
      if (rateCheck.locked) {
        return sendJson(res, 429, {
          success: false,
          error: `Muitas solicitações seguidas. Aguarde ${rateCheck.remainingSeconds} segundos.`,
        })
      }

      const adminCreds = await loadActiveAdminCredentials(env)
      const targetEmail = adminCreds.email

      // Validação opcional se o usuário digitou o e-mail na tela
      const typedEmail = String(body.email || '').trim().toLowerCase()
      if (typedEmail && typedEmail !== targetEmail) {
        recordServerLoginFailure(rateKey)
        return sendJson(res, 401, {
          success: false,
          error: 'O e-mail informado não corresponde ao e-mail Master cadastrado.',
        })
      }

      if (!env.emailjsServiceId || !env.emailjsTemplateId || !env.emailjsPublicKey) {
        return sendJson(res, 500, {
          success: false,
          error: 'Serviço EmailJS não configurado nas variáveis de ambiente do servidor.',
        })
      }

      // Código criptograficamente aleatório de 6 dígitos (nunca exposto ao navegador)
      const code = String(crypto.randomInt(100000, 1000000))
      const codeHash = hashSecretScrypt(code)

      const emailPayload = {
        service_id: env.emailjsServiceId,
        template_id: env.emailjsTemplateId,
        user_id: env.emailjsPublicKey,
        ...(env.emailjsPrivateKey ? { accessToken: env.emailjsPrivateKey } : {}),
        template_params: {
          to_email: targetEmail,
          to_name: `${adminCreds.name} (Acesso Master)`,
          verification_code: code,
          expires_minutes: 10,
          company_name: 'Rotta Tecnologia',
          support_phone: '(46) 98803-7656',
          portal_url: 'https://rottatecnologia.com.br/#/diretoria',
        },
      }

      const emailRes = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(emailPayload),
      })

      if (!emailRes.ok) {
        const errText = await emailRes.text().catch(() => '')
        const isNonBrowserBlocked =
          emailRes.status === 403 || errText.toLowerCase().includes('non-browser')
        return sendJson(res, 502, {
          success: false,
          error: isNonBrowserBlocked
            ? 'Por segurança, o código Master só é enviado pelo servidor. No painel do EmailJS (Account → Security), ative "Allow EmailJS API for non-browser applications" e adicione a Private Key em EMAILJS_PRIVATE_KEY na Vercel.'
            : `Não foi possível enviar o e-mail de verificação (${emailRes.status}). Tente novamente em instantes.`,
        })
      }

      // Token assinado de desafio (expira em 10 min; contém apenas o hash scrypt do código)
      const challengeToken = signJwt(
        {
          purpose: 'admin_reset_challenge',
          email: targetEmail,
          codeHash,
        },
        env.jwtSecret,
        10 * 60
      )

      return sendJson(res, 200, {
        success: true,
        maskedEmail: maskEmail(targetEmail),
        challengeToken,
        message: `Código de 6 dígitos enviado para ${maskEmail(targetEmail)}. Válido por 10 minutos.`,
      })
    }

    // ── 7. VALIDAR CÓDIGO DE 6 DÍGITOS RECEBIDO NO E-MAIL DO ADMIN ──
    if (action === 'verify_admin_reset_code') {
      const rateKey = `${clientIp}:admin-reset-verify`
      const rateCheck = checkServerRateLimit(rateKey)
      if (rateCheck.locked) {
        return sendJson(res, 429, {
          success: false,
          error: `Muitas tentativas incorretas. Aguarde ${rateCheck.remainingSeconds} segundos e solicite um novo código.`,
        })
      }

      const challengeToken = String(body.challengeToken || '')
      const codeInput = String(body.code || '').trim()

      const verified = verifyJwt(challengeToken, env.jwtSecret)
      if (!verified.valid || verified.payload?.purpose !== 'admin_reset_challenge') {
        return sendJson(res, 401, {
          success: false,
          error: 'Sessão de recuperação expirada (validade de 10 min). Solicite um novo código.',
        })
      }

      if (!/^\d{6}$/.test(codeInput)) {
        return sendJson(res, 400, {
          success: false,
          error: 'Digite os 6 dígitos numéricos enviados para o e-mail Master.',
        })
      }

      const codeOk = verifySecretScrypt(codeInput, verified.payload.codeHash)
      if (!codeOk) {
        const fail = recordServerLoginFailure(rateKey)
        return sendJson(res, 401, {
          success: false,
          error: fail.locked
            ? 'Número máximo de tentativas excedido. Solicite um novo código.'
            : `Código de verificação incorreto. Restam ${fail.remainingAttempts} tentativa(s).`,
        })
      }

      clearServerLoginFailures(rateKey)

      const verifiedToken = signJwt(
        {
          purpose: 'admin_reset_verified',
          email: verified.payload.email,
        },
        env.jwtSecret,
        10 * 60
      )

      return sendJson(res, 200, {
        success: true,
        verifiedToken,
      })
    }

    // ── 8. CONCLUIR REDEFINIÇÃO DE SENHA E/OU PIN MASTER APÓS CÓDIGO VALIDADO ──
    if (action === 'complete_admin_reset') {
      const verifiedToken = String(body.verifiedToken || '')
      const newPassword = String(body.newPassword || '')
      const newPin = String(body.newPin || '').trim()

      const verified = verifyJwt(verifiedToken, env.jwtSecret)
      if (!verified.valid || verified.payload?.purpose !== 'admin_reset_verified') {
        return sendJson(res, 401, {
          success: false,
          error: 'Autorização expirada. Valide um novo código enviado por e-mail.',
        })
      }

      if (!newPassword && !newPin) {
        return sendJson(res, 400, {
          success: false,
          error: 'Informe uma nova senha e/ou um novo PIN para atualizar.',
        })
      }

      if (newPassword && newPassword.length < 8) {
        return sendJson(res, 400, {
          success: false,
          error: 'A nova senha Master deve ter no mínimo 8 caracteres.',
        })
      }

      if (newPin && !/^\d{4,6}$/.test(newPin)) {
        return sendJson(res, 400, {
          success: false,
          error: 'O novo PIN de segurança deve conter entre 4 e 6 dígitos numéricos.',
        })
      }

      const adminCreds = await loadActiveAdminCredentials(env)
      const nextPasswordHash = newPassword ? hashSecretScrypt(newPassword) : adminCreds.passwordHash
      const nextPinHash = newPin ? hashSecretScrypt(newPin) : adminCreds.pinHash
      const nowIso = new Date().toISOString()

      const upsertRes = await supaFetch(env, 'admin_credenciais?on_conflict=id', {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: {
          id: 'master-admin',
          email: adminCreds.email,
          name: adminCreds.name,
          password_hash: nextPasswordHash,
          pin_hash: nextPinHash,
          updated_at: nowIso,
        },
      })

      if (!upsertRes.ok) {
        return sendJson(res, 500, {
          success: false,
          error: 'Falha ao salvar novas credenciais na tabela admin_credenciais do Supabase.',
        })
      }

      return sendJson(res, 200, {
        success: true,
        message:
          newPassword && newPin
            ? 'Senha Master e PIN 2FA redefinidos com sucesso!'
            : newPassword
              ? 'Nova Senha Master salva com sucesso!'
              : 'Novo PIN de Segurança 2FA salvo com sucesso!',
      })
    }

    return sendJson(res, 400, { success: false, error: 'Ação inválida.' })
  } catch (err) {
    return sendJson(res, 500, {
      success: false,
      error: err instanceof Error ? err.message : 'Erro interno de autenticação.',
    })
  }
}
