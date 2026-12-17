import crypto from 'node:crypto'

/**
 * Utilitário seguro para gerar hashes scrypt para o .env e Vercel Environment Variables.
 * Uso: node scripts/hashAdminSecret.mjs "SuaNovaSenhaForte" "1234"
 */
function makeScryptHash(secret) {
  const salt = crypto.randomBytes(16).toString('hex')
  const hash = crypto.scryptSync(String(secret), salt, 64, { N: 16384, r: 8, p: 1 }).toString('hex')
  return `scrypt$${salt}$${hash}`
}

const [, , newPass, newPin] = process.argv
if (!newPass) {
  console.log('Uso: npm run auth:hash -- "SuaSenhaForteAqui" "4DigitosPIN"')
  process.exit(1)
}

console.log('\nCopie e cole no .env local e nas Environment Variables da Vercel:\n')
console.log(`ADMIN_PASSWORD_HASH=${makeScryptHash(newPass)}`)
if (newPin) {
  console.log(`ADMIN_PIN_HASH=${makeScryptHash(newPin)}`)
}
console.log('')
