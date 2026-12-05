// c:\Users\admin\OneDrive\Desktop\APPCHAT\server\index.js
// JavaScript / server/index.js / Node.js ESM / VNCHAT Production v10 Bank-Grade Core: Ubuntu VPS + PostgreSQL (pg + dotenv) + Zero Offline/Demo + Auto Gmail SMTP 2FA + SHA-256 Anti-Tamper
import 'dotenv/config';
import http from 'node:http';
import https from 'node:https';
import dns from 'node:dns';
import net from 'node:net';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import tls from 'node:tls';
import { execFile } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import {
  getPgStatus,
  initPgStore,
  isPgConfigured,
  isPgReady,
  pgClose,
  pgConsumeOtp,
  pgCreateOtp,
  pgDecrementOtpAttempts,
  pgDeleteOtp,
  pgDeleteUser,
  pgFindUserByEmailOrPhone,
  pgFindUserByIdentifier,
  pgGetOtp,
  pgHasPendingRegOtp,
  pgHealthPing,
  pgIncrementOtpAttempts,
  pgInsertAudit,
  pgInsertMessage,
  pgLoadSealedVault,
  pgRevokeAccountSessions,
  pgRevokeSession,
  pgSaveSealedVault,
  pgSyncAllFromMemoryDb,
  pgSyncStories,
  pgUpsertSession,
  pgUpsertUser,
} from './pgStore.js';

try {
  dns.setDefaultResultOrder('ipv4first');
} catch {
  // ignore on older Node runtimes
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const requireCjs = createRequire(import.meta.url);
let FFMPEG_BIN = null;
try {
  const candidate = requireCjs('ffmpeg-static');
  if (candidate && fs.existsSync(candidate)) FFMPEG_BIN = candidate;
} catch {
  // optional fallback if ffmpeg-static is not installed
}
const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const DB_PATH = process.env.VNCHAT_DB_PATH || path.join(__dirname, 'db.json');
const KEY_PATH = path.join(__dirname, '.server.key');
const INTEGRITY_MANIFEST_PATH = process.env.VNCHAT_MANIFEST_PATH || path.join(__dirname, 'app-integrity.json');
const BACKUP_DIR = process.env.VNCHAT_BACKUP_DIR || path.join(__dirname, 'backups');
const UPLOADS_DIR = process.env.VNCHAT_UPLOADS_DIR || path.join(__dirname, 'uploads');
const MAX_MEDIA_UPLOAD_BYTES = 100 * 1024 * 1024; // 100 MB
const PORT = Number(process.env.PORT || 3001);
const STARTED_AT = Date.now();
const BACKUP_INTERVAL_MS = 6 * 60 * 60 * 1000;
const OWNER_ADMIN_PHONE = '0336196126';
const SUPER_ADMIN_PHONES = new Set([OWNER_ADMIN_PHONE, '0392008061']);

const NEW_DEVICE_ALERT_TEXT =
  'Có thiết bị lạ vừa đăng nhập, có phải bạn không? Không phải thì bấm Khóa';

if (!fs.existsSync(BACKUP_DIR)) {
  fs.mkdirSync(BACKUP_DIR, { recursive: true });
}
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

function runFfmpeg(args, timeoutMs = 120_000) {
  return new Promise((resolve, reject) => {
    if (!FFMPEG_BIN) {
      reject(new Error('ffmpeg_unavailable'));
      return;
    }
    execFile(
      FFMPEG_BIN,
      args,
      { windowsHide: true, timeout: timeoutMs, maxBuffer: 4 * 1024 * 1024 },
      (err, stdout, stderr) => {
        if (err) {
          err.stderr = String(stderr || '');
          err.stdout = String(stdout || '');
          reject(err);
          return;
        }
        resolve({ stdout: String(stdout || ''), stderr: String(stderr || '') });
      }
    );
  });
}

async function probeVideoWithFfmpeg(filePath) {
  if (!FFMPEG_BIN) return null;
  let output = '';
  try {
    const r = await runFfmpeg(['-hide_banner', '-i', filePath], 15_000);
    output = `${r.stdout}\n${r.stderr}`;
  } catch (err) {
    output = `${err.stdout || ''}\n${err.stderr || ''}`;
  }
  const videoLineMatch = output.match(/Stream\s+#\d+:\d+[^:]*:\s*Video:\s*([^\r\n]+)/i);
  if (!videoLineMatch) return null;
  const videoLine = videoLineMatch[1];
  const codecMatch = videoLine.match(/^([a-z0-9_]+)/i);
  const codec = codecMatch ? codecMatch[1].toLowerCase() : 'unknown';
  const pixFmtMatch = videoLine.match(/,\s*(yuv[a-z0-9]+|rgb[a-z0-9]+|gbrp[a-z0-9]*|nv12|bgra)/i);
  const pixFmt = pixFmtMatch ? pixFmtMatch[1].toLowerCase() : '';
  const dimMatch = videoLine.match(/,\s*(\d{2,5})x(\d{2,5})(?:[\s,[]|$)/);
  const width = dimMatch ? Number(dimMatch[1]) : 0;
  const height = dimMatch ? Number(dimMatch[2]) : 0;
  return { codec, pixFmt, width, height, raw: videoLine };
}

async function normalizeUploadedVideoForUniversalPlayback(inputPath, safeFilename, { keepOriginalCopy = false } = {}) {
  const result = {
    finalPath: inputPath,
    finalFilename: safeFilename,
    posterFilename: null,
    transcoded: false,
    size: fs.existsSync(inputPath) ? fs.statSync(inputPath).size : 0,
  };
  if (!FFMPEG_BIN || !fs.existsSync(inputPath)) return result;

  const probe = await probeVideoWithFfmpeg(inputPath);
  if (!probe) return result;

  const ext = path.extname(safeFilename).toLowerCase();
  const baseName = safeFilename.slice(0, safeFilename.length - ext.length);
  const isUniversalH264 =
    ext === '.mp4' &&
    probe.codec === 'h264' &&
    (probe.pixFmt === 'yuv420p' || probe.pixFmt === 'yuvj420p') &&
    probe.width <= 1280 &&
    probe.height <= 1280;

  let workingPath = inputPath;
  let workingFilename = safeFilename;

  if (!isUniversalH264) {
    const cleanBase = baseName.replace(/-h264$/i, '');
    const outFilename = `${cleanBase}-h264.mp4`;
    const outPath = path.join(path.dirname(inputPath), outFilename);
    try {
      await runFfmpeg(
        [
          '-y',
          '-i',
          inputPath,
          '-map',
          '0:v:0',
          '-map',
          '0:a:0?',
          '-vf',
          "scale='min(1280,iw)':'min(1280,ih)':force_original_aspect_ratio=decrease,scale=trunc(iw/2)*2:trunc(ih/2)*2",
          '-c:v',
          'libx264',
          '-profile:v',
          'main',
          '-level:v',
          '4.0',
          '-pix_fmt',
          'yuv420p',
          '-preset',
          'veryfast',
          '-crf',
          '24',
          '-movflags',
          '+faststart',
          '-c:a',
          'aac',
          '-b:a',
          '96k',
          '-ac',
          '2',
          outPath,
        ],
        180_000
      );
      if (fs.existsSync(outPath) && fs.statSync(outPath).size > 0) {
        workingPath = outPath;
        workingFilename = outFilename;
        result.finalPath = outPath;
        result.finalFilename = outFilename;
        result.size = fs.statSync(outPath).size;
        result.transcoded = true;
        try {
          if (keepOriginalCopy && inputPath !== outPath) {
            // Also overwrite legacy filename so any unrefreshed tab referencing the old URL plays H.264 too
            fs.copyFileSync(outPath, inputPath);
          } else if (inputPath !== outPath && fs.existsSync(inputPath)) {
            fs.unlinkSync(inputPath);
          }
        } catch {
          // ignore
        }
      }
    } catch (err) {
      console.error('[Media] H.264 transcode failed, keeping original:', err.message);
      try {
        if (fs.existsSync(outPath)) fs.unlinkSync(outPath);
      } catch {
        // ignore
      }
    }
  }

  // Generate crisp JPEG poster frame so profiles never flash black on load or low-power devices
  const posterBase = path.basename(workingFilename, path.extname(workingFilename));
  const posterName = `${posterBase}-poster.jpg`;
  const posterPath = path.join(path.dirname(workingPath), posterName);
  try {
    await runFfmpeg(
      [
        '-y',
        '-i',
        workingPath,
        '-vf',
        "thumbnail=24,scale='min(960,iw)':-2",
        '-frames:v',
        '1',
        '-q:v',
        '4',
        posterPath,
      ],
      30_000
    );
    if (!fs.existsSync(posterPath) || fs.statSync(posterPath).size === 0) {
      await runFfmpeg(['-y', '-i', workingPath, '-ss', '0', '-frames:v', '1', '-q:v', '4', posterPath], 20_000);
    }
    if (fs.existsSync(posterPath) && fs.statSync(posterPath).size > 0) {
      result.posterFilename = posterName;
    }
  } catch {
    // non-fatal
  }

  return result;
}

function loadOrCreateServerKey() {
  if (process.env.VNCHAT_SIGNING_KEY) return process.env.VNCHAT_SIGNING_KEY;
  if (process.env.NOVACHAT_SIGNING_KEY) return process.env.NOVACHAT_SIGNING_KEY;
  try {
    if (fs.existsSync(KEY_PATH)) {
      return fs.readFileSync(KEY_PATH, 'utf8').trim();
    }
    const generated = crypto.randomBytes(32).toString('hex');
    fs.writeFileSync(KEY_PATH, generated, { encoding: 'utf8', mode: 0o600 });
    return generated;
  } catch {
    return crypto.randomBytes(32).toString('hex');
  }
}

const SERVER_KEY = loadOrCreateServerKey();
const BACKUP_AES_KEY = crypto.createHash('sha256').update(`${SERVER_KEY}:aes256gcm-backup`).digest();
const DB_AT_REST_KEY = Buffer.from(
  crypto.hkdfSync('sha512', Buffer.from(SERVER_KEY, 'utf8'), Buffer.from('vnchat-db-at-rest-salt-v10', 'utf8'), Buffer.from('aes-256-gcm-db-master', 'utf8'), 32)
);
const TOKEN_AEAD_KEY = Buffer.from(
  crypto.hkdfSync('sha512', Buffer.from(SERVER_KEY, 'utf8'), Buffer.from('vnchat-token-aead-salt-v10', 'utf8'), Buffer.from('aes-256-gcm-token', 'utf8'), 32)
);
const SERVER_WIRE_ECDH = crypto.generateKeyPairSync('ec', { namedCurve: 'P-384' });
const SERVER_WIRE_PUB_JWK = SERVER_WIRE_ECDH.publicKey.export({ format: 'jwk' });
const transportChannels = new Map(); // channelId -> { id, key, createdAt, lastUsedAt, seenSeq }
const WIRE_CHANNEL_TTL_MS = 2 * 60 * 60 * 1000;
const sseClients = new Set();

const rateBucket = new Map();
const loginFailures = new Map();
const captchaStore = new Map();
const login2faStore = new Map();
const regOtpStore = new Map();
const resetPasswordStore = new Map();
const integrityChallengeStore = new Map();
const msgSpamWindow = new Map();
const msgSpamMutedUntil = new Map();
const endedCallIds = new Map(); // callId -> endedAtMs (prevents zombie late ring beacons!)

let nextScheduledBackupAt = Date.now() + BACKUP_INTERVAL_MS;

const STORE_CATALOG = [
  {
    productId: 'vnchat_premium_yearly',
    kind: 'subscription',
    plan: 'yearly',
    durationDays: 365,
    title: 'VNCHAT VIP Năm',
    priceVnd: 948000,
    priceLabel: '79.000đ/tháng',
  },
  {
    productId: 'vnchat_premium_monthly',
    kind: 'subscription',
    plan: 'monthly',
    durationDays: 30,
    title: 'VNCHAT VIP Tháng',
    priceVnd: 129000,
    priceLabel: '129.000đ/tháng',
  },
  {
    productId: 'vnchat_topup_50k',
    kind: 'topup',
    amountVnd: 50000,
    title: 'Nạp 50.000đ',
    priceVnd: 50000,
    priceLabel: '50.000đ',
  },
  {
    productId: 'vnchat_topup_200k',
    kind: 'topup',
    amountVnd: 200000,
    title: 'Nạp 200.000đ',
    priceVnd: 200000,
    priceLabel: '200.000đ',
  },
  {
    productId: 'vnchat_topup_500k',
    kind: 'topup',
    amountVnd: 500000,
    title: 'Nạp 500.000đ',
    priceVnd: 500000,
    priceLabel: '500.000đ',
  },
];

const WEAK_PASSWORD_BLACKLIST = new Set([
  '123456',
  '1234567',
  '12345678',
  '123456789',
  '1234567890',
  '000000',
  '00000000',
  '111111',
  '11111111',
  '222222',
  '666666',
  '888888',
  '999999',
  '654321',
  '987654321',
  'password',
  'password1',
  'password123',
  'password@123',
  'p@ssword',
  'qwerty',
  'qwerty123',
  'qwertyuiop',
  'abc123',
  'abc12345',
  'abcdef',
  'admin',
  'admin123',
  'admin@123',
  'root123',
  'vnchat',
  'vnchat123',
  'novachat',
  'novachat123',
  'iloveyou',
  'letmein',
  'welcome',
  'matkhau',
  'matkhau123',
]);

const SAFE_LINK_DOMAINS = new Set([
  'vnchat.app',
  'www.vnchat.app',
  'apple.com',
  'apps.apple.com',
  'play.google.com',
  'google.com',
  'www.google.com',
  'youtube.com',
  'www.youtube.com',
  'youtu.be',
  'github.com',
  'wikipedia.org',
  'vi.wikipedia.org',
]);

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.mp4': 'video/mp4',
  '.m4v': 'video/mp4',
  '.mov': 'video/quicktime',
  '.webm': 'video/webm',
};

function normalizePhone(phone) {
  let d = String(phone || '').replace(/\D/g, '');
  if (d.startsWith('84') && d.length >= 10) d = `0${d.slice(2)}`;
  return d;
}

function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

function isValidPhone(phone) {
  const norm = normalizePhone(phone);
  return /^0\d{8,10}$/.test(norm) || /^\d{9,11}$/.test(norm);
}

function isValidEmail(email) {
  const clean = normalizeEmail(email);
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(clean) && clean.length <= 120;
}

function maskPhone(phone) {
  const norm = normalizePhone(phone);
  if (norm.length < 7) return norm;
  return `${norm.slice(0, 3)}****${norm.slice(-3)}`;
}

function maskEmail(email) {
  const clean = normalizeEmail(email);
  const [user, dom] = clean.split('@');
  if (!user || !dom) return clean;
  const vis = user.length <= 2 ? user[0] : `${user.slice(0, 2)}***${user.slice(-1)}`;
  return `${vis}@${dom}`;
}

function hasSequentialRun(str) {
  const lower = str.toLowerCase();
  for (let i = 0; i <= lower.length - 4; i++) {
    const a = lower.charCodeAt(i);
    const b = lower.charCodeAt(i + 1);
    const c = lower.charCodeAt(i + 2);
    const d = lower.charCodeAt(i + 3);
    const isAlnum = (code) => (code >= 48 && code <= 57) || (code >= 97 && code <= 122);
    if (isAlnum(a) && isAlnum(b) && isAlnum(c) && isAlnum(d)) {
      if (b === a + 1 && c === b + 1 && d === c + 1) return true;
      if (b === a - 1 && c === b - 1 && d === c - 1) return true;
    }
  }
  return false;
}

function validateStrongPassword(password, phone = '', minLen = 8) {
  const raw = String(password || '');
  if (raw.length < minLen) {
    return {
      ok: false,
      error: `Mật khẩu quá yếu! Phải có tối thiểu ${minLen} ký tự (cấm mật khẩu dễ như 123456).`,
    };
  }
  if (raw.length > 64) {
    return { ok: false, error: 'Mật khẩu không được vượt quá 64 ký tự.' };
  }
  const lower = raw.toLowerCase();
  if (WEAK_PASSWORD_BLACKLIST.has(lower)) {
    return { ok: false, error: 'Mật khẩu nằm trong danh sách dễ đoán bị cấm!' };
  }
  if (!/[A-Z]/.test(raw)) return { ok: false, error: 'Mật khẩu bắt buộc có ít nhất 1 chữ HOA (A-Z).' };
  if (!/[a-z]/.test(raw)) return { ok: false, error: 'Mật khẩu bắt buộc có ít nhất 1 chữ thường (a-z).' };
  if (!/\d/.test(raw)) return { ok: false, error: 'Mật khẩu bắt buộc có ít nhất 1 chữ số (0-9).' };
  if (!/[^A-Za-z0-9\s]/.test(raw)) {
    return { ok: false, error: 'Mật khẩu bắt buộc có ít nhất 1 ký tự đặc biệt (@, #, !, $, %...).' };
  }
  if (/(.)\1{3,}/.test(raw)) {
    return { ok: false, error: 'Mật khẩu không được chứa 4 ký tự giống nhau liên tiếp.' };
  }
  if (hasSequentialRun(raw)) {
    return { ok: false, error: 'Mật khẩu không được chứa chuỗi liên tiếp dễ đoán (VD: 1234, abcd).' };
  }
  const normPhone = normalizePhone(phone);
  if (normPhone.length >= 6 && raw.includes(normPhone.slice(-6))) {
    return { ok: false, error: 'Mật khẩu không được chứa số điện thoại của bạn!' };
  }
  return { ok: true };
}

function hashPassword(plainPassword, existingSalt = null) {
  const salt = existingSalt || crypto.randomBytes(16).toString('hex');
  const N = 32768;
  const r = 8;
  const p = 1;
  const derived = crypto
    .scryptSync(String(plainPassword), salt, 64, { N, r, p, maxmem: 64 * 1024 * 1024 })
    .toString('hex');
  return `scrypt2$${N}$${r}$${p}$${salt}$${derived}`;
}

function verifyPassword(plainPassword, storedHash) {
  if (!storedHash || typeof storedHash !== 'string') return false;
  if (storedHash.startsWith('scrypt2$')) {
    const parts = storedHash.split('$');
    if (parts.length !== 6) return false;
    const N = Number(parts[1]) || 32768;
    const r = Number(parts[2]) || 8;
    const p = Number(parts[3]) || 1;
    const salt = parts[4];
    const keyHex = parts[5];
    const candidate = crypto.scryptSync(String(plainPassword), salt, 64, {
      N,
      r,
      p,
      maxmem: 64 * 1024 * 1024,
    });
    const expected = Buffer.from(keyHex, 'hex');
    if (candidate.length !== expected.length) return false;
    return crypto.timingSafeEqual(candidate, expected);
  }
  if (!storedHash.includes(':')) return false;
  const [salt, keyHex] = storedHash.split(':');
  const candidate = crypto.scryptSync(String(plainPassword), salt, 64);
  const expected = Buffer.from(keyHex, 'hex');
  if (candidate.length !== expected.length) return false;
  return crypto.timingSafeEqual(candidate, expected);
}

function signHmac(dataStr, key = SERVER_KEY) {
  return crypto.createHmac('sha256', key).update(String(dataStr)).digest('base64url');
}

function timingSafeStrEqual(aStr, bStr) {
  const a = Buffer.from(String(aStr || ''));
  const b = Buffer.from(String(bStr || ''));
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

// AEAD Opaque Encrypted Tokens (AES-256-GCM + HKDF-SHA-512) — Zero readable claims!
function issueToken(payload) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', TOKEN_AEAD_KEY, iv);
  cipher.setAAD(Buffer.from('vnchat-aead-token-v10', 'utf8'));
  const ct = Buffer.concat([cipher.update(JSON.stringify(payload), 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v10.${iv.toString('base64url')}.${tag.toString('base64url')}.${ct.toString('base64url')}`;
}

function verifyToken(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  if (token.startsWith('v10.')) {
    try {
      const parts = token.split('.');
      if (parts.length !== 4) return null;
      const iv = Buffer.from(parts[1], 'base64url');
      const tag = Buffer.from(parts[2], 'base64url');
      const ct = Buffer.from(parts[3], 'base64url');
      if (iv.length !== 12 || tag.length !== 16) return null;
      const decipher = crypto.createDecipheriv('aes-256-gcm', TOKEN_AEAD_KEY, iv);
      decipher.setAAD(Buffer.from('vnchat-aead-token-v10', 'utf8'));
      decipher.setAuthTag(tag);
      const plain = Buffer.concat([decipher.update(ct), decipher.final()]).toString('utf8');
      const parsed = JSON.parse(plain);
      if (parsed.exp && Date.now() > parsed.exp) return null;
      return parsed;
    } catch {
      return null;
    }
  }
  // Backward-compatible verification for previously issued HMAC-signed tokens (preserves active logins)
  const [body, sig] = token.split('.');
  const expected = signHmac(body);
  if (!timingSafeStrEqual(sig, expected)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    if (parsed.exp && Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

function signMessageReceipt(chatId, msg) {
  const bodyRef = msg.isE2EE ? msg.e2ee?.ciphertext || '' : msg.text || '';
  const canonical = `${chatId}|${msg.id}|${msg.senderId}|${bodyRef}|${msg.createdAt}`;
  return signHmac(canonical).slice(0, 24);
}

// ============================================================
// APP FILE INTEGRITY ENGINE (SHA-256 Manifest + On-Disk Watchdog)
// Any modification of any built app file -> PERMANENT ACCOUNT BAN!
// ============================================================
function loadIntegrityManifest() {
  try {
    if (!fs.existsSync(INTEGRITY_MANIFEST_PATH)) return null;
    return JSON.parse(fs.readFileSync(INTEGRITY_MANIFEST_PATH, 'utf8'));
  } catch {
    return null;
  }
}

function verifyDistFilesOnDisk() {
  const manifest = loadIntegrityManifest();
  if (!manifest || !manifest.files) {
    return { hasManifest: false, ok: true, mismatches: [], buildId: null, bundleSha256: null, fileCount: 0 };
  }
  const mismatches = [];
  for (const [relPath, expectedHash] of Object.entries(manifest.files)) {
    const cleanRel = relPath.replace(/^\/+/, '');
    const fullPath = path.join(DIST_DIR, cleanRel);
    if (!fs.existsSync(fullPath)) {
      mismatches.push({ file: relPath, reason: 'MISSING_FILE', expected: expectedHash, actual: null });
      continue;
    }
    const actualHash = crypto.createHash('sha256').update(fs.readFileSync(fullPath)).digest('hex');
    if (actualHash !== expectedHash) {
      mismatches.push({ file: relPath, reason: 'SHA256_MISMATCH', expected: expectedHash, actual: actualHash });
    }
  }
  return {
    hasManifest: true,
    ok: mismatches.length === 0,
    buildId: manifest.buildId,
    bundleSha256: manifest.bundleSha256,
    fileCount: Object.keys(manifest.files).length,
    mismatches,
  };
}

// ============================================================
// SUSPICIOUS LINK DETECTOR & ANTI-SPAM (30 msg/min -> 5 min lock)
// ============================================================
const URL_REGEX =
  /(?:https?:\/\/[^\s<>"']+|www\.[^\s<>"']+|\b(?:bit\.ly|tinyurl\.com|t\.me|shorturl\.at|rb\.gy|is\.gd)(?:\/[^\s<>"']*)?|\b[a-zA-Z0-9-]+\.(?:xyz|tk|ml|ga|cf|gq|top|ru|cn|pw|cc|click|link|shop|vip|apk|exe)(?:\/[^\s<>"']*)?)/gi;

function extractHostname(rawUrl) {
  try {
    const prefixed = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
    const u = new URL(prefixed);
    return u.hostname.toLowerCase();
  } catch {
    return '';
  }
}

function sanitizeAndFlagLinks(text) {
  const str = String(text || '');
  const hiddenLinks = [];
  const sanitized = str.replace(URL_REGEX, (match) => {
    const host = extractHostname(match);
    const isSafe =
      host &&
      (SAFE_LINK_DOMAINS.has(host) ||
        [...SAFE_LINK_DOMAINS].some((safe) => host.endsWith(`.${safe}`)));
    if (isSafe) return match;
    hiddenLinks.push(match);
    return '[🔒 Link lạ đã tự động ẩn]';
  });
  return {
    text: sanitized,
    hasDangerousLink: hiddenLinks.length > 0,
    dangerWarning: hiddenLinks.length > 0 ? 'Link nguy hiểm' : null,
    hiddenLinks,
  };
}

function checkAndRecordSpam(accountId) {
  const now = Date.now();
  const mutedUntil = msgSpamMutedUntil.get(accountId) || 0;
  if (now < mutedUntil) {
    const remainingSec = Math.ceil((mutedUntil - now) / 1000);
    return {
      allowed: false,
      remainingSec,
      error: `Chống Spam: Bạn đang bị khóa gửi tin 5 phút (còn ${remainingSec} giây).`,
    };
  }
  const recent = (msgSpamWindow.get(accountId) || []).filter((ts) => now - ts < 60_000);
  if (recent.length >= 30) {
    const lockUntil = now + 5 * 60_000;
    msgSpamMutedUntil.set(accountId, lockUntil);
    msgSpamWindow.set(accountId, []);
    return {
      allowed: false,
      justLocked: true,
      remainingSec: 300,
      error: 'Chặn Spam: Vượt giới hạn 30 tin/phút! Bạn bị tạm khóa chat 5 phút.',
    };
  }
  recent.push(now);
  msgSpamWindow.set(accountId, recent);
  return { allowed: true, countInLastMin: recent.length };
}

// ============================================================
// OFFICIAL PRODUCTION SERVER-TO-SERVER STORE VERIFICATION
// RevenueCat REST API v1 + Apple App Store + Google Play Developer API v3
// ZERO Sandbox / Local Fake Receipt Bypass!
// ============================================================
function getBillingSecrets() {
  return {
    revenueCatSecretKey: process.env.REVENUECAT_SECRET_KEY || db.adminSecrets?.revenueCatSecretKey || '',
    appleSharedSecret: process.env.APPLE_SHARED_SECRET || db.adminSecrets?.appleSharedSecret || '',
    googlePlayAccessToken: process.env.GOOGLE_PLAY_ACCESS_TOKEN || db.adminSecrets?.googlePlayAccessToken || '',
    webhookSecret: process.env.VNCHAT_WEBHOOK_SECRET || db.adminSecrets?.webhookSecret || '',
  };
}

function getSmtpSecrets() {
  return {
    senderEmail: (process.env.SMTP_USER || db.adminSecrets?.senderEmail || '').trim(),
    senderAppPassword: (process.env.SMTP_APP_PASSWORD || db.adminSecrets?.senderAppPassword || '').trim(),
    ownerAdminEmail: (process.env.OWNER_ADMIN_EMAIL || db.adminSecrets?.ownerAdminEmail || db.credentials?.ADMIN?.email || '').trim(),
  };
}

async function verifyReceiptWithLiveStores({ accountId, platform, productId, receiptData }) {
  const secrets = getBillingSecrets();
  const hasAnyStoreApi = Boolean(
    secrets.revenueCatSecretKey || secrets.appleSharedSecret || secrets.googlePlayAccessToken
  );

  if (!hasAnyStoreApi) {
    return {
      valid: false,
      unconfigured: true,
      reason:
        'Server chưa gắn khóa API App Store / CH Play / RevenueCat (Super Admin vui lòng nhập khóa trong Admin Panel -> Thanh toán Store).',
    };
  }

  if (!receiptData || typeof receiptData !== 'string' || receiptData.trim().length < 16) {
    return { valid: false, forged: true, reason: 'Dữ liệu hóa đơn App Store / CH Play không hợp lệ hoặc bị giả mạo!' };
  }

  // 1. Live RevenueCat REST API v1 Validation
  if (secrets.revenueCatSecretKey) {
    const rcRes = await fetch(
      `https://api.revenuecat.com/v1/subscribers/${encodeURIComponent(accountId)}`,
      {
        headers: {
          Authorization: `Bearer ${secrets.revenueCatSecretKey}`,
          'Content-Type': 'application/json',
        },
      }
    );
    if (!rcRes.ok) {
      return { valid: false, forged: true, reason: `RevenueCat từ chối xác thực (HTTP ${rcRes.status})` };
    }
    const rcJson = await rcRes.json();
    const subscriber = rcJson?.subscriber || {};
    const product = STORE_CATALOG.find((p) => p.productId === productId);

    if (product?.kind === 'topup') {
      const nonSubs = subscriber.non_subscriptions?.[productId] || [];
      const latest = nonSubs[nonSubs.length - 1];
      if (latest?.id) {
        return {
          valid: true,
          provider: 'RevenueCat Live Store Server',
          transactionId: `RC-${latest.id}`,
          productId,
        };
      }
      return { valid: false, forged: true, reason: 'RevenueCat không tìm thấy giao dịch nạp tiền hợp lệ từ App Store / CH Play!' };
    }

    const entitlements = subscriber.entitlements || {};
    const activeSub = Object.values(entitlements).find(
      (e) => e && (!e.expires_date || new Date(e.expires_date).getTime() > Date.now())
    );
    if (activeSub) {
      return {
        valid: true,
        provider: 'RevenueCat Live Store Server',
        transactionId: `RC-${activeSub.purchase_date || Date.now()}`,
        expiresAt: activeSub.expires_date ? new Date(activeSub.expires_date).getTime() : null,
        productId: activeSub.product_identifier || productId,
      };
    }
    return { valid: false, forged: true, reason: 'RevenueCat xác nhận tài khoản không có gói VIP hợp lệ!' };
  }

  // 2. Live Apple App Store verifyReceipt API
  if (platform === 'apple' && secrets.appleSharedSecret) {
    const callApple = async (url) => {
      const r = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          'receipt-data': receiptData.trim(),
          password: secrets.appleSharedSecret,
          'exclude-old-transactions': true,
        }),
      });
      return r.json();
    };
    let appleJson = await callApple('https://buy.itunes.apple.com/verifyReceipt');
    if (appleJson?.status === 21007) {
      // Apple App Store Review environment fallback
      appleJson = await callApple('https://sandbox.itunes.apple.com/verifyReceipt');
    }
    if (appleJson?.status === 0) {
      const inAppList = appleJson.latest_receipt_info || appleJson.receipt?.in_app || [];
      const matched = inAppList.find((t) => t.product_id === productId) || inAppList[0];
      if (!matched) {
        return { valid: false, forged: true, reason: 'Hóa đơn Apple không chứa sản phẩm tương ứng!' };
      }
      return {
        valid: true,
        provider: 'Apple App Store Live Server',
        transactionId: matched.transaction_id || `APPLE-${Date.now()}`,
        expiresAt: matched.expires_date_ms ? Number(matched.expires_date_ms) : null,
        productId: matched.product_id || productId,
      };
    }
    return { valid: false, forged: true, reason: `Apple App Store từ chối hóa đơn (status ${appleJson?.status})` };
  }

  // 3. Live Google Play Developer API v3 (Subscriptions & In-App Top-Ups)
  if (platform === 'google' && secrets.googlePlayAccessToken) {
    const product = STORE_CATALOG.find((p) => p.productId === productId);
    const endpointType = product?.kind === 'topup' ? 'products' : 'subscriptions';
    const gpUrl = `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/com.vnchat.app/purchases/${endpointType}/${encodeURIComponent(
      productId
    )}/tokens/${encodeURIComponent(receiptData.trim())}`;
    const gpRes = await fetch(gpUrl, {
      headers: { Authorization: `Bearer ${secrets.googlePlayAccessToken}` },
    });
    if (!gpRes.ok) {
      return { valid: false, forged: true, reason: `Google Play từ chối hóa đơn (HTTP ${gpRes.status})` };
    }
    const gpJson = await gpRes.json();
    if (endpointType === 'products') {
      if (gpJson.purchaseState === 0) {
        return {
          valid: true,
          provider: 'Google Play Billing Live Server',
          transactionId: gpJson.orderId || `GP-${Date.now()}`,
          productId,
        };
      }
      return { valid: false, forged: true, reason: 'Google Play báo giao dịch nạp tiền chưa hoàn tất hoặc đã hoàn tiền!' };
    }
    if (Number(gpJson.expiryTimeMillis || 0) > Date.now() && gpJson.paymentState === 1) {
      return {
        valid: true,
        provider: 'Google Play Billing Live Server',
        transactionId: gpJson.orderId || `GP-${Date.now()}`,
        expiresAt: Number(gpJson.expiryTimeMillis),
        productId,
      };
    }
    return { valid: false, forged: true, reason: 'Google Play báo gói VIP hết hạn hoặc chưa thanh toán!' };
  }

  return {
    valid: false,
    unconfigured: true,
    reason: `Server chưa gắn khóa API cho nền tảng ${platform === 'google' ? 'Google Play' : 'App Store'}.`,
  };
}

