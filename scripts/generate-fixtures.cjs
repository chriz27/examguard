'use strict';

/**
 * ExamGuard Stage 0 — Synthetic Participant Fixture Generator (220 & 1.000 rows)
 *
 * Generates deterministic synthetic datasets (no real PII) including:
 *   - Leading-zero NISN and NIS (e.g. "0012345678", "000101")
 *   - Symbol-rich nomor_ujian ("26-01.0001/A@1")
 *   - Blank nomor_ujian rows (to verify fallback username = NISN)
 *   - Optional negative-case batch with 1 invalid/duplicate row
 *
 * Usage:
 *   node scripts/generate-fixtures.cjs
 *   node scripts/generate-fixtures.cjs --out-dir tmp/fixtures
 */

const fs = require('node:fs');
const path = require('node:path');

const ROMBEL_LIST = ['X IPA 1', 'X IPA 2', 'XI IPA 1', 'XI IPS 1', 'XII IPA 1', 'XII IPS 2'];
const TINGKAT_MAP = { X: 10, XI: 11, XII: 12 };
const AGAMA_LIST = ['Islam', 'Kristen', 'Katolik', 'Hindu', 'Buddha'];

function generateSyntheticStudents(count, { prefix = 'SYN', includeBlankNomorUjian = true } = {}) {
  const rows = [];
  for (let i = 1; i <= count; i++) {
    const seq4 = String(i).padStart(4, '0');
    const nisn = `00${String(10000000 + i).slice(-8)}`; // Always 10-digit string with leading "00"
    const nis = `00${seq4}`; // Leading-zero string password default
    const rombel = ROMBEL_LIST[(i - 1) % ROMBEL_LIST.length];
    const tingkatKey = rombel.split(' ')[0];
    const tingkat = TINGKAT_MAP[tingkatKey] || 10;
    const ruangNum = String(((i - 1) % 10) + 1).padStart(2, '0');
    const ruang = `Ruang ${ruangNum}`;
    const jenis_kelamin = i % 2 === 0 ? 'P' : 'L';
    const agama = AGAMA_LIST[(i - 1) % AGAMA_LIST.length];
    const nomor_ujian =
      includeBlankNomorUjian && i % 25 === 0
        ? '' // Fallback test: username & nomor_ujian should resolve to NISN
        : `${prefix}-26.${seq4}/R${ruangNum}@S1`;

    rows.push({
      rowNumber: i + 1,
      nisn,
      nis,
      nomor_ujian,
      nama: `Peserta Sintetis ${prefix} ${seq4}`,
      jenis_kelamin,
      agama,
      kelas: rombel,
      tingkat,
      ruang,
      email: `${prefix.toLowerCase()}.peserta.${seq4}@example.test`,
    });
  }
  return rows;
}

function escapeCsvCell(value) {
  const str = String(value ?? '');
  if (/[",\r\n;]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function toImportCsv(students) {
  const headers = ['nisn', 'nis', 'nomor_ujian', 'nama', 'jenis_kelamin', 'agama', 'kelas', 'tingkat', 'ruang', 'email'];
  const lines = [headers.join(',')];
  for (const s of students) {
    lines.push(headers.map(h => escapeCsvCell(s[h])).join(','));
  }
  return lines.join('\r\n');
}

function writeFixtures(outDir) {
  fs.mkdirSync(outDir, { recursive: true });
  const batch220 = generateSyntheticStudents(220, { prefix: 'B220' });
  const batch1000 = generateSyntheticStudents(1000, { prefix: 'B1K' });

  const batchWith1Duplicate = batch220.map(r => ({ ...r }));
  batchWith1Duplicate[109].nisn = batchWith1Duplicate[0].nisn;

  fs.writeFileSync(path.join(outDir, 'students-220.json'), JSON.stringify(batch220, null, 2));
  fs.writeFileSync(path.join(outDir, 'students-220.csv'), toImportCsv(batch220));
  fs.writeFileSync(path.join(outDir, 'students-1000.json'), JSON.stringify(batch1000, null, 2));
  fs.writeFileSync(path.join(outDir, 'students-1000.csv'), toImportCsv(batch1000));
  fs.writeFileSync(path.join(outDir, 'students-220-with-1-dup.json'), JSON.stringify(batchWith1Duplicate, null, 2));

  return {
    outDir,
    files: [
      'students-220.json',
      'students-220.csv',
      'students-1000.json',
      'students-1000.csv',
      'students-220-with-1-dup.json',
    ],
  };
}

if (require.main === module) {
  const idx = process.argv.indexOf('--out-dir');
  const outDir = idx !== -1 && process.argv[idx + 1]
    ? path.resolve(process.argv[idx + 1])
    : path.resolve(__dirname, '..', 'tmp', 'fixtures');
  const result = writeFixtures(outDir);
  console.log(JSON.stringify(result, null, 2));
}

module.exports = { generateSyntheticStudents, toImportCsv, writeFixtures };
