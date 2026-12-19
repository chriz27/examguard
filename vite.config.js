import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { createServer } from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const googleSA = require('./server/google-service-account.cjs');

/**
 * ExamGuard SQLite + WebSocket Real-Time Plugin
 *
 * Menyediakan:
 *  - REST API ke SQLite via /api/db/* (semua operasi CRUD)
 *  - WebSocket server (ws://<host>:5174) untuk push real-time ke semua klien
 *  - Migrasi otomatis dari .examguard-db.json ke SQLite (sekali jalan)
 */
function examGuardSQLitePlugin() {
  let dbApi, broadcast, setWss;

  let activeWss = null;

  function loadDb() {
    try {
      const dbPath = path.resolve(process.cwd(), 'server/db.cjs');
      delete require.cache[dbPath];
      const dbModule = require(dbPath);
      dbApi = dbModule.dbApi;
      broadcast = dbModule.broadcast;
      setWss = dbModule.setWss;
      if (activeWss && typeof setWss === 'function') {
        setWss(activeWss);
      }
      return true;
    } catch (err) {
      console.error('[ExamGuard DB] Gagal memuat SQLite engine:', err.message);
      console.error('[ExamGuard DB] Pastikan sudah menjalankan: npm install');
      return false;
    }
  }

  function setupWebSocketServer(httpServer) {
    let WebSocket;
    try {
      WebSocket = require('ws');
    } catch {
      console.warn('[ExamGuard WS] Package "ws" belum terinstall. npm install diperlukan.');
      return;
    }

    const WS_PORT = 5174;
    const wss = new WebSocket.Server({ port: WS_PORT });
    activeWss = wss;
    setWss(wss);

    wss.on('connection', (ws, req) => {
      const clientIp = req.socket.remoteAddress;
      console.log(`[ExamGuard WS] Klien terhubung: ${clientIp} (total: ${wss.clients.size})`);

      // Koneksi WS ringan (anti bocor finish_token & secret instansi); klien mengambil data sesuai role via REST
      try {
        const activeBroadcast = dbApi.getActiveBroadcast ? dbApi.getActiveBroadcast() : null;
        if (activeBroadcast) {
          ws.send(JSON.stringify({ event: 'broadcast_updated', data: { broadcast: activeBroadcast }, timestamp: Date.now() }));
        }
      } catch (e) {
        console.error('[ExamGuard WS] Gagal mengirim activeBroadcast:', e.message);
      }

      ws.on('message', (msg) => {
        // Client bisa mengirim heartbeat
        try {
          const parsed = JSON.parse(msg);
          if (parsed.type === 'ping') {
            ws.send(JSON.stringify({ event: 'pong', timestamp: Date.now() }));
          }
        } catch {}
      });

      ws.on('close', () => {
        console.log(`[ExamGuard WS] Klien terputus (remaining: ${wss.clients.size})`);
      });

      ws.on('error', (err) => {
        console.warn('[ExamGuard WS] Error klien:', err.message);
      });
    });

    wss.on('error', (err) => {
      console.error('[ExamGuard WS] Server error:', err.message);
    });

    console.log(`[ExamGuard WS] WebSocket server aktif di port ${WS_PORT}`);
  }

  /**
   * Parse body request JSON secara async
   */
  function parseBody(req) {
    return new Promise((resolve, reject) => {
      let body = '';
      req.on('data', chunk => { body += chunk; });
      req.on('end', () => {
        try {
          resolve(body ? JSON.parse(body) : {});
        } catch {
          resolve({});
        }
      });
      req.on('error', reject);
    });
  }

  /**
   * Kirim response JSON
   */
  function sendJson(res, statusCode, data) {
    res.statusCode = statusCode;
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-User-Role, X-Auth-Token, Authorization');
    res.end(JSON.stringify(data));
  }

  /**
   * Router utama API
   * Semua endpoint: /api/db/<resource>
   */
  async function handleApiRequest(req, res) {
    // CORS pre-flight
    if (req.method === 'OPTIONS') {
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-User-Role, X-Auth-Token, Authorization');
      res.statusCode = 204;
      res.end();
      return;
    }

    if (!req) return;
    const rawUrl = req.url || '';
    const url = rawUrl.split('?')[0];
    const method = req.method || 'GET';
    const headers = req.headers || {};
    const authToken = String((req.headers && req.headers['x-auth-token']) || (headers && headers['x-auth-token']) || '').trim();
    const authSession = dbApi.resolveAuthSession(authToken);
    const callerRole = authSession ? authSession.role : null;
    const callerId = authSession ? authSession.userId : null;
    const isStaff = callerRole === 'admin' || callerRole === 'proctor';

    try {
      let body = {};
      if (method === 'POST' || method === 'PUT') {
        body = await parseBody(req);
      }

      // ── /api/db/auth/login, qr-login, logout (Step 2) ───────────────────
      if (url === '/api/db/auth/login' && method === 'POST') {
        const result = dbApi.authenticateCredentials(body.username, body.password, body.deviceId || body.device_id || '');
        return sendJson(res, result.statusCode || (result.ok ? 200 : 401), result);
      }
      if (url === '/api/db/auth/qr-login' && method === 'POST') {
        const result = dbApi.authenticateQrToken(body.loginToken || body.token || '', body.deviceId || body.device_id || '');
        return sendJson(res, result.statusCode || (result.ok ? 200 : 401), result);
      }
      if (url === '/api/db/auth/logout' && method === 'POST') {
        dbApi.revokeAuthSession(authToken);
        return sendJson(res, 200, { success: true });
      }
      if (url === '/api/db/auth/me' && method === 'GET') {
        if (!authSession || !authSession.user) {
          return sendJson(res, 401, { authenticated: false, message: 'Sesi tidak valid atau telah berakhir.' });
        }
        return sendJson(res, 200, {
          authenticated: true,
          role: callerRole,
          userId: callerId,
          user: dbApi.sanitizeUserForCaller(authSession.user, callerRole),
        });
      }

      // ── RBAC Default-Deny Gate (Paritas penuh dengan api/index.php) ────────
      const apiEndpoint = url.replace(/^\/api\/db\/?/, '').replace(/\/+$/, '');
      const segs = apiEndpoint ? apiEndpoint.split('/').map((s) => decodeURIComponent(s)) : [];
      const s0 = segs[0] || '';
      const s1 = segs[1] || '';
      const s2 = segs[2] || '';
      const s3 = segs[3] || '';
      const isGet = method === 'GET';
      const isPublicAuth = apiEndpoint.startsWith('auth/') || apiEndpoint === 'presence/logout';
      let allowed = isPublicAuth
        || callerRole === 'admin'
        || (isGet && ['snapshot', 'institution', 'app-mode', 'broadcast', 'tunnel/status', 'tunnel'].includes(apiEndpoint));

      if (!allowed && callerRole === 'proctor') {
        allowed = (isGet && apiEndpoint !== 'backup' && !apiEndpoint.startsWith('admin/db-browser'))
          || ['attempts', 'attendance', 'berita-acara', 'broadcast', 'bypass-pin', 'presence'].includes(s0)
          || (apiEndpoint === 'logs' && method === 'POST')
          || (apiEndpoint === 'users/bulk' && method === 'POST' && String(body.action || '') !== 'delete')
          || (s0 === 'users' && method === 'PUT' && ['toggle-active', 'toggle-verified', 'reset-device', 'reset-password', 'reset-sso', 'reset-token'].includes(s2));
      }

      if (!allowed && callerRole === 'student') {
        const self = String(s1) === String(callerId);
        if (isGet) {
          allowed = ['attempts', 'attendance', 'exam-sessions'].includes(apiEndpoint)
            || (['users', 'attempts', 'student-state'].includes(s0) && self)
            || (s0 === 'scores' && s1 === 'student' && String(s2) === String(callerId))
            || (s0 === 'exam-sessions' && s2 === 'finish-token');
        } else if (method === 'POST' && apiEndpoint === 'presence/ping') {
          allowed = true;
          body.userId = callerId;
          body.role = 'student';
        } else if (method === 'POST' && s0 === 'attempts' && self && ['start', 'finish'].includes(s3)) {
          allowed = true;
        } else if (method === 'POST' && (apiEndpoint === 'attempts' || apiEndpoint === 'attendance')) {
          allowed = String(body.student_id || '') === String(callerId);
        } else if (method === 'PUT' && s0 === 'attempts' && self && ['heartbeat', 'update-time'].includes(s3)) {
          allowed = true;
        } else if (method === 'PUT' && s0 === 'users' && self) {
          if (s2 === 'change-password') {
            allowed = true;
          } else if (!s2) {
            allowed = true;
            const filtered = {};
            for (const k of ['active_device_id', 'google_email', 'google_name', 'google_picture']) {
              if (k in body) filtered[k] = body[k];
            }
            body = filtered;
          }
        } else if (method === 'POST' && apiEndpoint === 'bypass-pin/validate') {
          allowed = true;
          body.studentId = callerId;
        } else if (method === 'POST' && apiEndpoint === 'logs') {
          allowed = true;
        }
      }

      if (!allowed) {
        return sendJson(res, callerRole ? 403 : 401, {
          error: callerRole
            ? 'Akses Ditolak: Peran Anda tidak memiliki izin untuk aksi ini.'
            : 'Autentikasi diperlukan. Silakan login kembali.',
        });
      }

      // ── /api/db/snapshot ─ Terisolasi per peran ─────────────────────────
      if (url === '/api/db/snapshot' && method === 'GET') {
        const inst = dbApi.getInstitution();
        const safeInst = callerRole === 'admin'
          ? inst
          : (inst ? { ...inst, google_client_secret: '', recaptcha_secret_key: '', ngrok_authtoken: '', google_sa_private_key: '' } : null);
        return sendJson(res, 200, {
          institution:       safeInst,
          users:             isStaff
            ? dbApi.getUsers()
            : (callerRole === 'student' && authSession?.user ? [dbApi.sanitizeUserForCaller(authSession.user, 'student')] : []),
          examSessions:      dbApi.getExamSessions(callerRole),
          attempts:          isStaff
            ? dbApi.getAttempts()
            : (callerRole === 'student' && callerId ? dbApi.getAttemptsByStudent(callerId) : []),
          attendance:        isStaff
            ? dbApi.getAttendance()
            : (callerRole === 'student' && callerId ? dbApi.getAttendance().filter((a) => String(a.student_id) === String(callerId)) : []),
          appModeConfig:     dbApi.getAppModeConfig(),
          beritaAcaraConfig: dbApi.getBeritaAcaraConfig(),
          systemErrorLogs:   isStaff ? dbApi.getSystemErrorLogs() : [],
          activeBroadcast:   dbApi.getActiveBroadcast ? dbApi.getActiveBroadcast() : null,
        });
      }

      // ── /api/db/institution ──────────────────────────────────────────────
      if (url === '/api/db/institution') {
        if (method === 'GET') {
          const inst = dbApi.getInstitution();
          if (callerRole !== 'admin' && inst) {
            return sendJson(res, 200, {
              ...inst,
              google_client_secret: '',
              recaptcha_secret_key: '',
              ngrok_authtoken: '',
              google_sa_private_key: '',
            });
          }
          return sendJson(res, 200, inst);
        }
        if (method === 'POST' || method === 'PUT') {
          if (callerRole !== 'admin') {
            return sendJson(res, 403, { error: 'Akses Ditolak: Hanya Super Admin yang diizinkan mengubah konfigurasi instansi.' });
          }
          const updated = dbApi.updateInstitution(body);
          broadcast('institution_updated', { institution: updated });
          return sendJson(res, 200, updated);
        }
      }

      // ── /api/db/auth/google-* (Tahap 5: Verifikasi Google SSO di Server) ──
      if (url === '/api/db/auth/google-login' && method === 'POST') {
        const result = await dbApi.verifyAndLoginGoogle({
          idToken: body.idToken || body.id_token || '',
          accessToken: body.accessToken || body.access_token || '',
          mode: body.mode || 'student',
        });
        if (result.success && result.user) {
          const token = dbApi.createAuthSession(result.user.id);
          result.token = token;
          result.user = dbApi.sanitizeUserForCaller(result.user, result.user.role);
          broadcast('user_saved', { user: result.user });
        }
        return sendJson(res, result.statusCode || (result.success ? 200 : 401), result);
      }

      if (url === '/api/db/auth/google-link' && method === 'POST') {
        if (!callerRole) {
          return sendJson(res, 401, { success: false, message: 'Autentikasi diperlukan untuk menautkan akun Google.' });
        }
        const targetUserId = callerRole === 'student' ? callerId : (body.userId || body.user_id || '');
        const result = await dbApi.verifyAndLinkStudentGoogle({
          userId: targetUserId,
          idToken: body.idToken || body.id_token || '',
          accessToken: body.accessToken || body.access_token || '',
        });
        if (result.success && result.user) {
          result.user = dbApi.sanitizeUserForCaller(result.user, callerRole);
          broadcast('user_saved', { user: result.user });
        }
        return sendJson(res, result.statusCode || (result.success ? 200 : 400), result);
      }

      if (url === '/api/db/auth/google-admin-verify' && method === 'POST') {
        if (callerRole !== 'admin') {
          return sendJson(res, 403, { success: false, error: 'Akses Ditolak: Hanya Super Admin yang dapat memverifikasi Google OAuth.' });
        }
        const result = await dbApi.verifyAndSaveAdminGoogleOAuth({
          idToken: body.idToken || body.id_token || '',
          accessToken: body.accessToken || body.access_token || '',
          clientId: body.clientId || body.google_client_id || '',
          clientSecret: body.clientSecret || body.google_client_secret || '',
        });
        if (result.success && result.institution) {
          broadcast('institution_updated', { institution: result.institution });
        }
        return sendJson(res, result.statusCode || (result.success ? 200 : 400), result);
      }

      // ── /api/db/users ────────────────────────────────────────────────────
      if (url === '/api/db/users' && method === 'GET') {
        return sendJson(res, 200, dbApi.getUsers());
      }
      if (url === '/api/db/users' && method === 'POST') {
        // Tambah user baru
        const result = body.role === 'student' ? dbApi.addStudent(body) : (() => {
          dbApi.saveUser(body);
          return { success: true, user: dbApi.getUserById(body.id) };
        })();
        if (result.success) {
          broadcast('user_saved', { user: result.user });
        }
        return sendJson(res, result.success ? 200 : 422, result);
      }

      // /api/db/users/delete-all-students (HARUS sebelum /api/db/users/:id!)
      if (url === '/api/db/users/delete-all-students' && method === 'DELETE') {
        if (callerRole !== 'admin') {
          return sendJson(res, 403, { error: 'Akses Ditolak: Hanya Super Admin yang dapat menghapus seluruh data peserta.' });
        }
        dbApi.deleteAllStudents();
        broadcast('all_students_deleted', {});
        return sendJson(res, 200, { success: true });
      }

      // /api/db/users/import (HARUS sebelum /api/db/users/:id!)
      if (url === '/api/db/users/import' && method === 'POST') {
        if (body.validate_only) {
          return sendJson(res, 200, dbApi.validateImportStudents(body.students || []));
        }
        let added;
        try {
          added = dbApi.bulkImportStudents(body.students || []);
        } catch (error) {
          if (error.validation) return sendJson(res, 422, { success: false, message: error.message, ...error.validation });
          throw error;
        }
        broadcast('users_imported', { count: added.length });
        return sendJson(res, 200, { success: true, count: added.length, users: added });
      }

      // /api/db/users/bulk (Aksi massal peserta Tahap 1)
      if (url === '/api/db/users/bulk' && method === 'POST') {
        if (body.action === 'delete' && callerRole !== 'admin') {
          return sendJson(res, 403, { error: 'Akses Ditolak: Hanya Super Admin yang dapat menghapus peserta secara massal.' });
        }
        const r = dbApi.bulkUsersAction(body.action, body.userIds || body.studentIds || []);
        if (r.success) {
          broadcast('users_imported', { action: r.action, count: r.count });
        }
        return sendJson(res, r.success ? 200 : 400, r);
      }

      // ── /api/db/users/by-email/:email ────────────────────────────
      const emailMatch = url.match(/^\/api\/db\/users\/by-email\/(.+)$/);
      if (emailMatch && method === 'GET') {
        const email = decodeURIComponent(emailMatch[1]).trim().toLowerCase();
        const user = dbApi.getUserByEmail(email);
        if (!user) return sendJson(res, 404, { error: 'Peserta dengan email tersebut tidak ditemukan di database.' });
        return sendJson(res, 200, user);
      }

      // /api/db/users/:id
      const userMatch = url.match(/^\/api\/db\/users\/([^/]+)(\/.*)?$/);
      if (userMatch) {
        const userId = decodeURIComponent(userMatch[1]);
        const sub = userMatch[2] || '';

        if (method === 'GET') {
          const user = dbApi.getUserById(userId);
          if (!user) return sendJson(res, 404, { error: 'User tidak ditemukan.' });
          return sendJson(res, 200, user);
        }

        if (method === 'PUT') {
          if (sub === '/toggle-active') {
            const r = dbApi.toggleUserActive(userId);
            if (r.success) broadcast('user_updated', { user: r.user });
            return sendJson(res, r.success ? 200 : 400, r);
          }
          if (sub === '/toggle-verified') {
            const r = dbApi.toggleUserVerified(userId);
            if (r.success) broadcast('user_updated', { user: r.user });
            return sendJson(res, r.success ? 200 : 400, r);
          }
          if (sub === '/reset-device') {
            const user = dbApi.resetUserDevice(userId);
            broadcast('user_updated', { user });
            return sendJson(res, 200, { success: true, user });
          }
          if (sub === '/change-password') {
            if (!callerRole || (callerRole === 'student' && String(callerId) !== String(userId))) {
              return sendJson(res, 403, { success: false, message: 'Akses Ditolak.' });
            }
            const r = dbApi.changeStudentPasswordServer(userId, body.oldPassword ?? body.old_password ?? '', body.newPassword ?? body.new_password ?? '');
            return sendJson(res, r.statusCode || (r.success ? 200 : 400), r);
          }
          if (sub === '/reset-password') {
            const user = dbApi.resetStudentPassword(userId);
            broadcast('user_updated', { user });
            return sendJson(res, 200, { success: true, user });
          }
          if (sub === '/reset-sso') {
            const user = dbApi.resetStudentSSO(userId);
            broadcast('user_updated', { user });
            return sendJson(res, 200, { success: true, user });
          }
          if (sub === '/reset-token') {
            const user = dbApi.resetStudentLoginToken(userId);
            broadcast('user_updated', { user });
            return sendJson(res, 200, { success: true, user });
          }
          if (sub === '/update-admin') {
            const r = dbApi.updateAdminProfile(userId, body);
            if (r.success) broadcast('user_updated', { user: r.user });
            return sendJson(res, r.success ? 200 : 400, r);
          }
          // Update student data
          const r = dbApi.updateStudent(userId, body);
          if (r.success) broadcast('user_updated', { user: r.user });
          return sendJson(res, r.success ? 200 : 422, r);
        }

        if (method === 'DELETE') {
          dbApi.deleteUser(userId);
          broadcast('user_deleted', { deletedId: userId });
          return sendJson(res, 200, { success: true });
        }
      }

      // ── /api/db/exam-sessions ────────────────────────────────────────────
      if (url === '/api/db/exam-sessions' && method === 'GET') {
        return sendJson(res, 200, dbApi.getExamSessions(callerRole));
      }
      if (url === '/api/db/exam-sessions' && method === 'POST') {
        try {
          const exam = dbApi.saveExamSession(body);
          broadcast('sessions_updated', { examId: exam.id, updated: true });
          return sendJson(res, 200, { success: true, exam });
        } catch (err) {
          return sendJson(res, err.statusCode || 400, { success: false, error: err.message, message: err.message });
        }
      }
      if (url === '/api/db/exam-sessions/bulk' && method === 'POST') {
        const r = dbApi.bulkExamSessionsAction(body.action, body.examIds || []);
        if (r.success) broadcast('sessions_updated', { action: r.action, count: r.count });
        return sendJson(res, r.success ? 200 : 400, r);
      }

      const examMatch = url.match(/^\/api\/db\/exam-sessions\/([^/]+)(\/.*)?$/);
      if (examMatch) {
        const examId = decodeURIComponent(examMatch[1]);
        const sub = examMatch[2] || '';

        if (method === 'GET') {
          if (sub === '/finish-token') {
            const params = new URL(req.url, 'http://localhost').searchParams;
            const studentId = params.get('student_id') || (req.headers && req.headers['x-user-id']) || '';
            return sendJson(res, 200, dbApi.getFinishTokenForStudent(examId, studentId));
          }
          const exam = dbApi.getExamSessionById(examId);
          if (!exam) return sendJson(res, 404, { error: 'Sesi ujian tidak ditemukan.' });
          return sendJson(res, 200, dbApi.sanitizeExamSessionForRole(exam, callerRole));
        }
        if (method === 'PUT') {
          if (sub === '/archive') {
            const exam = dbApi.archiveExamSession(examId);
            broadcast('sessions_updated', { examId, updated: true });
            return sendJson(res, 200, { success: true, exam });
          }
          if (sub === '/restore') {
            const exam = dbApi.restoreExamFromArchive(examId);
            broadcast('sessions_updated', { examId, updated: true });
            return sendJson(res, 200, { success: true, exam });
          }
          if (sub === '/toggle-active') {
            const exam = dbApi.toggleExamActive(examId);
            broadcast('sessions_updated', { examId, updated: true });
            return sendJson(res, 200, { success: true, exam });
          }
          try {
            const exam = dbApi.saveExamSession({ id: examId, ...body });
            broadcast('sessions_updated', { examId, updated: true });
            return sendJson(res, 200, { success: true, exam });
          } catch (err) {
            return sendJson(res, err.statusCode || 400, { success: false, error: err.message, message: err.message });
          }
        }
        if (method === 'DELETE') {
          // CASCADE DELETE di SQLite otomatis hapus attempts & attendance
          dbApi.deleteExamSession(examId);
          broadcast('session_deleted', { deletedId: examId });
          return sendJson(res, 200, { success: true });
        }
      }

      // ── /api/db/attempts ─────────────────────────────────────────────────
      if (url === '/api/db/attempts' && method === 'GET') {
        return sendJson(res, 200, isStaff ? dbApi.getAttempts() : dbApi.getAttemptsByStudent(callerId));
      }
      if (url === '/api/db/attempts' && method === 'POST') {
        const safeBody = isStaff ? body : { ...body, is_proctor_action: false };
        const attempt = dbApi.saveAttempt(safeBody);
        if (attempt && attempt.stale) {
          return sendJson(res, 409, { success: false, stale: true, attempt: attempt.attempt, error: attempt.message, message: attempt.message });
        }
        if (attempt) {
          broadcast('attempt_updated', { attempt });
        }
        return sendJson(res, attempt ? 200 : 400, attempt || { error: 'Gagal menyimpan attempt.' });
      }

      // Bulk proctor actions (sebelum attemptMatch agar bersih)
      if (url === '/api/db/attempts/bulk' && method === 'POST') {
        const { action, studentIds, examSessionId, examTitle } = body;
        let count = 0;
        if (action === 'reset')       count = dbApi.proctorBulkReset(studentIds, examSessionId, examTitle);
        if (action === 'complete')    count = dbApi.proctorBulkComplete(studentIds, examSessionId, examTitle);
        if (action === 'not-started') count = dbApi.proctorBulkNotStarted(studentIds, examSessionId);
        broadcast('bulk_attempt_updated', { action, examSessionId, count });
        return sendJson(res, 200, { success: true, count });
      }

      const attemptMatch = url.match(/^\/api\/db\/attempts\/([^/]+)\/([^/]+)(\/.*)?$/);
      if (attemptMatch) {
        const studentId  = decodeURIComponent(attemptMatch[1]);
        const examId     = decodeURIComponent(attemptMatch[2]);
        const sub        = attemptMatch[3] || '';

        if (method === 'GET') {
          return sendJson(res, 200, dbApi.getAttempt(studentId, examId));
        }
        if (method === 'POST') {
          if (sub === '/start') {
            const isServerSimMode = dbApi.getAppModeConfig()?.app_mode === 'simulation';
            const r = dbApi.startExamAttempt(studentId, examId, {
              examToken: body.examToken ?? body.exam_token,
              bypassSchedule: isServerSimMode,
            });
            if (r.success && r.attempt) {
              broadcast('attempt_updated', { attempt: r.attempt });
            }
            return sendJson(res, r.statusCode || (r.success ? 200 : 400), r);
          }
          if (sub === '/finish') {
            // Fase 2: Verifikasi Submit Nyata Google Form (jika diaktifkan per sesi ujian)
            const examCfg = dbApi.getExamSessionById(examId);
            const saSec = dbApi.getGoogleServiceAccountSecret();
            if (
              !body.exitWithoutSubmit &&
              examCfg &&
              examCfg.require_gform_submit_verify &&
              examCfg.gform_api_id &&
              saSec.verified &&
              saSec.enabled &&
              !dbApi.hasStudentSubmittedGForm(studentId, examId)
            ) {
              try {
                const syncRes = await googleSA.fetchGoogleFormResponses(saSec, examCfg.gform_api_id, { ttlMs: 20_000 });
                dbApi.applyGoogleFormResponses(examId, syncRes.responses, { syncScores: false });
              } catch (syncErr) {
                console.warn('[Google Forms API] Gagal verifikasi submit saat finish:', syncErr?.message || syncErr);
              }
              if (!dbApi.hasStudentSubmittedGForm(studentId, examId)) {
                return sendJson(res, 409, {
                  success: false,
                  code: 'GFORM_NOT_SUBMITTED',
                  message: 'Jawaban Anda belum terdeteksi terkirim di Google Form. Pastikan Anda sudah menekan tombol KIRIM / SUBMIT di bagian bawah soal lalu coba lagi.',
                });
              }
            }
            const r = dbApi.finishExamAttempt(studentId, examId, {
              attemptRevision: body.attemptRevision ?? body.attempt_revision,
              timeSpentSeconds: body.timeSpentSeconds ?? body.time_spent_seconds,
            });
            if (r.success) {
              if (r.attempt) broadcast('attempt_completed', { attempt: r.attempt });
              if (r.attendance) broadcast('attendance_updated', { record: r.attendance });
            }
            return sendJson(res, r.statusCode || (r.success ? 200 : 400), r);
          }
        }
        if (method === 'PUT') {
          if (sub === '/unlock') {
            if (!isStaff) return sendJson(res, 403, { error: 'Akses Ditolak: Hanya pengawas/admin yang dapat membuka kunci layar.' });
            const a = dbApi.proctorUnlockAttempt(studentId, examId);
            broadcast('attempt_unlocked', { attempt: a });
            return sendJson(res, 200, { success: true, attempt: a });
          }
          if (sub === '/reset-violations') {
            if (!isStaff) return sendJson(res, 403, { error: 'Akses Ditolak.' });
            const a = dbApi.proctorResetViolations(studentId, examId);
            broadcast('violations_reset', { attempt: a });
            return sendJson(res, 200, { success: true, attempt: a });
          }
          if (sub === '/reset-work') {
            if (!isStaff) return sendJson(res, 403, { error: 'Akses Ditolak.' });
            const a = dbApi.proctorResetStudentWork(studentId, examId, body.examTitle);
            broadcast('work_reset', { attempt: a });
            broadcast('attendance_removed', { examSessionId: examId, studentId });
            return sendJson(res, 200, { success: true, attempt: a });
          }
          if (sub === '/complete') {
            if (!isStaff) return sendJson(res, 403, { error: 'Akses Ditolak.' });
            const a = dbApi.proctorSetAttemptCompleted(studentId, examId, body.examTitle);
            broadcast('attempt_completed', { attempt: a });
            return sendJson(res, 200, { success: true, attempt: a });
          }
          if (sub === '/update-time') {
            const timeVal = body.timeSpentSeconds ?? body.time_spent_seconds;
            const revVal = body.attemptRevision ?? body.attempt_revision;
            const a = dbApi.updateAttemptTime(studentId, examId, timeVal, revVal);
            if (a && a.stale) return sendJson(res, 409, { success: false, stale: true, attempt: a.attempt, message: a.message });
            return sendJson(res, 200, { success: true, attempt: a });
          }
          if (sub === '/ping') {
            const a = dbApi.updateAttemptPing(body.attemptId, body.latencyMs);
            return sendJson(res, 200, { success: true, attempt: a });
          }
          if (sub === '/heartbeat') {
            const timeVal = body.timeSpentSeconds ?? body.time_spent_seconds;
            const latVal = body.latencyMs ?? body.ping_latency_ms;
            const revVal = body.attemptRevision ?? body.attempt_revision;
            const a = dbApi.updateAttemptHeartbeat(studentId, examId, timeVal, latVal, revVal);
            if (a && a.stale) return sendJson(res, 409, { success: false, stale: true, attempt: a.attempt, message: a.message });
            return sendJson(res, 200, { success: true, attempt: a });
          }
        }
        if (method === 'DELETE') {
          dbApi.proctorSetAttemptNotStarted(studentId, examId);
          broadcast('attempt_removed', { studentId, examSessionId: examId });
          broadcast('attendance_removed', { examSessionId: examId, studentId });
          return sendJson(res, 200, { success: true });
        }
      }

      // ── /api/db/attendance ───────────────────────────────────────────────
      if (url === '/api/db/attendance' && method === 'GET') {
        const params = new URL(req.url, 'http://localhost').searchParams;
        const sessionId = params.get('exam_session_id');
        const rows = dbApi.getAttendance(sessionId || null);
        return sendJson(res, 200, isStaff ? rows : rows.filter((r) => String(r.student_id) === String(callerId)));
      }
      if (url === '/api/db/attendance' && method === 'POST') {
        const rec = dbApi.updateAttendance(body.exam_session_id, body.student_id, body, body.updated_by);
        broadcast('attendance_updated', { record: rec });
        return sendJson(res, 200, { success: true, record: rec });
      }

      const attMatch = url.match(/^\/api\/db\/attendance\/([^/]+)\/([^/]+)$/);
      if (attMatch) {
        const examId   = decodeURIComponent(attMatch[1]);
        const studentId = decodeURIComponent(attMatch[2]);
        if (method === 'DELETE') {
          dbApi.removeAttendance(examId, studentId);
          broadcast('attendance_removed', { examSessionId: examId, studentId });
          return sendJson(res, 200, { success: true });
        }
      }

      // ── /api/db/berita-acara ─────────────────────────────────────────────
      if (url === '/api/db/berita-acara') {
        if (method === 'GET') return sendJson(res, 200, dbApi.getBeritaAcaraConfig());
        if (method === 'POST' || method === 'PUT') {
          const updated = dbApi.saveBeritaAcaraConfig(body);
          broadcast('berita_acara_updated', { config: updated });
          return sendJson(res, 200, updated);
        }
      }

      // ── /api/db/app-mode ─────────────────────────────────────────────────
      if (url === '/api/db/app-mode') {
        if (method === 'GET') return sendJson(res, 200, dbApi.getAppModeConfig());
        if (method === 'POST' || method === 'PUT') {
          const r = dbApi.saveAppModeConfig(body, callerRole);
          if (r.success) broadcast('app_mode_updated', { config: r.config });
          return sendJson(res, r.success ? 200 : 403, r);
        }
      }

      // ── /api/db/logs ─────────────────────────────────────────────────────
      if (url === '/api/db/logs') {
        if (method === 'GET')  return sendJson(res, 200, dbApi.getSystemErrorLogs());
        if (method === 'POST') {
          const log = dbApi.addSystemErrorLog(body);
          return sendJson(res, 200, { success: true, log });
        }
        if (method === 'DELETE') {
          dbApi.clearSystemErrorLogs();
          broadcast('logs_cleared', {});
          return sendJson(res, 200, { success: true });
        }
      }

      // ── /api/db/presence (Tahap 4 + Step 5 Throttle Broadcast Anti O(N^2)) ─
      if (url === '/api/db/presence' && method === 'GET') {
        return sendJson(res, 200, dbApi.getPresenceSummary());
      }
      if (url === '/api/db/presence/ping' && method === 'POST') {
        const reqRole = body.role || callerRole || 'student';
        const r = dbApi.pingPresence({
          userId: body.userId || body.user_id,
          role: reqRole,
          sessionKey: body.sessionKey || body.session_key,
          currentView: body.currentView || body.current_view || 'portal',
          examSessionId: body.examSessionId || body.exam_session_id || null,
          lastActivityAt: body.lastActivityAt || body.last_activity_at || Date.now(),
          idleElapsedMs: body.idleElapsedMs ?? body.idle_elapsed_ms ?? null,
        });
        const nowMs = Date.now();
        if (!global.__egLastPresenceBroadcastAt || nowMs - global.__egLastPresenceBroadcastAt >= 4000) {
          global.__egLastPresenceBroadcastAt = nowMs;
          broadcast('presence_updated', { presence: dbApi.getPresenceSummary() });
        }
        return sendJson(res, r.expired ? 401 : (r.success ? 200 : 400), isStaff ? { ...r, presence: dbApi.getPresenceSummary() } : r);
      }
      if (url === '/api/db/presence/logout' && method === 'POST') {
        dbApi.removePresence({
          userId: body.userId || body.user_id || null,
          sessionKey: body.sessionKey || body.session_key || null,
        });
        const summary = dbApi.getPresenceSummary();
        global.__egLastPresenceBroadcastAt = Date.now();
        broadcast('presence_updated', { presence: summary });
        return sendJson(res, 200, { success: true });
      }

      // ── /api/db/broadcast (Siaran Cepat Peserta & Pengawas) ──────────────
      if (url === '/api/db/broadcast') {
        if (method === 'GET') {
          const bcast = dbApi.getActiveBroadcast ? dbApi.getActiveBroadcast() : { id: 'singleton', message: '', scheduled_at: null, broadcast_id: '' };
          return sendJson(res, 200, bcast);
        }
        if (method === 'POST' || method === 'PUT') {
          const saved = dbApi.saveBroadcast ? dbApi.saveBroadcast(body) : body;
          return sendJson(res, 200, { success: true, ...saved, broadcast: saved });
        }
        if (method === 'DELETE') {
          const cleared = dbApi.clearBroadcast ? dbApi.clearBroadcast() : { id: 'singleton', message: '', scheduled_at: null, broadcast_id: '' };
          return sendJson(res, 200, { success: true, ...cleared, broadcast: cleared });
        }
      }

      // ── /api/db/student-state/:studentId (Tahap 7: Status ringan milik peserta sendiri) ──
      if (url.startsWith('/api/db/student-state/') && method === 'GET') {
        const studentId = decodeURIComponent(url.replace('/api/db/student-state/', '').split('?')[0]);
        return sendJson(res, 200, dbApi.getStudentLightweightState(studentId));
      }

      // ── /api/db/admin/db-browser/* (Tahap 6: Penjelajah Database Baca-Saja Khusus Admin) ──
      if (url.startsWith('/api/db/admin/db-browser/') && method === 'GET') {
        if (callerRole !== 'admin') {
          return sendJson(res, 403, { error: 'Akses Ditolak: Penjelajah database baca-saja hanya untuk Super Admin.' });
        }
        const parsedUrl = new URL(url, 'http://localhost');
        if (parsedUrl.pathname === '/api/db/admin/db-browser/tables') {
          return sendJson(res, 200, { success: true, tables: dbApi.getAdminDbBrowserTables() });
        }
        if (parsedUrl.pathname === '/api/db/admin/db-browser/rows') {
          const result = dbApi.getAdminDbBrowserRows({
            table: parsedUrl.searchParams.get('table') || '',
            page: Number(parsedUrl.searchParams.get('page') || 1),
            limit: Number(parsedUrl.searchParams.get('limit') || 25),
          });
          return sendJson(res, result.statusCode || (result.success ? 200 : 400), result);
        }
      }

      // ── /api/db/bypass-pin (v1.4 PIN Akses Khusus Proktor) ────────────────
      if (url.startsWith('/api/db/bypass-pin') && !url.startsWith('/api/db/bypass-pin/validate')) {
        if (method === 'GET') {
          if (!isStaff) {
            return sendJson(res, 403, { error: 'Akses Ditolak: PIN pengawas hanya untuk Admin/Proktor.' });
          }
          const parsedUrl = new URL(url, 'http://localhost');
          const regenerate = parsedUrl.searchParams.get('regenerate') === '1';
          return sendJson(res, 200, dbApi.getOrGenerateBypassPin(regenerate));
        }
      }

      if (url === '/api/db/bypass-pin/validate' && method === 'POST') {
        const { pin, purpose, studentId, examSessionId } = body || {};
        const validation = dbApi.validateBypassPin(pin, purpose, studentId, examSessionId);
        return sendJson(res, validation.success ? 200 : 400, validation);
      }

      // ── /api/db/scores & Google API (Forms / Sheets / Service Account) ───
      if (
        url.startsWith('/api/db/scores') ||
        url.startsWith('/api/db/google-sa/') ||
        url.startsWith('/api/db/google-forms/') ||
        url.startsWith('/api/db/google-sheets/')
      ) {
        // GET /api/db/scores/student/:studentId (approved scores untuk peserta)
        if (url.startsWith('/api/db/scores/student/')) {
          const studentId = decodeURIComponent(url.replace('/api/db/scores/student/', '').split('?')[0]);
          return sendJson(res, 200, dbApi.getStudentApprovedScores(studentId));
        }

        // PUT /api/db/scores/status/:examSessionId (ubah status draft/locked_hidden/locked_published)
        if (url.startsWith('/api/db/scores/status/') && (method === 'PUT' || method === 'POST')) {
          const sessionId = decodeURIComponent(url.replace('/api/db/scores/status/', '').split('?')[0]);
          const status = body?.status;
          try {
            const r = dbApi.updateSessionScoreStatus(sessionId, status);
            return sendJson(res, 200, r);
          } catch (e) {
            return sendJson(res, 400, { error: e.message });
          }
        }

        // ── Google Service Account (Forms API v1 & Sheets API v4) ──────────
        if (url === '/api/db/google-sa/upload' && method === 'POST') {
          if (callerRole !== 'admin') {
            return sendJson(res, 403, { error: 'Akses Ditolak: Hanya Super Admin yang dapat mengunggah Google Service Account.' });
          }
          const rawJson = body?.serviceAccountJson ?? body?.json ?? body;
          const check = googleSA.validateServiceAccountJson(rawJson);
          if (!check.valid) {
            return sendJson(res, 400, { success: false, error: check.error });
          }
          googleSA.clearServiceAccountTokenCache();
          const inst = dbApi.saveGoogleServiceAccount(check.data);
          if (broadcast) broadcast('institution_updated', { institution: inst });
          return sendJson(res, 200, { success: true, institution: inst });
        }

        if (url === '/api/db/google-sa/test' && method === 'POST') {
          if (callerRole !== 'admin') {
            return sendJson(res, 403, { error: 'Akses Ditolak: Hanya Super Admin yang dapat menguji Google Service Account.' });
          }
          const secret = dbApi.getGoogleServiceAccountSecret();
          try {
            await googleSA.getServiceAccountAccessToken(secret, { forceRefresh: true });
            const nowIso = new Date().toISOString();
            const inst = dbApi.setGoogleServiceAccountStatus({ enabled: true, verified: true, verified_at: nowIso });
            if (broadcast) broadcast('institution_updated', { institution: inst });
            return sendJson(res, 200, { success: true, verified_at: nowIso, institution: inst });
          } catch (err) {
            return sendJson(res, 400, { success: false, error: err?.message || 'Gagal menguji koneksi Google Service Account.' });
          }
        }

        if (url === '/api/db/google-sa/check-apis' && method === 'POST') {
          if (callerRole !== 'admin') {
            return sendJson(res, 403, { error: 'Akses Ditolak: Hanya Super Admin yang dapat mengecek status Google API.' });
          }
          const secret = dbApi.getGoogleServiceAccountSecret();
          try {
            const result = await googleSA.checkGoogleApisStatus(secret);
            return sendJson(res, 200, { success: true, ...result });
          } catch (err) {
            return sendJson(res, 400, { success: false, error: err?.message || 'Gagal mengecek status Google Forms & Sheets API.' });
          }
        }

        if (url === '/api/db/google-sa' && method === 'DELETE') {
          if (callerRole !== 'admin') {
            return sendJson(res, 403, { error: 'Akses Ditolak: Hanya Super Admin yang dapat menghapus Google Service Account.' });
          }
          googleSA.clearServiceAccountTokenCache();
          const inst = dbApi.clearGoogleServiceAccount();
          if (broadcast) broadcast('institution_updated', { institution: inst });
          return sendJson(res, 200, { success: true, institution: inst });
        }

        // ── Google Forms API v1 (Fase 2) ─────────────────────────────────
        if (url === '/api/db/google-forms/validate' && method === 'POST') {
          if (callerRole !== 'admin') {
            return sendJson(res, 403, { error: 'Akses Ditolak: Hanya Super Admin yang dapat memvalidasi Google Form.' });
          }
          const formUrlOrId = body?.formUrl || body?.formId || body?.gform_api_id || '';
          const saSecret = dbApi.getGoogleServiceAccountSecret();
          try {
            const meta = await googleSA.validateGoogleForm(saSecret, formUrlOrId);
            return sendJson(res, 200, { success: true, ...meta });
          } catch (err) {
            return sendJson(res, 400, { success: false, error: err?.message || 'Gagal memvalidasi Google Form.' });
          }
        }

        if (url === '/api/db/google-forms/sync-responses' && method === 'POST') {
          const examSessionId = body?.examSessionId || body?.exam_session_id || '';
          const exam = dbApi.getExamSessionById(examSessionId);
          if (!exam) return sendJson(res, 404, { error: 'Sesi ujian tidak ditemukan.' });
          const targetForm = (body?.formUrl || body?.formId || exam.gform_api_id || '').trim();
          if (!targetForm) {
            return sendJson(res, 400, { error: 'Google Form ID / Link Editor belum diisi pada Bank Soal sesi ujian ini.' });
          }
          const saSecret = dbApi.getGoogleServiceAccountSecret();
          try {
            const fetched = await googleSA.fetchGoogleFormResponses(saSecret, targetForm, {
              forceRefresh: Boolean(body?.forceRefresh),
              ttlMs: 20_000,
            });
            const applied = dbApi.applyGoogleFormResponses(examSessionId, fetched.responses, {
              syncScores: body?.syncScores !== false,
            });
            return sendJson(res, 200, {
              ...applied,
              formId: fetched.formId,
              fromCache: fetched.fromCache,
              fetchedAt: fetched.fetchedAt,
            });
          } catch (err) {
            return sendJson(res, 400, { success: false, error: err?.message || 'Gagal menyinkronkan respon Google Form.' });
          }
        }

        // ── Google Sheets API v4 (Fase 3 — Metadata, Validate, Push Rekap, Fetch Peserta) ──
        if (url === '/api/db/google-sheets/validate' && method === 'POST') {
          const spreadsheetUrl = body?.spreadsheetUrl || body?.url || '';
          const saSecret = dbApi.getGoogleServiceAccountSecret();
          try {
            const info = await googleSA.validateGoogleSpreadsheet(saSecret, spreadsheetUrl);
            return sendJson(res, 200, { success: true, ...info });
          } catch (err) {
            return sendJson(res, 400, { success: false, error: err?.message || 'Gagal memvalidasi koneksi Google Spreadsheet.' });
          }
        }

        if (url === '/api/db/google-sheets/metadata' && method === 'POST') {
          const spreadsheetUrl = body?.spreadsheetUrl || body?.url || '';
          const saSecret = dbApi.getGoogleServiceAccountSecret();
          try {
            const meta = await googleSA.getSpreadsheetMetadata(saSecret, spreadsheetUrl);
            return sendJson(res, 200, { success: true, ...meta });
          } catch (err) {
            return sendJson(res, 400, { success: false, error: err?.message || 'Gagal membaca metadata Spreadsheet.' });
          }
        }

        if (url === '/api/db/google-sheets/push-recap' && method === 'POST') {
          const examSessionId = body?.examSessionId || body?.exam_session_id || '';
          const spreadsheetUrl = body?.spreadsheetUrl || body?.url || '';
          const recap = dbApi.buildExamRecapSheetRows(examSessionId);
          if (!recap.success) {
            return sendJson(res, 404, { success: false, error: recap.error });
          }
          const saSecret = dbApi.getGoogleServiceAccountSecret();
          try {
            const pushed = await googleSA.pushRecapToGoogleSheet(saSecret, {
              spreadsheetUrl: spreadsheetUrl || recap.exam.respon_base_url || '',
              sheetTitle: body?.sheetTitle || recap.defaultSheetTitle,
              rows: recap.rows,
            });
            return sendJson(res, 200, { success: true, ...pushed, totalStudents: Math.max(0, recap.rows.length - 1) });
          } catch (err) {
            return sendJson(res, 400, { success: false, error: err?.message || 'Gagal mengirim rekap ke Google Sheets.' });
          }
        }

        if (url === '/api/db/google-sheets/fetch-students' && method === 'POST') {
          if (callerRole === 'proctor' || (callerRole !== null && callerRole !== 'admin')) {
            return sendJson(res, 403, { error: 'Akses Ditolak: Hanya Super Admin yang dapat mengimpor peserta dari Google Sheet.' });
          }
          const saSecret = dbApi.getGoogleServiceAccountSecret();
          try {
            const fetched = await googleSA.fetchStudentsFromGoogleSheet(saSecret, {
              spreadsheetUrl: body?.spreadsheetUrl || body?.url || '',
              sheetTitle: body?.sheetTitle || '',
            });
            return sendJson(res, 200, { success: true, ...fetched });
          } catch (err) {
            return sendJson(res, 400, { success: false, error: err?.message || 'Gagal membaca daftar peserta dari Google Sheet.' });
          }
        }

        // POST /api/db/scores/pull (Tarik data Google Sheets API v4 via Service Account Private)
        if (url === '/api/db/scores/pull' && method === 'POST') {
          const { examSessionId, spreadsheetUrl, range } = body || {};
          const exam = dbApi.getExamSessionById(examSessionId);
          if (!exam) return sendJson(res, 404, { error: 'Sesi ujian tidak ditemukan.' });
          if ((exam.score_status || 'draft') !== 'draft') {
            return sendJson(res, 400, { error: 'Status nilai ujian sudah dikunci. Ubah status ke Draf untuk menarik ulang data.' });
          }

          const inst = dbApi.getInstitution();
          const saSecret = dbApi.getGoogleServiceAccountSecret();
          let accessToken = '';
          try {
            accessToken = await googleSA.getServiceAccountAccessToken(saSecret);
          } catch (authErr) {
            return sendJson(res, 400, { error: authErr?.message || 'Google Service Account belum dikonfigurasi.' });
          }

          // Ekstrak spreadsheet ID dari URL atau ID mentah
          const targetUrl = (spreadsheetUrl || exam.respon_base_url || '').trim();
          const extractedSheet = googleSA.extractSpreadsheetId(targetUrl);
          if (!extractedSheet.ok) {
            return sendJson(res, 400, { error: extractedSheet.error || 'ID Spreadsheet / URL Respon Google Sheet tidak valid.' });
          }
          const spreadsheetId = extractedSheet.spreadsheetId;

          let resolvedRange = String(range || '').trim();
          if (!resolvedRange) {
            try {
              const meta = await googleSA.getSpreadsheetMetadata(saSecret, targetUrl);
              const gidMatch = targetUrl.match(/[?&#]gid=(\d+)/i);
              const targetGid = gidMatch ? Number(gidMatch[1]) : null;
              const matchedTab = (targetGid !== null && meta.sheets.find((s) => Number(s.sheetId) === targetGid))
                || meta.sheets[0];
              const tabName = matchedTab?.title || 'Form Responses 1';
              resolvedRange = `'${tabName.replace(/'/g, "''")}'!A1:Z2500`;
            } catch (metaErr) {
              return sendJson(res, 400, { error: metaErr?.message || 'Gagal membaca daftar tab Spreadsheet.' });
            }
          }

          const targetRange = encodeURIComponent(resolvedRange);
          const sheetsApiUrl = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${targetRange}?valueRenderOption=FORMATTED_VALUE`;

          try {
            const gRes = await fetch(sheetsApiUrl, {
              headers: { Authorization: `Bearer ${accessToken}` },
            });
            const gData = await gRes.json().catch(() => ({}));
            if (gData.error) {
              const code = Number(gData.error.code || gRes.status || 400);
              return sendJson(res, code === 403 || code === 404 ? code : 400, {
                error: googleSA.formatSheetsApiError(code, gData.error.message, saSecret.client_email),
              });
            }
            const rows = gData.values || [];
            if (rows.length < 2) {
              return sendJson(res, 200, { success: true, count: 0, message: 'Tidak ada baris data respon.' });
            }

            const headers = rows[0].map(h => String(h || '').trim().toLowerCase());
            // Selalu gunakan kolom PERTAMA yang cocok bila ada nama kolom duplikat
            const emailColIdx = headers.findIndex(h => h.includes('email') || h.includes('surel') || h.includes('username'));
            const scoreColIdx = headers.findIndex(h => h.includes('score') || h.includes('skor') || h.includes('total point') || h.includes('nilai') || h.includes('poin'));
            const timestampColIdx = headers.findIndex(h => h.includes('timestamp') || h.includes('waktu') || h.includes('tanggal'));

            if (emailColIdx === -1) {
              return sendJson(res, 400, { error: 'Kolom Email tidak ditemukan pada header sheet. Pastikan form mengumpulkan email.' });
            }

            const allUsers = dbApi.getUsers().filter(u => u.role === 'student');
            const existingScores = dbApi.getScores(examSessionId);
                  let matchedCount = 0;
                  let updatedCount = 0;

                  for (let i = 1; i < rows.length; i++) {
                    const row = rows[i];
                    const email = String(row[emailColIdx] || '').trim().toLowerCase();
                    if (!email) continue;

                    // Prioritas 1: Email SSO Google tertaut; Alternatif: Email data peserta walau SSO belum aktif
                    const matchedUser =
                      allUsers.find(u => u.google_email && u.google_email.trim().toLowerCase() === email) ||
                      allUsers.find(u => u.email && u.email.trim().toLowerCase() === email) ||
                      null;

                    // Immutability: jika siswa sudah memiliki rekaman nilai di sesi ini dengan email berbeda, jangan timpa
                    if (matchedUser) {
                      const existingForStudent = existingScores.find(
                        sc => sc.student_id === matchedUser.id && sc.student_email !== email
                      );
                      if (existingForStudent) continue;
                    }

                    let rawScore = 0;
                    let detectedMax = Number(exam.score_max) || 100;
                    if (scoreColIdx !== -1 && row[scoreColIdx]) {
                      const scoreStr = String(row[scoreColIdx]).replace(/,/g, '.').trim();
                      const slashMatch = scoreStr.match(/([0-9.]+)\s*\/\s*([0-9.]+)/);
                      if (slashMatch) {
                        rawScore = parseFloat(slashMatch[1]) || 0;
                        const sheetMax = parseFloat(slashMatch[2]) || 0;
                        if (sheetMax > 0) detectedMax = sheetMax;
                      } else {
                        const parsed = parseFloat(scoreStr.match(/[0-9.]+/)?.[0] || '0');
                        rawScore = isNaN(parsed) ? 0 : parsed;
                      }
                    }

                    const subTime = timestampColIdx !== -1 && row[timestampColIdx] ? String(row[timestampColIdx]) : new Date().toISOString();

                    dbApi.saveScore({
                      exam_session_id: examSessionId,
                      student_id: matchedUser ? matchedUser.id : null,
                      student_email: email,
                      score_raw: rawScore,
                      score_max: detectedMax,
                      submission_time: subTime,
                      source: 'gform',
                      status: exam.score_status || 'draft',
                    });

                    if (matchedUser) matchedCount++;
                    updatedCount++;
                  }

            return sendJson(res, 200, {
              success: true,
              totalRows: rows.length - 1,
              processed: updatedCount,
              matchedStudents: matchedCount,
              scores: dbApi.getScores(examSessionId),
            });
          } catch (netErr) {
            return sendJson(res, 500, { error: `Gagal menghubungi Google Sheets API: ${netErr.message}` });
          }
        }

        // GET /api/db/scores?exam_session_id=xxx
        if (method === 'GET') {
          const parsedUrl = new URL(url, 'http://localhost');
          const sessionId = parsedUrl.searchParams.get('exam_session_id');
          return sendJson(res, 200, dbApi.getScores(sessionId));
        }

        // POST /api/db/scores (Input nilai manual)
        if (method === 'POST') {
          const saved = dbApi.saveScore(body);
          return sendJson(res, 200, { success: true, score: saved });
        }

        // DELETE /api/db/scores/:id
        if (method === 'DELETE') {
          const scoreId = decodeURIComponent(url.replace('/api/db/scores/', '').split('?')[0]);
          dbApi.deleteScore(scoreId);
          return sendJson(res, 200, { success: true });
        }
      }

      // ── /api/db/tunnel/status (Ngrok Cloud Tunnel Status) ────────────────
      if (url === '/api/db/tunnel/status' || url === '/api/db/tunnel' || url === '/api/tunnel/status') {
        const httpReq = require('http').get('http://127.0.0.1:4040/api/tunnels', { timeout: 1000 }, (tRes) => {
          let rawData = '';
          tRes.on('data', chunk => rawData += chunk);
          tRes.on('end', () => {
            try {
              const data = JSON.parse(rawData);
              const tunnels = data.tunnels || [];
              let publicUrl = '';
              let proto = 'https';
              for (const t of tunnels) {
                if (t.public_url) {
                  publicUrl = t.public_url;
                  proto = t.proto || 'https';
                  if (publicUrl.startsWith('https://')) break;
                }
              }
              return sendJson(res, 200, {
                success: true,
                active: Boolean(publicUrl),
                public_url: publicUrl || null,
                proto,
                tunnels,
              });
            } catch {
              return sendJson(res, 200, { success: true, active: false, public_url: null });
            }
          });
        });
        httpReq.on('error', () => sendJson(res, 200, { success: true, active: false, public_url: null }));
        httpReq.on('timeout', () => {
          httpReq.destroy();
          sendJson(res, 200, { success: true, active: false, public_url: null });
        });
        return;
      }

      // ── /api/db/backup ───────────────────────────────────────────────────
      if (url === '/api/db/backup' && method === 'GET') {
        return sendJson(res, 200, dbApi.getFullSystemData());
      }

      // ── /api/db/restore ──────────────────────────────────────────────────
      if (url === '/api/db/restore' && method === 'POST') {
        if (callerRole !== 'admin') return sendJson(res, 403, { error: 'Hanya Super Admin yang dapat memulihkan data.' });
        const result = dbApi.restoreAllData(body);
        broadcast('system_restored', { timestamp: Date.now() });
        return sendJson(res, 200, { success: true, data: result });
      }

      // ── /api/db/migrate-json ─────────────────────────────────────────────
      if (url === '/api/db/migrate-json' && method === 'POST') {
        const jsonPath = path.resolve(process.cwd(), '.examguard-db.json');
        const result = dbApi.migrateFromJsonFile(jsonPath);
        if (result.success) broadcast('system_restored', { timestamp: Date.now() });
        return sendJson(res, result.success ? 200 : 400, result);
      }

      // 404 fallback
      sendJson(res, 404, { error: `Endpoint tidak ditemukan: ${method} ${url}` });

    } catch (err) {
      console.error('[ExamGuard API] Error:', err);
      sendJson(res, 500, { error: err.message });
    }
  }

  return {
    name: 'examguard-sqlite',

    configureServer(server) {
      const dbLoaded = loadDb();

      if (!dbLoaded) {
        console.warn('[ExamGuard DB] SQLite tidak aktif. Jalankan npm install terlebih dahulu.');
        return;
      }

      // Migrasi otomatis dari .examguard-db.json (sekali jalan)
      const jsonFile = path.resolve(process.cwd(), '.examguard-db.json');
      const migrationFlag = path.resolve(process.cwd(), '.examguard-migrated');
      if (fs.existsSync(jsonFile) && !fs.existsSync(migrationFlag)) {
        console.log('[ExamGuard DB] Memulai migrasi otomatis dari .examguard-db.json...');
        const result = dbApi.migrateFromJsonFile(jsonFile);
        if (result.success) {
          fs.writeFileSync(migrationFlag, new Date().toISOString());
          console.log('[ExamGuard DB] Migrasi selesai! Data tersimpan di examguard.db');
        } else {
          console.error('[ExamGuard DB] Migrasi gagal:', result.message);
        }
      }

      // Helper penyajian file verifikasi domain Google Cloud Fraud Defense di root (/<filename>)
      const tryServeFraudDefenseVerifyFile = (req, res) => {
        if (!req.url || req.method !== 'GET') return false;
        const cleanPath = req.url.split('?')[0];
        if (!cleanPath.startsWith('/') || cleanPath.slice(1).includes('/')) return false;
        const reqFile = cleanPath.slice(1);
        const inst = dbApi.getInstitution();
        const savedFile = String(inst?.recaptcha_verify_filename || '').trim();
        const savedContent = String(inst?.recaptcha_verify_content || '');
        if (savedFile && savedContent && reqFile === savedFile) {
          res.statusCode = 200;
          res.setHeader('Content-Type', savedFile.toLowerCase().endsWith('.html') ? 'text/html; charset=UTF-8' : 'text/plain; charset=UTF-8');
          res.setHeader('Cache-Control', 'no-cache');
          res.end(savedContent);
          return true;
        }
        return false;
      };

      // Pasang middleware REST API di Vite dev server
      server.middlewares.use((req, res, next) => {
        if (req.url && req.url.startsWith('/api/db')) {
          handleApiRequest(req, res).catch(err => {
            console.error('[ExamGuard API] Unhandled:', err);
            sendJson(res, 500, { error: err.message });
          });
          return;
        }
        if (tryServeFraudDefenseVerifyFile(req, res)) return;
        next();
      });

      // Setup WebSocket server setelah HTTP server Vite siap
      server.httpServer?.once('listening', () => {
        setupWebSocketServer(server.httpServer);
      });

      console.log('[ExamGuard DB] SQLite engine aktif. API: /api/db/*');
    },

    configurePreviewServer(server) {
      const dbLoaded = loadDb();
      if (!dbLoaded) return;

      server.middlewares.use((req, res, next) => {
        if (req.url && req.url.startsWith('/api/db')) {
          handleApiRequest(req, res).catch(err => {
            console.error('[ExamGuard API] Unhandled:', err);
            sendJson(res, 500, { error: err.message });
          });
          return;
        }
        if (req.url && req.method === 'GET') {
          const cleanPath = req.url.split('?')[0];
          if (cleanPath.startsWith('/') && !cleanPath.slice(1).includes('/')) {
            const inst = dbApi.getInstitution();
            const savedFile = String(inst?.recaptcha_verify_filename || '').trim();
            const savedContent = String(inst?.recaptcha_verify_content || '');
            if (savedFile && savedContent && cleanPath.slice(1) === savedFile) {
              res.statusCode = 200;
              res.setHeader('Content-Type', savedFile.toLowerCase().endsWith('.html') ? 'text/html; charset=UTF-8' : 'text/plain; charset=UTF-8');
              res.setHeader('Cache-Control', 'no-cache');
              res.end(savedContent);
              return;
            }
          }
        }
        next();
      });

      server.httpServer?.once('listening', () => {
        setupWebSocketServer(server.httpServer);
      });
    },
  };
}

// https://vite.dev/config/
export default defineConfig(({ command }) => ({
  plugins: [
    tailwindcss(),
    react(),
    examGuardSQLitePlugin(),
  ],
  base: command === 'build' ? './' : '/',
  build: {
    sourcemap: false,
    outDir: 'dist',
    assetsDir: 'assets',
  },
  server: {
    host: '0.0.0.0',
    port: 5173,
    cors: true,
    strictPort: true,
    allowedHosts: true,
    hmr: {
      clientPort: 5173,
    },
    watch: {
      ignored: ['**/*.zip', '**/dist/**', '**/.git/**', '**/examguard.db*', '**/.examguard-db.json*'],
    },
  },
  preview: {
    host: '0.0.0.0',
    port: 5173,
    cors: true,
    allowedHosts: true,
  },
}));

// reload trigger
