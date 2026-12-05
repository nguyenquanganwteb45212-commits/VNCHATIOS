// c:\Users\admin\OneDrive\Desktop\APPCHAT\src\utils\api.js
// JavaScript / src/utils/api.js / Browser / VNCHAT Production v10 Military-Grade Zero-Trust API Client (ECDH P-384 + HKDF-SHA-512 + AES-256-GCM Encrypted Wire Tunnel)
import {
  decryptWirePayload,
  encryptWirePayload,
  ensureWireCryptoChannel,
  resetWireCryptoChannel,
} from './cryptoEngine';

export const CLIENT_ID = `cli-${Math.random().toString(36).slice(2, 8)}`;
const TOKEN_MAP_KEY = 'vnchat_prod_tokens_v9';
const DEVICE_ID_KEY = 'vnchat_device_id_v9';
const API_BASE_STORAGE_KEY = 'vnchat_online_server_url';
const BUILD_TIME_API_BASE = String(import.meta.env?.VITE_API_BASE || '').trim().replace(/\/+$/, '');

export function isNativeCapacitorApp() {
  if (typeof window === 'undefined') return false;
  const proto = String(window.location?.protocol || '').toLowerCase();
  return proto === 'capacitor:' || proto === 'ionic:' || Boolean(window.Capacitor?.isNativePlatform?.());
}

