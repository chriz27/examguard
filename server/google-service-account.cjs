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

// ─── Google Forms API v1 Helpers (Fase 2) ────────────────────────────────────
// Cache respon per formId (TTL default 20 detik) agar aman untuk 1.000 peserta
const formResponseCache = new Map();

/**
 * Ekstrak Form ID resmi dari URL Editor Google Form atau ID mentah.
 * Catatan Google Forms API:
 *   - VALID  : https://docs.google.com/forms/d/<FORM_ID>/edit
 *   - INVALID: https://docs.google.com/forms/d/e/1FAIpQL.../viewform (responder URL)
 */
function extractGoogleFormId(rawInput) {
  const input = String(rawInput || '').trim();
  if (!input) {
    return { ok: false, error: 'URL Editor Google Form atau Form ID belum diisi.' };
  }

  // Deteksi URL responder publik (/forms/d/e/1FAIpQL...)
  if (/\/forms\/d\/e\//i.test(input) || /^1FAIpQL/i.test(input)) {
    return {
      ok: false,
      isResponderUrl: true,
      error: 'Link yang ditempel adalah link publik siswa (/forms/d/e/...). Google Forms API membutuhkan link editor (/forms/d/<FORM_ID>/edit) yang sudah dibagikan ke email bot Service Account.',
    };
  }

  const editorMatch = input.match(/\/forms\/d\/([a-zA-Z0-9_-]{15,})/);
  if (editorMatch && editorMatch[1]) {
    return { ok: true, formId: editorMatch[1] };
  }

  // Raw Form ID (tanpa slash)
  if (/^[a-zA-Z0-9_-]{15,120}$/.test(input)) {
    return { ok: true, formId: input };
  }

  return {
    ok: false,
    error: 'Format Google Form ID / URL Editor tidak dikenali. Gunakan link editor seperti https://docs.google.com/forms/d/<FORM_ID>/edit.',
  };
}

/**
 * Validasi struktur Google Form via GET https://forms.googleapis.com/v1/forms/{formId}
 */
