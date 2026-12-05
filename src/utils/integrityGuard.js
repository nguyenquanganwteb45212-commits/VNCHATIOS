// c:\Users\admin\OneDrive\Desktop\APPCHAT\src\utils\integrityGuard.js
// JavaScript / src/utils/integrityGuard.js / Browser / Runtime SHA-256 App File Integrity & Anti-Tamper Engine
import {
  fetchIntegrityChallenge,
  getAccountToken,
  isNativeCapacitorApp,
  setIntegrityToken,
  verifyIntegrityOnServer,
} from './api';

// Pure-JS SHA-256 fallback for non-HTTPS LAN origins where WebCrypto subtle may be unavailable
function sha256Fallback(bytes) {
  const K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ]);
  const H = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ]);
  const len = bytes.length;
  const bitLen = len * 8;
  const paddedLen = (((len + 9 + 63) >> 6) << 6);
  const msg = new Uint8Array(paddedLen);
  msg.set(bytes);
  msg[len] = 0x80;
  const view = new DataView(msg.buffer);
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(paddedLen - 4, bitLen >>> 0, false);

  const w = new Uint32Array(64);
  for (let off = 0; off < paddedLen; off += 64) {
    for (let i = 0; i < 16; i++) w[i] = view.getUint32(off + i * 4, false);
    for (let i = 16; i < 64; i++) {
      const s0 = ((w[i - 15] >>> 7) | (w[i - 15] << 25)) ^ ((w[i - 15] >>> 18) | (w[i - 15] << 14)) ^ (w[i - 15] >>> 3);
      const s1 = ((w[i - 2] >>> 17) | (w[i - 2] << 15)) ^ ((w[i - 2] >>> 19) | (w[i - 2] << 13)) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) {
      const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + K[i] + w[i]) >>> 0;
      const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;
      h = g; g = f; f = e; e = (d + temp1) >>> 0;
      d = c; c = b; b = a; a = (temp1 + temp2) >>> 0;
    }
    H[0] = (H[0] + a) >>> 0; H[1] = (H[1] + b) >>> 0; H[2] = (H[2] + c) >>> 0; H[3] = (H[3] + d) >>> 0;
    H[4] = (H[4] + e) >>> 0; H[5] = (H[5] + f) >>> 0; H[6] = (H[6] + g) >>> 0; H[7] = (H[7] + h) >>> 0;
  }
  return Array.from(H, (x) => x.toString(16).padStart(8, '0')).join('');
}

async function sha256Hex(arrayBuffer) {
  const bytes = arrayBuffer instanceof Uint8Array ? arrayBuffer : new Uint8Array(arrayBuffer);
  if (window.crypto?.subtle) {
    const hashBuf = await window.crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(hashBuf), (b) => b.toString(16).padStart(2, '0')).join('');
  }
  return sha256Fallback(bytes);
}

function detectRuntimeTamperSignals() {
  const signals = [];
  try {
    const fetchSrc = Function.prototype.toString.call(window.fetch);
    if (!fetchSrc.includes('[native code]')) {
      signals.push('FETCH_MONKEY_PATCHED');
    }
  } catch {
    signals.push('FETCH_INSPECT_BLOCKED');
  }

  try {
    if (typeof XMLHttpRequest !== 'undefined') {
      const xhrSrc = Function.prototype.toString.call(XMLHttpRequest.prototype.open);
      if (!xhrSrc.includes('[native code]')) {
        signals.push('XHR_MONKEY_PATCHED');
      }
    }
  } catch {
    signals.push('XHR_INSPECT_BLOCKED');
  }

  try {
    const origin = window.location.origin;
    const scripts = Array.from(document.querySelectorAll('script[src]'));
    for (const s of scripts) {
      const src = s.getAttribute('src') || '';
      if (!src) continue;
      if (/^https?:\/\//i.test(src) && !src.startsWith(origin)) {
        signals.push(`UNAUTHORIZED_EXTERNAL_SCRIPT:${src.slice(0, 80)}`);
      }
    }
  } catch {
    // ignore
  }

  if (window.__VNCHAT_TAMPERED__ === true) {
    signals.push('MANUAL_TAMPER_FLAG');
  }
  return signals;
}

function isProductionBundleRuntime() {
  // Vite dev injects /@vite/client or /src/main.jsx; production build loads /assets/index-*.js
  try {
    const scripts = Array.from(document.querySelectorAll('script[src]')).map((s) => s.getAttribute('src') || '');
    return scripts.some((s) => s.includes('/assets/index-')) && !scripts.some((s) => s.includes('/@vite/client'));
  } catch {
    return false;
  }
}

export async function runAppIntegrityVerification() {
  const token = getAccountToken();
  if (!token) return { ok: true, skipped: true };

  const challenge = await fetchIntegrityChallenge();
  // Signed native iOS/Android .ipa/.apk packages run from capacitor://localhost while connecting to an online server;
  // verify runtime anti-tamper signals cleanly without false-flagging different cross-build web asset hashes!
  const runtimeMode = isNativeCapacitorApp()
    ? 'native_ios_ipa'
    : isProductionBundleRuntime()
    ? 'production_bundle'
    : 'dev_preview';
  const tamperSignals = detectRuntimeTamperSignals();
  const fileHashes = {};

  if (runtimeMode === 'production_bundle' && Array.isArray(challenge.trackedFiles)) {
    for (const relPath of challenge.trackedFiles) {
      try {
        const res = await fetch(relPath, { cache: 'no-store' });
        if (!res.ok) {
          tamperSignals.push(`MISSING_APP_FILE:${relPath}`);
          continue;
        }
        const buf = await res.arrayBuffer();
        fileHashes[relPath] = await sha256Hex(buf);
      } catch {
        // Transient offline / network disconnect on mobile — skip this cycle cleanly instead of false-flagging
        return { ok: true, skippedOffline: true };
      }
    }
  }

  const canonical = Object.entries(fileHashes)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}:${v}`)
    .join('\n');
  const bundleSha256 = canonical ? await sha256Hex(new TextEncoder().encode(canonical)) : null;

  const result = await verifyIntegrityOnServer({
    challengeToken: challenge.challengeToken,
    runtimeMode,
    buildId: challenge.buildId || null,
    fileHashes,
    bundleSha256,
    tamperSignals,
  });

  if (result?.integrityToken) {
    setIntegrityToken(result.integrityToken);
  }
  return result;
}
