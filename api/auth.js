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
  return { supabaseUrl, serviceKey, jwtSecret, adminEmail, adminPasswordHash, adminPinHash }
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

        // Exige acesso pela tela de Diretoria com PIN 2FA
        if (!securityPin) {
          return sendJson(res, 403, {
            success: false,
            error: 'Acesso Master exige PIN de 4 dígitos. Entre pela rota /#/diretoria.',
          })
        }

        const pinOk = verifySecretScrypt(securityPin, adminCreds.pinHash)
        const passOk = verifySecretScrypt(rawPassword, adminCreds.passwordHash)

        if (!pinOk || !passOk) {
          const fail = recordServerLoginFailure(rateKey)
          return sendJson(res, 401, {
            success: false,
            error: fail.locked
              ? 'Muitas tentativas incorretas. Acesso bloqueado por 2 minutos.'
              : `Credenciais ou PIN incorretos. Restam ${fail.remainingAttempts} tentativa(s).`,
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

    // ── 3B. VERIFICAR E-MAIL PARA RECUPERAÇÃO DE SENHA (SEM EXPOR USUÁRIOS) ──
    if (action === 'check_reset_email') {
      const cleanEmail = String(body.email || '').trim().toLowerCase()
      if (!cleanEmail || !cleanEmail.includes('@')) {
        return sendJson(res, 400, {
          success: false,
          error: 'Por favor, informe um endereço de e-mail corporativo válido.',
        })
      }

      const usersRes = await supaFetch(env, 'usuarios_portal?select=id,identifier,name,role')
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

      return sendJson(res, 200, {
        success: true,
        maskedEmail: maskEmail(cleanEmail),
        userName: foundUser.name || 'Cliente Rotta',
      })
    }

    // ── 4. CONCLUIR PRIMEIRO ACESSO / CRIAR SENHA COM SCRYPT NO SERVIDOR ──
    if (action === 'complete_first_access' || action === 'register_client') {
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

      const passwordHash = hashSecretScrypt(rawPassword)
      const nowIso = new Date().toISOString()
      const baseTs = Date.now()
      const userId = `user-${baseTs}`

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

      if (emailToSave && emailToSave.includes('@')) {
        await supaFetch(env, `empresas?id=eq.${encodeURIComponent(companyId)}`, {
          method: 'PATCH',
          body: { email: emailToSave, updated_at: nowIso },
        }).catch(() => {})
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

    // ── 5. REDEFINIR SENHA DE CLIENTE COM SCRYPT NO SERVIDOR ──
    if (action === 'reset_password') {
      const emailOrDoc = String(body.identifier || '').trim().toLowerCase()
      const newPassword = String(body.newPassword || '')

      if (!emailOrDoc || newPassword.length < 6) {
        return sendJson(res, 400, {
          success: false,
          error: 'A nova senha deve ter no mínimo 6 caracteres.',
        })
      }

      const usersRes = await supaFetch(env, 'usuarios_portal?select=id,empresa_id,identifier,role')
      const allUsers = Array.isArray(usersRes.data) ? usersRes.data : []
      const target = allUsers.find(
        (u) => u.role === 'client' && String(u.identifier || '').toLowerCase().trim() === emailOrDoc
      )

      if (!target) {
        return sendJson(res, 404, {
          success: false,
          error: 'Conta de cliente não encontrada para redefinição.',
        })
      }

      const newHash = hashSecretScrypt(newPassword)
      // Atualiza todos os identificadores (e-mail e CNPJ) vinculados à mesma empresa cliente
      const filterQuery = target.empresa_id
        ? `usuarios_portal?empresa_id=eq.${encodeURIComponent(target.empresa_id)}&role=eq.client`
        : `usuarios_portal?id=eq.${encodeURIComponent(target.id)}`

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

    // ── 6. STATUS DE SEGURANÇA DO ADMIN (EXIGE JWT DE ADMIN) ──
    if (action === 'get_admin_security_status') {
      const token = extractBearerToken(req) || body.token
      const verified = verifyJwt(token, env.jwtSecret)
      if (!verified.valid || verified.payload?.role !== 'admin') {
        return sendJson(res, 401, { success: false, error: 'Sessão de Diretoria obrigatória.' })
      }

      const adminCreds = await loadActiveAdminCredentials(env)
      return sendJson(res, 200, {
        success: true,
        email: adminCreds.email,
        source: adminCreds.source,
        updatedAt: adminCreds.updatedAt,
      })
    }

    // ── 7. ALTERAR SENHA E/OU PIN MASTER A QUALQUER HORA (EXIGE JWT + SENHA/PIN ATUAIS) ──
    if (action === 'change_admin_credentials') {
      const token = extractBearerToken(req) || body.token
      const verified = verifyJwt(token, env.jwtSecret)
      if (!verified.valid || verified.payload?.role !== 'admin') {
        return sendJson(res, 401, {
          success: false,
          error: 'Sessão de Diretoria inválida ou expirada. Faça login novamente.',
        })
      }

      const rateKey = `${clientIp}:admin-change-creds`
      const rateCheck = checkServerRateLimit(rateKey)
      if (rateCheck.locked) {
        return sendJson(res, 429, {
          success: false,
          error: `Muitas tentativas incorretas. Aguarde ${rateCheck.remainingSeconds} segundos.`,
        })
      }

      const currentPassword = String(body.currentPassword || '')
      const currentPin = String(body.currentPin || '').trim()
      const newPassword = String(body.newPassword || '')
      const newPin = String(body.newPin || '').trim()

      if (!currentPassword || !currentPin) {
        return sendJson(res, 400, {
          success: false,
          error: 'Informe sua senha atual e seu PIN atual para confirmar a alteração.',
        })
      }

      if (!newPassword && !newPin) {
        return sendJson(res, 400, {
          success: false,
          error: 'Preencha uma nova senha e/ou um novo PIN para atualizar.',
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
      const currentPassOk = verifySecretScrypt(currentPassword, adminCreds.passwordHash)
      const currentPinOk = verifySecretScrypt(currentPin, adminCreds.pinHash)

      if (!currentPassOk || !currentPinOk) {
        const fail = recordServerLoginFailure(rateKey)
        return sendJson(res, 401, {
          success: false,
          error: fail.locked
            ? 'Muitas tentativas incorretas. Aguarde 2 minutos para tentar novamente.'
            : `Senha atual ou PIN atual incorreto. Restam ${fail.remainingAttempts} tentativa(s).`,
        })
      }

      clearServerLoginFailures(rateKey)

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
        const detail = typeof upsertRes.data === 'object' ? JSON.stringify(upsertRes.data) : String(upsertRes.data || '')
        const missingTable = upsertRes.status === 404 || detail.includes('admin_credenciais')
        return sendJson(res, 500, {
          success: false,
          error: missingTable
            ? 'Tabela admin_credenciais ainda não criada no Supabase. Rode o script supabase/migration_admin_credentials.sql no SQL Editor.'
            : 'Falha ao salvar novas credenciais no banco de dados.',
        })
      }

      // Emite um novo token JWT fresco após a troca de credenciais
      const freshToken = signJwt(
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
        token: freshToken,
        updatedAt: nowIso,
        changedPassword: Boolean(newPassword),
        changedPin: Boolean(newPin),
        message:
          newPassword && newPin
            ? 'Senha Master e PIN 2FA atualizados com sucesso! Já estão valendo imediatamente.'
            : newPassword
              ? 'Senha Master atualizada com sucesso! Já está valendo imediatamente.'
              : 'PIN de Segurança 2FA atualizado com sucesso! Já está valendo imediatamente.',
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
