// Creates an admin panel user, or sets a new password for an existing one.
//   node scripts/admin/user.mjs <email> [name]            a new password is made and printed once
//   node scripts/admin/user.mjs <email> --remove          removes the user and ends their sessions
//   node scripts/admin/user.mjs --list
// Start the site once before the first use (it creates the database), and run this from the folder the site
// runs from, or set NUXT_DATA_DIR. The hash format is the one of server/utils/adminAuth.ts.
import { randomBytes, scryptSync } from 'node:crypto'
import { existsSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { DatabaseSync } from 'node:sqlite'

const file = join(resolve(process.env.NUXT_DATA_DIR || '.data'), 'zero6.db')
if (!existsSync(file)) {
  console.error(`No database at ${file}. Start the site once (npm run dev) so it is created, then run this again.`)
  process.exit(1)
}
const db = new DatabaseSync(file)
db.exec('PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;')

const [first, second] = process.argv.slice(2)
if (first === '--list') {
  for (const u of db.prepare('SELECT id, email, name FROM users ORDER BY id').all()) console.log(`${u.id}\t${u.email}\t${u.name}`)
  process.exit(0)
}
const email = (first ?? '').trim().toLowerCase()
if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200) {
  console.error('Usage: node scripts/admin/user.mjs <email> [name] | <email> --remove | --list')
  process.exit(1)
}
if (second === '--remove') {
  const { changes } = db.prepare('DELETE FROM users WHERE email = ?').run(email)
  console.log(changes ? `Removed ${email}.` : `No user ${email}.`)
  process.exit(0)
}

const N = 32768, r = 8, p = 1
const password = process.env.ADMIN_PASSWORD || randomBytes(15).toString('base64url')
if (password.length < 10) {
  console.error('ADMIN_PASSWORD must have at least 10 characters.')
  process.exit(1)
}
const salt = randomBytes(16)
const hash = scryptSync(password.normalize('NFKC'), salt, 64, { N, r, p, maxmem: 128 * N * r * 2 })
const stored = ['scrypt', N, r, p, salt.toString('base64'), hash.toString('base64')].join('$')

const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email)
if (existing) {
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(stored, existing.id)
  db.prepare('DELETE FROM sessions WHERE user_id = ?').run(existing.id) // every open session of this user ends
  console.log(`New password for ${email}:`)
} else {
  db.prepare('INSERT INTO users (email, name, password_hash, created_at) VALUES (?, ?, ?, ?)').run(email, second ?? '', stored, Date.now())
  console.log(`Created ${email}. Password:`)
}
if (!process.env.ADMIN_PASSWORD) console.log(password)