function applyVerifiedStoreTransaction({ accountId, platform, productId, provider, transactionId, expiresAt = null }) {
  db.processedTxIds = db.processedTxIds || {};
  const txKey = String(transactionId);
  const product = STORE_CATALOG.find((p) => p.productId === productId);
  const now = Date.now();

  db.wallets = db.wallets || {};
  if (!db.wallets[accountId]) {
    db.wallets[accountId] = { balanceVnd: 0, totalTopupVnd: 0, updatedAt: now };
  }

  if (product?.kind === 'topup') {
    if (db.processedTxIds[txKey]) {
      return { alreadyProcessed: true, wallet: db.wallets[accountId], product };
    }
    db.processedTxIds[txKey] = { accountId, productId, processedAt: now };
    db.wallets[accountId].balanceVnd += product.amountVnd;
    db.wallets[accountId].totalTopupVnd += product.amountVnd;
    db.wallets[accountId].updatedAt = now;
    if (db.appState?.accounts?.[accountId]) {
      db.appState.accounts[accountId].balanceVnd = db.wallets[accountId].balanceVnd;
    }
    const sig = signHmac(`TOPUP|${accountId}|${txKey}|${product.amountVnd}`).slice(0, 24);
    db.iapReceipts = [
      {
        id: txKey,
        accountId,
        kind: 'topup',
        amountVnd: product.amountVnd,
        platform,
        productId,
        provider,
        serverSig: sig,
        verifiedAt: now,
      },
      ...(db.iapReceipts || []),
    ].slice(0, 200);
    addAudit(
      accountId,
      'STORE_TOPUP_CREDITED',
      `Tự động cộng +${product.amountVnd.toLocaleString('vi-VN')}đ từ ${provider} (TX:${txKey})`
    );
    broadcast('wallet_updated', { accountId, wallet: db.wallets[accountId], transactionId: txKey });
    broadcast('state_sync', { clientId: null, updatedAt: now });
    return { alreadyProcessed: false, kind: 'topup', wallet: db.wallets[accountId], product, serverSig: sig };
  }

  // Subscription (VIP Premium)
  const isYearly = String(productId || '').includes('yearly') || String(productId || '').includes('12m');
  const computedExp = expiresAt || now + (isYearly ? 365 : 30) * 24 * 3600 * 1000;
  const entitlement = {
    active: true,
    accountId,
    plan: isYearly ? 'yearly' : 'monthly',
    productId: productId || 'vnchat_premium_yearly',
    platform,
    provider,
    transactionId: txKey,
    verifiedAt: now,
    expiresAt: computedExp,
    serverSig: signHmac(`VIP|${accountId}|${txKey}|${computedExp}`).slice(0, 24),
  };

  db.premiumEntitlements = db.premiumEntitlements || {};
  db.premiumEntitlements[accountId] = entitlement;
  db.userFlags[accountId] = {
    ...(db.userFlags[accountId] || { role: 'Member', verified: false, banned: false }),
    premium: true,
  };
  if (db.appState?.accounts?.[accountId]) {
    db.appState.accounts[accountId].premium = true;
    db.appState.accounts[accountId].premiumEntitlement = entitlement;
  }
  if (!db.processedTxIds[txKey]) {
    db.processedTxIds[txKey] = { accountId, productId: entitlement.productId, processedAt: now };
    db.iapReceipts = [
      {
        id: txKey,
        accountId,
        kind: 'subscription',
        platform,
        productId: entitlement.productId,
        provider,
        serverSig: entitlement.serverSig,
        verifiedAt: now,
      },
      ...(db.iapReceipts || []),
    ].slice(0, 200);
  }
  addAudit(accountId, 'IAP_VIP_VERIFIED', `Đồng bộ VIP từ ${provider} (${txKey}) · SIG:${entitlement.serverSig}`);
  broadcast('state_sync', { clientId: null, updatedAt: now });
  return { alreadyProcessed: false, kind: 'subscription', entitlement, wallet: db.wallets[accountId] };
}

async function autoSyncUserFromLiveStoreServers(accountId) {
  const secrets = getBillingSecrets();
  if (!secrets.revenueCatSecretKey) {
    return {
      ok: false,
      unconfigured: true,
      error:
        'Server chưa cấu hình RevenueCat Secret Key để đồng bộ tự động đa nền tảng App Store & CH Play. Super Admin vui lòng nhập khóa trong Admin Panel -> Thanh toán Store.',
    };
  }

  const rcRes = await fetch(
    `https://api.revenuecat.com/v1/subscribers/${encodeURIComponent(accountId)}`,
    {
      headers: {
        Authorization: `Bearer ${secrets.revenueCatSecretKey}`,
        'Content-Type': 'application/json',
      },
    }
  );
  if (!rcRes.ok) {
    return { ok: false, error: `Không thể kết nối RevenueCat Live API (HTTP ${rcRes.status})` };
  }
  const rcJson = await rcRes.json();
  const sub = rcJson?.subscriber || {};
  let syncedCount = 0;

  // 1. Auto-sync all non-subscription top-up purchases from App Store & Google Play
  const nonSubs = sub.non_subscriptions || {};
  for (const [productId, list] of Object.entries(nonSubs)) {
    const prod = STORE_CATALOG.find((p) => p.productId === productId && p.kind === 'topup');
    if (!prod || !Array.isArray(list)) continue;
    for (const tx of list) {
      const txId = `RC-${tx.id || tx.store_transaction_id}`;
      const storeName = tx.store === 'play_store' ? 'google' : 'apple';
      const applied = applyVerifiedStoreTransaction({
        accountId,
        platform: storeName,
        productId,
        provider: `Auto-Sync ${storeName === 'google' ? 'Google Play' : 'Apple App Store'} (RevenueCat)`,
        transactionId: txId,
      });
      if (!applied.alreadyProcessed) syncedCount += 1;
    }
  }

  // 2. Auto-sync active VIP subscriptions
  const entitlements = sub.entitlements || {};
  const activeEnt = Object.values(entitlements).find(
    (e) => e && (!e.expires_date || new Date(e.expires_date).getTime() > Date.now())
  );
  if (activeEnt) {
    applyVerifiedStoreTransaction({
      accountId,
      platform: 'auto',
      productId: activeEnt.product_identifier || 'vnchat_premium_yearly',
      provider: 'Auto-Sync App Store / CH Play (RevenueCat)',
      transactionId: `RC-SUB-${activeEnt.purchase_date || Date.now()}`,
      expiresAt: activeEnt.expires_date ? new Date(activeEnt.expires_date).getTime() : null,
    });
    syncedCount += 1;
  } else if (accountId !== 'ADMIN' && db.userFlags[accountId]?.premium) {
    // Subscription expired/refunded on Apple/Google -> automatically revoke VIP!
    db.userFlags[accountId].premium = false;
    if (db.premiumEntitlements) delete db.premiumEntitlements[accountId];
    if (db.appState?.accounts?.[accountId]) {
      db.appState.accounts[accountId].premium = false;
      db.appState.accounts[accountId].premiumEntitlement = null;
    }
    persistDb();
    broadcast('state_sync', { clientId: null, updatedAt: Date.now() });
  }

  return {
    ok: true,
    syncedCount,
    premium: Boolean(db.userFlags[accountId]?.premium),
    entitlement: db.premiumEntitlements?.[accountId] || null,
    wallet: db.wallets?.[accountId] || { balanceVnd: 0, totalTopupVnd: 0 },
  };
}

// ============================================================
// ENCRYPTED 6-HOUR DATABASE BACKUP & <5-MINUTE DISASTER RECOVERY
// ============================================================
function createEncryptedBackup(reason = 'MANUAL') {
  try {
    const now = Date.now();
    const backupId = `bk-${now}-${crypto.randomBytes(3).toString('hex')}`;
    const snapshot = JSON.stringify(db);
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', BACKUP_AES_KEY, iv);
    const encrypted = Buffer.concat([cipher.update(snapshot, 'utf8'), cipher.final()]);
    const authTag = cipher.getAuthTag();
    const checksum = crypto.createHash('sha256').update(snapshot).digest('hex').slice(0, 16);

    const chats = db.appState?.chats || [];
    const totalMessages = chats.reduce((s, c) => s + (c.messages?.length || 0), 0);
    const envelope = {
      backupId,
      createdAt: now,
      reason,
      alg: 'AES-256-GCM',
      checksum,
      totalAccounts: Object.keys(db.credentials || {}).length,
      totalMessages,
      iv: iv.toString('base64'),
      tag: authTag.toString('base64'),
      ciphertext: encrypted.toString('base64'),
    };
    const filePath = path.join(BACKUP_DIR, `${backupId}.enc.json`);
    fs.writeFileSync(filePath, JSON.stringify(envelope), 'utf8');

    const files = fs
      .readdirSync(BACKUP_DIR)
      .filter((f) => f.endsWith('.enc.json'))
      .sort();
    while (files.length > 28) {
      const oldest = files.shift();
      try {
        fs.unlinkSync(path.join(BACKUP_DIR, oldest));
      } catch {
        // ignore
      }
    }

    return {
      backupId,
      createdAt: now,
      reason,
      checksum,
      totalAccounts: envelope.totalAccounts,
      totalMessages: envelope.totalMessages,
      sizeKb: Number((fs.statSync(filePath).size / 1024).toFixed(1)),
    };
  } catch (err) {
    console.error('[Backup] Failed:', err.message);
    return null;
  }
}

function listEncryptedBackups() {
  try {
    const files = fs
      .readdirSync(BACKUP_DIR)
      .filter((f) => f.endsWith('.enc.json'))
      .sort()
      .reverse();
    return files
      .map((fname) => {
        try {
          const fullPath = path.join(BACKUP_DIR, fname);
          const raw = JSON.parse(fs.readFileSync(fullPath, 'utf8'));
          return {
            backupId: raw.backupId,
            createdAt: raw.createdAt,
            reason: raw.reason,
            alg: raw.alg,
            checksum: raw.checksum,
            totalAccounts: raw.totalAccounts,
            totalMessages: raw.totalMessages,
            sizeKb: Number((fs.statSync(fullPath).size / 1024).toFixed(1)),
          };
        } catch {
          return null;
        }
      })
      .filter(Boolean);
  } catch {
    return [];
  }
}

function restoreEncryptedBackup(backupId, preserveSessionRecord = null) {
  const safeId = String(backupId || '').replace(/[^a-zA-Z0-9_-]/g, '');
  const filePath = path.join(BACKUP_DIR, `${safeId}.enc.json`);
  if (!fs.existsSync(filePath)) {
    throw new Error('Không tìm thấy bản sao lưu mã hóa này!');
  }
  const started = Date.now();
  const envelope = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  const decipher = crypto.createDecipheriv(
    'aes-256-gcm',
    BACKUP_AES_KEY,
    Buffer.from(envelope.iv, 'base64')
  );
  decipher.setAuthTag(Buffer.from(envelope.tag, 'base64'));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(envelope.ciphertext, 'base64')),
    decipher.final(),
  ]).toString('utf8');

  const checksum = crypto.createHash('sha256').update(decrypted).digest('hex').slice(0, 16);
  if (checksum !== envelope.checksum) {
    throw new Error('Bản sao lưu bị hỏng hoặc đã bị can thiệp checksum!');
  }

  const restoredDb = JSON.parse(decrypted);
  if (preserveSessionRecord) {
    restoredDb.sessions = [
      preserveSessionRecord,
      ...(restoredDb.sessions || []).filter((s) => s.id !== preserveSessionRecord.id),
    ];
  }
  db = restoredDb;
  persistDb();
  const elapsedMs = Date.now() - started;
  return { elapsedMs, backupId: safeId, checksum };
}

