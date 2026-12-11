/**
 * ExamGuard — Google Service Account (JWT RS256) Helper
 * Digunakan bersama oleh Google Forms API v1 & Google Sheets API v4
 * Tanpa dependensi eksternal (murni Node.js built-in crypto + fetch).
 */

const crypto = require('crypto');

const GOOGLE_OAUTH_TOKEN_URL = 'https://oauth2.googleapis.com/token';

const DEFAULT_GOOGLE_SA_SCOPES = [
  'https://www.googleapis.com/auth/forms.body.readonly',
  'https://www.googleapis.com/auth/forms.responses.readonly',
  'https://www.googleapis.com/auth/spreadsheets',
];

// In-memory access token cache (keyed by client_email + sorted scopes)
const tokenCache = new Map();

function base64UrlEncode(input) {
  const buf = Buffer.isBuffer(input) ? input : Buffer.from(String(input), 'utf8');
  return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

/**
 * Validasi ketat struktur file JSON Service Account Google Cloud.
 * Mengembalikan { valid, data, error }.
 */
function validateServiceAccountJson(rawInput) {
  let obj = rawInput;
  if (typeof rawInput === 'string') {
    const trimmed = rawInput.trim();
    if (!trimmed) {
      return { valid: false, error: 'File JSON Service Account kosong.' };
    }
    try {
      obj = JSON.parse(trimmed);
    } catch {
      return { valid: false, error: 'Format file bukan JSON yang valid.' };
    }
  }

  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
    return { valid: false, error: 'Struktur JSON tidak valid. Pastikan mengunggah file JSON kunci Service Account dari Google Cloud.' };
  }

  if (obj.type !== 'service_account') {
    return {
      valid: false,
      error: `Tipe kredensial tidak sesuai ("${obj.type || 'kosong'}"). Wajib file JSON Service Account ("type": "service_account"), bukan OAuth Client JSON.`,
    };
  }

  const projectId = String(obj.project_id || '').trim();
  const clientEmail = String(obj.client_email || '').trim().toLowerCase();
  const privateKey = String(obj.private_key || '').replace(/\\n/g, '\n').trim();

  if (!projectId) {
    return { valid: false, error: 'Field "project_id" tidak ditemukan di dalam file JSON.' };
  }

  if (!clientEmail || !clientEmail.includes('@') || !clientEmail.endsWith('.gserviceaccount.com')) {
    return {
      valid: false,
      error: 'Field "client_email" tidak valid. Harus berupa email Service Account (*.gserviceaccount.com).',
    };
  }

  if (!privateKey || !privateKey.includes('-----BEGIN') || !privateKey.includes('PRIVATE KEY-----')) {
    return {
      valid: false,
      error: 'Field "private_key" tidak ditemukan atau bukan format kunci privat PEM yang sah.',
    };
  }

  // Uji penandatanganan RSA-SHA256 secara lokal untuk memastikan private_key tidak rusak
  try {
    const signer = crypto.createSign('RSA-SHA256');
    signer.update('examguard-sa-key-check');
    signer.end();
    signer.sign(privateKey);
  } catch (err) {
    return {
      valid: false,
      error: 'Private key RSA tidak valid atau rusak: ' + (err?.message || 'gagal dibaca'),
    };
  }

  return {
    valid: true,
    data: {
      project_id: projectId,
      client_email: clientEmail,
      private_key: privateKey,
    },
  };
}

/**
 * Buat signed JWT assertion (RS256) untuk OAuth 2.0 Service Account Google.
 */
function createServiceAccountJwt({ client_email, private_key }, scopes = DEFAULT_GOOGLE_SA_SCOPES, nowSec = Math.floor(Date.now() / 1000)) {
  const scopeList = Array.isArray(scopes) && scopes.length > 0 ? scopes : DEFAULT_GOOGLE_SA_SCOPES;
  const header = { alg: 'RS256', typ: 'JWT' };
  const payload = {
    iss: client_email,
    scope: scopeList.join(' '),
    aud: GOOGLE_OAUTH_TOKEN_URL,
    iat: nowSec,
    exp: nowSec + 3600,
  };

  const signingInput = `${base64UrlEncode(JSON.stringify(header))}.${base64UrlEncode(JSON.stringify(payload))}`;
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(signingInput);
  signer.end();
  const signature = signer.sign(private_key);

  return `${signingInput}.${base64UrlEncode(signature)}`;
}

/**
 * Tukar JWT menjadi OAuth2 Access Token Google (dengan cache memori ~50 menit).
 * Mendukung injeksi fetchImpl & forceRefresh untuk keperluan pengujian terisolasi.
 */
async function getServiceAccountAccessToken(saConfig, options = {}) {
  const scopes = Array.isArray(options.scopes) && options.scopes.length > 0
    ? options.scopes
    : DEFAULT_GOOGLE_SA_SCOPES;
  const forceRefresh = Boolean(options.forceRefresh);
  const fetchImpl = options.fetchImpl || global.fetch;

  const clientEmail = String(saConfig?.google_sa_client_email || saConfig?.client_email || '').trim().toLowerCase();
  const privateKey = String(saConfig?.google_sa_private_key || saConfig?.private_key || '').replace(/\\n/g, '\n').trim();

  if (!clientEmail || !privateKey) {
    throw new Error('Google Service Account belum dikonfigurasi. Unggah file JSON Service Account di Pengaturan → Pengaturan Google.');
  }

  const cacheKey = `${clientEmail}::${[...scopes].sort().join(' ')}`;
  const nowMs = Date.now();

  if (!forceRefresh) {
    const cached = tokenCache.get(cacheKey);
    if (cached && cached.expiresAtMs > nowMs + 60_000) {
      return cached.accessToken;
    }
  }

  const assertion = createServiceAccountJwt({ client_email: clientEmail, private_key: privateKey }, scopes);
  const formBody = new URLSearchParams({
    grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
    assertion,
  });

  const resp = await fetchImpl(GOOGLE_OAUTH_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: formBody.toString(),
  });

  const payload = await resp.json().catch(() => ({}));
  if (!resp.ok || !payload.access_token) {
    const errDetail = payload.error_description || payload.error || `HTTP ${resp.status}`;
    throw new Error(`Gagal autentikasi Google Service Account: ${errDetail}`);
  }

  const expiresInSec = Number(payload.expires_in) || 3600;
  // Cache maksimal 50 menit (buffer 10 menit sebelum kedaluwarsa)
  const ttlMs = Math.max(60_000, Math.min((expiresInSec - 600) * 1000, 50 * 60_000));
  tokenCache.set(cacheKey, {
    accessToken: payload.access_token,
    expiresAtMs: nowMs + ttlMs,
  });

  return payload.access_token;
}

function clearServiceAccountTokenCache(clientEmail = '') {
  if (!clientEmail) {
    tokenCache.clear();
    return;
  }
  const prefix = `${String(clientEmail).trim().toLowerCase()}::`;
  for (const key of tokenCache.keys()) {
    if (key.startsWith(prefix)) tokenCache.delete(key);
  }
}

module.exports = {
  GOOGLE_OAUTH_TOKEN_URL,
  DEFAULT_GOOGLE_SA_SCOPES,
  validateServiceAccountJson,
  createServiceAccountJwt,
  getServiceAccountAccessToken,
  clearServiceAccountTokenCache,
};