export function normalizeServerUrl(raw) {
  const s = String(raw || '').trim().replace(/\/+$/, '');
  if (!s) return '';
  if (/^https?:\/\//i.test(s)) return s;
  return `https://${s}`;
}

export function getApiBaseUrl() {
  try {
    const saved = window.localStorage.getItem(API_BASE_STORAGE_KEY);
    if (saved && saved.trim()) return normalizeServerUrl(saved);
  } catch {
    // ignore
  }
  return BUILD_TIME_API_BASE;
}

export function setApiBaseUrl(url) {
  const clean = normalizeServerUrl(url);
  try {
    if (!clean) window.localStorage.removeItem(API_BASE_STORAGE_KEY);
    else window.localStorage.setItem(API_BASE_STORAGE_KEY, clean);
  } catch {
    // ignore
  }
  resetWireCryptoChannel();
  return clean;
}

export function resolveApiUrl(pathOrUrl) {
  const str = String(pathOrUrl || '');
  if (!str) return str;
  if (/^(https?:|data:|blob:|capacitor:)/i.test(str)) return str;
  const base = getApiBaseUrl();
  if (!base) return str;
  return `${base}${str.startsWith('/') ? '' : '/'}${str}`;
}

export function getDeviceFingerprint() {
  let deviceId = '';
  try {
    deviceId = window.localStorage.getItem(DEVICE_ID_KEY) || '';
    if (!deviceId) {
      deviceId = `dev-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
      window.localStorage.setItem(DEVICE_ID_KEY, deviceId);
    }
  } catch {
    deviceId = `dev-browser-${Math.random().toString(36).slice(2, 8)}`;
  }

  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  let osLabel = 'iPhone · VNCHAT';
  if (/Windows/i.test(ua)) osLabel = 'Windows PC · Chrome';
  else if (/Mac OS/i.test(ua) && !/iPhone|iPad/i.test(ua)) osLabel = 'MacBook · Safari';
  else if (/Android/i.test(ua)) osLabel = 'Android · VNCHAT';

  return {
    deviceId,
    deviceName: `${osLabel} · Secure`,
    location: 'Việt Nam',
  };
}

const WEAK_LIST = new Set([
  '123456',
  '1234567',
  '12345678',
  '123456789',
  '1234567890',
  '000000',
  '111111',
  '654321',
  'password',
  'password123',
  'qwerty',
  'qwerty123',
  'abc123',
  'admin123',
  'vnchat',
  'vnchat123',
  'novachat',
  'iloveyou',
  'matkhau',
  'matkhau123',
]);

export function evaluatePasswordStrength(password, phone = '', minLen = 8) {
  const raw = String(password || '');
  const lower = raw.toLowerCase();
  const normPhone = String(phone || '').replace(/\D/g, '');
  const hasSeq = (() => {
    for (let i = 0; i <= lower.length - 4; i++) {
      const a = lower.charCodeAt(i);
      const b = lower.charCodeAt(i + 1);
      const c = lower.charCodeAt(i + 2);
      const d = lower.charCodeAt(i + 3);
      const alnum = (x) => (x >= 48 && x <= 57) || (x >= 97 && x <= 122);
      if (alnum(a) && alnum(b) && alnum(c) && alnum(d)) {
        if ((b === a + 1 && c === b + 1 && d === c + 1) || (b === a - 1 && c === b - 1 && d === c - 1)) {
          return true;
        }
      }
    }
    return false;
  })();

  const checks = {
    minLen: raw.length >= minLen,
    upper: /[A-Z]/.test(raw),
    lower: /[a-z]/.test(raw),
    digit: /\d/.test(raw),
    special: /[^A-Za-z0-9\s]/.test(raw),
    notWeak:
      raw.length > 0 &&
      !WEAK_LIST.has(lower) &&
      !/(.)\1{3,}/.test(raw) &&
      !hasSeq &&
      !(normPhone.length >= 6 && raw.includes(normPhone.slice(-6))),
  };
  const passed = Object.values(checks).filter(Boolean).length;
  const ok = passed === 6;
  return { ok, score: passed, checks, minLen };
}

const TOKEN_COOKIE_NAME = 'vnchat_auth_v9';

function readTokenCookie() {
  try {
    if (typeof document === 'undefined' || !document.cookie) return null;
    const parts = document.cookie.split(';');
    for (const part of parts) {
      const idx = part.indexOf('=');
      if (idx === -1) continue;
      const k = part.slice(0, idx).trim();
      if (k === TOKEN_COOKIE_NAME) {
        const val = decodeURIComponent(part.slice(idx + 1).trim());
        return val ? JSON.parse(val) : null;
      }
    }
  } catch {
    // ignore
  }
  return null;
}

function writeTokenCookie(map) {
  try {
    if (typeof document === 'undefined') return;
    const keys = Object.keys(map || {}).filter((k) => Boolean(map[k]));
    if (keys.length === 0) {
      document.cookie = `${TOKEN_COOKIE_NAME}=; path=/; max-age=0; SameSite=Lax`;
      return;
    }
    const encoded = encodeURIComponent(JSON.stringify(map));
    const secureFlag = window.location?.protocol === 'https:' ? '; Secure' : '';
    document.cookie = `${TOKEN_COOKIE_NAME}=${encoded}; path=/; max-age=31536000; SameSite=Lax${secureFlag}`;
  } catch {
    // ignore
  }
}

function loadTokenMap() {
  try {
    const persistent = window.localStorage.getItem(TOKEN_MAP_KEY);
    if (persistent) {
      const parsed = JSON.parse(persistent);
      if (parsed && Object.keys(parsed).length > 0) return parsed;
    }
    // Fallback 1: Restore from 365-day Cookie (protects against iOS PWA localStorage eviction!)
    const fromCookie = readTokenCookie();
    if (fromCookie && Object.keys(fromCookie).length > 0) {
      try {
        window.localStorage.setItem(TOKEN_MAP_KEY, JSON.stringify(fromCookie));
      } catch {
        // ignore
      }
      return fromCookie;
    }
    // Fallback 2: Seamlessly migrate any legacy sessionStorage token into persistent storage
    const legacy = window.sessionStorage.getItem(TOKEN_MAP_KEY);
    if (legacy) {
      const parsedLegacy = JSON.parse(legacy);
      saveTokenMap(parsedLegacy);
      return parsedLegacy;
    }
    return {};
  } catch {
    return readTokenCookie() || {};
  }
}

function saveTokenMap(map) {
  const clean = map || {};
  try {
    if (Object.keys(clean).length === 0) {
      window.localStorage.removeItem(TOKEN_MAP_KEY);
    } else {
      window.localStorage.setItem(TOKEN_MAP_KEY, JSON.stringify(clean));
    }
    window.sessionStorage.removeItem(TOKEN_MAP_KEY);
  } catch {
    // ignore
  }
  writeTokenCookie(clean);
}

let activeTokenAccount = null;
let currentIntegrityToken = null;

export function setActiveTokenAccount(accountId) {
  activeTokenAccount = accountId;
}

export function getActiveTokenAccount() {
  return activeTokenAccount;
}

export function setIntegrityToken(token) {
  currentIntegrityToken = token || null;
}

export function getIntegrityToken() {
  return currentIntegrityToken;
}

export function storeAccountToken(accountId, token) {
  const map = loadTokenMap();
  if (token) map[accountId] = token;
  else delete map[accountId];
  saveTokenMap(map);
}

export function getAccountToken(accountId = activeTokenAccount) {
  if (!accountId) return null;
  return loadTokenMap()[accountId] || null;
}

export function getAnyStoredSession() {
  const map = loadTokenMap();
  const entries = Object.entries(map).filter(([, t]) => Boolean(t));
  if (entries.length === 0) return null;
  return { accountId: entries[0][0], token: entries[0][1] };
}

async function requestJson(url, options = {}, _retriedChannel = false) {
  const token = options.token !== undefined ? options.token : getAccountToken();
  const channel = await ensureWireCryptoChannel(resolveApiUrl('/api/crypto/handshake'));

  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(currentIntegrityToken ? { 'X-VNCHAT-Integrity': currentIntegrityToken } : {}),
    ...(channel?.channelId ? { 'X-VNCHAT-Channel': channel.channelId } : {}),
    ...(options.headers || {}),
  };

  let bodyToSend = options.body;
  if (channel && typeof bodyToSend === 'string' && bodyToSend.length > 0) {
    try {
      const sealed = await encryptWirePayload(channel, bodyToSend);
      if (sealed) bodyToSend = sealed;
    } catch {
      // fall through cleanly if WebCrypto unavailable
    }
  }

  let res;
  try {
    res = await fetch(resolveApiUrl(url), { ...options, body: bodyToSend, headers });
  } catch {
    throw new Error(
      isNativeCapacitorApp() && !getApiBaseUrl()
        ? 'Chưa gắn địa chỉ Server Online! Bấm "Cấu hình Server Online" bên dưới để kết nối Internet.'
        : 'Không thể kết nối tới máy chủ VNCHAT Online! Kiểm tra kết nối Internet hoặc link Server.'
    );
  }

  // Transparently refresh ephemeral ECDH P-384 channel if server restarted
  if ((res.status === 498 || res.headers.get('X-VNCHAT-Channel-Expired') === '1') && !_retriedChannel) {
    resetWireCryptoChannel();
    return requestJson(url, options, true);
  }

  let data = await res.json().catch(() => ({}));
  if (data && data._enc === 'AES256GCM512' && channel) {
    try {
      data = await decryptWirePayload(channel, data);
    } catch {
      resetWireCryptoChannel();
      if (!_retriedChannel) {
        return requestJson(url, options, true);
      }
      data = {};
    }
  }

  if (!res.ok) {
    const err = new Error(data.error || `HTTP ${res.status}`);
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

export async function fetchHealth() {
  return requestJson('/api/health');
}

export async function fetchRemoteState() {
  return requestJson('/api/state');
}

export async function pushRemoteState(appState) {
  return requestJson('/api/state', {
    method: 'PUT',
    body: JSON.stringify({ appState, clientId: CLIENT_ID }),
  });
}

export async function fetchServerOverview() {
  return requestJson('/api/enterprise');
}

// App File Integrity Handshake (SHA-256 Anti-Tamper -> Tamper = Permanent Ban!)
export async function fetchIntegrityChallenge() {
  return requestJson('/api/security/integrity-challenge');
}

export async function verifyIntegrityOnServer(payload) {
  return requestJson('/api/security/verify-integrity', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

// Anti-Bot SVG Captcha
export async function fetchCaptchaFromServer() {
  return requestJson('/api/auth/captcha', { token: null });
}

// Live Identifier Auto-Check (Checks Phone/Email format & account existence on Server)
export async function checkAccountOnServer(identifier) {
  return requestJson('/api/auth/check-account', {
    method: 'POST',
    token: null,
    body: JSON.stringify({ identifier }),
  });
}

// Forgot Password Step 1: Request 6-digit Recovery OTP via Auto Gmail SMTP Email
export async function requestPasswordResetOtpOnServer(identifier) {
  return requestJson('/api/auth/forgot-password-init', {
    method: 'POST',
    token: null,
    body: JSON.stringify({ identifier }),
  });
}

// Forgot Password Step 2: Verify 6-digit OTP & Set New Strong Password
export async function completePasswordResetOnServer({ resetChallengeToken, code, newPassword }) {
  return requestJson('/api/auth/forgot-password-verify', {
    method: 'POST',
    token: null,
    body: JSON.stringify({ resetChallengeToken, code, newPassword }),
  });
}

// Production 2FA Login Step 1: Phone or Email + Strong Password -> Auto Email OTP via Admin Gmail SMTP
export async function init2FALoginOnServer({ identifier, phone, password, deviceId, deviceName, location }) {
  return requestJson('/api/auth/login-init', {
    method: 'POST',
    token: null,
    body: JSON.stringify({ identifier: identifier || phone, phone: phone || identifier, password, deviceId, deviceName, location }),
  });
}

// Production 2FA Login Step 2: Verify 6-digit Email OTP -> Signed Session + New-Device Alert if Unknown
export async function verify2FALoginOnServer({ challengeToken, code }) {
  const res = await requestJson('/api/auth/login-verify-2fa', {
    method: 'POST',
    token: null,
    body: JSON.stringify({ challengeToken, code }),
  });
  if (res.token && res.accountId) {
    storeAccountToken(res.accountId, res.token);
    setActiveTokenAccount(res.accountId);
  }
  return res;
}

// Production Signup Step 1: Captcha + Real Email + Unique Phone + Strong Password -> Auto Email OTP via Gmail SMTP
export async function requestRegisterOtpOnServer({ email, phone, password, captchaId, captchaAnswer }) {
  return requestJson('/api/auth/register-request-otp', {
    method: 'POST',
    token: null,
    body: JSON.stringify({ email, phone, password, captchaId, captchaAnswer }),
  });
}

// Production Signup Step 2: Verify Email OTP -> Create Official Account
export async function completeRegisterOnServer(payload) {
  const res = await requestJson('/api/auth/register-complete', {
    method: 'POST',
    token: null,
    body: JSON.stringify(payload),
  });
  if (res.token && res.accountId) {
    storeAccountToken(res.accountId, res.token);
    setActiveTokenAccount(res.accountId);
  }
  return res;
}

export async function changeStrongPasswordOnServer({ currentPassword, newPassword }) {
  return requestJson('/api/auth/change-password', {
    method: 'POST',
    body: JSON.stringify({ currentPassword, newPassword }),
  });
}

export async function logoutSessionOnServer() {
  return requestJson('/api/auth/logout', {
    method: 'POST',
    body: JSON.stringify({}),
  });
}

// New-Device Alert Actions ("lock" | "trust")
export async function respondSecurityAlertOnServer(alertId, action) {
  return requestJson('/api/security/respond-alert', {
    method: 'POST',
    body: JSON.stringify({ alertId, action }),
  });
}

export async function unblockDeviceOnServer(deviceId) {
  return requestJson('/api/security/unblock-device', {
    method: 'POST',
    body: JSON.stringify({ deviceId }),
  });
}

export async function sendVerifiedMessageOnServer(chatId, message) {
  return requestJson('/api/messages/send', {
    method: 'POST',
    body: JSON.stringify({ chatId, message, clientId: CLIENT_ID }),
  });
}

export async function updatePremiumOnServer(premium) {
  return requestJson('/api/premium/status', {
    method: 'POST',
    body: JSON.stringify({ premium }),
  });
}

// E2EE Public Key Exchange (ONLY Public JWK — Private Key stays encrypted on phone!)
export async function publishE2EEPublicKeyOnServer(publicJwk) {
  return requestJson('/api/e2ee/public-key', {
    method: 'POST',
    body: JSON.stringify({ publicJwk }),
  });
}

export async function fetchPeerE2EEPublicKeyFromServer(accountId) {
  return requestJson(`/api/e2ee/public-key/${encodeURIComponent(accountId)}`);
}

// Official Server-to-Server Billing (Apple App Store / Google Play / RevenueCat — Zero Sandbox!)
export async function fetchIapCatalogFromServer() {
  return requestJson('/api/iap/catalog');
}

export async function verifyIapReceiptOnServer({ platform, productId, receiptData, tamperFlag = false }) {
  return requestJson('/api/iap/verify-purchase', {
    method: 'POST',
    body: JSON.stringify({ platform, productId, receiptData, tamperFlag }),
  });
}

export async function syncStorePurchasesOnServer(platform = 'auto') {
  return requestJson('/api/iap/sync-store', {
    method: 'POST',
    body: JSON.stringify({ platform }),
  });
}

export async function fetchPremiumEntitlementFromServer() {
  return requestJson('/api/premium/entitlement');
}

export async function sendCallSignalOnServer({ toAccountId, callId, signalType, payload }) {
  return requestJson('/api/calls/signal', {
    method: 'POST',
    body: JSON.stringify({ toAccountId, callId, signalType, payload }),
  });
}

// Streamed Binary Media Upload (supports up to 100 MB HD Cover/Avatar Videos & GIFs with live progress!)
export function uploadMediaFileToServer(file, { targetField = 'coverMedia', onProgress } = {}) {
  return new Promise((resolve, reject) => {
    const token = getAccountToken();
    const xhr = new XMLHttpRequest();
    xhr.open('POST', resolveApiUrl('/api/media/upload'), true);
    if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    if (currentIntegrityToken) xhr.setRequestHeader('X-VNCHAT-Integrity', currentIntegrityToken);
    xhr.setRequestHeader('Content-Type', file.type || 'application/octet-stream');
    xhr.setRequestHeader('X-File-Name', encodeURIComponent(file.name || 'media.mp4'));
    xhr.setRequestHeader('X-Media-Target', targetField);

    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable && typeof onProgress === 'function') {
        const pct = Math.min(100, Math.round((ev.loaded / ev.total) * 100));
        onProgress(pct);
      }
    };

    xhr.onerror = () => reject(new Error('Lỗi mạng khi tải video lên Server!'));
    xhr.ontimeout = () => reject(new Error('Tải tệp lên quá thời gian cho phép!'));
    xhr.onload = () => {
      let data = {};
      try {
        data = JSON.parse(xhr.responseText || '{}');
      } catch {
        // ignore
      }
      if (xhr.status >= 200 && xhr.status < 300 && data.ok) {
        resolve(data);
      } else {
        const err = new Error(data.error || `Tải tệp thất bại (HTTP ${xhr.status})`);
        err.status = xhr.status;
        err.data = data;
        reject(err);
      }
    };

    xhr.send(file);
  });
}

// Admin Emergency App Kill Switch ("Khóa app khẩn cấp")
export async function adminToggleEmergencyLockdownOnServer(enabled, reason = '') {
  return requestJson('/api/admin/emergency-lockdown', {
    method: 'POST',
    body: JSON.stringify({ enabled, reason }),
  });
}

// Admin 6-Hour Encrypted DB Backups & Instant Disaster Recovery
export async function adminFetchBackupsOnServer() {
  return requestJson('/api/admin/backups');
}

export async function adminCreateBackupOnServer() {
  return requestJson('/api/admin/backups/create', {
    method: 'POST',
    body: JSON.stringify({}),
  });
}

export async function adminRestoreBackupOnServer(backupId) {
  return requestJson('/api/admin/backups/restore', {
    method: 'POST',
    body: JSON.stringify({ backupId }),
  });
}

export async function adminUpdateConfigOnServer(patch) {
  return requestJson('/api/admin/config', {
    method: 'POST',
    body: JSON.stringify(patch),
  });
}

export async function adminTestSmtpOnServer({ to }) {
  return requestJson('/api/admin/test-smtp', {
    method: 'POST',
    body: JSON.stringify({ to }),
  });
}

export async function adminUpdateBillingConfigOnServer(patch) {
  return requestJson('/api/admin/billing-config', {
    method: 'POST',
    body: JSON.stringify(patch),
  });
}

export async function adminUpdateUserOnServer(userId, patch) {
  return requestJson(`/api/admin/user/${encodeURIComponent(userId)}`, {
    method: 'POST',
    body: JSON.stringify(patch),
  });
}

export async function adminCreateUserOnServer(payload) {
  return requestJson('/api/admin/create-user', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function adminDeleteUserOnServer(userId) {
  return requestJson(`/api/admin/user/${encodeURIComponent(userId)}`, {
    method: 'DELETE',
  });
}

export async function adminSendInviteOtpOnServer(to) {
  return requestJson('/api/admin/send-invite-otp', {
    method: 'POST',
    body: JSON.stringify({ to }),
  });
}

export async function deleteOwnAccountOnServer() {
  return requestJson('/api/auth/me', {
    method: 'DELETE',
  });
}

export async function logAudit(actor, action, detail) {
  try {
    await requestJson('/api/audit', {
      method: 'POST',
      body: JSON.stringify({ actor, action, detail }),
    });
  } catch {
    // non-fatal
  }
}

export async function revokeServerSession(sessionId) {
  return requestJson(`/api/auth/session/${encodeURIComponent(sessionId)}`, {
    method: 'DELETE',
  });
}

export async function revokeAllServerSessions() {
  return requestJson('/api/auth/sessions', {
    method: 'DELETE',
  });
}

export function subscribeServerEvents(handlers) {
  let es;
  try {
    es = new EventSource(resolveApiUrl('/api/events'));
    es.addEventListener('connected', () => handlers.onConnected?.());
    es.addEventListener('state_sync', (e) => {
      try {
        const data = JSON.parse(e.data);
        if (data.clientId !== CLIENT_ID) handlers.onStateSync?.();
      } catch {
        // ignore
      }
    });
    es.addEventListener('audit', (e) => {
      try {
        handlers.onAudit?.(JSON.parse(e.data));
      } catch {
        // ignore
      }
    });
    es.addEventListener('security_alert', (e) => {
      try {
        handlers.onSecurityAlert?.(JSON.parse(e.data));
      } catch {
        // ignore
      }
    });
    es.addEventListener('security_alert_resolved', (e) => {
      try {
        handlers.onSecurityAlertResolved?.(JSON.parse(e.data));
      } catch {
        // ignore
      }
    });
    es.addEventListener('session_revoked', (e) => {
      try {
        handlers.onSessionRevoked?.(JSON.parse(e.data));
      } catch {
        // ignore
      }
    });
    es.addEventListener('emergency_lockdown', (e) => {
      try {
        handlers.onEmergencyLockdown?.(JSON.parse(e.data));
      } catch {
        // ignore
      }
    });
    es.addEventListener('account_banned', (e) => {
      try {
        handlers.onAccountBanned?.(JSON.parse(e.data));
      } catch {
        // ignore
      }
    });
    es.addEventListener('wallet_updated', (e) => {
      try {
        handlers.onWalletUpdated?.(JSON.parse(e.data));
      } catch {
        // ignore
      }
    });
    es.addEventListener('call_signal', (e) => {
      try {
        handlers.onCallSignal?.(JSON.parse(e.data));
      } catch {
        // ignore
      }
    });
    es.onerror = () => handlers.onError?.();
  } catch {
    handlers.onError?.();
  }
  return () => {
    try {
      es?.close();
    } catch {
      // ignore
    }
  };
}