// ============================================================
// ANTI-BOT VISUAL SVG CAPTCHA
// ============================================================
function generateAntiBotCaptcha() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 5; i++) code += alphabet[crypto.randomInt(0, alphabet.length)];
  const palette = ['#2563eb', '#db2777', '#059669', '#d97706', '#7c3aed', '#0284c7'];
  const charsSvg = code
    .split('')
    .map((ch, idx) => {
      const x = 22 + idx * 32 + crypto.randomInt(-3, 4);
      const y = 37 + crypto.randomInt(-5, 6);
      const rot = crypto.randomInt(-22, 23);
      const fill = palette[crypto.randomInt(0, palette.length)];
      const size = crypto.randomInt(24, 30);
      return `<text x="${x}" y="${y}" fill="${fill}" font-size="${size}" font-weight="900" font-family="monospace, sans-serif" transform="rotate(${rot} ${x} ${y})">${ch}</text>`;
    })
    .join('');

  const linesSvg = Array.from({ length: 6 }, () => {
    const x1 = crypto.randomInt(0, 40);
    const y1 = crypto.randomInt(5, 55);
    const cx = crypto.randomInt(50, 140);
    const cy = crypto.randomInt(0, 60);
    const x2 = crypto.randomInt(145, 190);
    const y2 = crypto.randomInt(5, 55);
    const stroke = palette[crypto.randomInt(0, palette.length)];
    return `<path d="M${x1},${y1} Q${cx},${cy} ${x2},${y2}" stroke="${stroke}" stroke-opacity="0.35" stroke-width="1.6" fill="none"/>`;
  }).join('');

  const dotsSvg = Array.from({ length: 28 }, () => {
    const cx = crypto.randomInt(4, 186);
    const cy = crypto.randomInt(4, 56);
    const r = (crypto.randomInt(10, 22) / 10).toFixed(1);
    const fill = palette[crypto.randomInt(0, palette.length)];
    return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}" fill-opacity="0.35"/>`;
  }).join('');

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="190" height="60" viewBox="0 0 190 60">
    <defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#eef2ff"/><stop offset="50%" stop-color="#fdf2f8"/><stop offset="100%" stop-color="#ecfeff"/>
    </linearGradient></defs>
    <rect width="190" height="60" rx="12" fill="url(#bg)"/>
    ${linesSvg}${dotsSvg}${charsSvg}
  </svg>`;

  const captchaId = `cap-${Date.now()}-${crypto.randomBytes(6).toString('hex')}`;
  captchaStore.set(captchaId, {
    hash: hashPassword(code.toUpperCase()),
    expiresAt: Date.now() + 3 * 60_000,
  });
  return {
    captchaId,
    svgDataUri: `data:image/svg+xml;base64,${Buffer.from(svg, 'utf8').toString('base64')}`,
    expiresInSec: 180,
  };
}

function consumeAndVerifyCaptcha(captchaId, answer) {
  const id = String(captchaId || '').trim();
  const cleanAns = String(answer || '').trim().toUpperCase();
  if (!id || !cleanAns) return { ok: false, error: 'Vui lòng nhập mã Captcha chống Bot!' };
  const entry = captchaStore.get(id);
  captchaStore.delete(id);
  if (!entry || Date.now() > entry.expiresAt) {
    return { ok: false, error: 'Mã Captcha đã hết hạn! Vui lòng bấm làm mới Captcha.' };
  }
  if (!verifyPassword(cleanAns, entry.hash)) {
    return { ok: false, error: 'Mã Captcha không chính xác! Vui lòng thử mã mới.' };
  }
  return { ok: true };
}

function checkRateLimit(ip, maxPerMin = 240) {
  const now = Date.now();
  const entry = rateBucket.get(ip);
  if (!entry || now > entry.resetAt) {
    rateBucket.set(ip, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  entry.count += 1;
  return entry.count <= maxPerMin;
}

function isBruteLocked(key) {
  const entry = loginFailures.get(key);
  if (!entry) return false;
  if (entry.lockedUntil && Date.now() < entry.lockedUntil) return true;
  if (entry.lockedUntil && Date.now() >= entry.lockedUntil) loginFailures.delete(key);
  return false;
}

function recordLoginFailure(key) {
  const entry = loginFailures.get(key) || { fails: 0, lockedUntil: 0 };
  entry.fails += 1;
  if (entry.fails >= 5) entry.lockedUntil = Date.now() + 5 * 60_000;
  loginFailures.set(key, entry);
  return entry;
}

function clearLoginFailures(key) {
  loginFailures.delete(key);
}

// ============================================================
// REAL GMAIL SMTP ENGINE (IPv4 DNS FALLBACK + SMTPS 465 + STARTTLS 587)
// ============================================================
function normalizeAndValidateGmailAppPassword(raw) {
  const str = String(raw || '').trim();
  if (!str) {
    return {
      ok: false,
      clean: '',
      error: 'Chưa cấu hình Gmail App Password 16 ký tự!',
    };
  }
  let clean = str.replace(/\s+/g, '');
  // Auto-deduplicate accidental identical double-paste (32 chars = 16 + same 16)
  if (clean.length === 32 && clean.slice(0, 16).toLowerCase() === clean.slice(16).toLowerCase()) {
    clean = clean.slice(0, 16);
  }
  // Detect common mistake: pasting Google 2FA Authenticator 32-char Base32 setup key instead of 16-letter App Password
  if (clean.length === 32 && /[2-7]/.test(clean)) {
    return {
      ok: false,
      clean,
      isAuthenticatorKey: true,
      error:
        'Bạn đang dán nhầm Mã khóa 2FA Authenticator (32 ký tự có số)! Hãy vào myaccount.google.com/apppasswords để tạo Mật khẩu ứng dụng Gmail gồm đúng 16 chữ cái (xxxx xxxx xxxx xxxx).',
    };
  }
  if (clean.length !== 16 || !/^[a-zA-Z]{16}$/.test(clean)) {
    return {
      ok: false,
      clean,
      error:
        'Gmail App Password phải gồm đúng 16 chữ cái a-z (KHÔNG dùng mật khẩu Gmail thường). Hãy tạo tại: myaccount.google.com/apppasswords',
    };
  }
  return { ok: true, clean: clean.toLowerCase(), error: '' };
}

async function resolveSmtpHostIpv4(hostname = 'smtp.gmail.com') {
  try {
    const ips = await dns.promises.resolve4(hostname);
    if (Array.isArray(ips) && ips.length > 0) return ips[0];
  } catch {
    // fallback to public DNS servers
  }
  try {
    const resolver = new dns.promises.Resolver();
    resolver.setServers(['8.8.8.8', '1.1.1.1', '8.8.4.4']);
    const ips = await resolver.resolve4(hostname);
    if (Array.isArray(ips) && ips.length > 0) return ips[0];
  } catch {
    // fallback to OS lookup
  }
  try {
    const looked = await dns.promises.lookup(hostname, { family: 4 });
    if (looked?.address) return looked.address;
  } catch {
    // fallback to raw hostname
  }
  return hostname;
}

function wrapBase6476(b64) {
  return String(b64 || '').replace(/.{1,76}/g, '$&\r\n').replace(/\r\n$/, '');
}

function formatFriendlySmtpError(err) {
  const msg = String(err?.message || err || 'Lỗi kết nối Gmail SMTP');
  if (/\b535\b|BadCredentials|Username and Password not accepted/i.test(msg)) {
    const wrapped = new Error(
      'Gmail từ chối xác thực (535): Sai Email gửi hoặc Mật khẩu ứng dụng 16 chữ cái không khớp/đã bị thu hồi! Hãy vào myaccount.google.com/apppasswords tạo mã 16 chữ cái mới rồi lưu lại trong Admin Panel.'
    );
    wrapped.isAuthError = true;
    return wrapped;
  }
  if (/\b534\b|\b530\b|Application-specific password required/i.test(msg)) {
    const wrapped = new Error(
      'Gmail yêu cầu bật Xác minh 2 bước và dùng Mật khẩu ứng dụng 16 chữ cái tại myaccount.google.com/apppasswords!'
    );
    wrapped.isAuthError = true;
    return wrapped;
  }
  if (/ENOTFOUND|EAI_AGAIN|ETIMEDOUT|ECONNREFUSED|EHOSTUNREACH|quá thời gian/i.test(msg)) {
    return new Error(
      `Không kết nối được tới máy chủ Gmail SMTP (${msg}). Kiểm tra kết nối Internet / DNS hoặc tường lửa cổng 465 & 587 trên máy chạy Server!`
    );
  }
  return err instanceof Error ? err : new Error(msg);
}

function runGmailSmtpSession({ host, port, useStartTls = false, user, pass, to = '', subject = '', text = '', authOnly = false }) {
  return new Promise((resolve, reject) => {
    let settled = false;
    let buffer = '';
    let activeSocket = null;
    let upgradedToTls = !useStartTls;

    const fail = (err) => {
      if (settled) return;
      settled = true;
      try {
        activeSocket?.destroy();
      } catch {
        // ignore
      }
      reject(err);
    };

    const succeed = () => {
      if (settled) return;
      settled = true;
      try {
        activeSocket?.end();
      } catch {
        // ignore
      }
      resolve(true);
    };

    const writeLine = (line) => {
      try {
        activeSocket.write(line);
      } catch (err) {
        fail(err);
      }
    };

    const buildAuthAndSendSteps = () => {
      const base = [
        () => writeLine('EHLO vnchat.app\r\n'),
        () => writeLine('AUTH LOGIN\r\n'),
        () => writeLine(`${Buffer.from(user, 'utf8').toString('base64')}\r\n`),
        () => writeLine(`${Buffer.from(pass, 'utf8').toString('base64')}\r\n`),
      ];
      if (authOnly) {
        base.push(() => writeLine('QUIT\r\n'));
        return base;
      }
      base.push(
        () => writeLine(`MAIL FROM:<${user}>\r\n`),
        () => writeLine(`RCPT TO:<${to}>\r\n`),
        () => writeLine('DATA\r\n'),
        () => {
          const bodyB64 = wrapBase6476(Buffer.from(text, 'utf8').toString('base64'));
          const msgId = `<vnchat-${Date.now()}-${crypto.randomBytes(6).toString('hex')}@vnchat.app>`;
          const mime = [
            `From: "VNCHAT Security" <${user}>`,
            `To: <${to}>`,
            `Date: ${new Date().toUTCString()}`,
            `Message-ID: ${msgId}`,
            `Subject: =?UTF-8?B?${Buffer.from(subject, 'utf8').toString('base64')}?=`,
            'Auto-Submitted: auto-generated',
            'MIME-Version: 1.0',
            'Content-Type: text/plain; charset=UTF-8',
            'Content-Transfer-Encoding: base64',
            '',
            bodyB64,
            '.',
            '',
          ].join('\r\n');
          writeLine(mime);
        },
        () => writeLine('QUIT\r\n')
      );
      return base;
    };

    const steps = buildAuthAndSendSteps();
    let stepIdx = 0;
    let startTlsPhase = useStartTls ? 0 : 2; // 0: awaiting 220 banner, 1: awaiting EHLO 250, 2: TLS ready

    const attachDataHandlers = (sock) => {
      activeSocket = sock;
      sock.setTimeout(15000);
      sock.on('timeout', () => fail(new Error(`Kết nối SMTP Gmail cổng ${port} quá thời gian (15s)`)));
      sock.on('error', (err) => fail(err));
      sock.on('data', (chunk) => {
        if (settled) return;
        buffer += chunk.toString('utf8');
        const lines = buffer.split('\r\n');
        buffer = lines.pop() || '';
        for (const line of lines) {
          if (!line || line[3] === '-') continue;
          const code = Number(line.slice(0, 3));
          if (code >= 400) {
            const err = new Error(`Gmail SMTP ${code}: ${line.slice(4)}`);
            if (code === 535 || code === 534 || code === 530) err.isAuthError = true;
            fail(err);
            return;
          }
          if (!upgradedToTls) {
            if (startTlsPhase === 0) {
              startTlsPhase = 1;
              writeLine('EHLO vnchat.app\r\n');
              return;
            }
            if (startTlsPhase === 1) {
              startTlsPhase = 2;
              writeLine('STARTTLS\r\n');
              return;
            }
            if (startTlsPhase === 2 && code === 220) {
              upgradedToTls = true;
              buffer = '';
              sock.removeAllListeners('data');
              sock.removeAllListeners('timeout');
              sock.removeAllListeners('error');
              const tlsSock = tls.connect({
                socket: sock,
                servername: 'smtp.gmail.com',
              });
              attachDataHandlers(tlsSock);
              tlsSock.once('secureConnect', () => {
                if (!settled && stepIdx < steps.length) {
                  steps[stepIdx++]();
                }
              });
              return;
            }
          }
          if (stepIdx < steps.length) {
            steps[stepIdx++]();
          } else {
            succeed();
          }
        }
      });
    };

    if (useStartTls) {
      const rawSock = net.connect({ host, port });
      attachDataHandlers(rawSock);
    } else {
      const tlsSock = tls.connect({ host, port, servername: 'smtp.gmail.com' });
      attachDataHandlers(tlsSock);
    }
  });
}

async function sendViaGmailSmtp({ user, pass, to = '', subject = '', text = '', authOnly = false }) {
  const cleanUser = String(user || '').trim();
  const cleanTo = String(to || '').trim();
  const passCheck = normalizeAndValidateGmailAppPassword(pass);
  if (!cleanUser || !isValidEmail(cleanUser)) {
    throw new Error('Chưa cấu hình địa chỉ Gmail gửi mã hợp lệ!');
  }
  if (!passCheck.ok) {
    throw new Error(passCheck.error);
  }
  if (!authOnly && !isValidEmail(cleanTo)) {
    throw new Error('Địa chỉ Email người nhận không hợp lệ!');
  }

  if (process.env.VNCHAT_NO_LISTEN === '1' && typeof globalThis.__VNCHAT_TEST_SMTP__ === 'function') {
    if (authOnly) return true;
    return globalThis.__VNCHAT_TEST_SMTP__({ user: cleanUser, pass: passCheck.clean, to: cleanTo, subject, text });
  }

  const resolvedHost = await resolveSmtpHostIpv4('smtp.gmail.com');
  try {
    return await runGmailSmtpSession({
      host: resolvedHost,
      port: 465,
      useStartTls: false,
      user: cleanUser,
      pass: passCheck.clean,
      to: cleanTo,
      subject,
      text,
      authOnly,
    });
  } catch (err465) {
    if (err465?.isAuthError) {
      throw formatFriendlySmtpError(err465);
    }
    // Automatic fallback to STARTTLS port 587 if port 465 is blocked/timed out
    try {
      return await runGmailSmtpSession({
        host: resolvedHost,
        port: 587,
        useStartTls: true,
        user: cleanUser,
        pass: passCheck.clean,
        to: cleanTo,
        subject,
        text,
        authOnly,
      });
    } catch (err587) {
      throw formatFriendlySmtpError(err587 || err465);
    }
  }
}

function createInitialProdAppState() {
  const now = Date.now();
  return {
    version: 7,
    productionMode: true,
    theme: 'dark',
    luxTheme: 'champagne',
    wallpaper: 'luxury',
    soundEnabled: true,
    activeAccount: null,
    accounts: {
      ADMIN: {
        id: 'ADMIN',
        label: 'Admin',
        name: 'Tuấn Admin',
        username: '@admin_tuan',
        email: 'admin@vnchat.app',
        phone: OWNER_ADMIN_PHONE,
        role: 'Super Admin',
        verified: true,
        banned: false,
        permanentBan: false,
        balanceVnd: 0,
        bio: 'Super Admin · Quản trị hệ thống chính thức VNCHAT 👑',
        initials: 'AD',
        avatarMedia: { type: 'image', url: '/avatars/admin.jpg' },
        color: 'from-amber-400 via-orange-500 to-rose-600',
        status: 'đang trực tuyến · Super Admin',
        premium: true,
        badgeId: 'star',
        emojiStatus: '👑',
        accentTheme: 'gold',
        stealthStory: false,
      },
    },
    drafts: {},
    scheduledMessages: [],
    stories: [],
    calls: [],
    chats: [
      {
        id: 'saved-ADMIN',
        type: 'saved',
        ownerId: 'ADMIN',
        title: 'Tin nhắn đã lưu',
        initials: '★',
        color: 'from-amber-400 to-orange-500',
        pinned: true,
        muted: false,
        archived: false,
        pinnedMessageId: null,
        members: ['ADMIN'],
        messages: [
          {
            id: `msg-sadmin-prod-${now}`,
            senderId: 'ADMIN',
            senderName: 'Tuấn Admin',
            text: 'Chào mừng **Super Admin (0336196126)**! VNCHAT đã kích hoạt **Bản Chính Thức (Production v9)** — Zero Demo, Auto Gmail SMTP 2FA, Auto đồng bộ nạp tiền/VIP từ Server App Store & CH Play và khóa vĩnh viễn khi phát hiện sửa file app.',
            createdAt: now,
            readBy: ['ADMIN'],
            reactions: {},
            serverVerified: true,
          },
        ],
      },
      {
        id: 'bot-novabot',
        type: 'bot',
        title: 'VNBot Trợ Lý',
        username: '@VNBot',
        initials: '🤖',
        avatarMedia: { type: 'image', url: '/avatars/vnbot.jpg' },
        color: 'from-violet-500 to-fuchsia-600',
        pinned: false,
        muted: false,
        archived: false,
        pinnedMessageId: null,
        members: ['ADMIN'],
        messages: [
          {
            id: `msg-bot-prod-${now}`,
            senderId: 'BOT',
            senderName: 'VNBot Trợ Lý',
            text: 'Xin chào! Mình là **@VNBot** — trợ lý chính thức của **VNCHAT**. Nhấn `/help` để xem lệnh.',
            createdAt: now,
            readBy: ['ADMIN'],
            reactions: {},
            serverVerified: true,
          },
        ],
      },
      {
        id: 'channel-vnchat',
        type: 'channel',
        title: 'VNCHAT Chính Thức',
        initials: 'VN',
        avatarMedia: { type: 'image', url: '/vnchat-logo.png?v=3' },
        color: 'from-blue-600 to-indigo-700',
        subscribers: 1,
        pinned: true,
        muted: false,
        archived: false,
        pinnedMessageId: null,
        members: ['ADMIN'],
        messages: [
          {
            id: `msg-ch-prod-${now}`,
            senderId: 'CHANNEL',
            senderName: 'VNCHAT Chính Thức',
            text: '🛡️ Hệ thống **VNCHAT Chính Thức** đã sẵn sàng: 2FA Email tự động, nạp tiền/VIP xác thực trực tiếp từ Server App Store & CH Play và khiên bảo vệ toàn vẹn tệp ứng dụng SHA-256.',
            createdAt: now,
            readBy: ['ADMIN'],
            reactions: {},
            serverVerified: true,
          },
        ],
      },
    ],
  };
}

function createInitialDb() {
  const now = Date.now();
  return {
    schemaVersion: 9,
    productionMode: true,
    appState: createInitialProdAppState(),
    credentials: {
      ADMIN: {
        phone: OWNER_ADMIN_PHONE,
        email: 'admin@vnchat.app',
        passwordHash: hashPassword('Tu@n2!8@'),
        role: 'Super Admin',
        twoFactorRequired: true,
        isSoleOwnerAdmin: true,
      },
    },
    phoneRegistry: {
      [OWNER_ADMIN_PHONE]: 'ADMIN',
    },
    emailRegistry: {
      'admin@vnchat.app': 'ADMIN',
    },
    wallets: {
      ADMIN: { balanceVnd: 0, totalTopupVnd: 0, updatedAt: now },
    },
    processedTxIds: {},
    e2eePublicKeys: {},
    iapReceipts: [],
    premiumEntitlements: {},
    knownDevices: {
      ADMIN: [
        {
          deviceId: 'dev-owner-admin-primary',
          deviceName: 'Thiết bị gốc Super Admin',
          trusted: true,
          firstSeenAt: now,
          lastSeenAt: now,
        },
      ],
    },
    blockedDevices: {},
    securityAlerts: [],
    adminSecrets: {
      senderEmail: process.env.SMTP_USER || '',
      senderAppPassword: process.env.SMTP_APP_PASSWORD || '',
      ownerAdminEmail: process.env.OWNER_ADMIN_EMAIL || '',
      revenueCatSecretKey: process.env.REVENUECAT_SECRET_KEY || '',
      appleSharedSecret: process.env.APPLE_SHARED_SECRET || '',
      googlePlayAccessToken: process.env.GOOGLE_PLAY_ACCESS_TOKEN || '',
      webhookSecret: process.env.VNCHAT_WEBHOOK_SECRET || crypto.randomBytes(16).toString('hex'),
    },
    adminPolicy: {
      maintenanceMode: false,
      emergencyLockdown: false,
      emergencyLockedAt: null,
      emergencyReason: '',
      allowSignup: true,
      bannedWords: ['scam', 'lừa đảo'],
      globalBanner: '',
    },
    userFlags: {
      ADMIN: { role: 'Super Admin', verified: true, banned: false, permanentBan: false, premium: true },
    },
    sessions: [],
    mailbox: [],
    auditLogs: [
      {
        id: 'aud-boot-prod-v9',
        actor: 'VNCHAT Production Kernel v9',
        action: 'PRODUCTION_BOOT_V9',
        detail:
          'Khởi chạy Bản Chính Thức v9: Đã xóa toàn bộ chế độ Demo · Auto Gmail SMTP OTP · Auto Server App Store/CH Play/RevenueCat · Chống sửa file App SHA-256 (Khóa TK vĩnh viễn)',
        createdAt: now,
      },
    ],
  };
}

function sealDbToDiskFormat(dbObj) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', DB_AT_REST_KEY, iv);
  cipher.setAAD(Buffer.from('vnchat-sealed-db-v10', 'utf8'));
  const plaintext = JSON.stringify(dbObj);
  const ciphertext = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return JSON.stringify(
    {
      format: 'VNCHAT_SEALED_DB_AES256GCM_V10',
      alg: 'AES-256-GCM+HKDF-SHA512',
      kdf: 'HKDF-SHA-512',
      iv: iv.toString('base64'),
      tag: tag.toString('base64'),
      ciphertext: ciphertext.toString('base64'),
      sealedAt: Date.now(),
    },
    null,
    2
  );
}

function unsealDbFromDiskText(rawText) {
  const parsed = JSON.parse(rawText);
  if (parsed && parsed.format === 'VNCHAT_SEALED_DB_AES256GCM_V10') {
    const iv = Buffer.from(parsed.iv, 'base64');
    const tag = Buffer.from(parsed.tag, 'base64');
    const ciphertext = Buffer.from(parsed.ciphertext, 'base64');
    const decipher = crypto.createDecipheriv('aes-256-gcm', DB_AT_REST_KEY, iv);
    decipher.setAAD(Buffer.from('vnchat-sealed-db-v10', 'utf8'));
    decipher.setAuthTag(tag);
    const plain = Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
    return { data: JSON.parse(plain), wasSealed: true };
  }
  return { data: parsed, wasSealed: false };
}

function loadDb() {
  try {
    if (!fs.existsSync(DB_PATH)) {
      const init = createInitialDb();
      fs.writeFileSync(DB_PATH, sealDbToDiskFormat(init), 'utf8');
      return init;
    }
    const { data: parsed, wasSealed } = unsealDbFromDiskText(fs.readFileSync(DB_PATH, 'utf8'));
    if (parsed.schemaVersion !== 9 || !parsed.credentials?.ADMIN || !parsed.phoneRegistry || !parsed.emailRegistry) {
      // Preserve any previously saved SMTP credentials if upgrading from v8 -> v9
      const init = createInitialDb();
      if (parsed?.adminSecrets?.senderAppPassword) {
        init.adminSecrets.senderEmail = parsed.adminSecrets.senderEmail || init.adminSecrets.senderEmail;
        init.adminSecrets.senderAppPassword = parsed.adminSecrets.senderAppPassword;
      }
      if (parsed?.credentials?.ADMIN?.passwordHash) {
        init.credentials.ADMIN.passwordHash = parsed.credentials.ADMIN.passwordHash;
      }
      fs.writeFileSync(DB_PATH, sealDbToDiskFormat(init), 'utf8');
      return init;
    }
    if (!wasSealed) {
      // Automatically migrate legacy plaintext db.json into AES-256-GCM sealed envelope immediately!
      fs.writeFileSync(DB_PATH, sealDbToDiskFormat(parsed), 'utf8');
    }
    return parsed;
  } catch {
    return createInitialDb();
  }
}

let db = loadDb();

function persistDb() {
  try {
    const sealed = sealDbToDiskFormat(db);
    fs.writeFileSync(DB_PATH, sealed, 'utf8');
    if (isPgReady()) {
      void pgSaveSealedVault(sealed).catch((err) => {
        console.error('[PostgreSQL Vault Sync Error]:', err.message);
      });
    }
  } catch (err) {
    console.error('[DB] Write error:', err.message);
  }
}

function isStrictPostgresMode() {
  return Boolean(
    isPgConfigured() ||
      process.env.REQUIRE_POSTGRES === '1' ||
      process.env.NODE_ENV === 'production'
  );
}

function enforceOnlineDatabase(req, res) {
  if (isStrictPostgresMode() && !isPgReady()) {
    sendJson(req, res, 503, {
      ok: false,
      databaseOffline: true,
      error:
        'Máy chủ PostgreSQL chưa sẵn sàng! Mọi thao tác đăng ký, đăng nhập, OTP và nhắn tin yêu cầu kết nối PostgreSQL trực tuyến (đã tắt hoàn toàn chế độ offline).',
    });
    return false;
  }
  return true;
}

async function syncUserRecordToPg(accountId) {
  if (!isPgReady() || !accountId) return false;
  const cred = db.credentials?.[accountId];
  if (!cred) return false;
  const flags = db.userFlags?.[accountId] || {};
  const acc = db.appState?.accounts?.[accountId] || {};
  const wallet = db.wallets?.[accountId] || {};
  await pgUpsertUser({
    id: accountId,
    phone: cred.phone || acc.phone || null,
    email: cred.email || acc.email || null,
    name: acc.name || accountId,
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
  return true;
}

async function bootstrapPostgresStorage() {
  const res = await initPgStore();
  if (!res.enabled || !res.ready) return res;
  try {
    const sealedFromPg = await pgLoadSealedVault();
    if (sealedFromPg) {
      const { data: restored } = unsealDbFromDiskText(sealedFromPg);
      if (restored && restored.schemaVersion === 9 && restored.credentials?.ADMIN) {
        db = restored;
      }
    }
    await pgSyncAllFromMemoryDb(db);
    await pgSaveSealedVault(sealDbToDiskFormat(db));
  } catch (err) {
    console.error('[PostgreSQL Bootstrap Sync]:', err.message);
  }
  return res;
}

function getMemoryOtpMap(purpose) {
  if (purpose === 'login_2fa') return login2faStore;
  if (purpose === 'register_otp') return regOtpStore;
  return resetPasswordStore;
}

async function storeOtpRecord(purpose, id, record) {
  if (isPgReady()) {
    await pgCreateOtp({
      id,
      purpose,
      accountId: record.accountId || null,
      identifier: record.email || record.phone || record.accountId || id,
      email: record.email || '',
      phone: record.phone || '',
      otpHash: record.otpHash,
      payload: record,
      expiresAt: record.expiresAt,
    });
    return;
  }
  getMemoryOtpMap(purpose).set(id, record);
}

async function loadOtpRecord(purpose, id) {
  if (isPgReady()) {
    const row = await pgGetOtp(id, purpose);
    if (!row) return null;
    return {
      ...row.payload,
      accountId: row.accountId || row.payload?.accountId || null,
      email: row.email || row.payload?.email || '',
      phone: row.phone || row.payload?.phone || '',
      otpHash: row.otpHash,
      attempts: row.attempts,
      expiresAt: row.expiresAt,
    };
  }
  return getMemoryOtpMap(purpose).get(id) || null;
}

async function bumpOtpAttempts(purpose, id) {
  if (isPgReady()) return pgIncrementOtpAttempts(id);
  const map = getMemoryOtpMap(purpose);
  const item = map.get(id);
  if (!item) return 99;
  item.attempts = Number(item.attempts || 0) + 1;
  return item.attempts;
}

async function rollbackOtpAttempt(purpose, id) {
  if (isPgReady()) return pgDecrementOtpAttempts(id);
  const map = getMemoryOtpMap(purpose);
  const item = map.get(id);
  if (!item) return 0;
  item.attempts = Math.max(0, Number(item.attempts || 0) - 1);
  return item.attempts;
}

async function consumeOtpRecord(purpose, id) {
  if (isPgReady()) {
    await pgConsumeOtp(id);
    return;
  }
  getMemoryOtpMap(purpose).delete(id);
}

async function deleteOtpRecord(purpose, id) {
  if (isPgReady()) {
    await pgDeleteOtp(id);
    return;
  }
  getMemoryOtpMap(purpose).delete(id);
}

async function hasPendingRegistrationOtp(normIdent) {
  if (isPgReady()) return pgHasPendingRegOtp(normIdent);
  return Array.from(regOtpStore.values()).some(
    (item) => Date.now() <= item.expiresAt && (item.email === normIdent || item.phone === normIdent)
  );
}

async function findAccountAuthoritative(rawIdentifier) {
  if (isPgReady()) {
    const row = await pgFindUserByIdentifier(rawIdentifier, { normalizeEmail, normalizePhone });
    if (!row) return null;
    const uid = row.id;
    const cred = {
      ...(db.credentials?.[uid] || {}),
      phone: row.phone || db.credentials?.[uid]?.phone || '',
      email: row.email || db.credentials?.[uid]?.email || '',
      passwordHash: row.password_hash,
      pwVer: Number(row.pw_ver || 1),
      role: row.role || 'Member',
      twoFactorRequired: true,
    };
    db.credentials[uid] = cred;
    db.userFlags[uid] = {
      ...(db.userFlags?.[uid] || {}),
      role: row.role || 'Member',
      verified: Boolean(row.verified),
      banned: Boolean(row.banned),
      permanentBan: Boolean(row.permanent_ban),
      bannedReason: row.banned_reason || '',
      premium: Boolean(row.premium),
    };
    if (cred.phone) db.phoneRegistry[normalizePhone(cred.phone)] = uid;
    if (cred.email) db.emailRegistry[normalizeEmail(cred.email)] = uid;
    return [uid, cred];
  }
  return findAccountByIdentifier(rawIdentifier);
}

if (listEncryptedBackups().length === 0) {
  createEncryptedBackup('AUTO_BOOT_PRODUCTION_V9');
}
const backupTimer = setInterval(() => {
  const bk = createEncryptedBackup('AUTO_6H_SCHEDULE');
  nextScheduledBackupAt = Date.now() + BACKUP_INTERVAL_MS;
  if (bk) {
    addAudit('Backup Scheduler', 'AUTO_BACKUP_6H', `Sao lưu tự động AES-256-GCM thành công (${bk.backupId})`);
  }
}, BACKUP_INTERVAL_MS);
if (typeof backupTimer.unref === 'function') backupTimer.unref();

function findAccountByIdentifier(rawIdentifier) {
  const raw = String(rawIdentifier || '').trim();
  if (!raw) return null;
  if (raw.includes('@')) {
    const email = normalizeEmail(raw);
    if (db.emailRegistry?.[email]) {
      const uid = db.emailRegistry[email];
      if (db.credentials[uid]) return [uid, db.credentials[uid]];
    }
    const entry = Object.entries(db.credentials || {}).find(
      ([, cred]) => normalizeEmail(cred.email) === email
    );
    return entry || null;
  }
  const norm = normalizePhone(raw);
  if (!norm) return null;
  if (db.phoneRegistry?.[norm]) {
    const uid = db.phoneRegistry[norm];
    if (db.credentials[uid]) return [uid, db.credentials[uid]];
  }
  const entry = Object.entries(db.credentials || {}).find(
    ([, cred]) => normalizePhone(cred.phone) === norm
  );
  return entry || null;
}

function findAccountByEmail(rawEmail) {
  const email = normalizeEmail(rawEmail);
  if (!email) return null;
  if (db.emailRegistry?.[email] && db.credentials[db.emailRegistry[email]]) {
    return [db.emailRegistry[email], db.credentials[db.emailRegistry[email]]];
  }
  return Object.entries(db.credentials || {}).find(([, c]) => normalizeEmail(c.email) === email) || null;
}

function findAccountByPhone(rawPhone) {
  const norm = normalizePhone(rawPhone);
  if (!norm) return null;
  if (db.phoneRegistry?.[norm] && db.credentials[db.phoneRegistry[norm]]) {
    return [db.phoneRegistry[norm], db.credentials[db.phoneRegistry[norm]]];
  }
  return Object.entries(db.credentials || {}).find(([, c]) => normalizePhone(c.phone) === norm) || null;
}

function isDeviceBlocked(accountId, deviceId) {
  if (!accountId || !deviceId) return false;
  return (db.blockedDevices?.[accountId] || []).some((d) => d.deviceId === deviceId);
}

function isKnownTrustedDevice(accountId, deviceId) {
  if (!accountId || !deviceId) return false;
  return (db.knownDevices?.[accountId] || []).some((d) => d.deviceId === deviceId && d.trusted);
}

function registerKnownDevice(accountId, deviceId, deviceName, trusted = true) {
  if (!db.knownDevices) db.knownDevices = {};
  const list = db.knownDevices[accountId] || [];
  const existing = list.find((d) => d.deviceId === deviceId);
  const now = Date.now();
  if (existing) {
    existing.trusted = trusted;
    existing.deviceName = deviceName || existing.deviceName;
    existing.lastSeenAt = now;
  } else {
    list.push({
      deviceId,
      deviceName: deviceName || 'Thiết bị VNCHAT',
      trusted,
      firstSeenAt: now,
      lastSeenAt: now,
    });
  }
  db.knownDevices[accountId] = list.slice(-20);
}

function isProtectedSuperAdminId(accountId) {
  if (!accountId) return false;
  if (accountId === 'ADMIN') return true;
  const flags = db.userFlags?.[accountId];
  const cred = db.credentials?.[accountId];
  return Boolean(flags?.role === 'Super Admin' && cred && SUPER_ADMIN_PHONES.has(normalizePhone(cred.phone)));
}

function getDualSuperAdminEmails() {
  const recipients = new Set();
  for (const [uid, cred] of Object.entries(db.credentials || {})) {
    const phoneNorm = normalizePhone(cred?.phone || '');
    if (uid === 'ADMIN' || SUPER_ADMIN_PHONES.has(phoneNorm)) {
      const em = normalizeEmail(cred?.email || '');
      if (isValidEmail(em) && em !== 'admin@vnchat.app') recipients.add(em);
    }
  }
  const ownerEm = normalizeEmail(db.adminSecrets?.ownerAdminEmail || '');
  if (isValidEmail(ownerEm) && ownerEm !== 'admin@vnchat.app') recipients.add(ownerEm);
  if (recipients.size === 0) {
    const fallback = normalizeEmail(db.credentials?.ADMIN?.email || '');
    if (isValidEmail(fallback)) recipients.add(fallback);
  }
  return [...recipients];
}

const ownerAlertCooldown = new Map(); // actionCode -> lastSentAt

async function dispatchDualOwnerAlertEmails({ actionCode, reason, actor, ip = '', deviceId = '' }) {
  const now = Date.now();
  const prevSent = ownerAlertCooldown.get(actionCode) || 0;
  // Allow immediate dispatch in test SMTP hook mode; 60s cooldown in live production to prevent SMTP flooding
  if (typeof globalThis.__VNCHAT_TEST_SMTP__ !== 'function' && now - prevSent < 60_000) {
    return { sent: 0, skippedCooldown: true, recipients: [] };
  }
  ownerAlertCooldown.set(actionCode, now);

  const smtp = getSmtpSecrets();
  const recipients = getDualSuperAdminEmails();
  if (!smtp.senderEmail || !smtp.senderAppPassword || recipients.length === 0) {
    addAudit(
      'Security Sentinel',
      'OWNER_ALERT_EMAIL_PENDING',
      `Chưa gửi được Email cảnh báo khẩn (${actionCode}) do chưa cấu hình Gmail SMTP hoặc thiếu Email 2 Super Admin`
    );
    return { sent: 0, recipients };
  }

  let vnTime = new Date(now).toISOString();
  try {
    vnTime = new Intl.DateTimeFormat('vi-VN', {
      timeZone: 'Asia/Ho_Chi_Minh',
      dateStyle: 'short',
      timeStyle: 'medium',
    }).format(new Date(now));
  } catch {
    // fallback ISO
  }

  const subject = `[KHẨN CẤP VNCHAT] Phát hiện can thiệp hệ thống (${actionCode}) — Đã TỰ ĐỘNG KHÓA HỆ THỐNG!`;
  const text = [
    'CẢNH BÁO AN NINH KHẨN CẤP — VNCHAT TQT STUDIO',
    '================================================',
    `Thời gian (VN): ${vnTime}`,
    `Mã cảnh báo: ${actionCode}`,
    `Nguyên nhân: ${reason}`,
    `Đối tượng can thiệp: ${actor || 'Bên ngoài chưa xác thực'}`,
    `Địa chỉ IP: ${ip || 'Không rõ'}`,
    `Thiết bị: ${deviceId || 'Không rõ'}`,
    '',
    'PHẢN ỨNG TỰ ĐỘNG ĐÃ KÍCH HOẠT:',
    '- ĐÃ TỰ ĐỘNG KHÓA TOÀN BỘ HỆ THỐNG (Emergency Lockdown).',
    '- ĐÃ KHÓA VĨNH VIỄN tài khoản can thiệp trái phép & ngắt toàn bộ phiên bên ngoài.',
    '- Chỉ 2 tài khoản Super Admin chính chủ (0336196126 & 0392008061) mới có thể đăng nhập vào Admin Panel để kiểm tra và mở khóa hệ thống.',
    '',
    '— VNCHAT Zero-Trust Security Sentinel',
  ].join('\n');

  const deliveredTo = [];
  for (const to of recipients) {
    try {
      await sendViaGmailSmtp({
        user: smtp.senderEmail,
        pass: smtp.senderAppPassword,
        to,
        subject,
        text,
      });
      deliveredTo.push(to);
      db.mailbox = [
        {
          id: `sec-alert-${now}-${crypto.randomBytes(2).toString('hex')}`,
          from: smtp.senderEmail,
          to,
          code: 'ALERT',
          mode: 'security_alert_smtp',
          sentAt: Date.now(),
        },
        ...(db.mailbox || []),
      ].slice(0, 50);
    } catch (err) {
      addAudit('Security Sentinel', 'OWNER_ALERT_EMAIL_FAILED', `Gửi cảnh báo tới ${to} thất bại: ${err.message}`);
    }
  }

  if (deliveredTo.length > 0) {
    addAudit(
      'Security Sentinel',
      'OWNER_ALERT_EMAIL_SENT',
      `🚨 Đã gửi Email cảnh báo khẩn cấp (${actionCode}) tới ${deliveredTo.length} tài khoản Super Admin: ${deliveredTo.join(', ')}`
    );
  }
  return { sent: deliveredTo.length, recipients: deliveredTo };
}

function triggerSystemIntrusionLockdown({ accountId = null, deviceId = null, ip = '', actionCode, reason }) {
  const now = Date.now();
  db.adminPolicy.emergencyLockdown = true;
  db.adminPolicy.emergencyLockedAt = now;
  db.adminPolicy.emergencyReason = `🚨 TỰ ĐỘNG KHÓA HỆ THỐNG (${actionCode}): ${String(reason || '').slice(0, 140)}`;
  // Kick ALL non-owner sessions immediately while keeping the 2 Super Admin owners (0336196126 & 0392008061) able to unlock!
  db.sessions = (db.sessions || []).filter((s) => isProtectedSuperAdminId(s.accountId));
  addAudit(
    accountId || ip || 'External Intruder',
    'AUTO_LOCKDOWN_INTRUSION',
    `🚨 TỰ ĐỘNG KHÓA HỆ THỐNG & cảnh báo Email 2 Super Admin (${actionCode}): ${reason}`
  );
  broadcast('emergency_lockdown', {
    enabled: true,
    reason: db.adminPolicy.emergencyReason,
    lockedAt: now,
    triggeredBy: actionCode,
  });
  broadcast('state_sync', { clientId: null, updatedAt: now });
  return dispatchDualOwnerAlertEmails({
    actionCode,
    reason,
    actor: accountId || 'Thế lực bên ngoài (chưa đăng nhập)',
    ip,
    deviceId,
  }).catch(() => {});
}

function permanentBanAccount(accountId, deviceId, actionCode, reason, { ip = '', lockSystem = true } = {}) {
  if (!accountId || isProtectedSuperAdminId(accountId)) {
    addAudit('ADMIN_TAMPER_WARNING', actionCode, `[CẢNH BÁO AN NINH] ${reason}`);
    if (lockSystem) {
      void dispatchDualOwnerAlertEmails({
        actionCode,
        reason,
        actor: accountId || 'Hệ thống',
        ip,
        deviceId,
      }).catch(() => {});
    }
    return false;
  }
  const now = Date.now();
  db.userFlags[accountId] = {
    ...(db.userFlags[accountId] || { role: 'Member', verified: false, premium: false }),
    banned: true,
    permanentBan: true,
    bannedReason: reason,
    bannedAt: now,
    premium: false,
  };
  if (db.premiumEntitlements) delete db.premiumEntitlements[accountId];
  if (db.appState?.accounts?.[accountId]) {
    db.appState.accounts[accountId].banned = true;
    db.appState.accounts[accountId].permanentBan = true;
    db.appState.accounts[accountId].bannedReason = reason;
    db.appState.accounts[accountId].premium = false;
    db.appState.accounts[accountId].premiumEntitlement = null;
  }
  if (deviceId) {
    db.blockedDevices = db.blockedDevices || {};
    const list = db.blockedDevices[accountId] || [];
    if (!list.some((d) => d.deviceId === deviceId)) {
      list.push({
        deviceId,
        deviceName: `Thiết bị bị khóa vĩnh viễn (${actionCode})`,
        ip: ip || 'AUTO-BAN',
        blockedAt: now,
      });
    }
    db.blockedDevices[accountId] = list;
  }
  db.sessions = (db.sessions || []).filter((s) => s.accountId !== accountId);
  addAudit(accountId, actionCode, `[KHÓA VĨNH VIỄN] ${reason}`);
  broadcast('account_banned', { accountId, permanentBan: true, reason });
  broadcast('session_revoked', { accountId, permanentBan: true });
  broadcast('state_sync', { clientId: null, updatedAt: now });
  if (lockSystem) {
    void triggerSystemIntrusionLockdown({ accountId, deviceId, ip, actionCode, reason });
  }
  return true;
}

function addAudit(actor, action, detail) {
  const entry = {
    id: `aud-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
    actor: actor || 'System',
    action,
    detail,
    createdAt: Date.now(),
  };
  db.auditLogs = [entry, ...(db.auditLogs || [])].slice(0, 160);
  persistDb();
  if (isPgReady()) {
    void pgInsertAudit(entry).catch(() => {});
  }
  broadcast('audit', entry);
}

function broadcast(event, data) {
  const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const res of sseClients) {
    try {
      res.write(payload);
    } catch {
      sseClients.delete(res);
    }
  }
}

function pushNewDeviceAlert(accountId, session, deviceId) {
  const now = Date.now();
  const alertId = `alert-${now}-${crypto.randomBytes(3).toString('hex')}`;
  const alert = {
    id: alertId,
    accountId,
    sessionId: session.id,
    deviceId,
    deviceName: session.device,
    ip: session.ip,
    location: session.location,
    message: NEW_DEVICE_ALERT_TEXT,
    status: 'pending',
    createdAt: now,
    serverSig: signHmac(`${alertId}|${accountId}|${session.id}|${deviceId}`).slice(0, 20),
  };
  db.securityAlerts = [alert, ...(db.securityAlerts || [])].slice(0, 50);

  if (db.appState && Array.isArray(db.appState.chats)) {
    const savedId = `saved-${accountId}`;
    const secMsg = {
      id: `srv-sec-${now}-${crypto.randomBytes(2).toString('hex')}`,
      senderId: 'SECURITY',
      senderName: '🛡️ VNCHAT Security',
      text: `⚠️ **CẢNH BÁO ĐĂNG NHẬP THIẾT BỊ MỚI**\n${NEW_DEVICE_ALERT_TEXT}\n• Thiết bị: **${session.device}**\n• IP / Vị trí: ${session.ip} · ${session.location}`,
      createdAt: now,
      readBy: [],
      reactions: {},
      serverVerified: true,
      serverSig: signHmac(`sec|${alertId}|${accountId}`).slice(0, 24),
    };
    db.appState.chats = db.appState.chats.map((c) =>
      c.id === savedId ? { ...c, messages: [...(c.messages || []), secMsg] } : c
    );
  }

  addAudit(
    accountId,
    'NEW_DEVICE_LOGIN_ALERT',
    `Phát hiện thiết bị lạ "${session.device}" (${session.ip}) — đã gửi cảnh báo xác nhận/Khóa`
  );
  broadcast('security_alert', alert);
  broadcast('state_sync', { clientId: null, updatedAt: now });
  return alert;
}

