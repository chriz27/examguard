const KEY = 'examguard_auth_token';

export function getAuthToken() {
  try {
    return typeof localStorage !== 'undefined' ? (localStorage.getItem(KEY) || '') : '';
  } catch {
    return '';
  }
}

export function setAuthToken(token) {
  try {
    if (typeof localStorage === 'undefined') return;
    if (token) localStorage.setItem(KEY, String(token));
    else localStorage.removeItem(KEY);
  } catch { }
}

// Sisipkan token sesi ke semua request API
const rawFetch = window.fetch.bind(window);
window.fetch = (input, options = {}) => {
  const token = getAuthToken();
  if (token && typeof input === 'string' && input.startsWith('/api/')) {
    const headers = new Headers(options.headers || {});
    headers.set('X-Auth-Token', token);
    return rawFetch(input, { ...options, headers });
  }
  return rawFetch(input, options);
};

export async function serverLogin(username, password, deviceId = '') {
  localStorage.removeItem(KEY);
  try {
    const res = await fetch('/api/db/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password, deviceId }),
    });
    if (res.status === 404) return { unsupported: true };
    const data = await res.json();
    if (!res.ok || !data.token) return { ok: false, message: data.error || 'Login gagal.' };
    setAuthToken(data.token);
    return { ok: true, user: data.user || null, role: data.role || null };
  } catch {
    return { ok: false, message: 'Server tidak dapat dihubungi.' };
  }
}

export async function serverQrLogin(loginToken, deviceId = '') {
  localStorage.removeItem(KEY);
  try {
    const res = await fetch('/api/db/auth/qr-login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ loginToken, deviceId }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.token) return { ok: false, message: data.error || 'QR Code / Token kartu ujian tidak dikenali.' };
    setAuthToken(data.token);
    return { ok: true, user: data.user || null, role: data.role || null };
  } catch {
    return { ok: false, message: 'Server tidak dapat dihubungi.' };
  }
}

export async function serverLogout() {
  try {
    await fetch('/api/db/auth/logout', { method: 'POST' });
  } catch { /* abaikan */ }
  localStorage.removeItem(KEY);
  // Jangan tinggalkan data sensitif di perangkat bersama
  ['examguard_users', 'examguard_attempts', 'examguard_attendance', 'examguard_exam_sessions', 'examguard_institution']
    .forEach((k) => { try { localStorage.removeItem(k); } catch { } });
  try { sessionStorage.removeItem('examguard_student_session'); } catch { }
}
