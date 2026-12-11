/**
 * ExamGuard Multi-Sample GPS Stability & Hysteresis Engine (Tahap 5)
 *
 * Membedakan secara tegas:
 * - 'checking'          : sedang mengambil sampel lokasi awal
 * - 'inside'            : terkonfirmasi di dalam radius sekolah
 * - 'inconclusive'      : belum meyakinkan (akurasi buruk, atau baru 1–2 sampel di luar radius / masih dalam jeda toleransi)
 * - 'permission_denied' : izin lokasi ditolak oleh pengguna / peramban
 * - 'unavailable'       : sinyal GPS tidak tersedia atau timeout
 * - 'confirmed_outside' : terkonfirmasi di luar radius sekolah setelah beberapa sampel akurat berturut-turut & melewati jeda toleransi
 *
 * Fitur stabilitas:
 * 1. Batas akurasi maksimum (anti false-pass dari IP/cell-tower ±5000m)
 * 2. Hysteresis (ambang keluar > ambang masuk) agar tidak bolak-balik di tepi radius
 * 3. Memori lokasi valid terakhir + jeda toleransi (grace period)
 * 4. Satu lonjakan GPS tidak pernah langsung mengusir peserta; perpindahan nyata tetap terdeteksi
 */

export function haversineMeters(lat1, lon1, lat2, lon2) {
  const R = 6371000;
  const toRad = (deg) => (Number(deg) * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

export function createGpsStabilityState(config = {}) {
  const maxRadius = Math.max(20, Number(config.maxRadiusMeters) || 100);
  // Hysteresis: ambang keluar lebih longgar 25% (minimal +25m) dibanding ambang masuk
  const exitBuffer = Math.max(25, Math.round(maxRadius * 0.25));
  const exitRadius = maxRadius + exitBuffer;
  // Batas akurasi wajar: pembacaan akurasi terlalu buruk (mis. > 250m–350m) dianggap belum meyakinkan
  const maxAcceptableAccuracy = Math.min(350, Math.max(150, Math.round(maxRadius * 1.5)));

  return {
    status: 'checking',
    passed: false,
    wasEverInside: false,
    maxRadiusMeters: maxRadius,
    exitRadiusMeters: exitRadius,
    maxAcceptableAccuracyMeters: maxAcceptableAccuracy,
    requiredOutsideSamples: Math.max(2, Number(config.requiredOutsideSamples) || 3),
    gracePeriodMs: Math.max(0, Number(config.gracePeriodMs ?? 20000)),
    lastValidGraceMs: Math.max(5000, Number(config.lastValidGraceMs ?? 60000)),
    consecutiveOutsideCount: 0,
    firstOutsideAt: null,
    lastValidSample: null,
    lastSample: null,
    recentSamples: [],
    distance: null,
    accuracy: null,
    message: 'Memeriksa lokasi GPS perangkat...',
  };
}

/**
 * Evaluasi satu sampel GPS baru ke state stabilitas (pure function, immutable return).
 * @param {object} prevState - state dari createGpsStabilityState / evaluasi sebelumnya
 * @param {object} sample - { lat, lng, accuracy, timestamp? }
 * @param {object} target - { lat, lng } koordinat sekolah
 * @returns {object} nextState
 */
export function evaluateGpsSample(prevState, sample, target) {
  const now = Number(sample?.timestamp) || Date.now();
  const lat = Number(sample?.lat);
  const lng = Number(sample?.lng);
  const accuracy = Math.max(0, Math.round(Number(sample?.accuracy ?? 0)));
  const targetLat = Number(target?.lat);
  const targetLng = Number(target?.lng);

  if (!Number.isFinite(lat) || !Number.isFinite(lng) || !Number.isFinite(targetLat) || !Number.isFinite(targetLng)) {
    return {
      ...prevState,
      status: prevState.wasEverInside ? 'inconclusive' : 'unavailable',
      passed: prevState.wasEverInside,
      message: 'Koordinat lokasi belum valid. Silakan ulangi pemeriksaan GPS.',
    };
  }

  const rawDistance = haversineMeters(targetLat, targetLng, lat, lng);
  // Batas kompensasi akurasi maksimal 50% dari radius atau 50m (mencegah akurasi 5000m meloloskan jarak 4.9km)
  const boundedAccuracyCredit = Math.min(accuracy, Math.round(prevState.maxRadiusMeters * 0.5), 50);
  const effectiveDistance = Math.max(0, rawDistance - boundedAccuracyCredit);

  const sampleRecord = {
    lat,
    lng,
    accuracy,
    rawDistance,
    effectiveDistance,
    timestamp: now,
  };
  const recentSamples = [...(prevState.recentSamples || []).slice(-4), sampleRecord];

  // 1. Akurasi GPS terlalu buruk -> status 'inconclusive' (belum meyakinkan), minta cek ulang
  if (accuracy > prevState.maxAcceptableAccuracyMeters) {
    const withinLastValidGrace =
      prevState.wasEverInside &&
      prevState.lastValidSample &&
      now - prevState.lastValidSample.timestamp <= prevState.lastValidGraceMs;

    return {
      ...prevState,
      status: 'inconclusive',
      passed: Boolean(withinLastValidGrace),
      lastSample: sampleRecord,
      recentSamples,
      distance: rawDistance,
      accuracy,
      message: withinLastValidGrace
        ? `Akurasi GPS melemah (±${accuracy}m). Mempertahankan lokasi valid terakhir (${prevState.lastValidSample.rawDistance}m) sambil menunggu sinyal stabil.`
        : `Akurasi GPS belum meyakinkan (±${accuracy}m, batas ±${prevState.maxAcceptableAccuracyMeters}m). Aktifkan GPS akurasi tinggi / dekat jendela lalu klik Cek Ulang.`,
    };
  }

  // 2. Hysteresis: gunakan ambang masuk saat belum inside, ambang keluar saat sudah inside
  const activeThreshold = prevState.wasEverInside
    ? prevState.exitRadiusMeters
    : prevState.maxRadiusMeters;

  const isWithinRadius = rawDistance <= activeThreshold || effectiveDistance <= activeThreshold;

  if (isWithinRadius) {
    return {
      ...prevState,
      status: 'inside',
      passed: true,
      wasEverInside: true,
      consecutiveOutsideCount: 0,
      firstOutsideAt: null,
      lastValidSample: sampleRecord,
      lastSample: sampleRecord,
      recentSamples,
      distance: rawDistance,
      accuracy,
      message: `Dalam radius sekolah (${rawDistance}m / batas ${prevState.maxRadiusMeters}m, akurasi ±${accuracy}m).`,
    };
  }

  // 3. Sampel berada di luar radius -> konfirmasi multi-sampel + jeda toleransi
  const nextOutsideCount = (prevState.consecutiveOutsideCount || 0) + 1;
  const firstOutsideAt = prevState.firstOutsideAt || now;
  const outsideElapsedMs = now - firstOutsideAt;

  // Jika peserta belum pernah terverifikasi masuk (tahap preflight awal), butuh minimal 2 sampel konsisten
  // Jika peserta sudah pernah terverifikasi masuk, butuh requiredOutsideSamples (default 3) DAN melewati gracePeriodMs
  const requiredCount = prevState.wasEverInside
    ? prevState.requiredOutsideSamples
    : Math.min(2, prevState.requiredOutsideSamples);
  const graceSatisfied = !prevState.wasEverInside || outsideElapsedMs >= prevState.gracePeriodMs;

  if (nextOutsideCount >= requiredCount && graceSatisfied) {
    return {
      ...prevState,
      status: 'confirmed_outside',
      passed: false,
      consecutiveOutsideCount: nextOutsideCount,
      firstOutsideAt,
      lastSample: sampleRecord,
      recentSamples,
      distance: rawDistance,
      accuracy,
      message: `Terkonfirmasi di luar radius sekolah (${rawDistance}m > batas ${prevState.maxRadiusMeters}m, akurasi ±${accuracy}m, ${nextOutsideCount} sampel berturut-turut).`,
    };
  }

  // Belum cukup sampel / masih dalam masa jeda toleransi -> 'inconclusive' (jangan langsung usir peserta)
  return {
    ...prevState,
    status: 'inconclusive',
    passed: Boolean(prevState.wasEverInside),
    consecutiveOutsideCount: nextOutsideCount,
    firstOutsideAt,
    lastSample: sampleRecord,
    recentSamples,
    distance: rawDistance,
    accuracy,
    message: prevState.wasEverInside
      ? `Sinyal GPS terbaca ${rawDistance}m (sampel ${nextOutsideCount}/${requiredCount}). Memverifikasi ulang agar tidak terjadi lonjakan GPS...`
      : `Pembacaan awal ${rawDistance}m di luar batas ${prevState.maxRadiusMeters}m (sampel ${nextOutsideCount}/${requiredCount}). Mengambil sampel konfirmasi...`,
  };
}

/**
 * Evaluasi error Geolocation API (kode 1 = permission denied, 2 = unavailable, 3 = timeout)
 */
export function evaluateGpsError(prevState, errorCode, errorMessage = '', now = Date.now()) {
  if (Number(errorCode) === 1) {
    return {
      ...prevState,
      status: 'permission_denied',
      passed: false,
      consecutiveOutsideCount: 0,
      firstOutsideAt: null,
      message: 'Izin lokasi (GPS) ditolak oleh peramban. Aktifkan izin lokasi pada pengaturan situs lalu muat ulang.',
    };
  }

  const withinLastValidGrace =
    prevState.wasEverInside &&
    prevState.lastValidSample &&
    now - prevState.lastValidSample.timestamp <= prevState.lastValidGraceMs;

  if (withinLastValidGrace) {
    return {
      ...prevState,
      status: 'inconclusive',
      passed: true,
      message: `Sinyal GPS sempat terputus (${errorMessage || 'timeout'}). Mempertahankan lokasi valid terakhir sambil menyambungkan ulang...`,
    };
  }

  return {
    ...prevState,
    status: 'unavailable',
    passed: false,
    message:
      Number(errorCode) === 3
        ? 'Waktu pembacaan GPS habis (timeout). Pastikan GPS aktif lalu klik Cek Ulang Lokasi.'
        : 'Lokasi GPS tidak tersedia saat ini. Pastikan layanan lokasi perangkat aktif lalu klik Cek Ulang.',
  };
}
