'use strict';

// Pure validation shared by preview, single-account CRUD and transactional import.
const FIELD_LABELS = {
  nama: 'Nama Lengkap',
  nisn: 'NISN',
  nis: 'NIS',
  nomor_ujian: 'No. Ujian',
  username: 'Username',
  email: 'Email',
  jenis_kelamin: 'Jenis Kelamin',
};

function validateParticipants(list, existing = []) {
  const errors = [];
  const validStudents = [];
  const invalidRows = new Set();
  const seen = new Map();
  const text = (value) => String(value ?? '').trim();
  const key = (value) => text(value).toLowerCase();
  const fields = ['nisn', 'nis', 'nomor_ujian', 'username'];
  const occupied = new Map(fields.map((field) => [field, new Map()]));
  const aliases = new Map();

  for (const user of existing) {
    for (const field of fields) {
      if (key(user[field])) occupied.get(field).set(key(user[field]), user);
    }
    for (const field of ['username', 'nisn', 'nomor_ujian']) {
      if (key(user[field])) aliases.set(key(user[field]), user);
    }
  }

  if (!Array.isArray(list) || list.length === 0) {
    return {
      isValid: false,
      errors: [{ rowNumber: 0, field: 'students', fieldLabel: 'Daftar Peserta', description: 'Daftar peserta kosong.' }],
      validStudents: [],
      total: 0,
      validCount: 0,
      invalidCount: 0,
    };
  }

  list.forEach((input, index) => {
    const row = input && typeof input === 'object' && !Array.isArray(input) ? input : {};
    const rowNumber = Number.isInteger(row.rowNumber) && row.rowNumber > 0 ? row.rowNumber : index + 1;

    const rawGender = text(row.jenis_kelamin).toUpperCase();
    const resolvedGender = rawGender === '' ? 'L' : rawGender;

    const nisn = text(row.nisn);
    const nis = text(row.nis);
    const nomorUjian = text(row.nomor_ujian) || nisn;

    const normalized = {
      ...row,
      nama: text(row.nama),
      nisn,
      nis,
      nomor_ujian: nomorUjian,
      username: nomorUjian,
      email: text(row.email).toLowerCase(),
      jenis_kelamin: resolvedGender,
      agama: text(row.agama) || 'Islam',
      kelas: text(row.kelas),
      ruang: text(row.ruang) || 'Ruang 01',
      tingkat: Number.isFinite(Number(row.tingkat)) && String(row.tingkat ?? '').trim() !== '' ? parseInt(String(row.tingkat), 10) : 0,
    };

    const before = errors.length;
    const fail = (field, description, conflictWith = '') => {
      invalidRows.add(index);
      errors.push({
        rowNumber,
        nama: normalized.nama || '(Tanpa Nama)',
        field,
        fieldLabel: FIELD_LABELS[field] || field,
        value: normalized[field] ?? '',
        conflictWith,
        description,
      });
    };

    for (const field of ['nisn', 'nis', 'nomor_ujian']) {
      if (row[field] !== undefined && row[field] !== null && typeof row[field] !== 'string') {
        fail(field, `${FIELD_LABELS[field]} wajib berupa teks (string) agar angka berawalan nol tidak hilang.`);
      }
    }

    for (const field of ['nama', 'nisn', 'nis']) {
      if (!normalized[field] || normalized[field] === '-') {
        fail(field, `${FIELD_LABELS[field]} wajib diisi.`, 'Kolom Kosong');
      }
    }

    if (!normalized.username) {
      fail('username', 'Username login kosong (No. Ujian dan NISN tidak boleh sama-sama kosong).', 'Kolom Kosong');
    }

    if (normalized.nomor_ujian && !/^[A-Za-z0-9@./-]+$/.test(normalized.nomor_ujian)) {
      fail('nomor_ujian', 'No. Ujian hanya boleh berisi huruf, angka, dan simbol - . / @ tanpa spasi.');
    }

    if (normalized.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized.email)) {
      fail('email', 'Format alamat email tidak valid.');
    }

    if (rawGender !== '' && !['L', 'P'].includes(rawGender)) {
      fail('jenis_kelamin', 'Jenis kelamin harus L atau P.');
    }

    for (const field of fields) {
      const value = key(normalized[field]);
      if (!value) continue;
      const identity = `${field}:${value}`;
      if (seen.has(identity)) {
        const first = seen.get(identity);
        if (first.index !== index) {
          fail(field, `${FIELD_LABELS[field]} duplikat dengan baris ${first.rowNumber}.`, `Baris ${first.rowNumber} dalam file`);
        }
      } else {
        seen.set(identity, { index, rowNumber });
      }
      const conflict = field === 'nis' ? occupied.get(field).get(value) : aliases.get(value);
      if (conflict) {
        const ownerLabel = conflict.role && conflict.role !== 'student'
          ? `Akun staf "${conflict.nama || conflict.username}" (${conflict.role})`
          : `Peserta "${conflict.nama || conflict.username || 'akun lain'}"`;
        fail(field, `${FIELD_LABELS[field]} "${normalized[field]}" sudah digunakan oleh ${ownerLabel}.`, ownerLabel);
      }
    }

    for (const value of new Set([normalized.nisn, normalized.nomor_ujian, normalized.username].map(key))) {
      if (!value) continue;
      const identity = `login:${value}`;
      if (seen.has(identity) && seen.get(identity).index !== index) {
        const first = seen.get(identity);
        fail('nomor_ujian', `Identitas login bertabrakan dengan baris ${first.rowNumber}.`, `Baris ${first.rowNumber} dalam file`);
      } else {
        seen.set(identity, { index, rowNumber });
      }
    }

    if (errors.length === before) {
      validStudents.push(normalized);
    }
  });

  return {
    isValid: errors.length === 0,
    errors,
    validStudents,
    total: list.length,
    validCount: validStudents.length,
    invalidCount: invalidRows.size,
  };
}

module.exports = { validateParticipants };
