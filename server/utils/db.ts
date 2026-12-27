import { mkdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { DatabaseSync } from 'node:sqlite'

/**
 * The site's own database: the admin panel's users and the dealer's own cars. One SQLite file (Node's built-in
 * driver, no service to run), next to the uploaded photos:
 *   <dataDir>/zero6.db        the database
 *   <dataDir>/uploads/cars/…  the photos
 * `dataDir` is `.data` in the folder the server starts from; set NUXT_DATA_DIR to move it (a disk that is backed up).
 *
 * A host without a writable disk (Vercel functions) cannot hold it: `ownDb()` then returns null, the public site
 * works as before with Encar cars only, and the admin routes answer 503.
 *
 * Every table has a `dealer_id`: one dealer today, so another one can be added later without rebuilding the tables.
 */

/** Each entry runs once, in order; `PRAGMA user_version` remembers how many have run. Never edit an old entry: add one. */
const MIGRATIONS: string[] = [
  `
  CREATE TABLE dealers (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL
  );
  INSERT INTO dealers (id, name) VALUES (1, 'zero6auto');

  CREATE TABLE users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    dealer_id INTEGER NOT NULL DEFAULT 1 REFERENCES dealers(id),
    email TEXT NOT NULL UNIQUE COLLATE NOCASE,
    name TEXT NOT NULL DEFAULT '',
    password_hash TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );

  -- The browser holds a random token; only its SHA-256 is stored, so a copy of this file opens no session.
  CREATE TABLE sessions (
    token_hash TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at INTEGER NOT NULL,
    expires_at INTEGER NOT NULL
  );
  CREATE INDEX sessions_user ON sessions(user_id);

  -- status and price are columns (lists and filters use them); the whole car is the JSON in data (OwnCarData).
  CREATE TABLE cars (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    dealer_id INTEGER NOT NULL DEFAULT 1 REFERENCES dealers(id),
    status TEXT NOT NULL CHECK (status IN ('draft', 'published', 'sold')),
    data TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL
  );
  CREATE INDEX cars_status ON cars(dealer_id, status);

  CREATE TABLE car_photos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    car_id INTEGER NOT NULL REFERENCES cars(id) ON DELETE CASCADE,
    file TEXT NOT NULL UNIQUE,
    position INTEGER NOT NULL,
    created_at INTEGER NOT NULL
  );
  CREATE INDEX car_photos_car ON car_photos(car_id, position);
  `,
  // 2: what the dealer sets in the panel (today: the price formula, key "pricing"); `value` is JSON.
  `
  CREATE TABLE settings (
    dealer_id INTEGER NOT NULL REFERENCES dealers(id),
    key TEXT NOT NULL,
    value TEXT NOT NULL,
    updated_at INTEGER NOT NULL,
    updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    PRIMARY KEY (dealer_id, key)
  );
  `,
]

let db: DatabaseSync | null | undefined

/** The folder that holds the database and the uploads. */
export function dataDir(): string {
  return resolve(process.env.NUXT_DATA_DIR || '.data')
}
export function uploadsDir(): string {
  return join(dataDir(), 'uploads', 'cars')
}

function open(): DatabaseSync {
  mkdirSync(dataDir(), { recursive: true })
  const conn = new DatabaseSync(join(dataDir(), 'zero6.db'))
  conn.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;')
  const done = Number((conn.prepare('PRAGMA user_version').get() as { user_version: number }).user_version)
  for (let i = done; i < MIGRATIONS.length; i++) {
    conn.exec('BEGIN')
    try {
      conn.exec(MIGRATIONS[i]!)
      conn.exec(`PRAGMA user_version = ${i + 1}`)
      conn.exec('COMMIT')
    } catch (err) {
      conn.exec('ROLLBACK')
      throw err
    }
  }
  return conn
}

/** The database, opened on first use. Null when this host cannot hold one (the reason is logged once). */
export function ownDb(): DatabaseSync | null {
  if (db !== undefined) return db
  try {
    db = open()
  } catch (err) {
    console.error('[db] own cars and the admin panel are off: the database could not be opened', err)
    db = null
  }
  return db
}

/** The database for a route that cannot work without it: 503 when there is none. */
export function requireDb(): DatabaseSync {
  const conn = ownDb()
  if (!conn) throw createError({ statusCode: 503, statusMessage: 'NO_DATABASE' })
  return conn
}