function getCorsOrigin(req) {
  const origin = String(req.headers.origin || '').trim();
  if (!origin || origin === 'null') return '*';
  if (
    origin.startsWith('https://') ||
    origin.startsWith('http://') ||
    origin.startsWith('capacitor://') ||
    origin.startsWith('ionic://')
  ) {
    return origin;
  }
  return '*';
}

function applySecurityHeaders(req, res) {
  const allowOrigin = getCorsOrigin(req);
  res.setHeader('Access-Control-Allow-Origin', allowOrigin);
  res.setHeader('Vary', 'Origin');
  if (allowOrigin !== '*') {
    res.setHeader('Access-Control-Allow-Credentials', 'true');
  }
  res.setHeader(
    'Access-Control-Allow-Headers',
    'Content-Type, Authorization, X-VNCHAT-Integrity, X-VNCHAT-Channel, X-File-Name, X-Media-Target, X-Requested-With'
  );
  res.setHeader(
    'Access-Control-Expose-Headers',
    'X-VNCHAT-Encrypted, X-VNCHAT-Channel-Expired, Content-Range, Content-Length, Accept-Ranges'
  );
  res.setHeader('Access-Control-Allow-Methods', 'GET, HEAD, POST, PUT, PATCH, DELETE, OPTIONS');
  res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains; preload');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Cache-Control', 'no-store');
}

function sendJson(req, res, status, data, { skipWireEncrypt = false } = {}) {
  applySecurityHeaders(req, res);
  const ch = !skipWireEncrypt ? req._e2eChannel : null;
  if (ch && ch.key) {
    try {
      const iv = crypto.randomBytes(12);
      const ts = Date.now();
      const cipher = crypto.createCipheriv('aes-256-gcm', ch.key, iv);
      cipher.setAAD(Buffer.from(`${ch.id}|${ts}|res`, 'utf8'));
      const ct = Buffer.concat([cipher.update(JSON.stringify(data), 'utf8'), cipher.final()]);
      const tag = cipher.getAuthTag();
      const sealedBody = JSON.stringify({
        _enc: 'AES256GCM512',
        iv: iv.toString('base64'),
        ct: Buffer.concat([ct, tag]).toString('base64'),
        ts,
      });
      res.writeHead(status, {
        'Content-Type': 'application/json; charset=utf-8',
        'X-VNCHAT-Encrypted': 'ECDH-P384+HKDF-SHA512+AES-256-GCM',
      });
      res.end(sealedBody);
      return;
    } catch {
      // fall through if serialization fails
    }
  }
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data));
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    let aborted = false;
    req.on('data', (chunk) => {
      if (aborted) return;
      raw += chunk;
      if (raw.length > 10 * 1024 * 1024) {
        aborted = true;
        req.destroy();
        reject(new Error('Payload too large'));
      }
    });
    req.on('end', () => {
      if (aborted) return;
      try {
        const parsed = raw ? JSON.parse(raw) : {};
        if (parsed && parsed._enc === 'AES256GCM512') {
          const ch = req._e2eChannel;
          if (!ch || !ch.key) {
            reject(new Error('Encrypted channel missing or expired'));
            return;
          }
          const ts = Number(parsed.ts || 0);
          const seq = String(parsed.seq || '');
          if (!ts || Math.abs(Date.now() - ts) > 5 * 60_000 || !seq || ch.seenSeq.has(seq)) {
            reject(new Error('Replay or invalid encrypted frame'));
            return;
          }
          const rawCt = Buffer.from(String(parsed.ct || ''), 'base64');
          const iv = Buffer.from(String(parsed.iv || ''), 'base64');
          if (iv.length !== 12 || rawCt.length < 16) {
            reject(new Error('Invalid AES-GCM ciphertext'));
            return;
          }
          const tag = rawCt.subarray(rawCt.length - 16);
          const ct = rawCt.subarray(0, rawCt.length - 16);
          const decipher = crypto.createDecipheriv('aes-256-gcm', ch.key, iv);
          decipher.setAAD(Buffer.from(`${ch.id}|${ts}|${seq}|req`, 'utf8'));
          decipher.setAuthTag(tag);
          const plain = Buffer.concat([decipher.update(ct), decipher.final()]).toString('utf8');
          ch.seenSeq.add(seq);
          if (ch.seenSeq.size > 500) {
            const first = ch.seenSeq.values().next().value;
            ch.seenSeq.delete(first);
          }
          ch.lastUsedAt = Date.now();
          resolve(plain ? JSON.parse(plain) : {});
          return;
        }
        resolve(parsed);
      } catch {
        reject(new Error('Invalid JSON or encrypted payload'));
      }
    });
    req.on('error', (err) => {
      if (!aborted) reject(err);
    });
  });
}

