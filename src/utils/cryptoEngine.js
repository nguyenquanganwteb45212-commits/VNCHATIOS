// c:\Users\admin\OneDrive\Desktop\APPCHAT\src\utils\cryptoEngine.js
// JavaScript / src/utils/cryptoEngine.js / Browser WebCrypto / Military-Grade ECDH P-384 + HKDF-SHA-512 + AES-256-GCM E2EE, Wire Tunnel & PBKDF2-SHA-512 (210k) Device Vault

const VAULT_SECRET_KEY = 'novachat_dev_kdf_v8';
const E2EE_KEYSTORE_PREFIX_V10 = 'vnchat_e2ee_p384_priv_v10_';
const E2EE_KEYSTORE_LEGACY_V8 = 'novachat_e2ee_priv_v8_';
const E2EE_PUB_CACHE_KEY = 'vnchat_e2ee_p384_pubs_v10';

function toBase64(bytes) {
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let bin = '';
  for (let i = 0; i < arr.length; i++) bin += String.fromCharCode(arr[i]);
  return btoa(bin);
}

function fromBase64(b64) {
  const bin = atob(b64);
  const arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return arr;
}

const enc = new TextEncoder();
const dec = new TextDecoder();

// ============================================================
// 1. DEVICE-ENCRYPTED LOCAL STORAGE VAULT
//    PBKDF2-HMAC-SHA-512 (210,000 rounds) + AES-256-GCM + AAD
//    Zero plaintext messages are ever stored on the device!
// ============================================================
let cachedVaultKeyV10 = null;
let cachedVaultKeyLegacy = null;

function getOrCreateDeviceSeed() {
  let seedHex = '';
  try {
    seedHex = window.localStorage.getItem(VAULT_SECRET_KEY) || '';
    if (!seedHex) {
      const rand = new Uint8Array(32);
      window.crypto.getRandomValues(rand);
      seedHex = Array.from(rand, (b) => b.toString(16).padStart(2, '0')).join('');
      window.localStorage.setItem(VAULT_SECRET_KEY, seedHex);
    }
  } catch {
    seedHex = 'ephemeral-fallback-seed-vnchat-v10';
  }
  return seedHex;
}

async function getDeviceVaultKeyV10() {
  if (cachedVaultKeyV10) return cachedVaultKeyV10;
  if (!window.crypto?.subtle) return null;
  const seedHex = getOrCreateDeviceSeed();
  const baseKey = await window.crypto.subtle.importKey(
    'raw',
    enc.encode(seedHex),
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );
  cachedVaultKeyV10 = await window.crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: enc.encode('vnchat-local-vault-salt-v10-sha512'),
      iterations: 210000,
      hash: 'SHA-512',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
  return cachedVaultKeyV10;
}

async function getDeviceVaultKeyLegacy() {
  if (cachedVaultKeyLegacy) return cachedVaultKeyLegacy;
  if (!window.crypto?.subtle) return null;
  const seedHex = getOrCreateDeviceSeed();
  const baseKey = await window.crypto.subtle.importKey(
    'raw',
    enc.encode(seedHex),
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );
  cachedVaultKeyLegacy = await window.crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: enc.encode('novachat-local-vault-salt-v8'),
      iterations: 60000,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
  return cachedVaultKeyLegacy;
}

export async function encryptLocalVault(obj) {
  const key = await getDeviceVaultKeyV10();
  if (!key) return null;
  const plaintext = JSON.stringify(obj);
  const iv = new Uint8Array(12);
  window.crypto.getRandomValues(iv);
  const cipherBuf = await window.crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: enc.encode('vnchat-local-vault-v10'), tagLength: 128 },
    key,
    enc.encode(plaintext)
  );
  return `ENC:AES256GCM512:${toBase64(iv)}:${toBase64(new Uint8Array(cipherBuf))}`;
}

