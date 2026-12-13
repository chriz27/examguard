/**
 * ExamGuard — Penjaga Validitas Origin HTTPS (1x Cek per Perubahan URL HTTPS)
 *
 * - Hanya berjalan ketika aplikasi dibuka melalui HTTPS publik (BUKAN localhost / IP lokal).
 * - Jika URL HTTPS saat ini SAMA dengan origin yang sudah terverifikasi, pengecekan dilewati.
 * - Jika URL HTTPS baru / berubah, cek 1x validitas Google OAuth & Google Cloud Fraud Defense:
 *     * Fraud Defense: uji eksekusi grecaptcha.enterprise.execute() pada domain baru.
 *       Jika valid -> simpan recaptcha_verified_origin = currentOrigin.
 *       Jika gagal / domain belum terdaftar -> nonaktifkan sementara (fallback ke Captcha Mandiri).
 *     * Google OAuth 2.0: jika google_oauth_verified_origin !== currentOrigin ->
 *       nonaktifkan sementara (kredensial tetap disimpan) sampai admin memverifikasi ulang di URL baru.
 */

const CHECKED_STORAGE_PREFIX = 'eg_origin_health_checked::';

export function isLocalHostname(hostname = '') {
  const h = String(hostname || '').trim().toLowerCase();
  if (!h) return true;
  if (h === 'localhost' || h === '127.0.0.1' || h === '::1' || h === '[::1]' || h.endsWith('.local')) {
    return true;
  }
  // Private IPv4: 10.x.x.x, 192.168.x.x, 172.16.x.x - 172.31.x.x, 169.254.x.x
  if (/^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(h)) return true;
  if (/^192\.168\.\d{1,3}\.\d{1,3}$/.test(h)) return true;
  if (/^169\.254\.\d{1,3}\.\d{1,3}$/.test(h)) return true;
  const m172 = h.match(/^172\.(\d{1,3})\.\d{1,3}\.\d{1,3}$/);
  if (m172) {
    const second = Number(m172[1]);
    if (second >= 16 && second <= 31) return true;
  }
  return false;
}

export function isPublicHttpsOrigin() {
  if (typeof window === 'undefined' || !window.location) return false;
  if (window.location.protocol !== 'https:') return false;
  return !isLocalHostname(window.location.hostname);
}

export function getNormalizedCurrentOrigin() {
  if (typeof window === 'undefined' || !window.location) return '';
  return String(window.location.origin || '').replace(/\/+$/, '').toLowerCase();
}

/**
 * Uji apakah Google Cloud Fraud Defense (reCAPTCHA Enterprise) menerima domain HTTPS saat ini.
 */
export function verifyFraudDefenseOnCurrentOrigin(siteKey, timeoutMs = 6500) {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !siteKey) {
      resolve({ valid: false, reason: 'Site Key kosong' });
      return;
    }

    let settled = false;
    const finish = (res) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(res);
    };

    const timer = setTimeout(() => {
      finish({ valid: false, reason: 'Timeout memuat Google Fraud Defense pada domain baru.' });
    }, timeoutMs);

    const runExecute = () => {
      try {
        const enterprise = window.grecaptcha?.enterprise;
        if (!enterprise || typeof enterprise.ready !== 'function') {
          finish({ valid: false, reason: 'Skrip Fraud Defense gagal diinisialisasi.' });
          return;
        }
        enterprise.ready(() => {
          Promise.resolve(enterprise.execute(siteKey, { action: 'ORIGIN_CHECK' }))
            .then((token) => {
              if (token && typeof token === 'string' && token.length > 20) {
                finish({ valid: true, token });
              } else {
                finish({ valid: false, reason: 'Token Fraud Defense tidak valid untuk domain ini.' });
              }
            })
            .catch((err) => {
              finish({ valid: false, reason: err?.message || 'Domain belum terdaftar pada Google Cloud Fraud Defense.' });
            });
        });
      } catch (err) {
        finish({ valid: false, reason: err?.message || 'Gagal menjalankan Fraud Defense.' });
      }
    };

    const scriptId = 'eg-fraud-defense-origin-check';
    const existing = document.querySelector(`script[src*="recaptcha/enterprise.js"]`);
    if (existing && window.grecaptcha?.enterprise) {
      runExecute();
      return;
    }

    const old = document.getElementById(scriptId);
    if (old) old.remove();

    const script = document.createElement('script');
    script.id = scriptId;
    script.src = `https://www.google.com/recaptcha/enterprise.js?render=${encodeURIComponent(siteKey)}`;
    script.async = true;
    script.defer = true;
    script.onload = () => setTimeout(runExecute, 250);
    script.onerror = () => finish({ valid: false, reason: 'Gagal mengunduh skrip Google Fraud Defense.' });
    document.head.appendChild(script);
  });
}

