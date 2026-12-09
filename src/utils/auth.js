const KEY = 'examguard_auth_token';

// Sisipkan token sesi ke semua request API
const rawFetch = window.fetch.bind(window);
window.fetch = (input, options = {}) => {
  const token = localStorage.getItem(KEY);
  if (token && typeof input === 'string' && input.startsWith('/api/')) {
    const headers = new Headers(options.headers || {});
    headers.set('X-Auth-Token', token);
    return rawFetch(input, { ...options, headers });
  }
  return rawFetch(input, options);
};

export async function serverLogin(username, password) {
  localStorage.removeItem(KEY);
  try {
    const res = await fetch('/api/db/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    });
    // Backend Node (dev) belum punya endpoint ini
    if (res.status === 404) return { unsupported: true };
    const data = await res.json();
    if (!res.ok || !data.token) return { ok: false, message: data.error || 'Login gagal.' };
    localStorage.setItem(KEY, data.token);
    return { ok: true };
  } catch {
    return { ok: false, message: 'Server tidak dapat dihubungi.' };
  }
}

export async function serverLogout() {
  try {
    await fetch('/api/db/auth/logout', { method: 'POST' });
  } catch { /* abaikan */ }
  localStorage.removeItem(KEY);
  // Jangan tinggalkan data di perangkat bersama
  ['examguard_users', 'examguard_attempts', 'examguard_attendance', 'examguard_exam_sessions']
    .forEach((k) => localStorage.removeItem(k));
}