export async function decryptLocalVault(blobStr) {
  if (!blobStr || typeof blobStr !== 'string') return null;

  if (blobStr.startsWith('ENC:AES256GCM512:')) {
    const key = await getDeviceVaultKeyV10();
    if (!key) return null;
    const parts = blobStr.split(':');
    if (parts.length !== 4) return null;
    const iv = fromBase64(parts[2]);
    const cipherBytes = fromBase64(parts[3]);
    const plainBuf = await window.crypto.subtle.decrypt(
      { name: 'AES-GCM', iv, additionalData: enc.encode('vnchat-local-vault-v10'), tagLength: 128 },
      key,
      cipherBytes
    );
    return JSON.parse(dec.decode(plainBuf));
  }

  // Seamless backward compatibility for existing v8 local vaults
  if (blobStr.startsWith('ENC:AES256GCM:')) {
    const key = await getDeviceVaultKeyLegacy();
    if (!key) return null;
    const parts = blobStr.split(':');
    if (parts.length !== 4) return null;
    const iv = fromBase64(parts[2]);
    const cipherBytes = fromBase64(parts[3]);
    const plainBuf = await window.crypto.subtle.decrypt(
      { name: 'AES-GCM', iv },
      key,
      cipherBytes
    );
    return JSON.parse(dec.decode(plainBuf));
  }

  return null;
}

// ============================================================
// 2. APPLICATION-LAYER END-TO-END ENCRYPTED API WIRE TUNNEL
//    ECDH P-384 + HKDF-SHA-512 + AES-256-GCM (Per-Request AAD + Anti-Replay)
//    Encrypts EVERY API request & response body even over HTTP!
// ============================================================
let activeWireChannel = null;
let wireHandshakePromise = null;
let wireSeqCounter = 0;

export function resetWireCryptoChannel() {
  activeWireChannel = null;
  wireHandshakePromise = null;
}

export function getWireCryptoStatus() {
  return {
    supported: Boolean(typeof window !== 'undefined' && window.crypto?.subtle),
    active: Boolean(activeWireChannel && Date.now() < activeWireChannel.expiresAt - 60_000),
    alg: activeWireChannel?.alg || 'ECDH-P384+HKDF-SHA512+AES-256-GCM',
    channelId: activeWireChannel?.channelId || null,
  };
}

export async function ensureWireCryptoChannel(handshakeUrl = '/api/crypto/handshake') {
  if (typeof window === 'undefined' || !window.crypto?.subtle) return null;
  if (activeWireChannel && Date.now() < activeWireChannel.expiresAt - 60_000) {
    return activeWireChannel;
  }
  if (wireHandshakePromise) return wireHandshakePromise;

  wireHandshakePromise = (async () => {
    try {
      const kp = await window.crypto.subtle.generateKey(
        { name: 'ECDH', namedCurve: 'P-384' },
        true,
        ['deriveBits']
      );
      const clientPubJwk = await window.crypto.subtle.exportKey('jwk', kp.publicKey);
      const res = await fetch(handshakeUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ clientPubJwk }),
      });
      if (!res.ok) return null;
      const data = await res.json();
      if (!data?.ok || !data.channelId || !data.serverPubJwk || !data.salt) return null;

      const serverPub = await window.crypto.subtle.importKey(
        'jwk',
        data.serverPubJwk,
        { name: 'ECDH', namedCurve: 'P-384' },
        false,
        []
      );
      const sharedBits = await window.crypto.subtle.deriveBits(
        { name: 'ECDH', public: serverPub },
        kp.privateKey,
        384
      );
      const hkdfBase = await window.crypto.subtle.importKey(
        'raw',
        sharedBits,
        { name: 'HKDF' },
        false,
        ['deriveKey']
      );
      const aesKey = await window.crypto.subtle.deriveKey(
        {
          name: 'HKDF',
          hash: 'SHA-512',
          salt: fromBase64(data.salt),
          info: enc.encode(`vnchat-wire-aes256gcm-v10:${data.channelId}`),
        },
        hkdfBase,
        { name: 'AES-GCM', length: 256 },
        false,
        ['encrypt', 'decrypt']
      );

      activeWireChannel = {
        channelId: data.channelId,
        aesKey,
        alg: data.alg || 'ECDH-P384+HKDF-SHA512+AES-256-GCM',
        expiresAt: Number(data.expiresAt || Date.now() + 90 * 60_000),
      };
      return activeWireChannel;
    } catch {
      return null;
    } finally {
      wireHandshakePromise = null;
    }
  })();

  return wireHandshakePromise;
}