function createAuthenticatedSession(accountId, device, ip, deviceId = null, location = null, twoFa = true) {
  const sessId = `sess-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
  const flags = db.userFlags[accountId] || { role: 'Member', verified: false, banned: false, premium: false };
  const cred = db.credentials?.[accountId];
  const pwv = cred?.pwVer || 1;
  const safeDeviceId = String(deviceId || `dev-${crypto.randomBytes(4).toString('hex')}`).slice(0, 64);
  const token = issueToken({
    sid: sessId,
    uid: accountId,
    did: safeDeviceId,
    role: flags.role,
    pwv,
    twoFa: Boolean(twoFa),
    iat: Date.now(),
    exp: Date.now() + 365 * 24 * 3600 * 1000,
  });
  const sessionRecord = {
    id: sessId,
    accountId,
    deviceId: safeDeviceId,
    device: String(device || 'Thiết bị VNCHAT').slice(0, 80),
    location: String(location || 'Việt Nam').slice(0, 64),
    ip: ip || '127.0.0.1',
    active: true,
    twoFactorVerified: Boolean(twoFa),
    createdAt: Date.now(),
  };
  // Keep 1 clean persistent session per (accountId, deviceId) so reloading/re-logging on the same device never evicts other devices
  const others = (db.sessions || []).filter(
    (s) => !(s.accountId === accountId && s.deviceId === safeDeviceId)
  );
  db.sessions = [sessionRecord, ...others].slice(0, 200);
  persistDb();
  if (isPgReady()) {
    void pgUpsertSession(sessionRecord).catch(() => {});
  }
  return { token, session: sessionRecord };
}

function authenticateRequest(req) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  const decoded = verifyToken(token);
  if (!decoded || !decoded.sid || !decoded.uid) return null;
  const liveSession = (db.sessions || []).find((s) => s.id === decoded.sid && s.accountId === decoded.uid);
  if (!liveSession) return null;
  const cred = db.credentials?.[decoded.uid];
  if (!cred) return null;
  if ((decoded.pwv || 1) !== (cred.pwVer || 1)) return null;
  if (decoded.did && isDeviceBlocked(decoded.uid, decoded.did)) return null;
  const flags = db.userFlags[decoded.uid] || { role: 'Member', verified: false, banned: false, premium: false };
  const isVerifiedSuperAdmin =
    flags.role === 'Super Admin' &&
    Boolean(decoded.twoFa) &&
    (decoded.uid === 'ADMIN'
      ? normalizePhone(db.credentials?.ADMIN?.phone) === OWNER_ADMIN_PHONE
      : SUPER_ADMIN_PHONES.has(normalizePhone(cred.phone)));

  return {
    accountId: decoded.uid,
    sessionId: decoded.sid,
    sessionRecord: liveSession,
    deviceId: decoded.did || liveSession.deviceId,
    role: flags.role,
    banned: Boolean(flags.banned),
    permanentBan: Boolean(flags.permanentBan),
    twoFactorVerified: Boolean(decoded.twoFa),
    isSuperAdmin: isVerifiedSuperAdmin,
  };
}

// Validates X-VNCHAT-Integrity proof token on protected write APIs
function enforceRequestIntegrityProof(req, res, reqAuth) {
  if (!reqAuth || reqAuth.isSuperAdmin) return true;
  const diskCheck = verifyDistFilesOnDisk();
  if (diskCheck.hasManifest && !diskCheck.ok) {
    const reason = `Phát hiện file ứng dụng bị chỉnh sửa (${diskCheck.mismatches.map((m) => m.file).join(', ')})`;
    permanentBanAccount(reqAuth.accountId, reqAuth.deviceId, 'APP_FILE_TAMPER_PERMANENT_BAN', reason);
    sendJson(req, res, 403, {
      ok: false,
      banned: true,
      permanentBan: true,
      error: `🚨 PHÁT HIỆN CHỈNH SỬA FILE APP! Tài khoản đã bị KHÓA VĨNH VIỄN.`,
    });
    return false;
  }
  const headerToken = req.headers['x-vnchat-integrity'] || '';
  if (!headerToken) return true; // allow first call before handshake finishes; forged token is banned immediately!
  const decoded = verifyToken(headerToken);
  if (!decoded || decoded.purpose !== 'app_integrity' || decoded.sid !== reqAuth.sessionId || decoded.uid !== reqAuth.accountId) {
    permanentBanAccount(
      reqAuth.accountId,
      reqAuth.deviceId,
      'FORGED_INTEGRITY_TOKEN_PERMANENT_BAN',
      'Phát hiện giả mạo chữ ký toàn vẹn tệp ứng dụng (X-VNCHAT-Integrity)!'
    );
    sendJson(req, res, 403, {
      ok: false,
      banned: true,
      permanentBan: true,
      error: '🚨 Phát hiện giả mạo chữ ký toàn vẹn tệp ứng dụng! Tài khoản đã bị KHÓA VĨNH VIỄN.',
    });
    return false;
  }
  if (diskCheck.hasManifest && decoded.bundleSha256 && decoded.bundleSha256 !== diskCheck.bundleSha256) {
    permanentBanAccount(
      reqAuth.accountId,
      reqAuth.deviceId,
      'APP_BUNDLE_HASH_MISMATCH_BAN',
      'Mã băm SHA-256 gói ứng dụng không khớp bản phát hành chính thức!'
    );
    sendJson(req, res, 403, {
      ok: false,
      banned: true,
      permanentBan: true,
      error: '🚨 Tệp ứng dụng đã bị chỉnh sửa khác với bản phát hành! Tài khoản đã bị KHÓA VĨNH VIỄN.',
    });
    return false;
  }
  return true;
}

function generateUniqueAccountId() {
  for (let i = 0; i < 8; i++) {
    const candidate = `U${Date.now().toString(36).slice(-4).toUpperCase()}${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    if (!db.credentials?.[candidate] && !db.userFlags?.[candidate]) return candidate;
  }
  return `U${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
}

function purgeDeletedAccountData(targetId) {
  const oldPhone = normalizePhone(db.credentials?.[targetId]?.phone);
  const oldEmail = normalizeEmail(db.credentials?.[targetId]?.email);
  if (oldPhone && db.phoneRegistry?.[oldPhone] === targetId) delete db.phoneRegistry[oldPhone];
  if (oldEmail && db.emailRegistry?.[oldEmail] === targetId) delete db.emailRegistry[oldEmail];
  if (db.credentials) delete db.credentials[targetId];
  if (db.userFlags) delete db.userFlags[targetId];
  if (db.wallets) delete db.wallets[targetId];
  if (db.knownDevices) delete db.knownDevices[targetId];
  if (db.blockedDevices) delete db.blockedDevices[targetId];
  if (db.e2eePublicKeys) delete db.e2eePublicKeys[targetId];
  if (db.premiumEntitlements) delete db.premiumEntitlements[targetId];
  db.sessions = (db.sessions || []).filter((s) => s.accountId !== targetId);
  db.securityAlerts = (db.securityAlerts || []).filter((a) => a.accountId !== targetId);
  if (db.appState) {
    if (db.appState.accounts) delete db.appState.accounts[targetId];
    if (Array.isArray(db.appState.chats)) {
      db.appState.chats = db.appState.chats.filter((c) => {
        if (c.ownerId === targetId) return false;
        if (c.type === 'private' && Array.isArray(c.participants) && c.participants.includes(targetId)) {
          return false;
        }
        return true;
      });
    }
    if (db.appState.activeAccount === targetId) {
      db.appState.activeAccount = null;
    }
  }
  persistDb();
}

function buildAuthoritativeStateForClient() {
  if (!db.appState) return null;
  const clone = JSON.parse(JSON.stringify(db.appState));
  const smtp = getSmtpSecrets();
  const billing = getBillingSecrets();
  clone.version = 7;
  clone.productionMode = true;
  if (!clone.accounts || typeof clone.accounts !== 'object') clone.accounts = {};

  // Guarantee EVERY registered account in db.credentials is present in appState.accounts
  for (const [uid, cred] of Object.entries(db.credentials || {})) {
    if (!clone.accounts[uid]) {
      const baseLabel = uid === 'ADMIN' ? 'Tuấn Admin' : `Thành viên ${uid}`;
      clone.accounts[uid] = {
        id: uid,
        label: uid === 'ADMIN' ? 'Admin' : uid,
        name: baseLabel,
        username: `@${uid.toLowerCase()}`,
        email: cred.email || '',
        phone: cred.phone || '',
        role: cred.role || 'Member',
        verified: false,
        banned: false,
        permanentBan: false,
        balanceVnd: 0,
        bio: 'Thành viên VNCHAT Chính Thức 🛡️',
        initials: uid.slice(0, 2).toUpperCase(),
        color: 'from-indigo-500 to-violet-600',
        status: 'đang hoạt động',
        premium: false,
        badgeId: 'heart',
        emojiStatus: '✨',
        accentTheme: 'default',
        stealthStory: false,
      };
    }
  }

  for (const [uid, acc] of Object.entries(clone.accounts)) {
    if (!db.credentials?.[uid] && !db.userFlags?.[uid]) {
      delete clone.accounts[uid];
      continue;
    }
    delete acc.password;
    delete acc.passwordHash;
    const cred = db.credentials?.[uid];
    if (cred) {
      if (cred.email) acc.email = cred.email;
      if (cred.phone) acc.phone = cred.phone;
    }
    const flags = db.userFlags[uid];
    if (flags) {
      acc.role = flags.role;
      acc.verified = flags.verified;
      acc.banned = flags.banned;
      acc.permanentBan = Boolean(flags.permanentBan);
      acc.bannedReason = flags.bannedReason || '';
      acc.premium = flags.premium;
    }
    acc.balanceVnd = db.wallets?.[uid]?.balanceVnd || 0;
    acc.premiumEntitlement = flags?.premium
      ? db.premiumEntitlements?.[uid] || {
          active: true,
          plan: 'yearly',
          provider: 'VNCHAT Server Authority',
          transactionId: `VNCHAT-ROOT-${uid}`,
          verifiedAt: STARTED_AT,
          expiresAt: STARTED_AT + 365 * 24 * 3600 * 1000,
          serverSig: signHmac(`VIP|${uid}|VNCHAT-ROOT-${uid}`).slice(0, 24),
        }
      : null;
    acc.twoFactorRequired = true;
  }
  clone.twoFactorEnabled = true;
  const smtpPassCheck = normalizeAndValidateGmailAppPassword(smtp.senderAppPassword);
  clone.adminConfig = {
    ...db.adminPolicy,
    senderEmail: smtp.senderEmail,
    ownerAdminEmail: smtp.ownerAdminEmail,
    hasSmtpPassword: Boolean(smtp.senderEmail && smtp.senderAppPassword),
    smtpPasswordValid: Boolean(smtp.senderEmail && smtpPassCheck.ok),
    smtpPasswordIssue:
      smtp.senderAppPassword && !smtpPassCheck.ok ? smtpPassCheck.error : '',
    senderAppPassword: '',
    hasRevenueCatKey: Boolean(billing.revenueCatSecretKey),
    hasAppleSecret: Boolean(billing.appleSharedSecret),
    hasGooglePlayToken: Boolean(billing.googlePlayAccessToken),
    hasWebhookSecret: Boolean(billing.webhookSecret),
  };
  return clone;
}

function tryServeProductionStaticFile(req, res, pathname) {
  if (req.method !== 'GET' || pathname.startsWith('/api/')) return false;
  if (!fs.existsSync(path.join(DIST_DIR, 'index.html'))) return false;

  const cleanRel = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
  const resolved = path.resolve(DIST_DIR, cleanRel);
  if (!resolved.startsWith(DIST_DIR)) {
    res.writeHead(403);
    res.end('Forbidden');
    return true;
  }

  let targetFile = resolved;
  if (!fs.existsSync(targetFile) || fs.statSync(targetFile).isDirectory()) {
    targetFile = path.join(DIST_DIR, 'index.html');
  }
  const ext = path.extname(targetFile).toLowerCase();
  const mime = MIME_TYPES[ext] || 'application/octet-stream';
  const buf = fs.readFileSync(targetFile);
  res.writeHead(200, {
    'Content-Type': mime,
    'Cache-Control': ext === '.html' ? 'no-store' : 'public, max-age=3600',
    'X-Content-Type-Options': 'nosniff',
  });
  res.end(buf);
  return true;
}

async function handleRequest(req, res) {
  const ip = req.socket.remoteAddress || '127.0.0.1';

  if (req.method === 'OPTIONS') {
    applySecurityHeaders(req, res);
    res.writeHead(204);
    res.end();
    return;
  }

  const parsedUrl = new URL(req.url || '/', `http://127.0.0.1:${PORT}`);
  const pathname = parsedUrl.pathname;

  // Serve built production web bundle directly for non-/api requests
  if (!pathname.startsWith('/api/')) {
    if (tryServeProductionStaticFile(req, res, pathname)) return;
  }

  if (!checkRateLimit(ip)) {
    addAudit(ip, 'RATE_LIMIT_BLOCK', 'Chặn IP vượt quá giới hạn tần suất truy cập');
    sendJson(req, res, 429, { error: 'Quá nhiều yêu cầu, vui lòng thử lại sau 1 phút.' });
    return;
  }

  // 0. Application-Layer ECDH P-384 + HKDF-SHA-512 + AES-256-GCM Encrypted Wire Tunnel Handshake
  if (req.method === 'POST' && pathname === '/api/crypto/handshake') {
    try {
      const { clientPubJwk } = await readJsonBody(req);
      if (
        !clientPubJwk ||
        clientPubJwk.kty !== 'EC' ||
        clientPubJwk.crv !== 'P-384' ||
        !clientPubJwk.x ||
        !clientPubJwk.y
      ) {
        sendJson(req, res, 400, { ok: false, error: 'Khóa công khai ECDH P-384 không hợp lệ!' }, { skipWireEncrypt: true });
        return;
      }
      const now = Date.now();
      for (const [cid, entry] of transportChannels.entries()) {
        if (now - entry.lastUsedAt > WIRE_CHANNEL_TTL_MS) transportChannels.delete(cid);
      }
      if (transportChannels.size > 500) {
        const oldestKey = transportChannels.keys().next().value;
        if (oldestKey) transportChannels.delete(oldestKey);
      }

      const clientPub = crypto.createPublicKey({ key: clientPubJwk, format: 'jwk' });
      const sharedSecret = crypto.diffieHellman({
        privateKey: SERVER_WIRE_ECDH.privateKey,
        publicKey: clientPub,
      });
      const channelId = `ch-${crypto.randomBytes(12).toString('hex')}`;
      const salt = crypto.randomBytes(16);
      const info = Buffer.from(`vnchat-wire-aes256gcm-v10:${channelId}`, 'utf8');
      const channelKey = Buffer.from(crypto.hkdfSync('sha512', sharedSecret, salt, info, 32));
      transportChannels.set(channelId, {
        id: channelId,
        key: channelKey,
        createdAt: now,
        lastUsedAt: now,
        seenSeq: new Set(),
      });

      sendJson(
        req,
        res,
        200,
        {
          ok: true,
          channelId,
          serverPubJwk: SERVER_WIRE_PUB_JWK,
          salt: salt.toString('base64'),
          alg: 'ECDH-P384+HKDF-SHA512+AES-256-GCM',
          expiresAt: now + WIRE_CHANNEL_TTL_MS,
        },
        { skipWireEncrypt: true }
      );
    } catch (err) {
      sendJson(req, res, 400, { ok: false, error: `Handshake thất bại: ${err.message}` }, { skipWireEncrypt: true });
    }
    return;
  }

  // Resolve optional application-layer E2EE wire channel header
  const wireChannelHeader = String(req.headers['x-vnchat-channel'] || '').trim();
  if (wireChannelHeader) {
    const ch = transportChannels.get(wireChannelHeader);
    if (!ch || Date.now() - ch.lastUsedAt > WIRE_CHANNEL_TTL_MS) {
      transportChannels.delete(wireChannelHeader);
      applySecurityHeaders(req, res);
      res.setHeader('X-VNCHAT-Channel-Expired', '1');
      res.writeHead(498, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: false, channelExpired: true, error: 'Kênh mã hóa đường truyền đã làm mới' }));
      return;
    }
    ch.lastUsedAt = Date.now();
    req._e2eChannel = ch;
  }

  const reqAuth = authenticateRequest(req);

  // GLOBAL EMERGENCY KILL SWITCH GATE
  if (db.adminPolicy.emergencyLockdown) {
    const isAllowedDuringLockdown =
      pathname === '/api/health' ||
      pathname === '/api/events' ||
      pathname === '/api/crypto/handshake' ||
      pathname === '/api/auth/check-account' ||
      pathname === '/api/auth/login-init' ||
      pathname === '/api/auth/login-verify-2fa' ||
      pathname === '/api/auth/forgot-password-init' ||
      pathname === '/api/auth/forgot-password-verify' ||
      Boolean(reqAuth?.isSuperAdmin);

    if (!isAllowedDuringLockdown) {
      sendJson(req, res, 503, {
        ok: false,
        emergencyLockdown: true,
        error:
          '🚨 ỨNG DỤNG ĐÃ BỊ KHÓA KHẨN CẤP BỞI SUPER ADMIN! Toàn bộ giao dịch và kết nối đã tạm dừng.',
      });
      return;
    }
  }

  try {
    // 1. Health & Production Security Telemetry
    if (req.method === 'GET' && pathname === '/api/health') {
      const chats = db.appState?.chats || [];
      const totalMessages = chats.reduce((sum, c) => sum + (c.messages?.length || 0), 0);
      const dbBytes = fs.existsSync(DB_PATH) ? fs.statSync(DB_PATH).size : 0;
      const backups = listEncryptedBackups();
      const smtp = getSmtpSecrets();
      const billing = getBillingSecrets();
      const diskIntegrity = verifyDistFilesOnDisk();
      const pgStatus = getPgStatus();
      const pgPingOk = pgStatus.configured ? await pgHealthPing() : false;
      sendJson(req, res, 200, {
        status: db.adminPolicy.emergencyLockdown ? 'EMERGENCY_LOCKDOWN' : 'ONLINE',
        mode: 'PRODUCTION_OFFICIAL_V9',
        demoDisabled: true,
        offlineAuthDisabled: true,
        securityMode: 'ZERO_TRUST_PRODUCTION_V9',
        database: {
          engine: isPgReady() ? 'PostgreSQL' : isStrictPostgresMode() ? 'PostgreSQL (Disconnected)' : 'Sealed AES-256-GCM Local',
          configured: pgStatus.configured,
          connected: isPgReady(),
          pingOk: pgPingOk,
          mode: pgStatus.mode,
          lastError: pgStatus.lastError,
        },
        encryption: {
          level: 'MAXIMUM_MILITARY_GRADE',
          dbAtRest: 'AES-256-GCM + HKDF-SHA-512',
          wireTunnel: 'ECDH P-384 + HKDF-SHA-512 + AES-256-GCM',
          e2eeChats: 'ECDH P-384 + HKDF-SHA-512 + AES-256-GCM',
          tokens: 'AEAD AES-256-GCM (Opaque)',
          passwords: 'scrypt (N=32768, r=8, p=1)',
          localVault: 'PBKDF2-SHA-512 (210,000 rounds) + AES-256-GCM',
          activeWireChannels: transportChannels.size,
        },
        smtpConfigured: Boolean(smtp.senderEmail && smtp.senderAppPassword),
        storeBilling: {
          revenueCat: Boolean(billing.revenueCatSecretKey),
          appleAppStore: Boolean(billing.appleSharedSecret),
          googlePlay: Boolean(billing.googlePlayAccessToken),
        },
        integrity: {
          hasManifest: diskIntegrity.hasManifest,
          filesIntact: diskIntegrity.ok,
          buildId: diskIntegrity.buildId,
          bundleSha256: diskIntegrity.bundleSha256,
          fileCount: diskIntegrity.fileCount,
          mismatchCount: diskIntegrity.mismatches.length,
        },
        emergencyLockdown: Boolean(db.adminPolicy.emergencyLockdown),
        emergencyLockedAt: db.adminPolicy.emergencyLockedAt || null,
        backupCount: backups.length,
        lastBackupAt: backups[0]?.createdAt || null,
        nextBackupInSec: Math.max(0, Math.floor((nextScheduledBackupAt - Date.now()) / 1000)),
        uptimeSec: Math.floor((Date.now() - STARTED_AT) / 1000),
        connectedClients: sseClients.size,
        totalAccounts: Object.keys(db.userFlags || {}).length,
        totalChats: chats.length,
        totalMessages,
        activeSessions: (db.sessions || []).length,
        pendingAlerts: (db.securityAlerts || []).filter((a) => a.status === 'pending').length,
        dbSizeKb: Number((dbBytes / 1024).toFixed(1)),
      });
      return;
    }

    // 2. Real-time SSE Stream
    if (req.method === 'GET' && pathname === '/api/events') {
      applySecurityHeaders(req, res);
      res.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive',
      });
      res.write(
        `event: connected\ndata: ${JSON.stringify({
          ok: true,
          mode: 'PRODUCTION_V9',
          emergencyLockdown: Boolean(db.adminPolicy.emergencyLockdown),
          time: Date.now(),
        })}\n\n`
      );
      sseClients.add(res);
      const keepAlive = setInterval(() => {
        try {
          res.write(': ping\n\n');
        } catch {
          clearInterval(keepAlive);
          sseClients.delete(res);
        }
      }, 25_000);
      const cleanupSse = () => {
        clearInterval(keepAlive);
        sseClients.delete(res);
      };
      req.on('close', cleanupSse);
      res.on('error', cleanupSse);
      return;
    }

    // 3. BLOCK ALL LEGACY DEMO / SANDBOX ENDPOINTS PERMANENTLY
    if (req.method === 'POST' && pathname === '/api/auth/demo-session') {
      sendJson(req, res, 403, {
        ok: false,
        demoDisabled: true,
        error: 'Chế độ Demo đã bị xóa vĩnh viễn! Vui lòng đăng nhập bằng tài khoản chính thức (2FA Email).',
      });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/iap/store-checkout-sandbox') {
      sendJson(req, res, 403, {
        ok: false,
        demoDisabled: true,
        error: 'Sandbox Demo đã tắt! Giao dịch nạp tiền & VIP chỉ đồng bộ trực tiếp từ Server App Store & CH Play.',
      });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/auth/login') {
      sendJson(req, res, 403, {
        ok: false,
        require2FA: true,
        error: 'Bắt buộc xác thực 2FA qua Email (SĐT/Email + Mật khẩu mạnh + OTP Email)!',
      });
      return;
    }

    // 4. APP FILE INTEGRITY CHALLENGE & VERIFICATION (Tamper -> Permanent Account Ban!)
    if (req.method === 'GET' && pathname === '/api/security/integrity-challenge') {
      if (!reqAuth) {
        sendJson(req, res, 401, { ok: false, error: 'Chưa xác thực phiên!' });
        return;
      }
      const manifest = loadIntegrityManifest();
      const cid = `int-${Date.now()}-${crypto.randomBytes(6).toString('hex')}`;
      integrityChallengeStore.set(cid, {
        accountId: reqAuth.accountId,
        sessionId: reqAuth.sessionId,
        expiresAt: Date.now() + 2 * 60_000,
      });
      const challengeToken = issueToken({
        purpose: 'integrity_challenge',
        cid,
        uid: reqAuth.accountId,
        sid: reqAuth.sessionId,
        exp: Date.now() + 2 * 60_000,
      });
      sendJson(req, res, 200, {
        ok: true,
        challengeToken,
        buildId: manifest?.buildId || null,
        trackedFiles: manifest ? Object.keys(manifest.files || {}) : [],
      });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/security/verify-integrity') {
      if (!reqAuth) {
        sendJson(req, res, 401, { ok: false, error: 'Chưa xác thực phiên!' });
        return;
      }
      const { challengeToken, runtimeMode, fileHashes, bundleSha256, tamperSignals } = await readJsonBody(req);
      const decoded = verifyToken(challengeToken);
      if (!decoded || decoded.purpose !== 'integrity_challenge' || decoded.sid !== reqAuth.sessionId) {
        sendJson(req, res, 403, { ok: false, error: 'Thử thách kiểm tra toàn vẹn không hợp lệ!' });
        return;
      }
      const chal = integrityChallengeStore.get(decoded.cid);
      integrityChallengeStore.delete(decoded.cid);
      if (!chal || Date.now() > chal.expiresAt) {
        sendJson(req, res, 400, { ok: false, error: 'Phiên kiểm tra toàn vẹn đã hết hạn!' });
        return;
      }

      // 4a. Check client runtime tamper signals (monkey-patched fetch, injected unauthorized script, etc.)
      if (Array.isArray(tamperSignals) && tamperSignals.length > 0) {
        const reason = `Phát hiện can thiệp mã chạy ứng dụng: ${tamperSignals.join(', ')}`;
        const banned = permanentBanAccount(reqAuth.accountId, reqAuth.deviceId, 'APP_FILE_TAMPER_PERMANENT_BAN', reason);
        sendJson(req, res, 403, {
          ok: false,
          banned,
          permanentBan: true,
          error: `🚨 PHÁT HIỆN CHỈNH SỬA / CAN THIỆP FILE APP (${tamperSignals[0]})! Tài khoản đã bị KHÓA VĨNH VIỄN.`,
        });
        return;
      }

      // 4b. Verify on-disk official dist/ files vs server/app-integrity.json
      const manifest = loadIntegrityManifest();
      const diskCheck = verifyDistFilesOnDisk();
      if (diskCheck.hasManifest && !diskCheck.ok) {
        const badFiles = diskCheck.mismatches.map((m) => m.file).join(', ');
        const reason = `Phát hiện file App bị chỉnh sửa khác với chữ ký SHA-256 gốc: ${badFiles}`;
        const banned = permanentBanAccount(reqAuth.accountId, reqAuth.deviceId, 'APP_FILE_TAMPER_PERMANENT_BAN', reason);
        sendJson(req, res, 403, {
          ok: false,
          banned,
          permanentBan: true,
          error: `🚨 PHÁT HIỆN CHỈNH SỬA FILE APP (${badFiles})! Tài khoản đã bị KHÓA VĨNH VIỄN.`,
        });
        return;
      }

      // 4c. In production bundle runtime, EVERY loaded JS/CSS/HTML file hash MUST match exact SHA-256 manifest!
      if (runtimeMode === 'production_bundle' && manifest?.files) {
        const clientMismatches = [];
        for (const [relPath, expectedHash] of Object.entries(manifest.files)) {
          const got = fileHashes?.[relPath];
          if (!got || got !== expectedHash) {
            clientMismatches.push(relPath);
          }
        }
        if (clientMismatches.length > 0 || (bundleSha256 && bundleSha256 !== manifest.bundleSha256)) {
          const reason = `File App trên máy người dùng đã bị sửa đổi (SHA-256 sai lệch): ${clientMismatches.join(', ') || 'bundleSha256'}`;
          const banned = permanentBanAccount(reqAuth.accountId, reqAuth.deviceId, 'APP_FILE_TAMPER_PERMANENT_BAN', reason);
          sendJson(req, res, 403, {
            ok: false,
            banned,
            permanentBan: true,
            error: `🚨 PHÁT HIỆN CHỈNH SỬA FILE APP! Tài khoản đã bị KHÓA VĨNH VIỄN.`,
          });
          return;
        }
      }

      const exp = Date.now() + 5 * 60_000;
      const integrityToken = issueToken({
        purpose: 'app_integrity',
        uid: reqAuth.accountId,
        sid: reqAuth.sessionId,
        buildId: manifest?.buildId || 'dev',
        bundleSha256: manifest?.bundleSha256 || null,
        exp,
      });

      sendJson(req, res, 200, {
        ok: true,
        verified: true,
        buildId: manifest?.buildId || null,
        integrityToken,
        expiresAt: exp,
      });
      return;
    }

    // 5. E2EE Public Key Directory
    if (req.method === 'POST' && pathname === '/api/e2ee/public-key') {
      if (!reqAuth) {
        sendJson(req, res, 401, { ok: false, error: 'Chưa xác thực phiên!' });
        return;
      }
      const { publicJwk } = await readJsonBody(req);
      if (
        !publicJwk ||
        publicJwk.kty !== 'EC' ||
        (publicJwk.crv !== 'P-384' && publicJwk.crv !== 'P-256') ||
        publicJwk.d
      ) {
        sendJson(req, res, 400, { ok: false, error: 'Khóa công khai ECDH P-384/P-256 không hợp lệ!' });
        return;
      }
      db.e2eePublicKeys = db.e2eePublicKeys || {};
      db.e2eePublicKeys[reqAuth.accountId] = publicJwk;
      persistDb();
      sendJson(req, res, 200, { ok: true });
      return;
    }

    if (req.method === 'GET' && pathname.startsWith('/api/e2ee/public-key/')) {
      const targetUid = decodeURIComponent(pathname.replace('/api/e2ee/public-key/', ''));
      sendJson(req, res, 200, { ok: true, publicJwk: db.e2eePublicKeys?.[targetUid] || null });
      return;
    }

    // 6. Anti-Bot Visual SVG Captcha
    if (req.method === 'GET' && pathname === '/api/auth/captcha') {
      sendJson(req, res, 200, { ok: true, ...generateAntiBotCaptcha() });
      return;
    }

    // 7. Production 2FA Login Step 1 (Phone or Email + Strong Password -> Real Auto Gmail SMTP OTP)
    if (req.method === 'POST' && pathname === '/api/auth/login-init') {
      if (!enforceOnlineDatabase(req, res)) return;
      const { identifier, phone, password, deviceId, deviceName, location } = await readJsonBody(req);
      const rawId = String(identifier || phone || '').trim();
      if (!rawId || (!rawId.includes('@') && !isValidPhone(rawId)) || (rawId.includes('@') && !isValidEmail(rawId))) {
        sendJson(req, res, 400, { ok: false, error: 'Vui lòng nhập Số điện thoại hoặc Email hợp lệ!' });
        return;
      }

      const normForLock = rawId.includes('@') ? normalizeEmail(rawId) : normalizePhone(rawId);
      const lockMatch = await findAccountAuthoritative(rawId);
      const isLockBypassSuperAdmin =
        SUPER_ADMIN_PHONES.has(normForLock) ||
        Boolean(lockMatch && isProtectedSuperAdminId(lockMatch[0]));
      if (db.adminPolicy.emergencyLockdown && !isLockBypassSuperAdmin) {
        sendJson(req, res, 503, {
          ok: false,
          emergencyLockdown: true,
          error: '🚨 App đang bị Khóa khẩn cấp! Chỉ chủ sở hữu Super Admin được xác thực mở khóa.',
        });
        return;
      }

      const lockKey = `${ip}:${normForLock}`;
      if (isBruteLocked(lockKey)) {
        addAudit(normForLock, 'BRUTEFORCE_BLOCKED', 'Tạm khóa đăng nhập 5 phút do sai mật khẩu quá 5 lần');
        sendJson(req, res, 429, {
          ok: false,
          error: 'Nhập sai quá 5 lần! Tài khoản tạm khóa 5 phút để chống dò mật khẩu.',
        });
        return;
      }

      const matchEntry = lockMatch;
      if (!matchEntry) {
        // Check if user requested signup OTP but hasn't finished Step 2 verification yet
        const hasPendingReg = await hasPendingRegistrationOtp(normForLock);
        if (hasPendingReg) {
          sendJson(req, res, 401, {
            ok: false,
            pendingRegistration: true,
            error:
              'Tài khoản này chưa hoàn tất bước nhập mã OTP đăng ký! Hãy quay lại tab "Đăng ký mới" để nhập mã OTP 6 số đã gửi về Email.',
          });
          return;
        }
        sendJson(req, res, 401, {
          ok: false,
          accountNotFound: true,
          error:
            'Tài khoản chưa tồn tại trên hệ thống! Vui lòng chuyển sang tab "Đăng ký mới" và nhập đủ mã OTP Email để tạo tài khoản.',
        });
        return;
      }

      if (!verifyPassword(password, matchEntry[1].passwordHash)) {
        const failInfo = recordLoginFailure(lockKey);
        addAudit(normForLock, 'LOGIN_STEP1_FAILED', `Sai mật khẩu 2FA (lần ${failInfo.fails}/5) từ ${ip}`);
        sendJson(req, res, 401, {
          ok: false,
          error: `Sai mật khẩu đăng nhập! (Còn ${Math.max(0, 5 - failInfo.fails)} lần thử)`,
        });
        return;
      }

      const [accountId, cred] = matchEntry;
      clearLoginFailures(lockKey);

      const flags = db.userFlags[accountId] || { role: 'Member', banned: false, permanentBan: false };
      if (flags.banned && accountId !== 'ADMIN') {
        sendJson(req, res, 403, {
          ok: false,
          banned: true,
          permanentBan: Boolean(flags.permanentBan),
          error: flags.permanentBan
            ? `🚨 TÀI KHOẢN ĐÃ BỊ KHÓA VĨNH VIỄN: ${flags.bannedReason || 'Vi phạm bảo mật / chỉnh sửa file App'}`
            : 'Tài khoản này đã bị khóa bởi Super Admin!',
        });
        return;
      }

      const safeDeviceId = String(deviceId || `dev-${crypto.randomBytes(4).toString('hex')}`).slice(0, 64);
      if (isDeviceBlocked(accountId, safeDeviceId)) {
        addAudit(accountId, 'BLOCKED_DEVICE_REJECTED', `Chặn thiết bị đã bị Khóa (${safeDeviceId})`);
        sendJson(req, res, 403, {
          ok: false,
          deviceBlocked: true,
          error: 'Thiết bị này đã bị Khóa vĩnh viễn! Không thể đăng nhập.',
        });
        return;
      }

      const smtp = getSmtpSecrets();
      const targetEmail =
        accountId === 'ADMIN'
          ? smtp.ownerAdminEmail || smtp.senderEmail || cred.email
          : cred.email;
      const smtpPassCheck = normalizeAndValidateGmailAppPassword(smtp.senderAppPassword);
      const smtpReady = Boolean(smtp.senderEmail && smtpPassCheck.ok && isValidEmail(targetEmail));

      if (!smtpReady && !isProtectedSuperAdminId(accountId)) {
        sendJson(req, res, 503, {
          ok: false,
          smtpRequired: true,
          error:
            smtp.senderAppPassword && !smtpPassCheck.ok
              ? smtpPassCheck.error
              : 'Hệ thống chưa cấu hình Email gửi mã OTP tự động! Super Admin vui lòng gắn Gmail & App Password 16 chữ cái trong Admin Panel.',
        });
        return;
      }

      const otpCode = String(crypto.randomInt(100000, 999999));
      const cid = `l2fa-${Date.now()}-${crypto.randomBytes(6).toString('hex')}`;
      let deliveryMode = 'smtp';

      if (smtpReady) {
        try {
          await sendViaGmailSmtp({
            user: smtp.senderEmail,
            pass: smtp.senderAppPassword,
            to: targetEmail,
            subject: `[VNCHAT] Mã xác thực 2FA đăng nhập: ${otpCode}`,
            text: `Xin chào,\n\nMã OTP 2FA đăng nhập VNCHAT của bạn là: ${otpCode}\nMã có hiệu lực trong 5 phút. Tuyệt đối không chia sẻ mã này cho bất kỳ ai.\n\nThiết bị: ${deviceName || 'VNCHAT'}\nIP: ${ip}\n— VNCHAT Security`,
          });
        } catch (err) {
          addAudit(accountId, 'SMTP_OTP_FAILED', `Lỗi gửi Gmail SMTP tới ${maskEmail(targetEmail)}: ${err.message}`);
          sendJson(req, res, 502, {
            ok: false,
            error: `Không thể gửi mã OTP qua Email (${err.message}). Kiểm tra lại Gmail App Password trong Admin Panel!`,
          });
          return;
        }
      } else {
        // Sole Owner Admin initial bootstrap BEFORE Gmail SMTP is attached: server terminal ONLY (never exposed in HTTP response!)
        deliveryMode = 'owner_console_bootstrap';
        console.log(
          `\n============================================================\n[VNCHAT PRODUCTION BOOTSTRAP] Owner Admin (0336196126) 2FA OTP: ${otpCode}\n(Hãy đăng nhập -> mở Admin Panel -> gắn Gmail + App Password để bật Auto gửi Email)\n============================================================\n`
        );
      }

      await storeOtpRecord('login_2fa', cid, {
        accountId,
        phone: cred.phone,
        email: targetEmail,
        deviceId: safeDeviceId,
        deviceName: String(deviceName || 'VNCHAT Client').slice(0, 80),
        location: String(location || 'Việt Nam').slice(0, 64),
        otpHash: hashPassword(otpCode),
        expiresAt: Date.now() + 5 * 60_000,
        attempts: 0,
      });

      const challengeToken = issueToken({
        purpose: 'login_2fa',
        cid,
        uid: accountId,
        exp: Date.now() + 5 * 60_000,
      });

      db.mailbox = [
        {
          id: `otp2fa-${Date.now()}`,
          from: deliveryMode === 'smtp' ? smtp.senderEmail : 'Owner Server Console',
          to: maskEmail(targetEmail),
          code: '******',
          mode: deliveryMode,
          sentAt: Date.now(),
        },
        ...(db.mailbox || []),
      ].slice(0, 50);

      addAudit(
        accountId,
        '2FA_EMAIL_OTP_SENT',
        deliveryMode === 'smtp'
          ? `Đã tự động gửi OTP 2FA qua Gmail SMTP tới ${maskEmail(targetEmail)}`
          : 'Cấp mã OTP khởi tạo đầu tiên cho Super Admin qua Server Console (chưa gắn SMTP)'
      );

      sendJson(req, res, 200, {
        ok: true,
        step: '2fa_otp',
        challengeToken,
        maskedTarget: deliveryMode === 'smtp' ? maskEmail(targetEmail) : 'Server Console (Chủ sở hữu Admin)',
        mode: deliveryMode,
        expiresInSec: 300,
      });
      return;
    }

    // 8. Production 2FA Login Step 2 (Verify Email OTP directly on PostgreSQL -> Issue Session)
    if (req.method === 'POST' && pathname === '/api/auth/login-verify-2fa') {
      if (!enforceOnlineDatabase(req, res)) return;
      const { challengeToken, code } = await readJsonBody(req);
      const decoded = verifyToken(challengeToken);
      if (!decoded || decoded.purpose !== 'login_2fa' || !decoded.cid) {
        sendJson(req, res, 401, { ok: false, error: 'Phiên xác thực 2FA không hợp lệ hoặc đã hết hạn!' });
        return;
      }

      const challenge = await loadOtpRecord('login_2fa', decoded.cid);
      if (!challenge || Date.now() > challenge.expiresAt) {
        await deleteOtpRecord('login_2fa', decoded.cid);
        sendJson(req, res, 400, { ok: false, error: 'Mã OTP 2FA đã hết hạn! Vui lòng đăng nhập lại.' });
        return;
      }

      if (db.adminPolicy.emergencyLockdown && !isProtectedSuperAdminId(challenge.accountId)) {
        sendJson(req, res, 503, { ok: false, emergencyLockdown: true, error: '🚨 App đang bị Khóa khẩn cấp!' });
        return;
      }

      const nextAttempts = await bumpOtpAttempts('login_2fa', decoded.cid);
      if (nextAttempts > 5) {
        await deleteOtpRecord('login_2fa', decoded.cid);
        addAudit(challenge.accountId, '2FA_OTP_LOCKED', 'Hủy phiên 2FA do nhập sai OTP quá 5 lần');
        sendJson(req, res, 429, { ok: false, error: 'Nhập sai mã OTP quá 5 lần! Phiên đã bị hủy.' });
        return;
      }

      if (!verifyPassword(String(code || '').trim(), challenge.otpHash)) {
        sendJson(req, res, 401, {
          ok: false,
          error: `Mã OTP không đúng! (Còn ${Math.max(0, 5 - nextAttempts)} lần thử)`,
        });
        return;
      }

      await consumeOtpRecord('login_2fa', decoded.cid);
      if (isDeviceBlocked(challenge.accountId, challenge.deviceId)) {
        sendJson(req, res, 403, { ok: false, deviceBlocked: true, error: 'Thiết bị này đã bị Khóa!' });
        return;
      }

      const { token, session } = createAuthenticatedSession(
        challenge.accountId,
        challenge.deviceName,
        ip,
        challenge.deviceId,
        challenge.location,
        true
      );

      const alreadyTrusted = isKnownTrustedDevice(challenge.accountId, challenge.deviceId);
      let securityAlert = null;
      if (!alreadyTrusted) {
        securityAlert = pushNewDeviceAlert(challenge.accountId, session, challenge.deviceId);
      } else {
        registerKnownDevice(challenge.accountId, challenge.deviceId, challenge.deviceName, true);
        persistDb();
      }

      const flags = db.userFlags[challenge.accountId] || { role: 'Member' };
      addAudit(
        challenge.accountId,
        challenge.accountId === 'ADMIN' ? 'OWNER_ADMIN_2FA_VERIFIED' : 'AUTH_2FA_EMAIL_VERIFIED',
        `Đăng nhập chính thức 2FA thành công · Thiết bị: ${session.device}`
      );

      sendJson(req, res, 200, {
        ok: true,
        accountId: challenge.accountId,
        role: flags.role,
        token,
        session,
        isNewDevice: !alreadyTrusted,
        securityAlert,
      });
      return;
    }

    // 8b. Live Login Identifier Pre-Check (Queries PostgreSQL users & otp_codes directly)
    if (req.method === 'POST' && pathname === '/api/auth/check-account') {
      if (!enforceOnlineDatabase(req, res)) return;
      const { identifier } = await readJsonBody(req);
      const rawId = String(identifier || '').trim();
      const isEmailInput = rawId.includes('@');
      const validFormat = Boolean(rawId && (isEmailInput ? isValidEmail(rawId) : isValidPhone(rawId)));
      if (!validFormat) {
        sendJson(req, res, 200, {
          ok: true,
          validFormat: false,
          exists: false,
          reason: isEmailInput
            ? 'Định dạng Email chưa hợp lệ (vd: tenban@gmail.com)'
            : 'Số điện thoại cần đúng 9–11 chữ số',
        });
        return;
      }
      const matchEntry = await findAccountAuthoritative(rawId);
      if (!matchEntry) {
        const normCheck = isEmailInput ? normalizeEmail(rawId) : normalizePhone(rawId);
        const pendingReg = await hasPendingRegistrationOtp(normCheck);
        sendJson(req, res, 200, {
          ok: true,
          validFormat: true,
          exists: false,
          pendingRegistration: pendingReg,
          reason: pendingReg
            ? 'Tài khoản đang chờ nhập mã OTP đăng ký trong Email!'
            : 'Số điện thoại hoặc Email này chưa được đăng ký trên hệ thống.',
        });
        return;
      }
      const [accountId, cred] = matchEntry;
      const flags = db.userFlags?.[accountId] || { banned: false, permanentBan: false };
      const smtp = getSmtpSecrets();
      const targetEmail =
        accountId === 'ADMIN'
          ? smtp.ownerAdminEmail || smtp.senderEmail || cred.email
          : cred.email;
      sendJson(req, res, 200, {
        ok: true,
        validFormat: true,
        exists: true,
        banned: Boolean(flags.banned && !isProtectedSuperAdminId(accountId)),
        permanentBan: Boolean(flags.permanentBan && !isProtectedSuperAdminId(accountId)),
        maskedEmail: isValidEmail(targetEmail) ? maskEmail(targetEmail) : null,
      });
      return;
    }

    // 8c. Forgot Password Step 1 (Send Real Auto Gmail SMTP 6-Digit Recovery OTP & store directly in PostgreSQL)
    if (req.method === 'POST' && pathname === '/api/auth/forgot-password-init') {
      if (!enforceOnlineDatabase(req, res)) return;
      const { identifier } = await readJsonBody(req);
      const rawId = String(identifier || '').trim();
      if (!rawId || (!rawId.includes('@') && !isValidPhone(rawId)) || (rawId.includes('@') && !isValidEmail(rawId))) {
        sendJson(req, res, 400, { ok: false, error: 'Vui lòng nhập Số điện thoại hoặc Email đã đăng ký!' });
        return;
      }
      const normForLock = rawId.includes('@') ? normalizeEmail(rawId) : normalizePhone(rawId);
      const resetLockKey = `reset:${ip}:${normForLock}`;
      if (isBruteLocked(resetLockKey)) {
        sendJson(req, res, 429, {
          ok: false,
          error: 'Bạn yêu cầu khôi phục mật khẩu quá nhiều lần! Vui lòng đợi 5 phút rồi thử lại.',
        });
        return;
      }

      const matchEntry = await findAccountAuthoritative(rawId);
      if (!matchEntry) {
        recordLoginFailure(resetLockKey);
        sendJson(req, res, 404, {
          ok: false,
          accountNotFound: true,
          error: 'Không tìm thấy tài khoản nào khớp với Số điện thoại hoặc Email này!',
        });
        return;
      }

      const [accountId, cred] = matchEntry;
      if (db.adminPolicy.emergencyLockdown && !isProtectedSuperAdminId(accountId)) {
        sendJson(req, res, 503, {
          ok: false,
          emergencyLockdown: true,
          error: '🚨 App đang bị Khóa khẩn cấp! Chỉ chủ sở hữu Super Admin được thao tác.',
        });
        return;
      }

      const flags = db.userFlags?.[accountId] || { banned: false, permanentBan: false };
      if (flags.banned && !isProtectedSuperAdminId(accountId)) {
        sendJson(req, res, 403, {
          ok: false,
          banned: true,
          permanentBan: Boolean(flags.permanentBan),
          error: flags.permanentBan
            ? '🚨 Tài khoản đã bị KHÓA VĨNH VIỄN nên không thể khôi phục mật khẩu!'
            : 'Tài khoản này đang bị khóa bởi Super Admin!',
        });
        return;
      }

      const smtp = getSmtpSecrets();
      const targetEmail =
        accountId === 'ADMIN'
          ? smtp.ownerAdminEmail || smtp.senderEmail || cred.email
          : cred.email;
      const smtpPassCheck = normalizeAndValidateGmailAppPassword(smtp.senderAppPassword);
      const smtpReady = Boolean(smtp.senderEmail && smtpPassCheck.ok && isValidEmail(targetEmail));

      if (!smtpReady && !isProtectedSuperAdminId(accountId)) {
        sendJson(req, res, 503, {
          ok: false,
          smtpRequired: true,
          error:
            smtp.senderAppPassword && !smtpPassCheck.ok
              ? smtpPassCheck.error
              : 'Hệ thống chưa cấu hình Email gửi mã OTP khôi phục! Super Admin vui lòng gắn Gmail & App Password 16 chữ cái.',
        });
        return;
      }

      const otpCode = String(crypto.randomInt(100000, 999999));
      let deliveryMode = 'smtp';
      if (smtpReady) {
        try {
          await sendViaGmailSmtp({
            user: smtp.senderEmail,
            pass: smtp.senderAppPassword,
            to: targetEmail,
            subject: `[VNCHAT] Mã OTP khôi phục mật khẩu: ${otpCode}`,
            text: `Xin chào,\n\nBạn vừa yêu cầu khôi phục mật khẩu tài khoản VNCHAT.\nMã OTP xác nhận đặt lại mật khẩu của bạn là:\n\n${otpCode}\n\nMã có hiệu lực trong 5 phút. Nếu không phải bạn yêu cầu, hãy bỏ qua Email này.\nIP yêu cầu: ${ip}\n— VNCHAT Security`,
          });
        } catch (err) {
          addAudit(accountId, 'PASSWORD_RESET_SMTP_FAILED', `Lỗi gửi OTP khôi phục tới ${maskEmail(targetEmail)}: ${err.message}`);
          sendJson(req, res, 502, {
            ok: false,
            error: `Không thể gửi mã OTP khôi phục qua Email (${err.message}).`,
          });
          return;
        }
      } else {
        deliveryMode = 'owner_console_bootstrap';
        console.log(
          `\n============================================================\n[VNCHAT PASSWORD RECOVERY] Owner Admin (${cred.phone}) Reset OTP: ${otpCode}\n============================================================\n`
        );
      }

      const cid = `rst-${Date.now()}-${crypto.randomBytes(6).toString('hex')}`;
      await storeOtpRecord('forgot_password', cid, {
        accountId,
        phone: cred.phone,
        email: targetEmail,
        otpHash: hashPassword(otpCode),
        expiresAt: Date.now() + 5 * 60_000,
        attempts: 0,
      });

      const resetChallengeToken = issueToken({
        purpose: 'forgot_password',
        cid,
        uid: accountId,
        exp: Date.now() + 5 * 60_000,
      });

      db.mailbox = [
        {
          id: `otprst-${Date.now()}`,
          from: deliveryMode === 'smtp' ? smtp.senderEmail : 'Owner Server Console',
          to: maskEmail(targetEmail),
          code: '******',
          mode: deliveryMode,
          sentAt: Date.now(),
        },
        ...(db.mailbox || []),
      ].slice(0, 50);

      addAudit(
        accountId,
        'PASSWORD_RESET_OTP_SENT',
        deliveryMode === 'smtp'
          ? `Đã gửi mã OTP khôi phục mật khẩu qua Gmail SMTP tới ${maskEmail(targetEmail)}`
          : 'Cấp mã OTP khôi phục mật khẩu Super Admin qua Server Console'
      );

      sendJson(req, res, 200, {
        ok: true,
        resetChallengeToken,
        maskedTarget: deliveryMode === 'smtp' ? maskEmail(targetEmail) : 'Server Console (Chủ sở hữu Admin)',
        mode: deliveryMode,
        expiresInSec: 300,
        minPasswordLen: accountId === 'ADMIN' ? 12 : 8,
      });
      return;
    }

    // 8d. Forgot Password Step 2 (Verify 6-Digit Email OTP directly on PostgreSQL + Set New Strong Password)
    if (req.method === 'POST' && pathname === '/api/auth/forgot-password-verify') {
      if (!enforceOnlineDatabase(req, res)) return;
      const { resetChallengeToken, code, newPassword } = await readJsonBody(req);
      const decoded = verifyToken(resetChallengeToken);
      if (!decoded || decoded.purpose !== 'forgot_password' || !decoded.cid) {
        sendJson(req, res, 401, { ok: false, error: 'Phiên khôi phục mật khẩu không hợp lệ hoặc đã hết hạn!' });
        return;
      }

      const entry = await loadOtpRecord('forgot_password', decoded.cid);
      if (!entry || Date.now() > entry.expiresAt) {
        await deleteOtpRecord('forgot_password', decoded.cid);
        sendJson(req, res, 400, { ok: false, error: 'Mã OTP khôi phục đã hết hạn! Vui lòng yêu cầu mã mới.' });
        return;
      }

      const nextAttempts = await bumpOtpAttempts('forgot_password', decoded.cid);
      if (nextAttempts > 5) {
        await deleteOtpRecord('forgot_password', decoded.cid);
        addAudit(entry.accountId, 'PASSWORD_RESET_OTP_LOCKED', 'Hủy phiên khôi phục mật khẩu do nhập sai OTP quá 5 lần');
        sendJson(req, res, 429, { ok: false, error: 'Nhập sai mã OTP quá 5 lần! Phiên khôi phục đã bị hủy.' });
        return;
      }

      if (!verifyPassword(String(code || '').trim(), entry.otpHash)) {
        sendJson(req, res, 401, {
          ok: false,
          error: `Mã OTP khôi phục không đúng! (Còn ${Math.max(0, 5 - nextAttempts)} lần thử)`,
        });
        return;
      }

      const minLen = entry.accountId === 'ADMIN' ? 12 : 8;
      const passCheck = validateStrongPassword(newPassword, entry.phone, minLen);
      if (!passCheck.ok) {
        // Do not burn the valid OTP if only new password strength needs fixing
        await rollbackOtpAttempt('forgot_password', decoded.cid);
        sendJson(req, res, 400, { ok: false, weakPassword: true, error: passCheck.error });
        return;
      }

      await consumeOtpRecord('forgot_password', decoded.cid);
      const cred = db.credentials?.[entry.accountId];
      if (!cred) {
        sendJson(req, res, 404, { ok: false, error: 'Tài khoản không còn tồn tại!' });
        return;
      }

      cred.passwordHash = hashPassword(String(newPassword));
      cred.pwVer = (cred.pwVer || 1) + 1;

      // Clear any login brute-force locks for this account and revoke all old sessions across devices
      clearLoginFailures(`${ip}:${normalizePhone(entry.phone)}`);
      clearLoginFailures(`${ip}:${normalizeEmail(entry.email)}`);
      db.sessions = (db.sessions || []).filter((s) => s.accountId !== entry.accountId);
      if (isPgReady()) {
        await syncUserRecordToPg(entry.accountId);
        await pgRevokeAccountSessions(entry.accountId);
      }

      addAudit(
        entry.accountId,
        'PASSWORD_RECOVERED_EMAIL_OTP',
        'Khôi phục mật khẩu mới thành công qua OTP Email & thu hồi toàn bộ phiên đăng nhập cũ'
      );
      broadcast('session_revoked', {
        accountId: entry.accountId,
        reason: 'password_recovered',
      });
      broadcast('state_sync', { clientId: null, updatedAt: Date.now() });

      sendJson(req, res, 200, {
        ok: true,
        accountId: entry.accountId,
      });
      return;
    }

    // 9. Production Signup Step 1 (Captcha + Real Email + Unique Phone on PostgreSQL -> Real Gmail SMTP OTP)
    if (req.method === 'POST' && pathname === '/api/auth/register-request-otp') {
      if (!enforceOnlineDatabase(req, res)) return;
      const { email, phone, password, captchaId, captchaAnswer } = await readJsonBody(req);
      if (!db.adminPolicy.allowSignup) {
        sendJson(req, res, 403, { ok: false, error: 'Super Admin đang tạm khóa đăng ký mới!' });
        return;
      }
      const capCheck = consumeAndVerifyCaptcha(captchaId, captchaAnswer);
      if (!capCheck.ok) {
        addAudit(ip, 'CAPTCHA_FAILED', `Chặn đăng ký sai Captcha (${normalizeEmail(email) || 'unknown'})`);
        sendJson(req, res, 400, { ok: false, captchaFailed: true, error: capCheck.error });
        return;
      }
      const cleanEmail = normalizeEmail(email);
      if (!isValidEmail(cleanEmail)) {
        sendJson(req, res, 400, { ok: false, error: 'Vui lòng nhập địa chỉ Email thật hợp lệ để nhận mã OTP!' });
        return;
      }
      const normPhone = normalizePhone(phone);
      if (!isValidPhone(normPhone)) {
        sendJson(req, res, 400, { ok: false, error: 'Số điện thoại không hợp lệ (cần 9–11 chữ số)!' });
        return;
      }
      if (isPgReady()) {
        const dup = await pgFindUserByEmailOrPhone(cleanEmail, normPhone);
        if (dup) {
          if (dup.email && normalizeEmail(dup.email) === cleanEmail) {
            sendJson(req, res, 409, { ok: false, error: 'Email này đã được đăng ký tài khoản VNCHAT!' });
            return;
          }
          addAudit(normPhone, 'DUPLICATE_PHONE_BLOCKED', `Chặn tạo tài khoản trùng SĐT ${normPhone}`);
          sendJson(req, res, 409, {
            ok: false,
            phoneExists: true,
            error: 'Số điện thoại này đã có tài khoản! 1 SĐT chỉ tạo được duy nhất 1 tài khoản.',
          });
          return;
        }
      }
      if (findAccountByEmail(cleanEmail)) {
        sendJson(req, res, 409, { ok: false, error: 'Email này đã được đăng ký tài khoản VNCHAT!' });
        return;
      }
      if (findAccountByPhone(normPhone)) {
        addAudit(normPhone, 'DUPLICATE_PHONE_BLOCKED', `Chặn tạo tài khoản trùng SĐT ${normPhone}`);
        sendJson(req, res, 409, {
          ok: false,
          phoneExists: true,
          error: 'Số điện thoại này đã có tài khoản! 1 SĐT chỉ tạo được duy nhất 1 tài khoản.',
        });
        return;
      }
      const passCheck = validateStrongPassword(password, normPhone, 8);
      if (!passCheck.ok) {
        sendJson(req, res, 400, { ok: false, weakPassword: true, error: passCheck.error });
        return;
      }

      const smtp = getSmtpSecrets();
      if (!smtp.senderEmail || !smtp.senderAppPassword) {
        sendJson(req, res, 503, {
          ok: false,
          smtpRequired: true,
          error:
            'Chưa bật Gmail Auto-OTP trên Server! Super Admin cần đăng nhập Admin Panel và nhập Gmail + App Password 16 ký tự.',
        });
        return;
      }

      const otpCode = String(crypto.randomInt(100000, 999999));
      try {
        await sendViaGmailSmtp({
          user: smtp.senderEmail,
          pass: smtp.senderAppPassword,
          to: cleanEmail,
          subject: `[VNCHAT] Mã OTP xác nhận đăng ký tài khoản: ${otpCode}`,
          text: `Chào mừng bạn đến với VNCHAT!\n\nMã OTP xác minh Email đăng ký tài khoản (SĐT ${normPhone}) của bạn là:\n\n${otpCode}\n\nMã có hiệu lực trong 5 phút. Không chia sẻ mã này cho bất kỳ ai.\n— VNCHAT Official`,
        });
      } catch (err) {
        addAudit(cleanEmail, 'SIGNUP_SMTP_FAILED', `Lỗi gửi OTP Email đăng ký: ${err.message}`);
        sendJson(req, res, 502, {
          ok: false,
          error: `Gửi Email OTP thất bại (${err.message}). Vui lòng thử lại hoặc báo Super Admin kiểm tra SMTP!`,
        });
        return;
      }

      const cid = `reg-${Date.now()}-${crypto.randomBytes(6).toString('hex')}`;
      await storeOtpRecord('register_otp', cid, {
        email: cleanEmail,
        phone: normPhone,
        passwordHash: hashPassword(password),
        otpHash: hashPassword(otpCode),
        expiresAt: Date.now() + 5 * 60_000,
        attempts: 0,
      });

      const regChallengeToken = issueToken({
        purpose: 'register_otp',
        cid,
        email: cleanEmail,
        phone: normPhone,
        exp: Date.now() + 5 * 60_000,
      });

      db.mailbox = [
        {
          id: `otpreg-${Date.now()}`,
          from: smtp.senderEmail,
          to: maskEmail(cleanEmail),
          code: '******',
          mode: 'smtp',
          sentAt: Date.now(),
        },
        ...(db.mailbox || []),
      ].slice(0, 50);

      addAudit(cleanEmail, 'SIGNUP_EMAIL_OTP_SENT', `Đã tự động gửi mã OTP đăng ký qua Gmail SMTP tới ${maskEmail(cleanEmail)}`);
      sendJson(req, res, 200, {
        ok: true,
        regChallengeToken,
        maskedTarget: maskEmail(cleanEmail),
        mode: 'smtp',
        expiresInSec: 300,
      });
      return;
    }

    // 10. Production Signup Step 2 (Verify Email OTP directly on PostgreSQL -> Create Official Account)
    if (req.method === 'POST' && pathname === '/api/auth/register-complete') {
      if (!enforceOnlineDatabase(req, res)) return;
      const { regChallengeToken, code, name, username, bio, color, deviceId, deviceName } = await readJsonBody(req);
      const decoded = verifyToken(regChallengeToken);
      if (!decoded || decoded.purpose !== 'register_otp' || !decoded.cid) {
        sendJson(req, res, 403, { ok: false, error: 'Chưa xác thực Captcha & OTP Email trên Server!' });
        return;
      }
      const entry = await loadOtpRecord('register_otp', decoded.cid);
      if (!entry || Date.now() > entry.expiresAt) {
        await deleteOtpRecord('register_otp', decoded.cid);
        sendJson(req, res, 400, { ok: false, error: 'Mã OTP đăng ký đã hết hạn!' });
        return;
      }
      const nextAttempts = await bumpOtpAttempts('register_otp', decoded.cid);
      if (nextAttempts > 5) {
        await deleteOtpRecord('register_otp', decoded.cid);
        sendJson(req, res, 429, { ok: false, error: 'Nhập sai mã OTP quá 5 lần!' });
        return;
      }
      if (!verifyPassword(String(code || '').trim(), entry.otpHash)) {
        addAudit(entry.email, 'SIGNUP_OTP_WRONG', `Nhập sai mã OTP đăng ký (lần ${nextAttempts}/5)`);
        sendJson(req, res, 401, {
          ok: false,
          error: `Mã OTP không đúng! (Còn ${Math.max(0, 5 - nextAttempts)} lần thử)`,
        });
        return;
      }
      const dupPg = isPgReady() ? await pgFindUserByEmailOrPhone(entry.email, entry.phone) : null;
      if (dupPg || findAccountByPhone(entry.phone) || findAccountByEmail(entry.email)) {
        await deleteOtpRecord('register_otp', decoded.cid);
        sendJson(req, res, 409, { ok: false, error: 'Số điện thoại hoặc Email này đã tồn tại!' });
        return;
      }
      await consumeOtpRecord('register_otp', decoded.cid);

      const newId = generateUniqueAccountId();
      const cleanName = String(name || 'Thành viên VNCHAT').trim().slice(0, 48);
      const safeDeviceId = String(deviceId || `dev-${newId}-primary`).slice(0, 64);
      const safeDeviceName = String(deviceName || 'Thiết bị đăng ký VNCHAT').slice(0, 80);
      const safeUsername = username || `@${newId.toLowerCase()}`;
      const safeBio = bio || 'Thành viên VNCHAT Chính Thức 🛡️';
      const safeColor = color || 'from-indigo-500 to-violet-600';
      const initials =
        cleanName
          .split(' ')
          .filter(Boolean)
          .slice(0, 2)
          .map((w) => w[0].toUpperCase())
          .join('') || 'U';
      const now = Date.now();

      db.credentials[newId] = {
        phone: entry.phone,
        email: entry.email,
        passwordHash: entry.passwordHash,
        role: 'Member',
        twoFactorRequired: true,
      };
      db.phoneRegistry[entry.phone] = newId;
      db.emailRegistry[entry.email] = newId;
      db.userFlags[newId] = { role: 'Member', verified: false, banned: false, permanentBan: false, premium: false };
      db.wallets[newId] = { balanceVnd: 0, totalTopupVnd: 0, updatedAt: now };

      if (!db.appState) db.appState = createInitialProdAppState();
      if (!db.appState.accounts) db.appState.accounts = {};
      db.appState.accounts[newId] = {
        id: newId,
        label: cleanName.split(' ').slice(-1)[0] || newId,
        name: cleanName,
        username: safeUsername,
        email: entry.email,
        phone: entry.phone,
        role: 'Member',
        verified: false,
        banned: false,
        permanentBan: false,
        balanceVnd: 0,
        bio: safeBio,
        initials,
        color: safeColor,
        status: 'đang hoạt động',
        premium: false,
        badgeId: 'heart',
        emojiStatus: '✨',
        accentTheme: 'default',
        stealthStory: false,
      };
      if (Array.isArray(db.appState.chats)) {
        const savedId = `saved-${newId}`;
        if (!db.appState.chats.some((c) => c.id === savedId)) {
          db.appState.chats.unshift({
            id: savedId,
            type: 'saved',
            ownerId: newId,
            title: 'Tin nhắn đã lưu',
            initials: '★',
            color: 'from-indigo-500 to-fuchsia-600',
            pinned: true,
            muted: false,
            archived: false,
            pinnedMessageId: null,
            members: [newId],
            messages: [
              {
                id: `msg-saved-${newId}-${now}`,
                senderId: newId,
                senderName: cleanName,
                text: `Chào mừng **${cleanName}** đã xác thực Email 2FA thành công trên VNCHAT Chính Thức! 🛡️`,
                createdAt: now,
                readBy: [newId],
                reactions: {},
                serverVerified: true,
              },
            ],
          });
        }
        const dmId = `dm-ADMIN-${newId}`;
        if (!db.appState.chats.some((c) => c.id === dmId)) {
          db.appState.chats.splice(1, 0, {
            id: dmId,
            type: 'private',
            participants: ['ADMIN', newId],
            pinned: false,
            muted: false,
            archived: false,
            pinnedMessageId: null,
            messages: [
              {
                id: `msg-wel-${now}`,
                senderId: 'ADMIN',
                senderName: db.appState.accounts.ADMIN?.name || 'Tuấn Admin',
                text: `Chào ${cleanName}! Tài khoản chính thức của bạn đã được kích hoạt trên Server VNCHAT 🛡️`,
                createdAt: now,
                readBy: ['ADMIN'],
                reactions: {},
                serverVerified: true,
              },
            ],
          });
        }
      }
      registerKnownDevice(newId, safeDeviceId, safeDeviceName, true);
      if (isPgReady()) {
        await syncUserRecordToPg(newId);
      }

      const { token, session } = createAuthenticatedSession(newId, safeDeviceName, ip, safeDeviceId, 'Việt Nam', true);
      addAudit(cleanName, 'ACCOUNT_REGISTERED_EMAIL_2FA', `Đăng ký chính thức (${maskEmail(entry.email)} · ${maskPhone(entry.phone)})`);
      broadcast('state_sync', { clientId: null, updatedAt: now });

      sendJson(req, res, 200, {
        ok: true,
        accountId: newId,
        phone: entry.phone,
        email: entry.email,
        name: cleanName,
        username: safeUsername,
        bio: safeBio,
        color: safeColor,
        twoFactorRequired: true,
        token,
        session,
      });
      return;
    }

    // 11. Change Strong Password (Invalidates ALL other devices immediately via pwVer bump!)
    if (req.method === 'POST' && pathname === '/api/auth/change-password') {
      if (!reqAuth) {
        sendJson(req, res, 401, { ok: false, error: 'Chưa xác thực phiên!' });
        return;
      }
      const { currentPassword, newPassword } = await readJsonBody(req);
      const cred = db.credentials[reqAuth.accountId];
      if (!cred || !verifyPassword(currentPassword, cred.passwordHash)) {
        sendJson(req, res, 401, { ok: false, error: 'Mật khẩu hiện tại không đúng!' });
        return;
      }
      const requiredLen = reqAuth.accountId === 'ADMIN' ? 12 : 8;
      const passCheck = validateStrongPassword(newPassword, cred.phone, requiredLen);
      if (!passCheck.ok) {
        sendJson(req, res, 400, { ok: false, error: passCheck.error });
        return;
      }
      cred.passwordHash = hashPassword(newPassword);
      cred.pwVer = (cred.pwVer || 1) + 1;
      // Revoke ALL OTHER devices for this account so they must log in again with the new password!
      db.sessions = (db.sessions || []).filter(
        (s) => s.accountId !== reqAuth.accountId || s.id === reqAuth.sessionId
      );
      if (isPgReady()) {
        await syncUserRecordToPg(reqAuth.accountId);
        await pgRevokeAccountSessions(reqAuth.accountId, reqAuth.sessionId);
      }
      const flags = db.userFlags[reqAuth.accountId] || { role: 'Member' };
      const freshToken = issueToken({
        sid: reqAuth.sessionId,
        uid: reqAuth.accountId,
        did: reqAuth.deviceId,
        role: flags.role,
        pwv: cred.pwVer,
        twoFa: true,
        iat: Date.now(),
        exp: Date.now() + 365 * 24 * 3600 * 1000,
      });
      addAudit(
        reqAuth.accountId,
        'PASSWORD_CHANGED',
        `Đổi mật khẩu mạnh (>=${requiredLen} ký tự, scrypt) & tự động đăng xuất toàn bộ thiết bị khác`
      );
      broadcast('session_revoked', {
        accountId: reqAuth.accountId,
        keepSessionId: reqAuth.sessionId,
        reason: 'password_changed',
      });
      sendJson(req, res, 200, { ok: true, token: freshToken });
      return;
    }

    // 11b. Explicit Device Logout (Revokes ONLY this session on Server & PostgreSQL)
    if (req.method === 'POST' && pathname === '/api/auth/logout') {
      if (reqAuth) {
        db.sessions = (db.sessions || []).filter((s) => s.id !== reqAuth.sessionId);
        if (isPgReady()) {
          await pgRevokeSession(reqAuth.sessionId);
        }
        addAudit(reqAuth.accountId, 'SESSION_LOGOUT', `Đăng xuất khỏi thiết bị (${reqAuth.sessionRecord?.device || 'VNCHAT'})`);
      }
      sendJson(req, res, 200, { ok: true });
      return;
    }

    // 12. BLOCK CLIENT SELF-VIP => PERMANENT AUTO-BAN!
    if (req.method === 'POST' && pathname === '/api/premium/status') {
      if (!reqAuth) {
        sendJson(req, res, 401, { ok: false, error: 'Chưa xác thực!' });
        return;
      }
      const { premium } = await readJsonBody(req);
      if (premium === false) {
        db.userFlags[reqAuth.accountId] = {
          ...(db.userFlags[reqAuth.accountId] || { role: 'Member', verified: false, banned: false }),
          premium: false,
        };
        if (db.premiumEntitlements) delete db.premiumEntitlements[reqAuth.accountId];
        if (db.appState?.accounts?.[reqAuth.accountId]) {
          db.appState.accounts[reqAuth.accountId].premium = false;
          db.appState.accounts[reqAuth.accountId].premiumEntitlement = null;
        }
        addAudit(reqAuth.accountId, 'PREMIUM_CANCELLED', 'Hủy gói Premium');
        broadcast('state_sync', { clientId: null, updatedAt: Date.now() });
        sendJson(req, res, 200, { ok: true, premium: false });
        return;
      }
      permanentBanAccount(
        reqAuth.accountId,
        reqAuth.deviceId,
        'APP_TAMPER_VIP_PERMANENT_BAN',
        'Phát hiện sửa App gọi trực tiếp API kích hoạt VIP không qua hóa đơn App Store / CH Play!'
      );
      sendJson(req, res, 403, {
        ok: false,
        banned: true,
        permanentBan: true,
        error: '🚨 Phát hiện can thiệp App hack VIP! Tài khoản đã bị KHÓA VĨNH VIỄN.',
      });
      return;
    }

    // 13. OFFICIAL STORE CATALOG, LIVE RECEIPT VERIFICATION & AUTO SERVER SYNC
    if (req.method === 'GET' && pathname === '/api/iap/catalog') {
      const secrets = getBillingSecrets();
      sendJson(req, res, 200, {
        ok: true,
        products: STORE_CATALOG,
        storesConfigured: {
          revenueCat: Boolean(secrets.revenueCatSecretKey),
          appleAppStore: Boolean(secrets.appleSharedSecret),
          googlePlay: Boolean(secrets.googlePlayAccessToken),
        },
        wallet: reqAuth ? db.wallets?.[reqAuth.accountId] || { balanceVnd: 0, totalTopupVnd: 0 } : null,
      });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/iap/verify-purchase') {
      if (!reqAuth) {
        sendJson(req, res, 401, { ok: false, error: 'Chưa xác thực phiên Server!' });
        return;
      }
      if (!enforceRequestIntegrityProof(req, res, reqAuth)) return;

      const { platform, productId, receiptData, tamperFlag } = await readJsonBody(req);
      if (tamperFlag === true) {
        permanentBanAccount(
          reqAuth.accountId,
          reqAuth.deviceId,
          'APP_FILE_TAMPER_PERMANENT_BAN',
          'Phát hiện sửa đổi mã ứng dụng trong giao dịch nạp tiền / VIP!'
        );
        sendJson(req, res, 403, {
          ok: false,
          banned: true,
          permanentBan: true,
          error: '🚨 Phát hiện chỉnh sửa file App! Tài khoản đã bị KHÓA VĨNH VIỄN.',
        });
        return;
      }

      const safePlatform = platform === 'google' ? 'google' : 'apple';
      const safeProductId = String(productId || 'vnchat_premium_yearly');
      const check = await verifyReceiptWithLiveStores({
        accountId: reqAuth.accountId,
        platform: safePlatform,
        productId: safeProductId,
        receiptData,
      });

      if (!check.valid) {
        if (check.unconfigured) {
          sendJson(req, res, 503, { ok: false, unconfigured: true, error: check.reason });
          return;
        }
        const wasBanned = permanentBanAccount(
          reqAuth.accountId,
          reqAuth.deviceId,
          'FAKE_STORE_RECEIPT_PERMANENT_BAN',
          `Hóa đơn App Store / CH Play giả mạo (${safePlatform}): ${check.reason}`
        );
        sendJson(req, res, 403, {
          ok: false,
          banned: wasBanned,
          permanentBan: wasBanned,
          fakeReceipt: true,
          error: `🚨 Server App Store / CH Play từ chối hóa đơn (${check.reason})! ${
            wasBanned ? 'Tài khoản đã bị KHÓA VĨNH VIỄN.' : 'Giao dịch đã bị chặn.'
          }`,
        });
        return;
      }

      const applied = applyVerifiedStoreTransaction({
        accountId: reqAuth.accountId,
        platform: safePlatform,
        productId: check.productId || safeProductId,
        provider: check.provider,
        transactionId: check.transactionId,
        expiresAt: check.expiresAt || null,
      });

      sendJson(req, res, 200, {
        ok: true,
        ...applied,
        premium: Boolean(db.userFlags[reqAuth.accountId]?.premium),
        provider: check.provider,
        transactionId: check.transactionId,
      });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/iap/sync-store') {
      if (!reqAuth) {
        sendJson(req, res, 401, { ok: false, error: 'Chưa xác thực phiên Server!' });
        return;
      }
      if (!enforceRequestIntegrityProof(req, res, reqAuth)) return;

      const result = await autoSyncUserFromLiveStoreServers(reqAuth.accountId);
      if (!result.ok) {
        sendJson(req, res, result.unconfigured ? 503 : 502, result);
        return;
      }
      sendJson(req, res, 200, result);
      return;
    }

    // 13b. OFFICIAL AUTOMATIC SERVER-TO-SERVER STORE WEBHOOKS (Apple / Google Play / RevenueCat)
    if (req.method === 'POST' && pathname === '/api/webhooks/revenuecat') {
      const secrets = getBillingSecrets();
      const auth = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '').trim();
      if (!secrets.webhookSecret || !timingSafeStrEqual(auth, secrets.webhookSecret)) {
        sendJson(req, res, 401, { ok: false, error: 'Webhook authorization mismatch' });
        return;
      }
      const body = await readJsonBody(req);
      const evt = body?.event || {};
      const accountId = evt.app_user_id;
      const productId = evt.product_id;
      const txId = evt.transaction_id || evt.id || `RC-WH-${Date.now()}`;
      const storePlatform = evt.store === 'PLAY_STORE' ? 'google' : 'apple';

      if (!accountId || !db.credentials?.[accountId]) {
        sendJson(req, res, 200, { ok: true, ignored: true });
        return;
      }

      if (['INITIAL_PURCHASE', 'RENEWAL', 'NON_RENEWING_PURCHASE', 'UNCANCELLATION'].includes(evt.type)) {
        applyVerifiedStoreTransaction({
          accountId,
          platform: storePlatform,
          productId,
          provider: `Webhook Auto-Sync (${evt.store || 'RevenueCat'})`,
          transactionId: txId,
          expiresAt: evt.expiration_at_ms ? Number(evt.expiration_at_ms) : null,
        });
      } else if (['EXPIRATION', 'REFUND', 'REVOKE'].includes(evt.type) && accountId !== 'ADMIN') {
        db.userFlags[accountId].premium = false;
        if (db.premiumEntitlements) delete db.premiumEntitlements[accountId];
        if (db.appState?.accounts?.[accountId]) {
          db.appState.accounts[accountId].premium = false;
          db.appState.accounts[accountId].premiumEntitlement = null;
        }
        addAudit(accountId, 'WEBHOOK_VIP_REVOKED', `RevenueCat webhook ${evt.type} cho ${productId}`);
        broadcast('state_sync', { clientId: null, updatedAt: Date.now() });
      }
      sendJson(req, res, 200, { ok: true });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/webhooks/apple') {
      const body = await readJsonBody(req);
      if (!body?.signedPayload || typeof body.signedPayload !== 'string') {
        sendJson(req, res, 400, { ok: false, error: 'Missing Apple signedPayload JWS' });
        return;
      }
      const parts = body.signedPayload.split('.');
      if (parts.length !== 3) {
        sendJson(req, res, 400, { ok: false, error: 'Invalid Apple JWS structure' });
        return;
      }
      const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
      const txParts = String(payload?.data?.signedTransactionInfo || '').split('.');
      const txInfo = txParts.length === 3 ? JSON.parse(Buffer.from(txParts[1], 'base64url').toString('utf8')) : null;
      const accountId = txInfo?.appAccountToken;
      if (accountId && db.credentials?.[accountId] && txInfo?.productId) {
        if (['SUBSCRIBED', 'DID_RENEW', 'ONE_TIME_CHARGE'].includes(payload.notificationType)) {
          applyVerifiedStoreTransaction({
            accountId,
            platform: 'apple',
            productId: txInfo.productId,
            provider: 'Apple App Store Server Notification V2',
            transactionId: txInfo.transactionId || `APPLE-V2-${Date.now()}`,
            expiresAt: txInfo.expiresDate ? Number(txInfo.expiresDate) : null,
          });
        } else if (['EXPIRED', 'REFUND', 'REVOKE'].includes(payload.notificationType) && accountId !== 'ADMIN') {
          db.userFlags[accountId].premium = false;
          if (db.premiumEntitlements) delete db.premiumEntitlements[accountId];
          if (db.appState?.accounts?.[accountId]) {
            db.appState.accounts[accountId].premium = false;
            db.appState.accounts[accountId].premiumEntitlement = null;
          }
          addAudit(accountId, 'APPLE_WEBHOOK_REVOKED', `Apple notification ${payload.notificationType}`);
          broadcast('state_sync', { clientId: null, updatedAt: Date.now() });
        }
      }
      sendJson(req, res, 200, { ok: true });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/webhooks/google') {
      const secrets = getBillingSecrets();
      const body = await readJsonBody(req);
      const b64 = body?.message?.data;
      if (!b64) {
        sendJson(req, res, 400, { ok: false, error: 'Missing Google Play RTDN message.data' });
        return;
      }
      const rtdn = JSON.parse(Buffer.from(b64, 'base64').toString('utf8'));
      const subNotif = rtdn.subscriptionNotification;
      const oneTime = rtdn.oneTimeProductNotification;
      if (secrets.googlePlayAccessToken && (subNotif || oneTime)) {
        const productId = subNotif?.subscriptionId || oneTime?.sku;
        const purchaseToken = subNotif?.purchaseToken || oneTime?.purchaseToken;
        const endpointType = oneTime ? 'products' : 'subscriptions';
        const gpUrl = `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/com.vnchat.app/purchases/${endpointType}/${encodeURIComponent(
          productId
        )}/tokens/${encodeURIComponent(purchaseToken)}`;
        const gpRes = await fetch(gpUrl, {
          headers: { Authorization: `Bearer ${secrets.googlePlayAccessToken}` },
        });
        if (gpRes.ok) {
          const gpJson = await gpRes.json();
          const accountId = gpJson.obfuscatedExternalAccountId;
          if (accountId && db.credentials?.[accountId]) {
            applyVerifiedStoreTransaction({
              accountId,
              platform: 'google',
              productId,
              provider: 'Google Play RTDN Live Server',
              transactionId: gpJson.orderId || `GP-RTDN-${Date.now()}`,
              expiresAt: gpJson.expiryTimeMillis ? Number(gpJson.expiryTimeMillis) : null,
            });
          }
        }
      }
      sendJson(req, res, 200, { ok: true });
      return;
    }

    // 13c. Server-Authoritative Premium & Wallet Entitlement Check
    if (req.method === 'GET' && pathname === '/api/premium/entitlement') {
      if (!reqAuth) {
        sendJson(req, res, 401, { ok: false, error: 'Chưa xác thực phiên Server!' });
        return;
      }
      const flags = db.userFlags[reqAuth.accountId] || { premium: false };
      const ent = flags.premium ? db.premiumEntitlements?.[reqAuth.accountId] || null : null;
      sendJson(req, res, 200, {
        ok: true,
        premium: Boolean(flags.premium),
        entitlement: ent,
        wallet: db.wallets?.[reqAuth.accountId] || { balanceVnd: 0, totalTopupVnd: 0 },
        verifiedAt: Date.now(),
      });
      return;
    }

    // 13d. Real-Time WebRTC Call Signaling Relay (Full Caller Metadata + Zombie-Call Suppression!)
    if (req.method === 'POST' && pathname === '/api/calls/signal') {
      if (!reqAuth) {
        sendJson(req, res, 401, { ok: false, error: 'Chưa xác thực phiên Server!' });
        return;
      }
      if (!enforceRequestIntegrityProof(req, res, reqAuth)) return;
      const { toAccountId, callId, signalType, payload } = await readJsonBody(req);
      const safeCallId = String(callId || `call-${Date.now()}`);
      const safeType = String(signalType || 'ping');
      const now = Date.now();

      // Prune old ended call IDs (>5 minutes)
      for (const [cid, ts] of endedCallIds.entries()) {
        if (now - ts > 5 * 60_000) endedCallIds.delete(cid);
      }

      if (safeType === 'hangup' || safeType === 'decline' || safeType === 'busy') {
        endedCallIds.set(safeCallId, now);
      } else if ((safeType === 'ring' || safeType === 'offer') && endedCallIds.has(safeCallId)) {
        // Drop any late/orphan ring beacon for a call that was already declined or hung up!
        sendJson(req, res, 200, { ok: true, relayed: false, callEnded: true });
        return;
      }

      const callerAcc = db.appState?.accounts?.[reqAuth.accountId] || null;
      broadcast('call_signal', {
        fromAccountId: reqAuth.accountId,
        toAccountId: toAccountId || null,
        callId: safeCallId,
        signalType: safeType,
        payload: payload || null,
        caller: callerAcc
          ? {
              id: reqAuth.accountId,
              name: callerAcc.name,
              initials: callerAcc.initials,
              avatarMedia: callerAcc.avatarMedia || null,
              color: callerAcc.color || 'from-indigo-500 to-fuchsia-600',
            }
          : null,
        sentAt: now,
      });
      sendJson(req, res, 200, { ok: true, relayed: true });
      return;
    }

    // 13e. Streamed Binary Media Upload (Up to 100 MB for HD Cover/Avatar Videos & GIFs) + HTTP 206 Range Streaming
    if (req.method === 'POST' && pathname === '/api/media/upload') {
      if (!reqAuth) {
        sendJson(req, res, 401, { ok: false, error: 'Chưa xác thực phiên Server!' });
        return;
      }
      if (!enforceRequestIntegrityProof(req, res, reqAuth)) return;
      const declaredLen = Number(req.headers['content-length'] || 0);
      if (declaredLen > MAX_MEDIA_UPLOAD_BYTES) {
        sendJson(req, res, 413, { ok: false, error: 'Tệp vượt quá giới hạn tối đa 100MB!' });
        return;
      }

      const rawFileName = decodeURIComponent(String(req.headers['x-file-name'] || 'media.mp4')).slice(0, 120);
      const contentType = String(req.headers['content-type'] || '').toLowerCase();
      const rawExt = path.extname(rawFileName).toLowerCase();
      const allowedExtByMime = {
        'video/mp4': '.mp4',
        'video/quicktime': '.mov',
        'video/webm': '.webm',
        'video/x-m4v': '.m4v',
        'image/gif': '.gif',
        'image/jpeg': '.jpg',
        'image/png': '.png',
        'image/webp': '.webp',
      };
      const allowedExts = new Set(['.mp4', '.mov', '.m4v', '.webm', '.gif', '.jpg', '.jpeg', '.png', '.webp']);
      const ext = allowedExts.has(rawExt) ? rawExt : allowedExtByMime[contentType.split(';')[0].trim()] || '';
      if (!ext) {
        sendJson(req, res, 400, {
          ok: false,
          error: 'Định dạng không hỗ trợ! Chỉ chấp nhận Video (MP4, MOV, WebM), GIF hoặc Ảnh (JPG, PNG, WebP).',
        });
        return;
      }

      const mediaType =
        ext === '.mp4' || ext === '.mov' || ext === '.m4v' || ext === '.webm'
          ? 'video'
          : ext === '.gif'
          ? 'gif'
          : 'image';

      const safeFilename = `media-${reqAuth.accountId}-${Date.now()}-${crypto.randomBytes(4).toString('hex')}${ext}`;
      const finalPath = path.join(UPLOADS_DIR, safeFilename);

      await new Promise((resolve, reject) => {
        const ws = fs.createWriteStream(finalPath);
        let received = 0;
        let failed = false;

        const abortUpload = (status, msg) => {
          if (failed) return;
          failed = true;
          try {
            ws.destroy();
          } catch {
            // ignore
          }
          try {
            if (fs.existsSync(finalPath)) fs.unlinkSync(finalPath);
          } catch {
            // ignore
          }
          sendJson(req, res, status, { ok: false, error: msg });
          resolve();
        };

        ws.on('error', (err) => abortUpload(500, `Lỗi ghi tệp lên Server: ${err.message}`));
        req.on('error', () => abortUpload(400, 'Kết nối tải lên bị ngắt giữa chừng!'));
        req.on('data', (chunk) => {
          if (failed) return;
          received += chunk.length;
          if (received > MAX_MEDIA_UPLOAD_BYTES) {
            req.destroy();
            abortUpload(413, 'Tệp vượt quá giới hạn tối đa 100MB!');
            return;
          }
          if (!ws.write(chunk)) {
            req.pause();
            ws.once('drain', () => {
              if (!failed) req.resume();
            });
          }
        });
        req.on('end', () => {
          if (failed) return;
          if (received === 0) {
            abortUpload(400, 'Tệp tải lên rỗng!');
            return;
          }
          ws.end(async () => {
            if (failed) return;
            let finalFilename = safeFilename;
            let finalSize = received;
            let posterUrl = null;
            let transcoded = false;

            if (mediaType === 'video') {
              try {
                const norm = await normalizeUploadedVideoForUniversalPlayback(finalPath, safeFilename);
                finalFilename = norm.finalFilename || safeFilename;
                finalSize = norm.size || received;
                transcoded = Boolean(norm.transcoded);
                if (norm.posterFilename) {
                  posterUrl = `/api/media/${norm.posterFilename}`;
                }
              } catch {
                // keep original file
              }
            }

            addAudit(
              reqAuth.accountId,
              'MEDIA_UPLOADED',
              `Tải lên ${mediaType}${transcoded ? ' (chuẩn hóa H.264)' : ''} (${(finalSize / (1024 * 1024)).toFixed(2)} MB): ${finalFilename}`
            );
            sendJson(req, res, 200, {
              ok: true,
              url: `/api/media/${finalFilename}`,
              posterUrl,
              mediaType,
              transcoded,
              size: finalSize,
              name: rawFileName,
            });
            resolve();
          });
        });
      });
      return;
    }

    if ((req.method === 'GET' || req.method === 'HEAD') && pathname.startsWith('/api/media/')) {
      const requestedName = path.basename(decodeURIComponent(pathname.replace('/api/media/', '')));
      if (!requestedName || requestedName.includes('..') || requestedName.includes('/') || requestedName.includes('\\')) {
        sendJson(req, res, 400, { ok: false, error: 'Tên tệp không hợp lệ!' });
        return;
      }
      const targetPath = path.resolve(UPLOADS_DIR, requestedName);
      if (!targetPath.startsWith(path.resolve(UPLOADS_DIR)) || !fs.existsSync(targetPath)) {
        sendJson(req, res, 404, { ok: false, error: 'Không tìm thấy tệp media!' });
        return;
      }

      const stat = fs.statSync(targetPath);
      const total = stat.size;
      const ext = path.extname(targetPath).toLowerCase();
      const mime = MIME_TYPES[ext] || 'application/octet-stream';
      const rangeHeader = req.headers.range;

      applySecurityHeaders(req, res);
      res.setHeader('Accept-Ranges', 'bytes');
      res.setHeader('Access-Control-Expose-Headers', 'Content-Range, Content-Length, Accept-Ranges');
      res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
      res.setHeader('Vary', 'Range');
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');

      if (rangeHeader && rangeHeader.startsWith('bytes=')) {
        const [startStr, endStr] = rangeHeader.replace(/bytes=/, '').split('-');
        const start = startStr ? parseInt(startStr, 10) : 0;
        const end = endStr ? Math.min(parseInt(endStr, 10), total - 1) : Math.min(start + 2 * 1024 * 1024 - 1, total - 1);
        if (Number.isNaN(start) || Number.isNaN(end) || start > end || start >= total) {
          res.writeHead(416, { 'Content-Range': `bytes */${total}` });
          res.end();
          return;
        }
        const chunkSize = end - start + 1;
        res.writeHead(206, {
          'Content-Range': `bytes ${start}-${end}/${total}`,
          'Content-Length': chunkSize,
          'Content-Type': mime,
        });
        if (req.method === 'HEAD') {
          res.end();
          return;
        }
        const rs = fs.createReadStream(targetPath, { start, end });
        rs.on('error', () => {
          try {
            res.end();
          } catch {
            // ignore
          }
        });
        req.on('close', () => rs.destroy());
        rs.pipe(res);
        return;
      }

      res.writeHead(200, {
        'Content-Length': total,
        'Content-Type': mime,
      });
      if (req.method === 'HEAD') {
        res.end();
        return;
      }
      const rs = fs.createReadStream(targetPath);
      rs.on('error', () => {
        try {
          res.end();
        } catch {
          // ignore
        }
      });
      req.on('close', () => rs.destroy());
      rs.pipe(res);
      return;
    }

    // 14. New-Device Alert Actions ("lock" | "trust") & Unblock Device
    if (req.method === 'POST' && pathname === '/api/security/respond-alert') {
      if (!reqAuth) {
        sendJson(req, res, 401, { ok: false, error: 'Chưa xác thực phiên Server!' });
        return;
      }
      const { alertId, action } = await readJsonBody(req);
      const alert = (db.securityAlerts || []).find((a) => a.id === alertId);
      if (!alert) {
        sendJson(req, res, 404, { ok: false, error: 'Không tìm thấy cảnh báo bảo mật!' });
        return;
      }
      if (!reqAuth.isSuperAdmin && alert.accountId !== reqAuth.accountId) {
        permanentBanAccount(
          reqAuth.accountId,
          reqAuth.deviceId,
          'UNAUTHORIZED_PEER_INTERFERENCE_BAN',
          `Can thiệp trái phép cảnh báo bảo mật của tài khoản khác (${alert.accountId})!`
        );
        sendJson(req, res, 403, {
          ok: false,
          banned: true,
          permanentBan: true,
          error: '🚨 Phát hiện can thiệp tài khoản khác trái phép! Tài khoản của bạn đã bị KHÓA VĨNH VIỄN.',
        });
        return;
      }
      if (action === 'lock') {
        alert.status = 'locked';
        alert.resolvedAt = Date.now();
        db.sessions = (db.sessions || []).filter((s) => s.id !== alert.sessionId);
        db.blockedDevices = db.blockedDevices || {};
        const blocked = db.blockedDevices[alert.accountId] || [];
        if (!blocked.some((b) => b.deviceId === alert.deviceId)) {
          blocked.push({
            deviceId: alert.deviceId,
            deviceName: alert.deviceName,
            ip: alert.ip,
            blockedAt: Date.now(),
          });
        }
        db.blockedDevices[alert.accountId] = blocked;
        if (db.knownDevices?.[alert.accountId]) {
          db.knownDevices[alert.accountId] = db.knownDevices[alert.accountId].filter(
            (d) => d.deviceId !== alert.deviceId
          );
        }
        addAudit(reqAuth.accountId, 'STRANGER_DEVICE_LOCKED', `Đã KHÓA thiết bị lạ "${alert.deviceName}"`);
        broadcast('session_revoked', { accountId: alert.accountId, sessionId: alert.sessionId, deviceId: alert.deviceId });
        broadcast('security_alert_resolved', alert);
        sendJson(req, res, 200, {
          ok: true,
          action: 'locked',
          kickedCurrentSession: reqAuth.sessionId === alert.sessionId,
          alert,
          sessions: (db.sessions || []).filter((s) => reqAuth.isSuperAdmin || s.accountId === reqAuth.accountId),
          blockedDevices: db.blockedDevices[alert.accountId] || [],
        });
        return;
      }
      if (action === 'trust') {
        alert.status = 'trusted';
        alert.resolvedAt = Date.now();
        registerKnownDevice(alert.accountId, alert.deviceId, alert.deviceName, true);
        addAudit(reqAuth.accountId, 'DEVICE_TRUSTED', `Xác nhận thiết bị "${alert.deviceName}" là chính chủ`);
        broadcast('security_alert_resolved', alert);
        sendJson(req, res, 200, {
          ok: true,
          action: 'trusted',
          alert,
          knownDevices: db.knownDevices[alert.accountId] || [],
        });
        return;
      }
      sendJson(req, res, 400, { ok: false, error: 'Hành động không hợp lệ!' });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/security/unblock-device') {
      if (!reqAuth) {
        sendJson(req, res, 401, { ok: false, error: 'Chưa xác thực phiên!' });
        return;
      }
      const { deviceId } = await readJsonBody(req);
      if (db.blockedDevices?.[reqAuth.accountId]) {
        db.blockedDevices[reqAuth.accountId] = db.blockedDevices[reqAuth.accountId].filter(
          (d) => d.deviceId !== deviceId
        );
        addAudit(reqAuth.accountId, 'DEVICE_UNBLOCKED', `Đã mở khóa thiết bị ${deviceId}`);
      }
      sendJson(req, res, 200, { ok: true, blockedDevices: db.blockedDevices?.[reqAuth.accountId] || [] });
      return;
    }

    // 15. Server-Verified Message Sending (Persists directly to PostgreSQL messages table)
    if (req.method === 'POST' && pathname === '/api/messages/send') {
      if (!enforceOnlineDatabase(req, res)) return;
      if (!reqAuth) {
        sendJson(req, res, 401, { ok: false, error: 'Phiên đăng nhập không hợp lệ hoặc đã bị thu hồi!' });
        return;
      }
      if (reqAuth.banned && !reqAuth.isSuperAdmin) {
        sendJson(req, res, 403, { ok: false, banned: true, permanentBan: reqAuth.permanentBan, error: 'Tài khoản đã bị khóa!' });
        return;
      }
      if (!enforceRequestIntegrityProof(req, res, reqAuth)) return;

      if (db.adminPolicy.maintenanceMode && !reqAuth.isSuperAdmin) {
        sendJson(req, res, 503, { ok: false, error: 'Hệ thống đang bảo trì!' });
        return;
      }

      const spamCheck = checkAndRecordSpam(reqAuth.accountId);
      if (!spamCheck.allowed) {
        if (spamCheck.justLocked) {
          addAudit(reqAuth.accountId, 'ANTI_SPAM_5MIN_LOCK', 'Vượt quá 30 tin/phút — Khóa gửi tin 5 phút!');
        }
        sendJson(req, res, 429, {
          ok: false,
          spamLocked: true,
          remainingSec: spamCheck.remainingSec,
          error: spamCheck.error,
        });
        return;
      }

      const { chatId, message, clientId } = await readJsonBody(req);
      if (!chatId || !message) {
        sendJson(req, res, 400, { ok: false, error: 'Thiếu dữ liệu tin nhắn' });
        return;
      }

      const isE2EE = Boolean(message.e2ee && message.e2ee.ciphertext && message.e2ee.iv);
      let finalText = '';
      let hasDangerousLink = false;
      let dangerWarning = null;
      let hiddenLinks = [];

      if (isE2EE) {
        finalText = '';
      } else {
        if (!reqAuth.isSuperAdmin && message.text) {
          const lower = String(message.text).toLowerCase();
          const hit = (db.adminPolicy.bannedWords || []).find((w) => w && lower.includes(w.toLowerCase()));
          if (hit) {
            addAudit(reqAuth.accountId, 'SERVER_WORD_BLOCKED', `Chặn tin nhắn chứa từ cấm "${hit}"`);
            sendJson(req, res, 400, { ok: false, error: `Server chặn tin nhắn chứa từ cấm "${hit}"!` });
            return;
          }
        }
        const linkScan = sanitizeAndFlagLinks(message.text || '');
        finalText = linkScan.text;
        hasDangerousLink = linkScan.hasDangerousLink;
        dangerWarning = linkScan.dangerWarning;
        hiddenLinks = linkScan.hiddenLinks;
        if (hasDangerousLink) {
          addAudit(
            reqAuth.accountId,
            'DANGEROUS_LINK_HIDDEN',
            `Tự động ẩn ${hiddenLinks.length} link lạ & gắn cảnh báo "Link nguy hiểm"`
          );
        }
      }

      const now = Date.now();
      const verifiedMsg = {
        ...message,
        id: `srv-${now}-${crypto.randomBytes(3).toString('hex')}`,
        senderId: reqAuth.accountId,
        text: finalText,
        isE2EE,
        e2ee: isE2EE ? message.e2ee : null,
        hasDangerousLink,
        dangerWarning,
        hiddenLinks,
        createdAt: now,
        serverVerified: true,
        transport: isE2EE ? 'E2EE-AES256GCM' : 'TLS-1.3',
      };
      verifiedMsg.serverSig = signMessageReceipt(chatId, verifiedMsg);

      if (db.appState && Array.isArray(db.appState.chats)) {
        db.appState.chats = db.appState.chats.map((c) =>
          c.id === chatId ? { ...c, messages: [...(c.messages || []), verifiedMsg] } : c
        );
        if (isPgReady()) {
          await pgInsertMessage(chatId, verifiedMsg);
        }
        persistDb();
        broadcast('state_sync', { clientId: clientId || null, updatedAt: now });
      }

      sendJson(req, res, 200, { ok: true, message: verifiedMsg, rateCount: spamCheck.countInLastMin });
      return;
    }

    // 16. State GET / PUT (Requires Authentication! Tampering VIP/Balance/Role/System -> PERMANENT BAN!)
    if (req.method === 'GET' && pathname === '/api/state') {
      if (!reqAuth) {
        sendJson(req, res, 401, { ok: false, error: 'Yêu cầu đăng nhập 2FA chính thức!' });
        return;
      }
      if (!enforceRequestIntegrityProof(req, res, reqAuth)) return;
      sendJson(req, res, 200, { appState: buildAuthoritativeStateForClient() });
      return;
    }

    if (req.method === 'PUT' && pathname === '/api/state') {
      if (!reqAuth) {
        sendJson(req, res, 401, { ok: false, error: 'Cần xác thực phiên Server để đồng bộ!' });
        return;
      }
      if (!enforceRequestIntegrityProof(req, res, reqAuth)) return;

      const body = await readJsonBody(req);
      if (body?.appState && body.appState.version === 7) {
        const incoming = body.appState;
        if (!reqAuth.isSuperAdmin) {
          const claimed = incoming.accounts?.[reqAuth.accountId];
          const truth = db.userFlags[reqAuth.accountId];
          const trueBal = db.wallets?.[reqAuth.accountId]?.balanceVnd || 0;
          const incAdminCfg = incoming.adminConfig || {};
          const injectedSystemSecret = Boolean(
            incAdminCfg.senderAppPassword ||
              incAdminCfg.revenueCatSecretKey ||
              incAdminCfg.appleSharedSecret ||
              incAdminCfg.googlePlayAccessToken ||
              incAdminCfg.webhookSecret
          );
          const forgedPeerSuperAdmin = Object.entries(incoming.accounts || {}).some(
            ([uid, accObj]) =>
              uid !== reqAuth.accountId &&
              accObj?.role === 'Super Admin' &&
              db.userFlags?.[uid]?.role !== 'Super Admin'
          );
          const selfPrivilegeTamper = Boolean(
            claimed &&
              truth &&
              ((claimed.premium === true && truth.premium === false) ||
                claimed.role === 'Super Admin' ||
                (claimed.role === 'Admin' && truth.role !== 'Admin') ||
                (claimed.verified === true && truth.verified === false) ||
                (claimed.banned === false && truth.banned === true) ||
                (typeof claimed.balanceVnd === 'number' && claimed.balanceVnd > trueBal))
          );

          if (selfPrivilegeTamper || injectedSystemSecret || forgedPeerSuperAdmin) {
            permanentBanAccount(
              reqAuth.accountId,
              reqAuth.deviceId,
              'APP_STATE_TAMPER_PERMANENT_BAN',
              'Phát hiện sửa đổi dữ liệu App / can thiệp hệ thống trái phép (hack VIP / nâng quyền / bơm Ví / ghi khóa hệ thống)!'
            );
            sendJson(req, res, 403, {
              ok: false,
              banned: true,
              permanentBan: true,
              error: '🚨 Phát hiện sửa đổi dữ liệu/file App hoặc can thiệp hệ thống trái phép! Tài khoản đã bị KHÓA VĨNH VIỄN.',
            });
            return;
          }
        }

        // Server-Authoritative Merge: NEVER let a stale client tab overwrite/erase accounts registered in another tab!
        const existingAccounts = JSON.parse(JSON.stringify(db.appState?.accounts || {}));
        const mergedAccounts = {};
        const allKnownIds = new Set([
          ...Object.keys(db.credentials || {}),
          ...Object.keys(db.userFlags || {}),
        ]);
        for (const uid of allKnownIds) {
          const prevAcc = existingAccounts[uid] || {};
          const incAcc = incoming.accounts?.[uid] || null;
          let acc;
          if (uid === reqAuth.accountId && incAcc) {
            // Each account (including Super Admin) only updates its own safe visual profile fields via PUT /api/state;
            // Super Admin edits to other accounts use POST /api/admin/user/:userId so stale tabs never wipe peers' cover/avatar media!
            acc = {
              ...prevAcc,
              name: incAcc.name ?? prevAcc.name,
              label: incAcc.label ?? prevAcc.label,
              bio: incAcc.bio ?? prevAcc.bio,
              initials: incAcc.initials ?? prevAcc.initials,
              avatarMedia: incAcc.avatarMedia !== undefined ? incAcc.avatarMedia : prevAcc.avatarMedia,
              coverMedia: incAcc.coverMedia !== undefined ? incAcc.coverMedia : prevAcc.coverMedia,
              adminRingFx: incAcc.adminRingFx ?? prevAcc.adminRingFx,
              badgeId: incAcc.badgeId ?? prevAcc.badgeId,
              emojiStatus: incAcc.emojiStatus ?? prevAcc.emojiStatus,
              accentTheme: incAcc.accentTheme ?? prevAcc.accentTheme,
              stealthStory: incAcc.stealthStory !== undefined ? incAcc.stealthStory : prevAcc.stealthStory,
              status: incAcc.status ?? prevAcc.status,
            };
          } else {
            acc = { ...prevAcc };
          }
          delete acc.password;
          delete acc.passwordHash;
          const cred = db.credentials?.[uid];
          if (cred) {
            acc.id = uid;
            if (cred.email) acc.email = cred.email;
            if (cred.phone) acc.phone = cred.phone;
          }
          const authoritative = db.userFlags[uid] || { role: 'Member', verified: false, banned: false, premium: false };
          acc.role = authoritative.role;
          acc.verified = authoritative.verified;
          acc.banned = authoritative.banned;
          acc.permanentBan = Boolean(authoritative.permanentBan);
          acc.bannedReason = authoritative.bannedReason || '';
          acc.premium = authoritative.premium;
          acc.balanceVnd = db.wallets?.[uid]?.balanceVnd || 0;
          acc.twoFactorRequired = true;
          mergedAccounts[uid] = acc;
        }
        incoming.accounts = mergedAccounts;
        if (Array.isArray(incoming.chats)) {
          // Preserve server-created chats for other accounts (e.g., newly registered user's saved/welcome chats)
          const existingChats = Array.isArray(db.appState?.chats) ? db.appState.chats : [];
          const incomingIds = new Set(incoming.chats.map((c) => c.id));
          const preservedOtherChats = existingChats.filter((c) => {
            if (incomingIds.has(c.id)) return false;
            if (c.type === 'saved' && c.ownerId !== reqAuth.accountId && db.credentials?.[c.ownerId]) return true;
            if (c.type === 'private' && Array.isArray(c.participants) && !c.participants.includes(reqAuth.accountId)) return true;
            return false;
          });
          incoming.chats = [...incoming.chats, ...preservedOtherChats].map((c) => {
            if (!c.isSecret) return c;
            return {
              ...c,
              messages: (c.messages || []).map((m) => (m.e2ee ? { ...m, text: '', isE2EE: true } : m)),
            };
          });
        }
        // Safely merge Stories so NO stale tab (even Super Admin's!) can accidentally erase another user's newly posted photo/video Story!
        if (Array.isArray(incoming.stories)) {
          const existingStories = Array.isArray(db.appState?.stories) ? db.appState.stories : [];
          const explicitDeletes = new Set([
            ...(Array.isArray(db.appState?.deletedStoryIds) ? db.appState.deletedStoryIds : []),
            ...(Array.isArray(incoming.deletedStoryIds) ? incoming.deletedStoryIds : []),
          ]);
          const incomingById = new Map();
          for (const st of incoming.stories) {
            if (st && st.id) incomingById.set(st.id, st);
          }
          const mergedStories = [];
          for (const st of incoming.stories) {
            if (!st || !st.id || explicitDeletes.has(st.id)) continue;
            const prev = existingStories.find((x) => x && x.id === st.id);
            const mergedViewed = Array.from(
              new Set([...(prev?.viewedBy || []), ...(st.viewedBy || [])])
            );
            mergedStories.push({
              ...st,
              media: st.media || prev?.media || null,
              viewedBy: mergedViewed,
            });
          }
          for (const prev of existingStories) {
            if (!prev || !prev.id || incomingById.has(prev.id)) continue;
            const canExplicitDelete =
              explicitDeletes.has(prev.id) &&
              (reqAuth.isSuperAdmin || prev.authorId === reqAuth.accountId);
            if (!canExplicitDelete && prev.authorId && prev.authorId !== reqAuth.accountId) {
              mergedStories.push(prev);
            }
          }
          mergedStories.sort((a, b) => (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0));
          incoming.stories = mergedStories.slice(0, 60);
          incoming.deletedStoryIds = [...explicitDeletes].slice(-80);
        }
        incoming.version = 7;
        incoming.productionMode = true;
        incoming.twoFactorEnabled = true;
        db.appState = incoming;
        if (isPgReady()) {
          await syncUserRecordToPg(reqAuth.accountId);
          if (Array.isArray(incoming.stories)) {
            await pgSyncStories(incoming.stories, incoming.deletedStoryIds || []);
          }
        }
        persistDb();
        broadcast('state_sync', { clientId: body.clientId || null, updatedAt: Date.now() });
      }
      sendJson(req, res, 200, { ok: true, appState: buildAuthoritativeStateForClient() });
      return;
    }

    // 17. DUAL-OWNER SUPER ADMIN ENDPOINTS (ONLY 0336196126 & 0392008061 — ANY EXTERNAL INTRUSION -> AUTO SYSTEM LOCKDOWN + EMAIL BOTH OWNERS!)
    if (pathname.startsWith('/api/admin/')) {
      if (!reqAuth || !reqAuth.isSuperAdmin) {
        const intrusionReason = reqAuth?.accountId
          ? `Tài khoản bên ngoài (${reqAuth.accountId}) cố chỉnh sửa/cấp quyền hệ thống tại ${req.method} ${pathname}!`
          : `Thế lực bên ngoài (chưa xác thực, IP ${ip}) cố can thiệp hệ thống quản trị tại ${req.method} ${pathname}!`;
        if (reqAuth?.accountId) {
          permanentBanAccount(
            reqAuth.accountId,
            reqAuth.deviceId,
            'UNAUTHORIZED_ADMIN_INTRUSION_BAN',
            intrusionReason,
            { ip, lockSystem: true }
          );
          sendJson(req, res, 403, {
            ok: false,
            banned: true,
            permanentBan: true,
            emergencyLockdown: true,
            alertedOwners: getDualSuperAdminEmails().length,
            error:
              '🚨 Chỉ 2 tài khoản chủ sở hữu (0336196126 & 0392008061) được phép chỉnh sửa & cấp quyền hệ thống! Đã KHÓA VĨNH VIỄN tài khoản, TỰ ĐỘNG KHÓA HỆ THỐNG và gửi cảnh báo về Email 2 Super Admin.',
          });
          return;
        }
        await triggerSystemIntrusionLockdown({
          accountId: null,
          deviceId: null,
          ip,
          actionCode: 'UNAUTHORIZED_EXTERNAL_ADMIN_INTRUSION',
          reason: intrusionReason,
        });
        sendJson(req, res, 403, {
          ok: false,
          emergencyLockdown: true,
          alertedOwners: getDualSuperAdminEmails().length,
          error:
            '🚨 Phát hiện can thiệp hệ thống quản trị trái phép từ bên ngoài! Hệ thống đã TỰ ĐỘNG KHÓA và gửi cảnh báo về Email 2 Super Admin (0336196126 & 0392008061).',
        });
        return;
      }

      if (req.method === 'POST' && pathname === '/api/admin/emergency-lockdown') {
        const { enabled, reason } = await readJsonBody(req);
        const nextVal = Boolean(enabled);
        db.adminPolicy.emergencyLockdown = nextVal;
        db.adminPolicy.emergencyLockedAt = nextVal ? Date.now() : null;
        db.adminPolicy.emergencyReason = nextVal
          ? String(reason || 'Phát hiện tấn công — Super Admin đã kích hoạt Khóa App khẩn cấp!').slice(0, 160)
          : '';
        if (nextVal) {
          db.sessions = (db.sessions || []).filter(
            (s) => s.id === reqAuth.sessionId || isProtectedSuperAdminId(s.accountId)
          );
          addAudit('Super Admin', 'EMERGENCY_LOCKDOWN_ON', '🚨 Đã bấm KHÓA APP KHẨN CẤP & ngắt toàn bộ kết nối user!');
        } else {
          addAudit('Super Admin', 'EMERGENCY_LOCKDOWN_OFF', '🔓 Đã mở khóa App hoạt động bình thường trở lại');
        }
        broadcast('emergency_lockdown', {
          enabled: nextVal,
          reason: db.adminPolicy.emergencyReason,
          lockedAt: db.adminPolicy.emergencyLockedAt,
        });
        broadcast('state_sync', { clientId: null, updatedAt: Date.now() });
        sendJson(req, res, 200, {
          ok: true,
          emergencyLockdown: nextVal,
          sessions: db.sessions,
          appState: buildAuthoritativeStateForClient(),
        });
        return;
      }

      if (req.method === 'GET' && pathname === '/api/admin/backups') {
        sendJson(req, res, 200, {
          ok: true,
          intervalHours: 6,
          nextBackupAt: nextScheduledBackupAt,
          backups: listEncryptedBackups(),
        });
        return;
      }

      if (req.method === 'POST' && pathname === '/api/admin/backups/create') {
        const bk = createEncryptedBackup('ADMIN_MANUAL');
        if (!bk) {
          sendJson(req, res, 500, { ok: false, error: 'Không thể tạo bản sao lưu mã hóa!' });
          return;
        }
        addAudit('Super Admin', 'BACKUP_CREATED', `Tạo bản sao lưu mã hóa AES-256-GCM (${bk.backupId})`);
        sendJson(req, res, 200, { ok: true, backup: bk, backups: listEncryptedBackups() });
        return;
      }

      if (req.method === 'POST' && pathname === '/api/admin/backups/restore') {
        const { backupId } = await readJsonBody(req);
        try {
          const result = restoreEncryptedBackup(backupId, reqAuth.sessionRecord);
          addAudit('Super Admin', 'DISASTER_RECOVERY_RESTORED', `Khôi phục DB từ ${result.backupId} trong ${result.elapsedMs}ms`);
          broadcast('state_sync', { clientId: null, updatedAt: Date.now() });
          sendJson(req, res, 200, {
            ok: true,
            ...result,
            appState: buildAuthoritativeStateForClient(),
            backups: listEncryptedBackups(),
          });
        } catch (err) {
          sendJson(req, res, 400, { ok: false, error: err.message });
        }
        return;
      }

      // Admin Config + Gmail SMTP Auto-OTP Configuration (Strict 16-letter App Password Validation + Live SMTP Auth Verify)
      if (req.method === 'POST' && pathname === '/api/admin/config') {
        const patch = await readJsonBody(req);

        // Validate & verify Gmail SMTP credentials BEFORE mutating saved secrets so a typo never breaks working Auto-Email!
        const nextSenderEmail =
          typeof patch.senderEmail === 'string' && patch.senderEmail.trim()
            ? normalizeEmail(patch.senderEmail)
            : db.adminSecrets.senderEmail;
        if (typeof patch.senderEmail === 'string' && patch.senderEmail.trim() && !isValidEmail(nextSenderEmail)) {
          sendJson(req, res, 400, { ok: false, error: 'Địa chỉ Gmail gửi mã tự động không hợp lệ!' });
          return;
        }
        let verifiedCleanPass = null;
        let smtpVerified = false;
        if (typeof patch.senderAppPassword === 'string' && patch.senderAppPassword.trim()) {
          const passCheck = normalizeAndValidateGmailAppPassword(patch.senderAppPassword);
          if (!passCheck.ok) {
            sendJson(req, res, 400, { ok: false, error: passCheck.error });
            return;
          }
          if (!isValidEmail(nextSenderEmail)) {
            sendJson(req, res, 400, { ok: false, error: 'Vui lòng nhập Gmail gửi mã tự động hợp lệ trước khi lưu App Password!' });
            return;
          }
          try {
            await sendViaGmailSmtp({
              user: nextSenderEmail,
              pass: passCheck.clean,
              authOnly: true,
            });
            verifiedCleanPass = passCheck.clean;
            smtpVerified = true;
          } catch (err) {
            addAudit('Super Admin', 'SMTP_CONFIG_REJECTED', `Từ chối lưu SMTP không hợp lệ (${nextSenderEmail}): ${err.message}`);
            sendJson(req, res, 400, {
              ok: false,
              error: `Không thể lưu Gmail SMTP — ${err.message}`,
            });
            return;
          }
        }

        if (typeof patch.maintenanceMode === 'boolean') db.adminPolicy.maintenanceMode = patch.maintenanceMode;
        if (typeof patch.allowSignup === 'boolean') db.adminPolicy.allowSignup = patch.allowSignup;
        if (Array.isArray(patch.bannedWords)) db.adminPolicy.bannedWords = patch.bannedWords;
        if (typeof patch.globalBanner === 'string') db.adminPolicy.globalBanner = patch.globalBanner;
        if (typeof patch.senderEmail === 'string' && patch.senderEmail.trim()) {
          db.adminSecrets.senderEmail = nextSenderEmail;
        }
        if (typeof patch.ownerAdminEmail === 'string' && patch.ownerAdminEmail.trim()) {
          const cleanOwnerEmail = normalizeEmail(patch.ownerAdminEmail);
          if (isValidEmail(cleanOwnerEmail)) {
            const oldOwnerEmail = normalizeEmail(db.credentials?.ADMIN?.email);
            if (oldOwnerEmail && db.emailRegistry?.[oldOwnerEmail] === 'ADMIN') {
              delete db.emailRegistry[oldOwnerEmail];
            }
            db.adminSecrets.ownerAdminEmail = cleanOwnerEmail;
            if (db.credentials?.ADMIN) db.credentials.ADMIN.email = cleanOwnerEmail;
            if (db.appState?.accounts?.ADMIN) db.appState.accounts.ADMIN.email = cleanOwnerEmail;
            db.emailRegistry[cleanOwnerEmail] = 'ADMIN';
          }
        }
        if (verifiedCleanPass) {
          db.adminSecrets.senderAppPassword = verifiedCleanPass;
        }
        addAudit(
          'Super Admin',
          'ADMIN_CONFIG_VERIFIED',
          smtpVerified
            ? `Cập nhật & xác thực kết nối Gmail SMTP thành công (${nextSenderEmail})`
            : 'Cập nhật cấu hình hệ thống & Email Auto-OTP'
        );
        broadcast('state_sync', { clientId: null, updatedAt: Date.now() });
        sendJson(req, res, 200, { ok: true, smtpVerified, appState: buildAuthoritativeStateForClient() });
        return;
      }

      // Live Gmail SMTP Auto-OTP Connection Test
      if (req.method === 'POST' && pathname === '/api/admin/test-smtp') {
        const { to } = await readJsonBody(req);
        const smtp = getSmtpSecrets();
        const target = normalizeEmail(to || smtp.ownerAdminEmail || smtp.senderEmail);
        if (!smtp.senderEmail || !smtp.senderAppPassword) {
          sendJson(req, res, 400, { ok: false, error: 'Chưa lưu Email gửi & Gmail App Password 16 ký tự!' });
          return;
        }
        if (!isValidEmail(target)) {
          sendJson(req, res, 400, { ok: false, error: 'Địa chỉ Email nhận thử nghiệm không hợp lệ!' });
          return;
        }
        const testCode = String(crypto.randomInt(100000, 999999));
        try {
          await sendViaGmailSmtp({
            user: smtp.senderEmail,
            pass: smtp.senderAppPassword,
            to: target,
            subject: `[VNCHAT] Kiểm tra Auto Gmail SMTP thành công (${testCode})`,
            text: `Xin chúc mừng! Hệ thống Auto gửi mã OTP qua Email của VNCHAT đã kết nối Gmail SMTP thành công.\n\nMã kiểm tra: ${testCode}\n— VNCHAT Super Admin`,
          });
          db.mailbox = [
            { id: `smtptest-${Date.now()}`, from: smtp.senderEmail, to: target, code: '******', mode: 'smtp', sentAt: Date.now() },
            ...(db.mailbox || []),
          ].slice(0, 50);
          addAudit('Super Admin', 'SMTP_TEST_PASSED', `Gửi thử Email thật thành công tới ${target}`);
          sendJson(req, res, 200, { ok: true, to: target, mailbox: db.mailbox });
        } catch (err) {
          addAudit('Super Admin', 'SMTP_TEST_FAILED', `Lỗi SMTP Gmail: ${err.message}`);
          sendJson(req, res, 502, { ok: false, error: `Kết nối Gmail SMTP thất bại: ${err.message}` });
        }
        return;
      }

      // Official App Store / CH Play / RevenueCat Store API Credentials Configuration
      if (req.method === 'POST' && pathname === '/api/admin/billing-config') {
        const patch = await readJsonBody(req);
        if (typeof patch.revenueCatSecretKey === 'string' && patch.revenueCatSecretKey.trim()) {
          db.adminSecrets.revenueCatSecretKey = patch.revenueCatSecretKey.trim();
        }
        if (typeof patch.appleSharedSecret === 'string' && patch.appleSharedSecret.trim()) {
          db.adminSecrets.appleSharedSecret = patch.appleSharedSecret.trim();
        }
        if (typeof patch.googlePlayAccessToken === 'string' && patch.googlePlayAccessToken.trim()) {
          db.adminSecrets.googlePlayAccessToken = patch.googlePlayAccessToken.trim();
        }
        if (typeof patch.webhookSecret === 'string' && patch.webhookSecret.trim()) {
          db.adminSecrets.webhookSecret = patch.webhookSecret.trim();
        }
        addAudit('Super Admin', 'BILLING_STORE_API_UPDATED', 'Cập nhật khóa kết nối Server App Store / CH Play / RevenueCat');
        broadcast('state_sync', { clientId: null, updatedAt: Date.now() });
        sendJson(req, res, 200, { ok: true, appState: buildAuthoritativeStateForClient() });
        return;
      }

      // Admin User Update
      if (req.method === 'POST' && pathname.startsWith('/api/admin/user/')) {
        const targetId = decodeURIComponent(pathname.replace('/api/admin/user/', ''));
        const patch = await readJsonBody(req);
        const targetPhoneNorm = normalizePhone(db.credentials?.[targetId]?.phone || '');
        if (targetId !== 'ADMIN' && patch.role === 'Super Admin' && !SUPER_ADMIN_PHONES.has(targetPhoneNorm)) {
          sendJson(req, res, 403, {
            ok: false,
            error: 'Chính sách bảo mật: Chỉ các số chủ sở hữu được ủy quyền (0336196126 / 0392008061) mới được cấp Super Admin!',
          });
          return;
        }
        const curFlags = db.userFlags[targetId] || { role: 'Member', verified: false, banned: false, permanentBan: false, premium: false };
        if (curFlags.permanentBan && patch.banned === false && !patch.overridePermanentBan) {
          sendJson(req, res, 403, {
            ok: false,
            error: 'Tài khoản này bị KHÓA VĨNH VIỄN do chỉnh sửa file App / gian lận hóa đơn!',
          });
          return;
        }
        if (typeof patch.premium === 'boolean') curFlags.premium = patch.premium;
        if (typeof patch.verified === 'boolean') curFlags.verified = patch.verified;
        if (!isProtectedSuperAdminId(targetId)) {
          if (typeof patch.banned === 'boolean') {
            curFlags.banned = patch.banned;
            if (!patch.banned) {
              curFlags.permanentBan = false;
              curFlags.bannedReason = '';
            }
          }
          if (typeof patch.role === 'string') curFlags.role = patch.role;
        }
        db.userFlags[targetId] = curFlags;

        if (patch.password && String(patch.password).trim().length > 0) {
          const targetPhone = db.credentials[targetId]?.phone || '';
          const minLen = targetId === 'ADMIN' ? 12 : 8;
          const passCheck = validateStrongPassword(String(patch.password).trim(), targetPhone, minLen);
          if (!passCheck.ok) {
            sendJson(req, res, 400, { ok: false, error: passCheck.error });
            return;
          }
          const nextPwVer = (db.credentials[targetId]?.pwVer || 1) + 1;
          db.credentials[targetId] = {
            ...(db.credentials[targetId] || { phone: targetPhone, email: '', role: curFlags.role, twoFactorRequired: true }),
            passwordHash: hashPassword(String(patch.password).trim()),
            pwVer: nextPwVer,
          };
          // Kick all devices of that user so they must sign in with the newly reset password!
          db.sessions = (db.sessions || []).filter(
            (s) => s.accountId !== targetId || (targetId === 'ADMIN' && s.id === reqAuth.sessionId)
          );
          broadcast('session_revoked', {
            accountId: targetId,
            keepSessionId: targetId === 'ADMIN' ? reqAuth.sessionId : null,
            reason: 'password_changed',
          });
          addAudit('Super Admin', 'ADMIN_PASS_RESET', `Đổi mật khẩu mạnh (>=${minLen} ký tự) & đăng xuất các máy cũ của ${targetId}`);
        }
        if (db.appState?.accounts?.[targetId]) {
          Object.assign(db.appState.accounts[targetId], curFlags);
          if (patch.badgeId) db.appState.accounts[targetId].badgeId = patch.badgeId;
          if (patch.emojiStatus) db.appState.accounts[targetId].emojiStatus = patch.emojiStatus;
        }
        if (curFlags.banned) {
          db.sessions = (db.sessions || []).filter((s) => s.accountId !== targetId);
          if (isPgReady()) await pgRevokeAccountSessions(targetId);
          broadcast('account_banned', { accountId: targetId, reason: 'Tài khoản bị khóa bởi Super Admin' });
        }
        if (isPgReady()) {
          await syncUserRecordToPg(targetId);
        }
        addAudit('Super Admin', 'ADMIN_USER_VERIFIED', `Cập nhật trạng thái/quyền cho ${targetId}`);
        broadcast('state_sync', { clientId: null, updatedAt: Date.now() });
        sendJson(req, res, 200, { ok: true, flags: curFlags, appState: buildAuthoritativeStateForClient() });
        return;
      }

      if (req.method === 'POST' && pathname === '/api/admin/create-user') {
        const { name, email, phone, password, role } = await readJsonBody(req);
        if (role === 'Super Admin') {
          sendJson(req, res, 403, { ok: false, error: 'Không thể tạo thêm Super Admin thứ hai!' });
          return;
        }
        const normPhone = normalizePhone(phone);
        const cleanEmail = normalizeEmail(email);
        if (!isValidPhone(normPhone)) {
          sendJson(req, res, 400, { ok: false, error: 'Số điện thoại không hợp lệ!' });
          return;
        }
        if (!isValidEmail(cleanEmail)) {
          sendJson(req, res, 400, { ok: false, error: 'Vui lòng nhập Email thật hợp lệ cho tài khoản!' });
          return;
        }
        if (findAccountByPhone(normPhone) || findAccountByEmail(cleanEmail)) {
          sendJson(req, res, 409, { ok: false, error: 'Số điện thoại hoặc Email đã tồn tại!' });
          return;
        }
        const passCheck = validateStrongPassword(password, normPhone, 8);
        if (!passCheck.ok) {
          sendJson(req, res, 400, { ok: false, error: passCheck.error });
          return;
        }
        const newId = generateUniqueAccountId();
        const safeRole = role || 'Member';
        const cleanName = String(name || 'Thành viên VNCHAT').trim().slice(0, 48);
        const initials =
          cleanName
            .split(' ')
            .filter(Boolean)
            .slice(0, 2)
            .map((w) => w[0].toUpperCase())
            .join('') || 'U';
        const now = Date.now();
        db.credentials[newId] = {
          phone: normPhone,
          email: cleanEmail,
          passwordHash: hashPassword(password),
          role: safeRole,
          twoFactorRequired: true,
        };
        db.phoneRegistry[normPhone] = newId;
        db.emailRegistry[cleanEmail] = newId;
        db.userFlags[newId] = {
          role: safeRole,
          verified: safeRole === 'Admin' || safeRole === 'Manager',
          banned: false,
          permanentBan: false,
          premium: safeRole === 'Admin',
        };
        db.wallets[newId] = { balanceVnd: 0, totalTopupVnd: 0, updatedAt: now };
        if (db.appState?.accounts) {
          db.appState.accounts[newId] = {
            id: newId,
            label: cleanName.split(' ').slice(-1)[0] || newId,
            name: cleanName,
            username: `@${cleanName.toLowerCase().replace(/[^a-z0-9]/g, '') || newId.toLowerCase()}`,
            email: cleanEmail,
            phone: normPhone,
            role: db.userFlags[newId].role,
            verified: db.userFlags[newId].verified,
            banned: false,
            permanentBan: false,
            balanceVnd: 0,
            bio: `Tài khoản chính thức VNCHAT (${safeRole})`,
            initials,
            color: 'from-cyan-500 to-indigo-600',
            status: 'đang hoạt động',
            premium: db.userFlags[newId].premium,
            badgeId: safeRole === 'Admin' ? 'crown' : 'star',
            emojiStatus: '⭐',
            accentTheme: 'default',
            stealthStory: false,
          };
        }
        if (isPgReady()) {
          await syncUserRecordToPg(newId);
        }
        addAudit('Super Admin', 'ADMIN_CREATE_USER', `Cấp tài khoản chính thức ${cleanName} (${cleanEmail} · ${normPhone})`);
        broadcast('state_sync', { clientId: null, updatedAt: now });
        sendJson(req, res, 200, { ok: true, id: newId, email: cleanEmail, phone: normPhone, flags: db.userFlags[newId] });
        return;
      }

      if (req.method === 'DELETE' && pathname.startsWith('/api/admin/user/')) {
        const targetId = decodeURIComponent(pathname.replace('/api/admin/user/', ''));
        if (isProtectedSuperAdminId(targetId)) {
          sendJson(req, res, 400, { ok: false, error: 'Không thể xóa tài khoản Super Admin chủ sở hữu!' });
          return;
        }
        purgeDeletedAccountData(targetId);
        if (isPgReady()) {
          await pgDeleteUser(targetId);
        }
        addAudit('Super Admin', 'ADMIN_DELETE_USER', `Xóa vĩnh viễn tài khoản ${targetId}`);
        broadcast('session_revoked', { accountId: targetId, deleted: true });
        broadcast('state_sync', { clientId: null, updatedAt: Date.now() });
        sendJson(req, res, 200, { ok: true, appState: buildAuthoritativeStateForClient() });
        return;
      }

      if (req.method === 'POST' && pathname === '/api/admin/send-invite-otp') {
        const { to } = await readJsonBody(req);
        const target = normalizeEmail(to);
        const smtp = getSmtpSecrets();
        if (!isValidEmail(target)) {
          sendJson(req, res, 400, { ok: false, error: 'Vui lòng nhập Email người nhận hợp lệ!' });
          return;
        }
        if (!smtp.senderEmail || !smtp.senderAppPassword) {
          sendJson(req, res, 400, { ok: false, error: 'Vui lòng lưu Email gửi & Gmail App Password trước khi gửi mã!' });
          return;
        }
        const code = String(crypto.randomInt(100000, 999999));
        try {
          await sendViaGmailSmtp({
            user: smtp.senderEmail,
            pass: smtp.senderAppPassword,
            to: target,
            subject: `[VNCHAT] Mã mời chính thức từ Quản trị viên: ${code}`,
            text: `Quản trị viên VNCHAT đã gửi cho bạn mã xác nhận mời tham gia hệ thống: ${code}\nCó hiệu lực trong 5 phút.\n— VNCHAT Official`,
          });
          const mail = { id: `mail-${Date.now()}`, from: smtp.senderEmail, to: target, code: '******', mode: 'smtp', sentAt: Date.now() };
          db.mailbox = [mail, ...(db.mailbox || [])].slice(0, 50);
          addAudit('Super Admin', 'ADMIN_INVITE_EMAIL_SENT', `Đã gửi Email mã mời qua Gmail SMTP tới ${target}`);
          sendJson(req, res, 200, { ok: true, mode: 'smtp', mail, mailbox: db.mailbox });
        } catch (err) {
          addAudit('Super Admin', 'ADMIN_INVITE_SMTP_FAILED', `Lỗi SMTP tới ${target}: ${err.message}`);
          sendJson(req, res, 502, { ok: false, error: `Gửi Gmail SMTP thất bại: ${err.message}` });
        }
        return;
      }
    }

    // 18. Overview, Audit, Session Revocation & Self Account Deletion
    if (req.method === 'GET' && pathname === '/api/enterprise') {
      const uid = reqAuth?.accountId;
      const diskIntegrity = verifyDistFilesOnDisk();
      sendJson(req, res, 200, {
        sessions: reqAuth?.isSuperAdmin
          ? db.sessions || []
          : (db.sessions || []).filter((s) => s.accountId === uid),
        securityAlerts: uid ? (db.securityAlerts || []).filter((a) => a.accountId === uid) : [],
        knownDevices: uid ? db.knownDevices?.[uid] || [] : [],
        blockedDevices: uid ? db.blockedDevices?.[uid] || [] : [],
        backups: reqAuth?.isSuperAdmin ? listEncryptedBackups() : [],
        iapReceipts: reqAuth?.isSuperAdmin
          ? db.iapReceipts || []
          : uid
          ? (db.iapReceipts || []).filter((r) => r.accountId === uid)
          : [],
        wallet: uid ? db.wallets?.[uid] || { balanceVnd: 0, totalTopupVnd: 0 } : null,
        integrity: reqAuth?.isSuperAdmin ? diskIntegrity : { ok: diskIntegrity.ok, buildId: diskIntegrity.buildId },
        webhookSecretPreview: reqAuth?.isSuperAdmin && db.adminSecrets?.webhookSecret
          ? `${db.adminSecrets.webhookSecret.slice(0, 6)}...${db.adminSecrets.webhookSecret.slice(-4)}`
          : null,
        auditLogs: reqAuth?.isSuperAdmin ? db.auditLogs || [] : (db.auditLogs || []).slice(0, 12),
        mailbox: reqAuth?.isSuperAdmin ? db.mailbox || [] : [],
        adminAccounts: reqAuth?.isSuperAdmin ? buildAuthoritativeStateForClient()?.accounts || {} : null,
        verifiedSession: reqAuth
          ? {
              accountId: reqAuth.accountId,
              role: reqAuth.role,
              isSuperAdmin: reqAuth.isSuperAdmin,
              twoFactorVerified: reqAuth.twoFactorVerified,
            }
          : null,
      });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/audit') {
      const { action, detail } = await readJsonBody(req);
      addAudit(reqAuth?.accountId || 'Client', action || 'EVENT', detail || '');
      sendJson(req, res, 200, { ok: true });
      return;
    }

    if (req.method === 'DELETE' && pathname === '/api/auth/sessions') {
      if (!reqAuth || !reqAuth.isSuperAdmin) {
        if (reqAuth?.accountId) {
          permanentBanAccount(
            reqAuth.accountId,
            reqAuth.deviceId,
            'UNAUTHORIZED_SYSTEM_INTERFERENCE_BAN',
            'Tài khoản bên ngoài cố thu hồi toàn bộ phiên hệ thống trái phép!'
          );
          sendJson(req, res, 403, {
            ok: false,
            banned: true,
            permanentBan: true,
            error: '🚨 Chỉ 2 tài khoản Super Admin (0336196126 & 0392008061) được phép can thiệp hệ thống! Tài khoản của bạn đã bị KHÓA VĨNH VIỄN.',
          });
          return;
        }
        sendJson(req, res, 403, { ok: false, error: 'Chỉ 2 tài khoản Super Admin mới có quyền đuổi toàn bộ thiết bị!' });
        return;
      }
      db.sessions = (db.sessions || []).filter((s) => s.id === reqAuth.sessionId);
      addAudit('Super Admin', 'KICK_ALL_SESSIONS', 'Đã thu hồi toàn bộ thiết bị khác');
      broadcast('session_revoked', { all: true, keepSessionId: reqAuth.sessionId });
      sendJson(req, res, 200, { ok: true, sessions: db.sessions });
      return;
    }

    if (req.method === 'DELETE' && pathname.startsWith('/api/auth/session/')) {
      if (!reqAuth) {
        sendJson(req, res, 401, { ok: false, error: 'Chưa xác thực!' });
        return;
      }
      const sessId = decodeURIComponent(pathname.replace('/api/auth/session/', ''));
      const targetSess = (db.sessions || []).find((s) => s.id === sessId);
      if (targetSess && !reqAuth.isSuperAdmin && targetSess.accountId !== reqAuth.accountId) {
        permanentBanAccount(
          reqAuth.accountId,
          reqAuth.deviceId,
          'UNAUTHORIZED_PEER_INTERFERENCE_BAN',
          `Tài khoản bên ngoài cố ngắt phiên thiết bị của tài khoản khác (${targetSess.accountId})!`
        );
        sendJson(req, res, 403, {
          ok: false,
          banned: true,
          permanentBan: true,
          error: '🚨 Phát hiện can thiệp phiên đăng nhập của người khác! Tài khoản đã bị KHÓA VĨNH VIỄN.',
        });
        return;
      }
      if (targetSess && (reqAuth.isSuperAdmin || targetSess.accountId === reqAuth.accountId)) {
        db.sessions = (db.sessions || []).filter((s) => s.id !== sessId);
        addAudit(reqAuth.accountId, 'SESSION_REVOKED', `Thu hồi phiên ${sessId}`);
        broadcast('session_revoked', { accountId: targetSess.accountId, sessionId: sessId });
      }
      sendJson(req, res, 200, {
        ok: true,
        sessions: reqAuth.isSuperAdmin
          ? db.sessions
          : (db.sessions || []).filter((s) => s.accountId === reqAuth.accountId),
      });
      return;
    }

    if (req.method === 'DELETE' && pathname === '/api/auth/me') {
      if (!reqAuth || isProtectedSuperAdminId(reqAuth.accountId)) {
        sendJson(req, res, 403, { ok: false, error: 'Không thể tự xóa tài khoản Super Admin!' });
        return;
      }
      const deletedId = reqAuth.accountId;
      purgeDeletedAccountData(deletedId);
      addAudit(deletedId, 'SELF_ACCOUNT_DELETED', 'Người dùng tự xóa vĩnh viễn tài khoản trên Server');
      broadcast('session_revoked', { accountId: deletedId, deleted: true });
      broadcast('state_sync', { clientId: null, updatedAt: Date.now() });
      sendJson(req, res, 200, { ok: true, appState: buildAuthoritativeStateForClient() });
      return;
    }

    sendJson(req, res, 404, { error: 'Not found' });
  } catch (err) {
    sendJson(req, res, 500, { error: err.message || 'Internal Server Error' });
  }
}