async function validateGoogleForm(saConfig, formUrlOrId, options = {}) {
  const extracted = extractGoogleFormId(formUrlOrId);
  if (!extracted.ok) {
    throw new Error(extracted.error);
  }
  const fetchImpl = options.fetchImpl || global.fetch;
  const accessToken = await getServiceAccountAccessToken(saConfig, {
    fetchImpl,
    scopes: ['https://www.googleapis.com/auth/forms.body.readonly'],
  });

  const formId = extracted.formId;
  const url = `https://forms.googleapis.com/v1/forms/${encodeURIComponent(formId)}`;
  const resp = await fetchImpl(url, {
    method: 'GET',
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  const data = await resp.json().catch(() => ({}));

  if (!resp.ok || data.error) {
    const code = Number(data?.error?.code || resp.status || 400);
    const botEmail = saConfig?.google_sa_client_email || saConfig?.client_email || '';
    if (code === 403 || code === 404) {
      throw new Error(
        `Akses Google Form ditolak (HTTP ${code}). Pastikan Google Form sudah dibagikan (Tambahkan Kolaborator/Editor) ke email bot: ${botEmail}`
      );
    }
    throw new Error(`Google Forms API: ${data?.error?.message || `HTTP ${code}`}`);
  }

  const items = Array.isArray(data.items) ? data.items : [];
  let questionCount = 0;
  let validQuestionCount = 0;
  let maxScore = 0;
  const checkQuestion = (q) => {
    if (!q) return;
    questionCount++;
    const pts = Number(q?.grading?.pointValue || 0);
    const answers = q?.grading?.correctAnswers?.answers;
    const hasKey = Array.isArray(answers) && answers.length > 0;
    if (!Number.isNaN(pts) && pts > 0) {
      maxScore += pts;
      if (hasKey) validQuestionCount++;
    }
  };
  for (const it of items) {
    if (!it) continue;
    if (it.questionItem?.question) {
      checkQuestion(it.questionItem.question);
    } else if (Array.isArray(it.questionGroupItem?.questions)) {
      for (const q of it.questionGroupItem.questions) {
        checkQuestion(q);
      }
    }
  }
  const isQuiz = Boolean(data?.settings?.quizSettings?.isQuiz);
  const title = String(data?.info?.title || data?.info?.documentTitle || 'Tanpa Judul').trim();
  const responderUri = String(data?.responderUri || '').trim();

  return {
    formId,
    title,
    questionCount,
    validQuestionCount,
    totalItems: items.length,
    isQuiz,
    maxScore,
    responderUri,
  };
}

/**
 * Tarik daftar respon Google Form dengan Server Cache TTL 20 detik (aman untuk 1.000 peserta).
 * Mengembalikan { formId, fromCache, fetchedAt, responses: [{ responseId, respondentEmail, lastSubmittedTime, totalScore, textValues }] }.
 */
async function fetchGoogleFormResponses(saConfig, formUrlOrId, options = {}) {
  const extracted = extractGoogleFormId(formUrlOrId);
  if (!extracted.ok) {
    throw new Error(extracted.error);
  }
  const formId = extracted.formId;
  const ttlMs = Number(options.ttlMs) > 0 ? Number(options.ttlMs) : 20_000;
  const forceRefresh = Boolean(options.forceRefresh);
  const fetchImpl = options.fetchImpl || global.fetch;
  const nowMs = Date.now();

  if (!forceRefresh) {
    const cached = formResponseCache.get(formId);
    if (cached && cached.expiresAtMs > nowMs) {
      return {
        formId,
        fromCache: true,
        fetchedAt: cached.fetchedAt,
        responses: cached.responses,
      };
    }
  }

  const accessToken = await getServiceAccountAccessToken(saConfig, {
    fetchImpl,
    scopes: ['https://www.googleapis.com/auth/forms.responses.readonly'],
  });

  const collected = [];
  let pageToken = '';
  let guardPages = 0;

  while (guardPages < 15) {
    guardPages++;
    const qs = pageToken ? `?pageSize=500&pageToken=${encodeURIComponent(pageToken)}` : '?pageSize=500';
    const url = `https://forms.googleapis.com/v1/forms/${encodeURIComponent(formId)}/responses${qs}`;
    const resp = await fetchImpl(url, {
      method: 'GET',
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    const data = await resp.json().catch(() => ({}));

    if (!resp.ok || data.error) {
      const code = Number(data?.error?.code || resp.status || 400);
      const botEmail = saConfig?.google_sa_client_email || saConfig?.client_email || '';
      if (code === 403 || code === 404) {
        throw new Error(
          `Akses respon Google Form ditolak (HTTP ${code}). Pastikan Google Form sudah dibagikan (Kolaborator/Editor) ke email bot: ${botEmail}`
        );
      }
      throw new Error(`Google Forms API Responses: ${data?.error?.message || `HTTP ${code}`}`);
    }

    const batch = Array.isArray(data.responses) ? data.responses : [];
    for (const r of batch) {
      const textValues = [];
      if (r.answers && typeof r.answers === 'object') {
        for (const ans of Object.values(r.answers)) {
          const vals = ans?.textAnswers?.answers;
          if (Array.isArray(vals)) {
            for (const v of vals) {
              const s = String(v?.value || '').trim();
              if (s) textValues.push(s);
            }
          }
        }
      }
      collected.push({
        responseId: String(r.responseId || ''),
        respondentEmail: String(r.respondentEmail || '').trim().toLowerCase(),
        createTime: String(r.createTime || ''),
        lastSubmittedTime: String(r.lastSubmittedTime || r.createTime || ''),
        totalScore: r.totalScore !== undefined && r.totalScore !== null ? Number(r.totalScore) : null,
        textValues,
      });
    }

    if (data.nextPageToken) {
      pageToken = String(data.nextPageToken);
    } else {
      break;
    }
  }

  const fetchedAt = new Date(nowMs).toISOString();
  formResponseCache.set(formId, {
    expiresAtMs: nowMs + ttlMs,
    fetchedAt,
    responses: collected,
  });

  return {
    formId,
    fromCache: false,
    fetchedAt,
    responses: collected,
  };
}

function clearFormResponseCache(formId = '') {
  if (!formId) {
    formResponseCache.clear();
    return;
  }
  formResponseCache.delete(String(formId).trim());
}

// ─── Google Sheets API v4 Helpers (Fase 3 — Private Read & Write) ────────────

function extractSpreadsheetId(rawInput) {
  const input = String(rawInput || '').trim();
  if (!input) {
    return { ok: false, error: 'URL atau ID Google Spreadsheet belum diisi.' };
  }
  const urlMatch = input.match(/\/spreadsheets\/d\/([a-zA-Z0-9_-]{15,})/);
  if (urlMatch && urlMatch[1]) {
    return { ok: true, spreadsheetId: urlMatch[1] };
  }
  const idMatch = input.match(/^([a-zA-Z0-9_-]{20,120})$/);
  if (idMatch && idMatch[1]) {
    return { ok: true, spreadsheetId: idMatch[1] };
  }
  return {
    ok: false,
    error: 'Format URL / ID Google Spreadsheet tidak valid. Tempel link seperti https://docs.google.com/spreadsheets/d/<ID>/edit.',
  };
}

function sanitizeSheetTitle(rawTitle, fallback = 'Rekap_ExamGuard') {
  const cleaned = String(rawTitle || '')
    .replace(/[\\/?*[\]:]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80);
  return cleaned || fallback;
}

function escapeCsvCell(val) {
  const s = String(val === null || val === undefined ? '' : val).trim();
  if (s.includes(',') || s.includes('"') || s.includes('\n') || s.includes('\r')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function formatSheetsApiError(code, rawMsg, botEmail = '') {
  const msg = String(rawMsg || '').trim();
  const lower = msg.toLowerCase();
  if (lower.includes('has not been used') || lower.includes('is disabled') || lower.includes('service_disabled')) {
    return `Google Sheets API belum diaktifkan di Google Cloud Console! Buka APIs & Services → Library → cari "Google Sheets API" → klik Enable, lalu coba lagi dalam 1–2 menit. (Detail Google: ${msg})`;
  }
  if (Number(code) === 403 || Number(code) === 404) {
    return `Akses Spreadsheet ditolak (HTTP ${code}). Pastikan file Spreadsheet sudah dibagikan (Share) ke email bot: ${botEmail}${msg ? ` — Detail Google: ${msg}` : ''}`;
  }
  return `Google Sheets API: ${msg || `HTTP ${code}`}`;
}

async function getSpreadsheetMetadata(saConfig, spreadsheetUrlOrId, options = {}) {
  const extracted = extractSpreadsheetId(spreadsheetUrlOrId);
  if (!extracted.ok) throw new Error(extracted.error);
  const fetchImpl = options.fetchImpl || global.fetch;
  const accessToken = await getServiceAccountAccessToken(saConfig, {
    fetchImpl,
    scopes: ['https://www.googleapis.com/auth/spreadsheets'],
  });

  const sid = extracted.spreadsheetId;
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(sid)}?fields=properties.title,sheets.properties(sheetId,title,gridProperties)`;
  const resp = await fetchImpl(url, {
    method: 'GET',
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok || data.error) {
    const code = Number(data?.error?.code || resp.status || 400);
    const botEmail = saConfig?.google_sa_client_email || saConfig?.client_email || '';
    throw new Error(formatSheetsApiError(code, data?.error?.message, botEmail));
  }

  const sheets = (Array.isArray(data.sheets) ? data.sheets : []).map((s) => ({
    sheetId: s?.properties?.sheetId ?? 0,
    title: String(s?.properties?.title || 'Sheet1'),
    rowCount: s?.properties?.gridProperties?.rowCount ?? 0,
  }));

  return {
    spreadsheetId: sid,
    title: String(data?.properties?.title || 'Tanpa Judul'),
    sheets,
  };
}

async function pushRecapToGoogleSheet(saConfig, { spreadsheetUrl, sheetTitle, rows }, options = {}) {
  const fetchImpl = options.fetchImpl || global.fetch;
  const meta = await getSpreadsheetMetadata(saConfig, spreadsheetUrl, { fetchImpl });
  const targetTitle = sanitizeSheetTitle(sheetTitle, 'Rekap_ExamGuard');
  const accessToken = await getServiceAccountAccessToken(saConfig, {
    fetchImpl,
    scopes: ['https://www.googleapis.com/auth/spreadsheets'],
  });

  const existingTab = meta.sheets.find((s) => s.title.toLowerCase() === targetTitle.toLowerCase());
  const finalTitle = existingTab ? existingTab.title : targetTitle;
  let createdTab = false;

  if (!existingTab) {
    const addUrl = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(meta.spreadsheetId)}:batchUpdate`;
    const addResp = await fetchImpl(addUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        requests: [{ addSheet: { properties: { title: finalTitle } } }],
      }),
    });
    const addData = await addResp.json().catch(() => ({}));
    if (!addResp.ok || addData.error) {
      const code = Number(addData?.error?.code || addResp.status || 400);
      const botEmail = saConfig?.google_sa_client_email || saConfig?.client_email || '';
      if (code === 403) {
        throw new Error(`Bot tidak memiliki izin tulis (Editor) pada Spreadsheet. Ubah hak akses ${botEmail} menjadi Editor.`);
      }
      throw new Error(`Gagal membuat tab "${finalTitle}": ${addData?.error?.message || `HTTP ${code}`}`);
    }
    createdTab = true;
  } else {
    // Kosongkan isi tab lama sebelum menulis ulang agar tidak menyisakan baris basi
    const clearRange = encodeURIComponent(`'${finalTitle.replace(/'/g, "''")}'!A:Z`);
    const clearUrl = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(meta.spreadsheetId)}/values/${clearRange}:clear`;
    await fetchImpl(clearUrl, {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
      body: '{}',
    });
  }

  const writeRange = encodeURIComponent(`'${finalTitle.replace(/'/g, "''")}'!A1`);
  const writeUrl = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(meta.spreadsheetId)}/values/${writeRange}?valueInputOption=USER_ENTERED`;
  const writeResp = await fetchImpl(writeUrl, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      majorDimension: 'ROWS',
      values: Array.isArray(rows) ? rows : [],
    }),
  });
  const writeData = await writeResp.json().catch(() => ({}));
  if (!writeResp.ok || writeData.error) {
    const code = Number(writeData?.error?.code || writeResp.status || 400);
    const botEmail = saConfig?.google_sa_client_email || saConfig?.client_email || '';
    if (code === 403) {
      throw new Error(`Bot tidak memiliki izin tulis (Editor) pada Spreadsheet. Ubah hak akses ${botEmail} menjadi Editor.`);
    }
    throw new Error(`Gagal menulis rekap ke Google Sheets: ${writeData?.error?.message || `HTTP ${code}`}`);
  }

  return {
    spreadsheetId: meta.spreadsheetId,
    spreadsheetTitle: meta.title,
    sheetTitle: finalTitle,
    createdTab,
    updatedRows: writeData.updatedRows ?? (Array.isArray(rows) ? rows.length : 0),
  };
}

async function fetchStudentsFromGoogleSheet(saConfig, { spreadsheetUrl, sheetTitle = '' }, options = {}) {
  const fetchImpl = options.fetchImpl || global.fetch;
  const meta = await getSpreadsheetMetadata(saConfig, spreadsheetUrl, { fetchImpl });
  const chosenTab = sheetTitle && meta.sheets.some((s) => s.title === sheetTitle)
    ? sheetTitle
    : (meta.sheets[0]?.title || 'Sheet1');

  const accessToken = await getServiceAccountAccessToken(saConfig, {
    fetchImpl,
    scopes: ['https://www.googleapis.com/auth/spreadsheets'],
  });

  const range = encodeURIComponent(`'${chosenTab.replace(/'/g, "''")}'!A1:Z2500`);
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(meta.spreadsheetId)}/values/${range}?valueRenderOption=FORMATTED_VALUE`;
  const resp = await fetchImpl(url, {
    method: 'GET',
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok || data.error) {
    throw new Error(`Google Sheets API: ${data?.error?.message || `HTTP ${resp.status}`}`);
  }

  const values = Array.isArray(data.values) ? data.values : [];
  const nonEmptyRows = values.filter((row) => Array.isArray(row) && row.some((c) => String(c || '').trim() !== ''));
  const csvLines = nonEmptyRows.map((row) => row.map(escapeCsvCell).join(','));

  return {
    spreadsheetId: meta.spreadsheetId,
    spreadsheetTitle: meta.title,
    sheetTitle: chosenTab,
    sheets: meta.sheets,
    rowCount: Math.max(0, nonEmptyRows.length - 1),
    csvText: csvLines.join('\n'),
  };
}

function indexToColLetter(idx) {
  let n = Number(idx);
  if (Number.isNaN(n) || n < 0) return '';
  let letter = '';
  while (n >= 0) {
    letter = String.fromCharCode((n % 26) + 65) + letter;
    n = Math.floor(n / 26) - 1;
  }
  return letter;
}

/**
 * Validasi koneksi Google Spreadsheet & deteksi kolom header (Email, Timestamp, Skor).
 * Jika ada nama kolom ganda, selalu memilih kolom PERTAMA dari kiri.
 */
async function validateGoogleSpreadsheet(saConfig, spreadsheetUrlOrId, options = {}) {
  const fetchImpl = options.fetchImpl || global.fetch;
  const meta = await getSpreadsheetMetadata(saConfig, spreadsheetUrlOrId, { fetchImpl });
  const preferredTab =
    meta.sheets.find((s) => /form\s*responses|jawaban\s*formulir/i.test(s.title))?.title ||
    meta.sheets[0]?.title ||
    'Sheet1';

  const accessToken = await getServiceAccountAccessToken(saConfig, {
    fetchImpl,
    scopes: ['https://www.googleapis.com/auth/spreadsheets'],
  });

  const range = encodeURIComponent(`'${preferredTab.replace(/'/g, "''")}'!A1:Z2`);
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(meta.spreadsheetId)}/values/${range}?valueRenderOption=FORMATTED_VALUE`;
  const resp = await fetchImpl(url, {
    method: 'GET',
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok || data.error) {
    throw new Error(`Google Sheets API: ${data?.error?.message || `HTTP ${resp.status}`}`);
  }

  const rows = Array.isArray(data.values) ? data.values : [];
  const rawHeaders = Array.isArray(rows[0]) ? rows[0].map((h) => String(h || '').trim()) : [];
  const lowerHeaders = rawHeaders.map((h) => h.toLowerCase());

  // Selalu ambil indeks PERTAMA yang cocok (findIndex)
  const emailIdx = lowerHeaders.findIndex((h) => h.includes('email') || h.includes('surel') || h.includes('username'));
  const timestampIdx = lowerHeaders.findIndex((h) => h.includes('timestamp') || h.includes('waktu') || h.includes('tanggal'));
  const scoreIdx = lowerHeaders.findIndex((h) => h.includes('score') || h.includes('skor') || h.includes('total point') || h.includes('nilai') || h.includes('poin'));

  const detectedColumns = {
    email: emailIdx >= 0 ? { index: emailIdx, col: indexToColLetter(emailIdx), header: rawHeaders[emailIdx] } : null,
    timestamp: timestampIdx >= 0 ? { index: timestampIdx, col: indexToColLetter(timestampIdx), header: rawHeaders[timestampIdx] } : null,
    score: scoreIdx >= 0 ? { index: scoreIdx, col: indexToColLetter(scoreIdx), header: rawHeaders[scoreIdx] } : null,
  };

  const missingColumns = [];
  if (!detectedColumns.email) missingColumns.push('Email Address');
  if (!detectedColumns.timestamp) missingColumns.push('Timestamp');
  if (!detectedColumns.score) missingColumns.push('Score / Skor');

  return {
    spreadsheetId: meta.spreadsheetId,
    title: meta.title,
    sheetTitle: preferredTab,
    sheetCount: meta.sheets.length,
    headersCount: rawHeaders.length,
    detectedColumns,
    missingColumns,
    isHeaderValid: Boolean(detectedColumns.email && detectedColumns.score),
  };
}

/**
 * Cek status aktivasi (Enable/Disable) Google Forms API v1 & Google Sheets API v4
 * pada Google Cloud Project milik Service Account tanpa memerlukan ID Form/Sheet tertentu.
 */
async function checkGoogleApisStatus(saConfig, options = {}) {
  const fetchImpl = options.fetchImpl || global.fetch;
  const projectId = String(saConfig?.google_sa_project_id || saConfig?.project_id || '').trim();
  const accessToken = await getServiceAccountAccessToken(saConfig, {
    fetchImpl,
    forceRefresh: true,
    scopes: [
      'https://www.googleapis.com/auth/forms.body.readonly',
      'https://www.googleapis.com/auth/spreadsheets',
    ],
  });

  const probeApi = async (name, serviceId, probeUrl) => {
    const enableUrl = projectId
      ? `https://console.cloud.google.com/apis/library/${serviceId}?project=${encodeURIComponent(projectId)}`
      : `https://console.cloud.google.com/apis/library/${serviceId}`;
    try {
      const resp = await fetchImpl(probeUrl, {
        method: 'GET',
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const data = await resp.json().catch(() => ({}));
      const code = Number(data?.error?.code || resp.status || 0);
      const rawMsg = String(data?.error?.message || '').trim();
      const lower = rawMsg.toLowerCase();
      const isDisabled =
        code === 403 &&
        (lower.includes('has not been used') ||
          lower.includes('is disabled') ||
          lower.includes('service_disabled') ||
          lower.includes('accessnotconfigured'));

      if (isDisabled) {
        return {
          name,
          serviceId,
          enabled: false,
          status: 'disabled',
          message: `${name} belum diaktifkan (Disabled) di Google Cloud Console.`,
          detail: rawMsg,
          enableUrl,
        };
      }
      if (code === 404 || code === 400 || resp.ok) {
        return {
          name,
          serviceId,
          enabled: true,
          status: 'enabled',
          message: `${name} aktif dan merespons normal.`,
          detail: '',
          enableUrl,
        };
      }
      return {
        name,
        serviceId,
        enabled: false,
        status: 'error',
        message: `${name} mengembalikan HTTP ${code}: ${rawMsg || 'Tidak dapat diverifikasi.'}`,
        detail: rawMsg,
        enableUrl,
      };
    } catch (err) {
      return {
        name,
        serviceId,
        enabled: false,
        status: 'error',
        message: `Gagal menghubungi ${name}: ${err?.message || 'Koneksi bermasalah'}`,
        detail: '',
        enableUrl,
      };
    }
  };

  const [formsApi, sheetsApi] = await Promise.all([
    probeApi('Google Forms API', 'forms.googleapis.com', 'https://forms.googleapis.com/v1/forms/__examguard_api_probe__'),
    probeApi('Google Sheets API', 'sheets.googleapis.com', 'https://sheets.googleapis.com/v4/spreadsheets/__examguard_api_probe__?fields=spreadsheetId'),
  ]);

  return {
    projectId,
    formsApi,
    sheetsApi,
    allEnabled: Boolean(formsApi.enabled && sheetsApi.enabled),
    checkedAt: new Date().toISOString(),
  };
}

module.exports = {
  GOOGLE_OAUTH_TOKEN_URL,
  DEFAULT_GOOGLE_SA_SCOPES,
  validateServiceAccountJson,
  createServiceAccountJwt,
  getServiceAccountAccessToken,
  clearServiceAccountTokenCache,
  extractGoogleFormId,
  validateGoogleForm,
  fetchGoogleFormResponses,
  clearFormResponseCache,
  extractSpreadsheetId,
  formatSheetsApiError,
  sanitizeSheetTitle,
  getSpreadsheetMetadata,
  pushRecapToGoogleSheet,
  fetchStudentsFromGoogleSheet,
  validateGoogleSpreadsheet,
  checkGoogleApisStatus,
};
