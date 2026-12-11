/**
 * ExamGuard Server-Side Google SSO Verifier (Tahap 5)
 *
 * Memverifikasi Google ID Token (JWT) atau OAuth Access Token langsung di server
 * terhadap endpoint resmi Google, memeriksa aud (client_id), iss, exp, dan email_verified.
 * Mendukung injeksi custom verifier untuk pengujian otomatis terisolasi tanpa jaringan.
 */

const VALID_ISSUERS = new Set(['accounts.google.com', 'https://accounts.google.com']);

let customVerifier = null;

function setCustomGoogleVerifier(fn) {
  customVerifier = typeof fn === 'function' ? fn : null;
}

async function verifyGoogleCredential({ idToken = '', accessToken = '', expectedClientId = '' } = {}) {
  const cleanIdToken = String(idToken || '').trim();
  const cleanAccessToken = String(accessToken || '').trim();
  const cleanClientId = String(expectedClientId || '').trim();

  if (!cleanIdToken && !cleanAccessToken) {
    return {
      success: false,
      statusCode: 400,
      message: 'Token kredensial Google (idToken atau accessToken) wajib dikirim untuk verifikasi server.',
    };
  }

  if (customVerifier) {
    return customVerifier({
      idToken: cleanIdToken,
      accessToken: cleanAccessToken,
      expectedClientId: cleanClientId,
    });
  }

  try {
    if (cleanIdToken) {
      const url = `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(cleanIdToken)}`;
      const res = await fetch(url, { method: 'GET' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.error || data.error_description) {
        return {
          success: false,
          statusCode: 401,
          message: `Verifikasi ID Token Google gagal: ${data.error_description || data.error || 'Token tidak valid.'}`,
        };
      }

      if (cleanClientId && String(data.aud || '').trim() !== cleanClientId) {
        return {
          success: false,
          statusCode: 401,
          message: 'ID Token Google tidak cocok dengan Client ID aplikasi ini.',
        };
      }

      if (data.iss && !VALID_ISSUERS.has(String(data.iss).trim())) {
        return {
          success: false,
          statusCode: 401,
          message: 'Issuer token Google tidak sah.',
        };
      }

      const expSec = Number(data.exp || 0);
      if (expSec > 0 && expSec * 1000 < Date.now() - 30000) {
        return {
          success: false,
          statusCode: 401,
          message: 'Token Google sudah kedaluwarsa. Silakan login Google ulang.',
        };
      }

      const emailVerified = data.email_verified === true || String(data.email_verified).toLowerCase() === 'true';
      if (!emailVerified || !data.email || !data.sub) {
        return {
          success: false,
          statusCode: 401,
          message: 'Email akun Google belum terverifikasi.',
        };
      }

      return {
        success: true,
        profile: {
          sub: String(data.sub),
          email: String(data.email).trim().toLowerCase(),
          name: String(data.name || ''),
          picture: String(data.picture || ''),
          email_verified: true,
        },
      };
    }

    // Verifikasi OAuth Access Token di server
    if (cleanClientId) {
      const infoRes = await fetch(
        `https://oauth2.googleapis.com/tokeninfo?access_token=${encodeURIComponent(cleanAccessToken)}`,
        { method: 'GET' }
      );
      const infoData = await infoRes.json().catch(() => ({}));
      if (!infoRes.ok || infoData.error) {
        return {
          success: false,
          statusCode: 401,
          message: 'Access Token Google tidak valid atau sudah kedaluwarsa.',
        };
      }
      const tokenAud = String(infoData.aud || infoData.azp || '').trim();
      if (tokenAud && tokenAud !== cleanClientId) {
        return {
          success: false,
          statusCode: 401,
          message: 'Access Token Google bukan untuk Client ID aplikasi ini.',
        };
      }
    }

    const userInfoRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      method: 'GET',
      headers: { Authorization: `Bearer ${cleanAccessToken}` },
    });
    const userInfo = await userInfoRes.json().catch(() => ({}));
    if (!userInfoRes.ok || !userInfo.email || !userInfo.sub) {
      return {
        success: false,
        statusCode: 401,
        message: 'Gagal memverifikasi profil akun Google dari server.',
      };
    }

    const emailVerified = userInfo.email_verified === true || String(userInfo.email_verified).toLowerCase() === 'true';
    if (!emailVerified) {
      return {
        success: false,
        statusCode: 401,
        message: 'Email akun Google belum terverifikasi.',
      };
    }

    return {
      success: true,
      profile: {
        sub: String(userInfo.sub),
        email: String(userInfo.email).trim().toLowerCase(),
        name: String(userInfo.name || ''),
        picture: String(userInfo.picture || ''),
        email_verified: true,
      },
    };
  } catch (err) {
    return {
      success: false,
      statusCode: 502,
      message: `Gagal menghubungi server verifikasi Google: ${err.message}`,
    };
  }
}

module.exports = {
  verifyGoogleCredential,
  setCustomGoogleVerifier,
};