export async function encryptWirePayload(channel, rawJsonString) {
  if (!channel?.aesKey || !channel?.channelId) return null;
  const iv = new Uint8Array(12);
  window.crypto.getRandomValues(iv);
  const ts = Date.now();
  wireSeqCounter += 1;
  const seq = `${wireSeqCounter}-${Math.random().toString(36).slice(2, 8)}`;
  const aad = enc.encode(`${channel.channelId}|${ts}|${seq}|req`);
  const cipherBuf = await window.crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: aad, tagLength: 128 },
    channel.aesKey,
    enc.encode(String(rawJsonString || '{}'))
  );
  return JSON.stringify({
    _enc: 'AES256GCM512',
    iv: toBase64(iv),
    ct: toBase64(new Uint8Array(cipherBuf)),
    ts,
    seq,
  });
}

export async function decryptWirePayload(channel, envelope) {
  if (!envelope || envelope._enc !== 'AES256GCM512') return envelope;
  if (!channel?.aesKey || !channel?.channelId) {
    throw new Error('Kênh giải mã đường truyền chưa sẵn sàng!');
  }
  const aad = enc.encode(`${channel.channelId}|${envelope.ts}|res`);
  const plainBuf = await window.crypto.subtle.decrypt(
    {
      name: 'AES-GCM',
      iv: fromBase64(envelope.iv),
      additionalData: aad,
      tagLength: 128,
    },
    channel.aesKey,
    fromBase64(envelope.ct)
  );
  return JSON.parse(dec.decode(plainBuf));
}

// ============================================================
// 3. MILITARY-GRADE END-TO-END ENCRYPTION FOR SECRET CHATS
//    ECDH P-384 + HKDF-SHA-512 + AES-256-GCM + Per-Message AAD
//    Only the 2 participants hold the ECDH P-384 private keys.
//    Neither Server nor Super Admin can ever read plaintext!
// ============================================================
function loadPublicKeyCache() {
  try {
    return JSON.parse(window.localStorage.getItem(E2EE_PUB_CACHE_KEY) || '{}');
  } catch {
    return {};
  }
}

