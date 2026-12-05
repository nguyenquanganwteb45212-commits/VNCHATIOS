// c:\Users\admin\OneDrive\Desktop\APPCHAT\server\pgStore.js
// JavaScript / server/pgStore.js / Node.js ESM / PostgreSQL Persistent Engine for VNCHAT on Ubuntu VPS (users, messages, stories, otp_codes, sessions, audit_logs, app_state_vault)
import pg from 'pg';

const { Pool } = pg;

let pool = null;
let pgReady = false;
let pgLastError = null;
let pgMode = 'disabled'; // disabled | postgres | test_mock

function shouldUseSsl(connStr) {
  if (String(process.env.DATABASE_SSL || '').toLowerCase() === 'true') {
    return { rejectUnauthorized: false };
  }
  if (String(process.env.DATABASE_SSL || '').toLowerCase() === 'false') {
    return false;
  }
  if (/[?&]sslmode=(require|verify-ca|verify-full)/i.test(String(connStr || ''))) {
    return { rejectUnauthorized: false };
  }
  return false;
}

export function isPgConfigured() {
  return Boolean(
    (process.env.VNCHAT_NO_LISTEN === '1' && globalThis.__VNCHAT_TEST_PG_POOL__) ||
      (process.env.DATABASE_URL && String(process.env.DATABASE_URL).trim())
  );
}

export function isPgReady() {
  return Boolean(pool && pgReady);
}

export function getPgStatus() {
  return {
    configured: isPgConfigured(),
    connected: isPgReady(),
    mode: pgMode,
    lastError: pgLastError,
  };
}

const SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    phone TEXT UNIQUE,
    email TEXT UNIQUE,
    name TEXT NOT NULL DEFAULT '',
    username TEXT DEFAULT '',
    password_hash TEXT NOT NULL,
    pw_ver INTEGER NOT NULL DEFAULT 1,
    role TEXT NOT NULL DEFAULT 'Member',
    verified BOOLEAN NOT NULL DEFAULT FALSE,
    banned BOOLEAN NOT NULL DEFAULT FALSE,
    permanent_ban BOOLEAN NOT NULL DEFAULT FALSE,
    banned_reason TEXT DEFAULT '',
    premium BOOLEAN NOT NULL DEFAULT FALSE,
    balance_vnd BIGINT NOT NULL DEFAULT 0,
    avatar_media JSONB,
    cover_media JSONB,
    profile JSONB,
    created_at BIGINT NOT NULL,
    updated_at BIGINT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_users_phone ON users (phone)`,
  `CREATE INDEX IF NOT EXISTS idx_users_email ON users (email)`,

  `CREATE TABLE IF NOT EXISTS messages (
    id TEXT PRIMARY KEY,
    chat_id TEXT NOT NULL,
    sender_id TEXT NOT NULL,
    sender_name TEXT DEFAULT '',
    text TEXT DEFAULT '',
    is_e2ee BOOLEAN NOT NULL DEFAULT FALSE,
    e2ee_payload JSONB,
    media_payload JSONB,
    server_sig TEXT DEFAULT '',
    created_at BIGINT NOT NULL,
    raw_message JSONB
  )`,
  `CREATE INDEX IF NOT EXISTS idx_messages_chat_created ON messages (chat_id, created_at DESC)`,

  `CREATE TABLE IF NOT EXISTS stories (
    id TEXT PRIMARY KEY,
    author_id TEXT NOT NULL,
    author_name TEXT DEFAULT '',
    text TEXT DEFAULT '',
    bg TEXT DEFAULT '',
    media JSONB,
    viewed_by JSONB NOT NULL DEFAULT '[]'::jsonb,
    created_at BIGINT NOT NULL,
    raw_story JSONB
  )`,
  `CREATE INDEX IF NOT EXISTS idx_stories_created ON stories (created_at DESC)`,

  `CREATE TABLE IF NOT EXISTS otp_codes (
    id TEXT PRIMARY KEY,
    purpose TEXT NOT NULL,
    account_id TEXT,
    identifier TEXT NOT NULL,
    email TEXT DEFAULT '',
    phone TEXT DEFAULT '',
    otp_hash TEXT NOT NULL,
    payload JSONB,
    attempts INTEGER NOT NULL DEFAULT 0,
    expires_at BIGINT NOT NULL,
    consumed BOOLEAN NOT NULL DEFAULT FALSE,
    created_at BIGINT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_otp_codes_expires ON otp_codes (expires_at)`,
  `CREATE INDEX IF NOT EXISTS idx_otp_codes_purpose_ident ON otp_codes (purpose, identifier)`,

  `CREATE TABLE IF NOT EXISTS sessions (
    id TEXT PRIMARY KEY,
    account_id TEXT NOT NULL,
    device_id TEXT DEFAULT '',
    device_name TEXT DEFAULT '',
    ip TEXT DEFAULT '',
    location TEXT DEFAULT '',
    two_fa BOOLEAN NOT NULL DEFAULT TRUE,
    created_at BIGINT NOT NULL,
    last_active_at BIGINT NOT NULL,
    revoked BOOLEAN NOT NULL DEFAULT FALSE
  )`,
  `CREATE INDEX IF NOT EXISTS idx_sessions_account ON sessions (account_id)`,

  `CREATE TABLE IF NOT EXISTS audit_logs (
    id TEXT PRIMARY KEY,
    actor TEXT NOT NULL,
    action TEXT NOT NULL,
    detail TEXT DEFAULT '',
    created_at BIGINT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON audit_logs (created_at DESC)`,

  `CREATE TABLE IF NOT EXISTS app_state_vault (
    key TEXT PRIMARY KEY,
    sealed_payload TEXT NOT NULL,
    updated_at BIGINT NOT NULL
  )`,
];

export async function initPgStore() {
  if (process.env.VNCHAT_NO_LISTEN === '1' && globalThis.__VNCHAT_TEST_PG_POOL__) {
    pool = globalThis.__VNCHAT_TEST_PG_POOL__;
    pgMode = 'test_mock';
  } else if (process.env.DATABASE_URL && String(process.env.DATABASE_URL).trim()) {
    const connStr = String(process.env.DATABASE_URL).trim();
    pool = new Pool({
      connectionString: connStr,
      ssl: shouldUseSsl(connStr),
      max: Number(process.env.PG_POOL_MAX || 20),
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 10_000,
    });
    pool.on('error', (err) => {
      pgLastError = err.message;
      console.error('[PostgreSQL Pool Error]:', err.message);
    });
    pgMode = 'postgres';
  } else {
    pool = null;
    pgReady = false;
    pgMode = 'disabled';
    return { enabled: false, ready: false };
  }

  try {
    await pool.query('SELECT 1');
    for (const sql of SCHEMA_STATEMENTS) {
      await pool.query(sql);
    }
    // Prune expired OTP records on boot
    await pool.query('DELETE FROM otp_codes WHERE expires_at < $1', [Date.now() - 3600_000]);
    pgReady = true;
    pgLastError = null;
    return { enabled: true, ready: true, mode: pgMode };
  } catch (err) {
    pgReady = false;
    pgLastError = err.message;
    console.error('[PostgreSQL Init Failed]:', err.message);
    throw err;
  }
}

export async function pgQuery(sql, params = []) {
  if (!pool || !pgReady) {
    throw new Error('PostgreSQL chưa được kết nối!');
  }
  return pool.query(sql, params);
}

export async function pgHealthPing() {
  if (!pool) return false;
  try {
    await pool.query('SELECT 1');
    pgReady = true;
    pgLastError = null;
    return true;
  } catch (err) {
    pgReady = false;
    pgLastError = err.message;
    return false;
  }
}

export async function pgLoadSealedVault() {
  if (!isPgReady()) return null;
  const r = await pool.query('SELECT sealed_payload FROM app_state_vault WHERE key = $1', ['primary']);
  return r.rows?.[0]?.sealed_payload || null;
}

export async function pgSaveSealedVault(sealedText) {
  if (!isPgReady()) return false;
  await pool.query(
    `INSERT INTO app_state_vault (key, sealed_payload, updated_at)
     VALUES ($1, $2, $3)
     ON CONFLICT (key) DO UPDATE SET sealed_payload = EXCLUDED.sealed_payload, updated_at = EXCLUDED.updated_at`,
    ['primary', String(sealedText), Date.now()]
  );
  return true;
}

export async function pgUpsertUser(user) {
  if (!isPgReady() || !user?.id) return false;
  const now = Date.now();
  await pool.query(
    `INSERT INTO users (
       id, phone, email, name, username, password_hash, pw_ver, role,
       verified, banned, permanent_ban, banned_reason, premium, balance_vnd,
       avatar_media, cover_media, profile, created_at, updated_at
     ) VALUES (
       $1,$2,$3,$4,$5,$6,$7,$8,
       $9,$10,$11,$12,$13,$14,
       $15::jsonb,$16::jsonb,$17::jsonb,$18,$19
     )
     ON CONFLICT (id) DO UPDATE SET
       phone = EXCLUDED.phone,
       email = EXCLUDED.email,
       name = EXCLUDED.name,
       username = EXCLUDED.username,
       password_hash = EXCLUDED.password_hash,
       pw_ver = EXCLUDED.pw_ver,
       role = EXCLUDED.role,
       verified = EXCLUDED.verified,
       banned = EXCLUDED.banned,
       permanent_ban = EXCLUDED.permanent_ban,
       banned_reason = EXCLUDED.banned_reason,
       premium = EXCLUDED.premium,
       balance_vnd = EXCLUDED.balance_vnd,
       avatar_media = EXCLUDED.avatar_media,
       cover_media = EXCLUDED.cover_media,
       profile = EXCLUDED.profile,
       updated_at = EXCLUDED.updated_at`,
    [
      user.id,
      user.phone || null,
      user.email || null,
      user.name || '',
      user.username || '',
      user.passwordHash || '',
      Number(user.pwVer || 1),
      user.role || 'Member',
      Boolean(user.verified),
      Boolean(user.banned),
      Boolean(user.permanentBan),
      user.bannedReason || '',
      Boolean(user.premium),
      Number(user.balanceVnd || 0),
      user.avatarMedia ? JSON.stringify(user.avatarMedia) : null,
      user.coverMedia ? JSON.stringify(user.coverMedia) : null,
      user.profile ? JSON.stringify(user.profile) : null,
      Number(user.createdAt || now),
      now,
    ]
  );
  return true;
}

export async function pgFindUserByIdentifier(rawIdentifier, { normalizeEmail, normalizePhone }) {
  if (!isPgReady()) return null;
  const raw = String(rawIdentifier || '').trim();
  if (!raw) return null;
  if (raw.includes('@')) {
    const email = normalizeEmail(raw);
    const r = await pool.query('SELECT * FROM users WHERE LOWER(email) = LOWER($1) LIMIT 1', [email]);
    return r.rows?.[0] || null;
  }
  const phone = normalizePhone(raw);
  const r = await pool.query('SELECT * FROM users WHERE phone = $1 LIMIT 1', [phone]);
  return r.rows?.[0] || null;
}

export async function pgFindUserByEmailOrPhone(email, phone) {
  if (!isPgReady()) return null;
  const r = await pool.query(
    'SELECT id, email, phone FROM users WHERE ($1 <> \'\' AND LOWER(email) = LOWER($1)) OR ($2 <> \'\' AND phone = $2) LIMIT 1',
    [String(email || ''), String(phone || '')]
  );
  return r.rows?.[0] || null;
}

export async function pgDeleteUser(accountId) {
  if (!isPgReady() || !accountId) return false;
  await pool.query('DELETE FROM sessions WHERE account_id = $1', [accountId]);
  await pool.query('DELETE FROM otp_codes WHERE account_id = $1', [accountId]);
  await pool.query('DELETE FROM stories WHERE author_id = $1', [accountId]);
  await pool.query('DELETE FROM users WHERE id = $1', [accountId]);
  return true;
}

export async function pgCreateOtp({
  id,
  purpose,
  accountId = null,
  identifier,
  email = '',
  phone = '',
  otpHash,
  payload = {},
  expiresAt,
}) {
  if (!isPgReady()) return false;
  await pool.query(
    `INSERT INTO otp_codes (
       id, purpose, account_id, identifier, email, phone, otp_hash, payload, attempts, expires_at, consumed, created_at
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8::jsonb,0,$9,FALSE,$10)
     ON CONFLICT (id) DO UPDATE SET
       otp_hash = EXCLUDED.otp_hash,
       payload = EXCLUDED.payload,
       attempts = 0,
       expires_at = EXCLUDED.expires_at,
       consumed = FALSE`,
    [
      id,
      purpose,
      accountId,
      String(identifier || ''),
      String(email || ''),
      String(phone || ''),
      String(otpHash || ''),
      JSON.stringify(payload || {}),
      Number(expiresAt),
      Date.now(),
    ]
  );
  return true;
}

export async function pgGetOtp(id, purpose) {
  if (!isPgReady()) return null;
  const r = await pool.query(
    'SELECT * FROM otp_codes WHERE id = $1 AND purpose = $2 AND consumed = FALSE LIMIT 1',
    [id, purpose]
  );
  const row = r.rows?.[0];
  if (!row) return null;
  const payload = typeof row.payload === 'string' ? JSON.parse(row.payload) : row.payload || {};
  return {
    id: row.id,
    purpose: row.purpose,
    accountId: row.account_id,
    identifier: row.identifier,
    email: row.email,
    phone: row.phone,
    otpHash: row.otp_hash,
    attempts: Number(row.attempts || 0),
    expiresAt: Number(row.expires_at || 0),
    consumed: Boolean(row.consumed),
    payload,
  };
}

export async function pgIncrementOtpAttempts(id) {
  if (!isPgReady()) return 0;
  const r = await pool.query(
    'UPDATE otp_codes SET attempts = attempts + 1 WHERE id = $1 RETURNING attempts',
    [id]
  );
  return Number(r.rows?.[0]?.attempts || 0);
}

export async function pgDecrementOtpAttempts(id) {
  if (!isPgReady()) return 0;
  const r = await pool.query(
    'UPDATE otp_codes SET attempts = GREATEST(0, attempts - 1) WHERE id = $1 RETURNING attempts',
    [id]
  );
  return Number(r.rows?.[0]?.attempts || 0);
}

export async function pgConsumeOtp(id) {
  if (!isPgReady()) return false;
  await pool.query('UPDATE otp_codes SET consumed = TRUE WHERE id = $1', [id]);
  return true;
}

export async function pgDeleteOtp(id) {
  if (!isPgReady()) return false;
  await pool.query('DELETE FROM otp_codes WHERE id = $1', [id]);
  return true;
}

export async function pgHasPendingRegOtp(normIdentifier) {
  if (!isPgReady()) return false;
  const r = await pool.query(
    `SELECT 1 FROM otp_codes
     WHERE purpose = 'register_otp' AND consumed = FALSE AND expires_at > $1
       AND (LOWER(email) = LOWER($2) OR phone = $2)
     LIMIT 1`,
    [Date.now(), String(normIdentifier || '')]
  );
  return (r.rows?.length || 0) > 0;
}

export async function pgInsertMessage(chatId, msg) {
  if (!isPgReady() || !msg?.id) return false;
  const mediaPayload = msg.image || msg.voice || msg.file || msg.poll ? {
    image: msg.image || null,
    voice: msg.voice || null,
    file: msg.file || null,
    poll: msg.poll || null,
  } : null;
  await pool.query(
    `INSERT INTO messages (
       id, chat_id, sender_id, sender_name, text, is_e2ee, e2ee_payload, media_payload, server_sig, created_at, raw_message
     ) VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb,$8::jsonb,$9,$10,$11::jsonb)
     ON CONFLICT (id) DO NOTHING`,
    [
      msg.id,
      String(chatId),
      String(msg.senderId || ''),
      String(msg.senderName || ''),
      String(msg.text || ''),
      Boolean(msg.isE2EE),
      msg.e2ee ? JSON.stringify(msg.e2ee) : null,
      mediaPayload ? JSON.stringify(mediaPayload) : null,
      String(msg.serverSig || ''),
      Number(msg.createdAt || Date.now()),
      JSON.stringify(msg),
    ]
  );
  return true;
}

export async function pgSyncStories(stories = [], deletedIds = []) {
  if (!isPgReady()) return false;
  for (const st of stories) {
    if (!st?.id) continue;
    await pool.query(
      `INSERT INTO stories (
         id, author_id, author_name, text, bg, media, viewed_by, created_at, raw_story
       ) VALUES ($1,$2,$3,$4,$5,$6::jsonb,$7::jsonb,$8,$9::jsonb)
       ON CONFLICT (id) DO UPDATE SET
         text = EXCLUDED.text,
         bg = EXCLUDED.bg,
         media = EXCLUDED.media,
         viewed_by = EXCLUDED.viewed_by,
         raw_story = EXCLUDED.raw_story`,
      [
        st.id,
        String(st.authorId || ''),
        String(st.authorName || ''),
        String(st.text || ''),
        String(st.bg || ''),
        st.media ? JSON.stringify(st.media) : null,
        JSON.stringify(Array.isArray(st.viewedBy) ? st.viewedBy : []),
        Number(st.createdAt || Date.now()),
        JSON.stringify(st),
      ]
    );
  }
  if (Array.isArray(deletedIds) && deletedIds.length > 0) {
    await pool.query('DELETE FROM stories WHERE id = ANY($1::text[])', [deletedIds]);
  }
  return true;
}

export async function pgUpsertSession(session) {
  if (!isPgReady() || !session?.id) return false;
  const now = Date.now();
  await pool.query(
    `INSERT INTO sessions (
       id, account_id, device_id, device_name, ip, location, two_fa, created_at, last_active_at, revoked
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,FALSE)
     ON CONFLICT (id) DO UPDATE SET
       last_active_at = EXCLUDED.last_active_at,
       revoked = FALSE`,
    [
      session.id,
      String(session.accountId || ''),
      String(session.deviceId || ''),
      String(session.device || ''),
      String(session.ip || ''),
      String(session.location || ''),
      Boolean(session.twoFactorVerified),
      Number(session.createdAt || now),
      Number(session.lastActiveAt || now),
    ]
  );
  return true;
}

export async function pgRevokeSession(sessionId) {
  if (!isPgReady() || !sessionId) return false;
  await pool.query('DELETE FROM sessions WHERE id = $1', [sessionId]);
  return true;
}

export async function pgRevokeAccountSessions(accountId, keepSessionId = null) {
  if (!isPgReady() || !accountId) return false;
  if (keepSessionId) {
    await pool.query('DELETE FROM sessions WHERE account_id = $1 AND id <> $2', [accountId, keepSessionId]);
  } else {
    await pool.query('DELETE FROM sessions WHERE account_id = $1', [accountId]);
  }
  return true;
}

export async function pgInsertAudit(entry) {
  if (!isPgReady() || !entry?.id) return false;
  await pool.query(
    `INSERT INTO audit_logs (id, actor, action, detail, created_at)
     VALUES ($1,$2,$3,$4,$5)
     ON CONFLICT (id) DO NOTHING`,
    [
      entry.id,
      String(entry.actor || 'System'),
      String(entry.action || 'EVENT'),
      String(entry.detail || ''),
      Number(entry.createdAt || Date.now()),
    ]
  );
  return true;
}

export async function pgSyncAllFromMemoryDb(db) {
  if (!isPgReady() || !db) return false;
  for (const [uid, cred] of Object.entries(db.credentials || {})) {
    const flags = db.userFlags?.[uid] || {};
    const acc = db.appState?.accounts?.[uid] || {};
    const wallet = db.wallets?.[uid] || {};
    await pgUpsertUser({
      id: uid,
      phone: cred.phone || acc.phone || null,
      email: cred.email || acc.email || null,
      name: acc.name || uid,
      username: acc.username || '',
      passwordHash: cred.passwordHash || '',
      pwVer: cred.pwVer || 1,
      role: flags.role || cred.role || 'Member',
      verified: Boolean(flags.verified),
      banned: Boolean(flags.banned),
      permanentBan: Boolean(flags.permanentBan),
      bannedReason: flags.bannedReason || '',
      premium: Boolean(flags.premium),
      balanceVnd: Number(wallet.balanceVnd || 0),
      avatarMedia: acc.avatarMedia || null,
      coverMedia: acc.coverMedia || null,
      profile: {
        bio: acc.bio || '',
        initials: acc.initials || '',
        color: acc.color || '',
        badgeId: acc.badgeId || '',
        emojiStatus: acc.emojiStatus || '',
      },
      createdAt: acc.createdAt || Date.now(),
    });
  }
  if (Array.isArray(db.appState?.stories)) {
    await pgSyncStories(db.appState.stories, db.appState.deletedStoryIds || []);
  }
  for (const chat of db.appState?.chats || []) {
    for (const msg of chat.messages || []) {
      await pgInsertMessage(chat.id, msg);
    }
  }
  for (const sess of db.sessions || []) {
    await pgUpsertSession(sess);
  }
  return true;
}

export async function pgClose() {
  if (pool && pgMode === 'postgres') {
    await pool.end().catch(() => {});
  }
  pool = null;
  pgReady = false;
}
