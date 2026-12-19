/**
 * ExamGuard Portal Presence & Idle Activity Tracker (Tahap 4)
 *
 * - Per-tab sessionKey (sessionStorage) so multi-tab sessions are deduplicated by user_id on server.
 * - Tracks real user interaction (lastActivityAt) separately from automatic heartbeat (~20s + jitter).
 * - Cleans up presence on logout and tab close (sendBeacon).
 */

import { getAuthToken } from './auth';

const TAB_KEY_STORAGE = 'examguard_tab_session_key';

export function getOrCreateTabSessionKey() {
  if (typeof window === 'undefined') return 'tab_ssr';
  try {
    let key = sessionStorage.getItem(TAB_KEY_STORAGE);
    if (!key) {
      key = `tab_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
      sessionStorage.setItem(TAB_KEY_STORAGE, key);
    }
    return key;
  } catch {
    return `tab_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  }
}

export async function sendPresenceLogout(userId = null) {
  if (typeof window === 'undefined') return;
  const sessionKey = getOrCreateTabSessionKey();
  const payload = JSON.stringify({ userId, sessionKey });
  try {
    await fetch('/api/db/presence/logout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: payload,
      keepalive: true,
    });
  } catch { /* ignore network errors during logout */ }
}

export async function fetchPresenceSummary() {
  try {
    const res = await fetch('/api/db/presence');
    if (res.ok) return await res.json();
  } catch { }
  return null;
}

/**
 * Starts the portal-wide presence heartbeat loop (~20s with +-3s jitter).
 * Returns a cleanup function.
 */
export function startPresenceLoop({ user, getContext, onExpired }) {
  if (typeof window === 'undefined' || !user?.id) return () => {};

  const sessionKey = getOrCreateTabSessionKey();
  let lastActivityAt = Date.now();
  let lastMoveRecord = 0;
  let stopped = false;
  let timerId = null;

  const markActivity = () => {
    lastActivityAt = Date.now();
  };
  const markMouseMove = () => {
    const now = Date.now();
    if (now - lastMoveRecord > 3000) {
      lastMoveRecord = now;
      lastActivityAt = now;
    }
  };

  window.addEventListener('pointerdown', markActivity, { passive: true });
  window.addEventListener('keydown', markActivity, { passive: true });
  window.addEventListener('touchstart', markActivity, { passive: true });
  window.addEventListener('scroll', markActivity, { passive: true });
  window.addEventListener('mousemove', markMouseMove, { passive: true });

  const handlePageHide = () => {
    try {
      let authToken = '';
      try { authToken = localStorage.getItem('examguard_auth_token') || ''; } catch { }
      const blob = new Blob([JSON.stringify({ userId: user.id, sessionKey, authToken })], { type: 'application/json' });
      if (navigator.sendBeacon) {
        navigator.sendBeacon('/api/db/presence/logout', blob);
      }
    } catch { }
  };
  window.addEventListener('pagehide', handlePageHide);

  const sendPing = async () => {
    if (stopped) return;
    const ctx = typeof getContext === 'function' ? (getContext() || {}) : {};
    const currentView = ctx.currentView || (user.role === 'student' ? 'portal' : 'admin');
    // Saat peserta di halaman soal (iframe lintas-domain), segarkan aktivitas agar kebal false-logout
    if (currentView === 'exam') {
      lastActivityAt = Date.now();
    }
    const idleElapsedMs = Math.max(0, Date.now() - lastActivityAt);
    const authToken = getAuthToken();
    try {
      const res = await fetch('/api/db/presence/ping', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(user.role ? { 'X-User-Role': user.role } : {}),
          ...(authToken ? { 'X-Auth-Token': authToken } : {}),
        },
        body: JSON.stringify({
          userId: user.id,
          role: user.role || 'student',
          sessionKey,
          currentView,
          examSessionId: ctx.examSessionId || null,
          lastActivityAt,
          idleElapsedMs,
        }),
      });
      const data = await res.json().catch(() => null);
      if ((res.status === 401 || data?.expired) && data?.reason === 'idle_timeout') {
        stopped = true;
        if (typeof onExpired === 'function') {
          onExpired(data.message || 'Sesi berakhir otomatis karena tidak ada aktivitas.');
        }
        return;
      }
    } catch { /* retry next jittered tick */ }

    if (!stopped) {
      const jitterMs = Math.floor(Math.random() * 6000) - 3000; // 20s +- 3s
      timerId = setTimeout(sendPing, 20000 + jitterMs);
    }
  };

  sendPing();

  return () => {
    stopped = true;
    if (timerId) clearTimeout(timerId);
    window.removeEventListener('pointerdown', markActivity);
    window.removeEventListener('keydown', markActivity);
    window.removeEventListener('touchstart', markActivity);
    window.removeEventListener('scroll', markActivity);
    window.removeEventListener('mousemove', markMouseMove);
    window.removeEventListener('pagehide', handlePageHide);
  };
}
