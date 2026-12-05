// c:\Users\admin\OneDrive\Desktop\APPCHAT\scripts\generate-integrity.mjs
// JavaScript / scripts/generate-integrity.mjs / Node ESM / Production SHA-256 App File Integrity Manifest Generator
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT, 'dist');
const SERVER_MANIFEST_PATH = path.join(ROOT, 'server', 'app-integrity.json');
const DIST_META_PATH = path.join(DIST_DIR, 'integrity-meta.json');
const KEY_PATH = path.join(ROOT, 'server', '.server.key');

if (!fs.existsSync(DIST_DIR)) {
  console.error('[Integrity] dist/ folder not found. Run vite build first.');
  process.exit(1);
}

function sha256File(filePath) {
  const buf = fs.readFileSync(filePath);
  return crypto.createHash('sha256').update(buf).digest('hex');
}

function walkDist(dir, base = '') {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    const rel = base ? `${base}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      results.push(...walkDist(full, rel));
    } else if (
      entry.name !== 'integrity-meta.json' &&
      /\.(html|js|css|webmanifest)$/i.test(entry.name)
    ) {
      results.push({ rel: `/${rel}`, full });
    }
  }
  return results;
}

const files = walkDist(DIST_DIR).sort((a, b) => a.rel.localeCompare(b.rel));
const fileHashes = {};
for (const f of files) {
  fileHashes[f.rel] = sha256File(f.full);
}

const canonical = Object.entries(fileHashes)
  .map(([k, v]) => `${k}:${v}`)
  .join('\n');
const bundleSha256 = crypto.createHash('sha256').update(canonical, 'utf8').digest('hex');
const buildId = `vnchat-prod-${Date.now().toString(36)}-${bundleSha256.slice(0, 8)}`;

let serverKey = process.env.NOVACHAT_SIGNING_KEY || '';
if (!serverKey && fs.existsSync(KEY_PATH)) {
  serverKey = fs.readFileSync(KEY_PATH, 'utf8').trim();
}
const manifestSig = serverKey
  ? crypto.createHmac('sha256', serverKey).update(`${buildId}|${bundleSha256}`).digest('base64url')
  : null;

const serverManifest = {
  schema: 'VNCHAT_INTEGRITY_V1',
  mode: 'PRODUCTION',
  buildId,
  generatedAt: Date.now(),
  bundleSha256,
  fileCount: files.length,
  files: fileHashes,
  manifestSig,
};

const clientMeta = {
  buildId,
  bundleSha256,
  trackedFiles: Object.keys(fileHashes),
  generatedAt: serverManifest.generatedAt,
};

fs.writeFileSync(SERVER_MANIFEST_PATH, JSON.stringify(serverManifest, null, 2), 'utf8');
fs.writeFileSync(DIST_META_PATH, JSON.stringify(clientMeta, null, 2), 'utf8');

console.log(
  `[VNCHAT Integrity] Sealed ${files.length} production files · buildId=${buildId} · sha256=${bundleSha256.slice(0, 16)}...`
);
