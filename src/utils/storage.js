// c:\Users\admin\OneDrive\Desktop\APPCHAT\src\utils\storage.js
// JavaScript / src/utils/storage.js / Browser / Encrypted AES-256-GCM Device Vault (Zero Plaintext Messages on Phone!)
import { decryptLocalVault, encryptLocalVault } from './cryptoEngine';

export const LEGACY_PLAINTEXT_KEY = 'novachat_state_v6';
export const ENCRYPTED_VAULT_KEY = 'vnchat_prod_vault_v10';

// Immediately purge any old plaintext or legacy demo chat storage from the device!
function purgeLegacyPlaintext() {
  try {
    for (const k of [LEGACY_PLAINTEXT_KEY, 'novachat_encrypted_vault_v8', 'vnchat_encrypted_vault_v9']) {
      if (window.localStorage.getItem(k)) {
        window.localStorage.removeItem(k);
      }
    }
  } catch {
    // ignore
  }
}

export function loadAppState(fallbackFactory) {
  purgeLegacyPlaintext();
  return fallbackFactory();
}

export async function loadEncryptedAppState(fallbackFactory) {
  purgeLegacyPlaintext();
  try {
    const raw = window.localStorage.getItem(ENCRYPTED_VAULT_KEY);
    if (!raw || (!raw.startsWith('ENC:AES256GCM512:') && !raw.startsWith('ENC:AES256GCM:'))) return fallbackFactory();
    const parsed = await decryptLocalVault(raw);
    if (!parsed || parsed.version !== 7 || !Array.isArray(parsed.chats)) {
      return fallbackFactory();
    }
    return parsed;
  } catch {
    return fallbackFactory();
  }
}

export async function saveAppState(state) {
  purgeLegacyPlaintext();
  try {
    const encrypted = await encryptLocalVault(state);
    if (!encrypted) return false;
    window.localStorage.setItem(ENCRYPTED_VAULT_KEY, encrypted);
    return true;
  } catch {
    return false;
  }
}

export function clearAppState() {
  purgeLegacyPlaintext();
  try {
    window.localStorage.removeItem(ENCRYPTED_VAULT_KEY);
  } catch {
    // ignore storage errors
  }
}

export function isLocalVaultEncrypted() {
  try {
    const hasPlain = Boolean(window.localStorage.getItem(LEGACY_PLAINTEXT_KEY));
    const vault = window.localStorage.getItem(ENCRYPTED_VAULT_KEY) || '';
    return !hasPlain && (!vault || vault.startsWith('ENC:AES256GCM512:') || vault.startsWith('ENC:AES256GCM:'));
  } catch {
    return true;
  }
}

export function readAndCompressImage(file, maxWidth = 720, quality = 0.78) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Không thể đọc tệp ảnh'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => resolve(String(reader.result));
      img.onload = () => {
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        try {
          resolve(canvas.toDataURL('image/jpeg', quality));
        } catch {
          resolve(String(reader.result));
        }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function formatTime(ts) {
  const d = new Date(ts);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function formatDuration(sec) {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, '0')}`;
}

export function formatFileSize(bytes) {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