let inFlightOriginCheck = null;

/**
 * Jalankan pengecekan 1x ketika membuka aplikasi di URL HTTPS publik yang baru/berubah.
 * Mengembalikan { checked: boolean, changed: boolean, disabledFeatures: string[], updatedInstitution?: object }.
 */
export async function runOnceOriginHealthCheck(institution, { persistUpdate } = {}) {
  if (!institution || !isPublicHttpsOrigin()) {
    return { checked: false, changed: false, disabledFeatures: [] };
  }

  const currentOrigin = getNormalizedCurrentOrigin();
  const oauthActive = Boolean(institution.google_oauth_enabled && institution.google_client_id);
  const fraudActive = Boolean(institution.recaptcha_enabled && institution.recaptcha_site_key);

  if (!oauthActive && !fraudActive) {
    return { checked: false, changed: false, disabledFeatures: [] };
  }

  const savedOAuthOrigin = String(institution.google_oauth_verified_origin || '').replace(/\/+$/, '').toLowerCase();
  const savedFraudOrigin = String(institution.recaptcha_verified_origin || '').replace(/\/+$/, '').toLowerCase();

  const needsOAuthCheck = oauthActive && savedOAuthOrigin !== currentOrigin;
  const needsFraudCheck = fraudActive && savedFraudOrigin !== currentOrigin;

  // Jika keduanya sudah terverifikasi pada origin HTTPS ini -> tidak perlu pengecekan lagi!
  if (!needsOAuthCheck && !needsFraudCheck) {
    return { checked: false, changed: false, disabledFeatures: [] };
  }

  const sessionFlagKey = `${CHECKED_STORAGE_PREFIX}${currentOrigin}`;
  try {
    if (window.sessionStorage.getItem(sessionFlagKey) === 'done') {
      return { checked: false, changed: false, disabledFeatures: [] };
    }
  } catch { /* ignore */ }

  if (inFlightOriginCheck) return inFlightOriginCheck;

  inFlightOriginCheck = (async () => {
    const patch = {};
    const disabledFeatures = [];
    let changed = false;

    // 1. Cek Google OAuth 2.0: origin HTTPS baru belum pernah diverifikasi -> nonaktifkan sementara
    if (needsOAuthCheck) {
      patch.google_oauth_enabled = false;
      patch.google_oauth_verified = false;
      disabledFeatures.push('Google OAuth 2.0 (SSO)');
      changed = true;
    }

    // 2. Cek Google Cloud Fraud Defense: uji langsung apakah domain baru diterima Google
    if (needsFraudCheck) {
      const check = await verifyFraudDefenseOnCurrentOrigin(institution.recaptcha_site_key);
      if (check.valid) {
        patch.recaptcha_verified_origin = currentOrigin;
        changed = true;
      } else {
        patch.recaptcha_enabled = false;
        disabledFeatures.push('Google Cloud Fraud Defense');
        changed = true;
      }
    }

    try {
      window.sessionStorage.setItem(sessionFlagKey, 'done');
    } catch { /* ignore */ }

    let updatedInstitution = { ...institution, ...patch };
    if (changed && typeof persistUpdate === 'function') {
      try {
        const res = await persistUpdate(updatedInstitution);
        if (res && typeof res === 'object') {
          updatedInstitution = { ...updatedInstitution, ...res };
        }
      } catch { /* ignore */ }
    }

    return {
      checked: true,
      changed,
      disabledFeatures,
      currentOrigin,
      updatedInstitution,
    };
  })().finally(() => {
    inFlightOriginCheck = null;
  });

  return inFlightOriginCheck;
}