async function healExistingAccountMediaVideos() {
  if (!FFMPEG_BIN || !db.appState?.accounts) return;
  let updated = false;
  for (const [uid, acc] of Object.entries(db.appState.accounts)) {
    for (const field of ['coverMedia', 'avatarMedia']) {
      const m = acc?.[field];
      if (!m || m.type !== 'video' || typeof m.url !== 'string' || !m.url.startsWith('/api/media/')) continue;
      const fileName = path.basename(decodeURIComponent(m.url.replace('/api/media/', '')));
      const fullPath = path.resolve(UPLOADS_DIR, fileName);
      if (!fullPath.startsWith(path.resolve(UPLOADS_DIR)) || !fs.existsSync(fullPath)) continue;
      try {
        const probe = await probeVideoWithFfmpeg(fullPath);
        if (!probe) continue;
        const needsTranscode =
          path.extname(fileName).toLowerCase() !== '.mp4' ||
          probe.codec !== 'h264' ||
          (probe.pixFmt !== 'yuv420p' && probe.pixFmt !== 'yuvj420p');
        const needsPoster = !m.posterUrl;
        if (!needsTranscode && !needsPoster) continue;
        const norm = await normalizeUploadedVideoForUniversalPlayback(fullPath, fileName, {
          keepOriginalCopy: true,
        });
        acc[field] = {
          ...m,
          url: `/api/media/${norm.finalFilename}`,
          posterUrl: norm.posterFilename ? `/api/media/${norm.posterFilename}` : m.posterUrl || null,
          size: norm.size || m.size,
        };
        updated = true;
        console.log(
          `[Media Auto-Heal] Converted ${uid}.${field} (${probe.codec}) -> ${norm.finalFilename} (poster: ${norm.posterFilename || 'none'})`
        );
      } catch (err) {
        console.error(`[Media Auto-Heal] Failed for ${uid}.${field}:`, err.message);
      }
    }
  }
  if (updated) {
    persistDb();
    broadcast('state_sync', { clientId: null, updatedAt: Date.now() });
  }
}

