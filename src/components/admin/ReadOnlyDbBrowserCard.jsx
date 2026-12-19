import React, { useState, useEffect, useCallback } from 'react';
import { Database, ChevronDown, ChevronUp, RefreshCw, ShieldCheck, Lock, ChevronLeft, ChevronRight, Table2, Download } from 'lucide-react';
import { dbService } from '../../services/dbService';

/**
 * Card Pembuka Isi Database Baca-Saja Khusus Super Admin (Tahap 6)
 * - Hanya Super Admin (ditolak 403 di server untuk role lain)
 * - Baca-saja (tanpa SQL bebas, tanpa tombol ubah/hapus)
 * - Whitelist tabel eksplisit, pagination, penyamaran field sensitif
 */
export default function ReadOnlyDbBrowserCard() {
  const [isOpen, setIsOpen] = useState(false);
  const [tables, setTables] = useState([]);
  const [selectedTable, setSelectedTable] = useState('');
  const [columns, setColumns] = useState([]);
  const [rows, setRows] = useState([]);
  const [maskedFields, setMaskedFields] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 25, total: 0, totalPages: 1 });
  const [loadingTables, setLoadingTables] = useState(false);
  const [loadingRows, setLoadingRows] = useState(false);
  const [downloadingLogs, setDownloadingLogs] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleDownloadSystemErrorLogs = async () => {
    if (downloadingLogs) return;
    setDownloadingLogs(true);
    try {
      const res = await dbService.getAdminDbBrowserRows({
        table: 'system_error_logs',
        page: 1,
        limit: 500,
      });
      const allLogs = Array.isArray(res?.rows) ? res.rows : rows;
      const auditPayload = {
        report: 'ExamGuard System Error Audit Log',
        exported_at: new Date().toISOString(),
        total_records: allLogs.length,
        table: 'system_error_logs',
        logs: allLogs,
      };
      const blob = new Blob([JSON.stringify(auditPayload, null, 2)], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const stamp = new Date().toISOString().replace(/[:T]/g, '-').slice(0, 16);
      a.href = url;
      a.download = `examguard-system-error-audit-${stamp}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err) {
      setErrorMsg(err?.message || 'Gagal mengunduh log error untuk audit.');
    } finally {
      setDownloadingLogs(false);
    }
  };

  const loadTables = useCallback(async () => {
    setLoadingTables(true);
    setErrorMsg('');
    try {
      const res = await dbService.getAdminDbBrowserTables();
      if (!res?.success || !Array.isArray(res.tables)) {
        throw new Error(res?.error || res?.message || 'Gagal memuat daftar tabel database.');
      }
      setTables(res.tables);
      if (!selectedTable && res.tables.length > 0) {
        setSelectedTable(res.tables[0].name);
      }
    } catch (err) {
      setErrorMsg(err?.message || 'Gagal mengakses penjelajah database baca-saja.');
    } finally {
      setLoadingTables(false);
    }
  }, [selectedTable]);

  const loadRows = useCallback(async (tableName, page = 1, limit = 25) => {
    if (!tableName) return;
    setLoadingRows(true);
    setErrorMsg('');
    try {
      const res = await dbService.getAdminDbBrowserRows({ table: tableName, page, limit });
      if (!res?.success) {
        throw new Error(res?.error || res?.message || 'Gagal memuat isi tabel.');
      }
      setColumns(res.columns || []);
      setRows(res.rows || []);
      setMaskedFields(res.maskedFields || []);
      setPagination(res.pagination || { page: 1, limit, total: 0, totalPages: 1 });
    } catch (err) {
      setErrorMsg(err?.message || 'Gagal memuat baris tabel.');
      setColumns([]);
      setRows([]);
    } finally {
      setLoadingRows(false);
    }
  }, []);

  useEffect(() => {
    if (isOpen && tables.length === 0) {
      loadTables();
    }
  }, [isOpen, tables.length, loadTables]);

  useEffect(() => {
    if (isOpen && selectedTable) {
      loadRows(selectedTable, 1, pagination.limit);
    }
  }, [isOpen, selectedTable]);

  return (
    <div className="bg-white border border-zinc-200/80 rounded-2xl p-6 shadow-2xs space-y-4">
      <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-all ${isOpen ? 'pb-4 border-b border-zinc-100' : ''}`}>
        <div
          onClick={() => setIsOpen((prev) => !prev)}
          className="flex items-center gap-3.5 cursor-pointer select-none group"
          title={isOpen ? 'Tutup penjelajah database baca-saja' : 'Buka penjelajah isi database baca-saja'}
        >
          <div className="w-11 h-11 rounded-2xl bg-indigo-50 border border-indigo-200/80 text-indigo-700 flex items-center justify-center shrink-0">
            <Database className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm font-bold text-zinc-900 group-hover:text-indigo-600 transition-colors">
                Penjelajah Isi Database Bawaan (Baca-Saja)
              </h3>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
                <Lock className="w-2.5 h-2.5" />
                Khusus Super Admin • Read-Only
              </span>
            </div>
            <p className="text-xs text-zinc-500 mt-0.5">
              Inspeksi isi tabel SQLite bawaan ExamGuard dengan pagination dan penyamaran otomatis kolom sensitif (tanpa SQL bebas).
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setIsOpen((prev) => !prev)}
          className="p-2 rounded-xl border border-zinc-200 bg-white hover:bg-zinc-100 text-zinc-600 hover:text-zinc-900 shadow-2xs transition-all cursor-pointer self-start sm:self-auto"
          aria-label={isOpen ? 'Tutup penjelajah database' : 'Buka penjelajah database'}
        >
          {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>
      </div>

      {isOpen && (
        <div className="space-y-4 animate-in fade-in slide-in-from-top-2 duration-200">
          <div className="p-3 rounded-xl bg-zinc-50 border border-zinc-200 text-xs text-zinc-600 flex items-start gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <div>
              <strong>Mode Baca-Saja Aman:</strong> Hanya tabel yang diizinkan yang ditampilkan. Kolom sensitif (kata sandi, secret key, token, authtoken) otomatis disamarkan (<code className="font-mono">••••••••</code>).
            </div>
          </div>

          {/* Daftar Tabel Whitelist */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {tables.map((t) => {
                const active = selectedTable === t.name;
                return (
                  <button
                    key={t.name}
                    type="button"
                    onClick={() => setSelectedTable(t.name)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer border ${
                      active
                        ? 'bg-zinc-900 text-white border-zinc-900 shadow-xs'
                        : 'bg-white text-zinc-700 border-zinc-200 hover:bg-zinc-50'
                    }`}
                    title={`${t.label} (${t.name})`}
                  >
                    <Table2 className="w-3.5 h-3.5 opacity-80" />
                    <span className="font-mono">{t.name}</span>
                    <span
                      className={`px-1.5 py-0.2 rounded text-[10px] font-mono ${
                        active ? 'bg-zinc-700 text-zinc-100' : 'bg-zinc-100 text-zinc-600'
                      }`}
                    >
                      {t.count}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2">
              {selectedTable === 'system_error_logs' && (
                <button
                  type="button"
                  onClick={handleDownloadSystemErrorLogs}
                  disabled={downloadingLogs || pagination.total === 0}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-rose-600 hover:bg-rose-700 text-white shadow-2xs cursor-pointer disabled:opacity-50 transition-colors"
                  title="Unduh seluruh log error dalam format JSON untuk audit & investigasi"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{downloadingLogs ? 'Mengunduh...' : 'Download Log Error'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  loadTables();
                  if (selectedTable) loadRows(selectedTable, pagination.page, pagination.limit);
                }}
                disabled={loadingTables || loadingRows}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white border border-zinc-300 text-zinc-700 hover:bg-zinc-50 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${(loadingTables || loadingRows) ? 'animate-spin' : ''}`} />
                <span>Segarkan</span>
              </button>
            </div>
          </div>

          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">
              {errorMsg}
            </div>
          )}

          {/* Tabel Data */}
          <div className="border border-zinc-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto max-h-[420px]">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-zinc-100 text-zinc-700 sticky top-0 z-10 border-b border-zinc-200">
                  <tr>
                    <th className="px-3 py-2 font-semibold font-mono text-[11px] w-10">#</th>
                    {columns.map((col) => (
                      <th key={col} className="px-3 py-2 font-semibold font-mono text-[11px] whitespace-nowrap">
                        {col}
                        {maskedFields.includes(col) && (
                          <span className="ml-1 text-[9px] px-1 py-0.5 rounded bg-amber-100 text-amber-800 font-sans">
                            disamarkan
                          </span>
                        )}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 bg-white">
                  {loadingRows ? (
                    <tr>
                      <td colSpan={Math.max(1, columns.length + 1)} className="px-4 py-8 text-center text-zinc-500">
                        Memuat data tabel <code className="font-mono">{selectedTable}</code>...
                      </td>
                    </tr>
                  ) : rows.length === 0 ? (
                    <tr>
                      <td colSpan={Math.max(1, columns.length + 1)} className="px-4 py-8 text-center text-zinc-400">
                        Tabel <code className="font-mono">{selectedTable || '-'}</code> tidak memiliki baris data.
                      </td>
                    </tr>
                  ) : (
                    rows.map((row, idx) => (
                      <tr key={idx} className="hover:bg-zinc-50/80">
                        <td className="px-3 py-2 font-mono text-[11px] text-zinc-400">
                          {(pagination.page - 1) * pagination.limit + idx + 1}
                        </td>
                        {columns.map((col) => {
                          const v = row[col];
                          const display = v === null || v === undefined ? 'NULL' : String(v);
                          return (
                            <td
                              key={col}
                              className={`px-3 py-2 font-mono text-[11px] max-w-[260px] truncate ${
                                v === null || v === undefined
                                  ? 'text-zinc-300 italic'
                                  : maskedFields.includes(col)
                                    ? 'text-amber-700 font-semibold'
                                    : 'text-zinc-700'
                              }`}
                              title={display}
                            >
                              {display}
                            </td>
                          );
                        })}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Footer Pagination */}
            <div className="px-3.5 py-2.5 bg-zinc-50 border-t border-zinc-200 flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-600">
              <span>
                Tabel <strong className="font-mono text-zinc-900">{selectedTable || '-'}</strong> &bull; Total{' '}
                <strong className="font-mono">{pagination.total}</strong> baris &bull; Halaman{' '}
                <strong className="font-mono">{pagination.page}/{pagination.totalPages}</strong>
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={pagination.page <= 1 || loadingRows}
                  onClick={() => loadRows(selectedTable, pagination.page - 1, pagination.limit)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-zinc-300 bg-white hover:bg-zinc-100 disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>Sebelumnya</span>
                </button>
                <button
                  type="button"
                  disabled={pagination.page >= pagination.totalPages || loadingRows}
                  onClick={() => loadRows(selectedTable, pagination.page + 1, pagination.limit)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-zinc-300 bg-white hover:bg-zinc-100 disabled:opacity-40 cursor-pointer"
                >
                  <span>Berikutnya</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