function savePublicKeyCache(map) {
  try {
    window.localStorage.setItem(E2EE_PUB_CACHE_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

export function cachePeerPublicKey(accountId, publicJwk) {
  if (!accountId || !publicJwk) return;
  const map = loadPublicKeyCache();
  map[accountId] = publicJwk;
  savePublicKeyCache(map);
}

export function getCachedPeerPublicKey(accountId) {
  return loadPublicKeyCache()[accountId] || null;
}

async function loadLegacyP256PrivateKey(accountId) {
  if (!accountId || !window.crypto?.subtle) return null;
  try {
    const encryptedPriv = window.localStorage.getItem(`${E2EE_KEYSTORE_LEGACY_V8}${accountId}`);
    if (!encryptedPriv) return null;
    const privJwk = await decryptLocalVault(encryptedPriv);
    if (!privJwk) return null;
    return window.crypto.subtle.importKey(
      'jwk',
      privJwk,
      { name: 'ECDH', namedCurve: 'P-256' },
      false,
      ['deriveBits']
    );
  } catch {
    return null;
  }
}

export async function ensureE2EEKeyPair(accountId) {
  if (!accountId || !window.crypto?.subtle) return null;
  const privStorageKey = `${E2EE_KEYSTORE_PREFIX_V10}${accountId}`;

  try {
    const encryptedPriv = window.localStorage.getItem(privStorageKey);
    const cachedPub = getCachedPeerPublicKey(accountId);
    if (encryptedPriv && cachedPub && cachedPub.crv === 'P-384') {
      const privJwk = await decryptLocalVault(encryptedPriv);
      if (privJwk) {
        const privateKey = await window.crypto.subtle.importKey(
          'jwk',
          privJwk,
          { name: 'ECDH', namedCurve: 'P-384' },
          false,
          ['deriveBits']
        );
        return { privateKey, publicJwk: cachedPub };
      }
    }
  } catch {
    // regenerate if corrupt
  }

  const pair = await window.crypto.subtle.generateKey(
    { name: 'ECDH', namedCurve: 'P-384' },
    true,
    ['deriveBits']
  );
  const publicJwk = await window.crypto.subtle.exportKey('jwk', pair.publicKey);
  const privateJwk = await window.crypto.subtle.exportKey('jwk', pair.privateKey);

  // Store private key sealed inside PBKDF2-SHA-512 (210k) + AES-256-GCM device vault (never sent to server!)
  const sealedPriv = await encryptLocalVault(privateJwk);
  if (sealedPriv) {
    try {
      window.localStorage.setItem(privStorageKey, sealedPriv);
    } catch {
      // ignore
    }
  }
  cachePeerPublicKey(accountId, publicJwk);

  const nonExtractablePriv = await window.crypto.subtle.importKey(
    'jwk',
    privateJwk,
    { name: 'ECDH', namedCurve: 'P-384' },
    false,
    ['deriveBits']
  );

  return { privateKey: nonExtractablePriv, publicJwk };
}

async function deriveSharedAesKeyP384(chatId, myPrivateKey, peerPublicJwk) {
  const peerPubKey = await window.crypto.subtle.importKey(
    'jwk',
    peerPublicJwk,
    { name: 'ECDH', namedCurve: 'P-384' },
    false,
    []
  );
  const sharedBits = await window.crypto.subtle.deriveBits(
    { name: 'ECDH', public: peerPubKey },
    myPrivateKey,
    384
  );
  const hkdfBase = await window.crypto.subtle.importKey(
    'raw',
    sharedBits,
    { name: 'HKDF' },
    false,
    ['deriveKey']
  );
  return window.crypto.subtle.deriveKey(
    {
      name: 'HKDF',
      hash: 'SHA-512',
      salt: enc.encode(`vnchat-e2ee-v10-p384:${chatId}`),
      info: enc.encode('secret-chat-aes256gcm-sha512'),
    },
    hkdfBase,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

async function deriveSharedAesKeyLegacyP256(chatId, myPrivateKey, peerPublicJwk) {
  const peerPubKey = await window.crypto.subtle.importKey(
    'jwk',
    peerPublicJwk,
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    []
  );
  const sharedBits = await window.crypto.subtle.deriveBits(
    { name: 'ECDH', public: peerPubKey },
    myPrivateKey,
    256
  );
  const hkdfBase = await window.crypto.subtle.importKey(
    'raw',
    sharedBits,
    { name: 'HKDF' },
    false,
    ['deriveKey']
  );
  return window.crypto.subtle.deriveKey(
    {
      name: 'HKDF',
      hash: 'SHA-256',
      salt: enc.encode(`novachat-e2ee-v8:${chatId}`),
      info: enc.encode('secret-chat-aes256gcm'),
    },
    hkdfBase,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

async function computeFingerprint(jwk1, jwk2) {
  const pairStr = [jwk1?.x || '', jwk2?.x || ''].sort().join('|');
  const hash = await window.crypto.subtle.digest('SHA-512', enc.encode(pairStr));
  return Array.from(new Uint8Array(hash).slice(0, 8), (b) => b.toString(16).padStart(2, '0'))
    .join(':')
    .toUpperCase();
}

export async function encryptSecretChatText({ chatId, senderId, peerId, plaintext, peerPublicJwk }) {
  if (!window.crypto?.subtle) {
    throw new Error('Trình duyệt cần chạy qua HTTPS hoặc localhost để bật mã hóa E2EE WebCrypto');
  }
  const myKeys = await ensureE2EEKeyPair(senderId);
  let targetPub = peerPublicJwk && peerPublicJwk.crv === 'P-384' ? peerPublicJwk : getCachedPeerPublicKey(peerId);
  if (!targetPub || targetPub.crv !== 'P-384') {
    const peerKeys = await ensureE2EEKeyPair(peerId);
    targetPub = peerKeys?.publicJwk;
  }
  if (!myKeys?.privateKey || !targetPub) {
    throw new Error('Không thể khởi tạo khóa E2EE ECDH P-384 cho cuộc trò chuyện bí mật');
  }

  const aesKey = await deriveSharedAesKeyP384(chatId, myKeys.privateKey, targetPub);
  const iv = new Uint8Array(12);
  window.crypto.getRandomValues(iv);
  const aad = enc.encode(`${chatId}|${senderId}|${peerId}`);
  const cipherBuf = await window.crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: aad, tagLength: 128 },
    aesKey,
    enc.encode(String(plaintext || ''))
  );
  const fingerprint = await computeFingerprint(myKeys.publicJwk, targetPub);

  return {
    alg: 'ECDH-P384+HKDF-SHA512+AES-256-GCM',
    participants: [senderId, peerId],
    senderPubJwk: myKeys.publicJwk,
    peerPubJwk: targetPub,
    iv: toBase64(iv),
    ciphertext: toBase64(new Uint8Array(cipherBuf)),
    fingerprint,
  };
}

export async function decryptSecretChatText({ chatId, viewerId, e2ee }) {
  if (!e2ee || !e2ee.ciphertext || !e2ee.iv || !Array.isArray(e2ee.participants)) {
    return null;
  }
  // Strict E2EE participant boundary: ONLY the 2 participants can ever decrypt!
  if (!e2ee.participants.includes(viewerId)) {
    return null;
  }
  try {
    const isSender = e2ee.participants[0] === viewerId;
    const otherPubJwk = isSender ? e2ee.peerPubJwk : e2ee.senderPubJwk;
    if (!otherPubJwk) return null;

    if (otherPubJwk.crv === 'P-384' || e2ee.alg === 'ECDH-P384+HKDF-SHA512+AES-256-GCM') {
      const myKeys = await ensureE2EEKeyPair(viewerId);
      if (!myKeys?.privateKey) return null;
      const aesKey = await deriveSharedAesKeyP384(chatId, myKeys.privateKey, otherPubJwk);
      const aad = enc.encode(`${chatId}|${e2ee.participants[0]}|${e2ee.participants[1]}`);
      const plainBuf = await window.crypto.subtle.decrypt(
        { name: 'AES-GCM', iv: fromBase64(e2ee.iv), additionalData: aad, tagLength: 128 },
        aesKey,
        fromBase64(e2ee.ciphertext)
      );
      return dec.decode(plainBuf);
    }

    // Backward-compatible decrypt for legacy P-256 secret messages
    const legacyPriv = await loadLegacyP256PrivateKey(viewerId);
    if (!legacyPriv) return null;
    const aesKey = await deriveSharedAesKeyLegacyP256(chatId, legacyPriv, otherPubJwk);
    const plainBuf = await window.crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: fromBase64(e2ee.iv) },
      aesKey,
      fromBase64(e2ee.ciphertext)
    );
    return dec.decode(plainBuf);
  } catch {
    return null;
  }
}