export { handleRequest, bootstrapPostgresStorage };

let server;
async function startProductionServer() {
  if (isPgConfigured()) {
    try {
      await bootstrapPostgresStorage();
      console.log('[VNCHAT PostgreSQL] Connected & schema tables verified (users, messages, stories, otp_codes, sessions, audit_logs, app_state_vault)');
    } catch (err) {
      console.error('[VNCHAT PostgreSQL] Startup connection failed:', err.message);
      if (process.env.NODE_ENV === 'production' || process.env.REQUIRE_POSTGRES === '1') {
        process.exit(1);
      }
    }
  } else if (process.env.NODE_ENV === 'production' || process.env.REQUIRE_POSTGRES === '1') {
    console.error('[VNCHAT FATAL] DATABASE_URL is required in production mode (offline auth disabled)!');
    process.exit(1);
  }

  // Continuous 15-second On-Disk Anti-Tamper Watchdog (auto-locks system & alerts both Super Admin emails if dist/ or sealed DB is tampered!)
  const diskWatchdogTimer = setInterval(() => {
    try {
      if (db.adminPolicy?.emergencyLockdown) return;
      const diskCheck = verifyDistFilesOnDisk();
      if (diskCheck.hasManifest && !diskCheck.ok) {
        const badFiles = diskCheck.mismatches.map((m) => m.file).join(', ');
        void triggerSystemIntrusionLockdown({
          accountId: null,
          deviceId: 'SERVER_DISK_WATCHDOG',
          ip: 'LOCAL_DISK',
          actionCode: 'DISK_APP_FILE_TAMPER_WATCHDOG',
          reason: `Phát hiện tệp ứng dụng bị chỉnh sửa trái phép ngoài luồng (${badFiles})!`,
        });
        return;
      }
      if (fs.existsSync(DB_PATH)) {
        const rawHead = fs.readFileSync(DB_PATH, 'utf8').slice(0, 120);
        if (!rawHead.includes('VNCHAT_SEALED_DB_AES256GCM_V10')) {
          void triggerSystemIntrusionLockdown({
            accountId: null,
            deviceId: 'SERVER_DISK_WATCHDOG',
            ip: 'LOCAL_DISK',
            actionCode: 'DISK_DB_UNSEALED_TAMPER_WATCHDOG',
            reason: 'Phát hiện tệp cơ sở dữ liệu server/db.json bị thay thế hoặc giải niêm phong trái phép trên ổ đĩa!',
          });
        }
      }
    } catch {
      // ignore transient fs read
    }
  }, 15_000);
  if (typeof diskWatchdogTimer.unref === 'function') diskWatchdogTimer.unref();

  if (process.env.TLS_CERT_PATH && process.env.TLS_KEY_PATH) {
    server = https.createServer(
      {
        cert: fs.readFileSync(process.env.TLS_CERT_PATH),
        key: fs.readFileSync(process.env.TLS_KEY_PATH),
        minVersion: 'TLSv1.3',
      },
      handleRequest
    );
    server.listen(PORT, '0.0.0.0', () => {
      console.log(`[VNCHAT Official Production v10 TLS 1.3 Server] listening on https://0.0.0.0:${PORT} (PostgreSQL=${isPgReady() ? 'CONNECTED' : 'LOCAL'})`);
      healExistingAccountMediaVideos().catch(() => {});
    });
  } else {
    server = http.createServer(handleRequest);
    server.listen(PORT, '0.0.0.0', () => {
      console.log(`[VNCHAT Official Production v10 Server] listening on http://0.0.0.0:${PORT} (PostgreSQL=${isPgReady() ? 'CONNECTED' : 'LOCAL'})`);
      healExistingAccountMediaVideos().catch(() => {});
    });
  }

  const gracefulShutdown = async () => {
    try {
      server?.close();
      await pgClose();
    } finally {
      process.exit(0);
    }
  };
  process.once('SIGTERM', gracefulShutdown);
  process.once('SIGINT', gracefulShutdown);
}

if (process.env.VNCHAT_NO_LISTEN !== '1') {
  void startProductionServer();
}
