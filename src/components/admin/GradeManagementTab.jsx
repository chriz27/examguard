import React, { useState, useEffect, useMemo } from 'react';
import {
  Award,
  ArrowLeft,
  FileSpreadsheet,
  Download,
  Upload,
  RefreshCw,
  Search,
  Filter,
  Lock,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Edit2,
  Trash2,
  Plus,
  ExternalLink,
  Info,
  Calendar,
  Check,
  X,
  HelpCircle,
} from 'lucide-react';
import { dbService } from '../../services/dbService';
import { storageService } from '../../services/storageService';
import { getGradeLabel } from '../../constants/educationConfig';

export default function GradeManagementTab({
  exams = [],
  users = [],
  institution = {},
  onUpdateInstitution,
  onRefreshExams = () => {},
  onShowDetail,
  showNotification = () => {},
  openAlert = () => {},
  openConfirm = () => {},
}) {
  // Navigation: Level 1 (exams list) vs Level 2 (student scores list for chosen exam)
  const [selectedExam, setSelectedExam] = useState(null);

  // Level 1 State
  const [examSearch, setExamSearch] = useState('');
  const [examGradeFilter, setExamGradeFilter] = useState('ALL');
  const [allScoresSummary, setAllScoresSummary] = useState([]);

  // Muat ringkasan seluruh nilai saat di Level 1 untuk menampilkan kolom Jumlah (Nilai masuk / Total peserta)
  useEffect(() => {
    if (selectedExam) return;
    let cancelled = false;
    dbService.getScores()
      .then((res) => {
        if (cancelled) return;
        const list = Array.isArray(res) ? res : (Array.isArray(res?.scores) ? res.scores : []);
        setAllScoresSummary(list);
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [selectedExam, exams]);

  const scoreCountByExamId = useMemo(() => {
    const map = new Map();
    for (const sc of allScoresSummary) {
      const k = String(sc.exam_session_id || '');
      if (!k) continue;
      map.set(k, (map.get(k) || 0) + 1);
    }
    return map;
  }, [allScoresSummary]);

  const getActiveStudentCountForGrade = (gradeLevel) => {
    const targetGrade = Number(gradeLevel || 0);
    return (users || []).filter(
      (u) => u.role === 'student' && u.is_active !== false && (targetGrade === 0 || Number(u.tingkat) === targetGrade)
    ).length;
  };

  // Level 2 State (Scores)
  const [scores, setScores] = useState([]);
  const [loadingScores, setLoadingScores] = useState(false);
  const [pullingData, setPullingData] = useState(false);
  const [pullingGForm, setPullingGForm] = useState(false);
  // Fase 3: Pilih Tab Spreadsheet Otomatis & Push Rekap ke Google Sheets
  const [sheetTabOptions, setSheetTabOptions] = useState([]);
  const [selectedSheetTab, setSelectedSheetTab] = useState('');
  const [loadingSheetTabs, setLoadingSheetTabs] = useState(false);
  const [showPushRecapModal, setShowPushRecapModal] = useState(false);
  const [pushRecapUrl, setPushRecapUrl] = useState('');
  const [pushRecapTabTitle, setPushRecapTabTitle] = useState('');
  const [pushingRecap, setPushingRecap] = useState(false);

  const handleLoadSheetTabs = async (urlInput) => {
    const target = String(urlInput || tempSpreadsheetId || '').trim();
    if (!target) {
      showNotification('Masukkan URL atau ID Google Spreadsheet terlebih dahulu.', 'warning');
      return;
    }
    setLoadingSheetTabs(true);
    try {
      const res = await dbService.getGoogleSheetMetadata(target);
      if (res?.success && Array.isArray(res.sheets) && res.sheets.length > 0) {
        setSheetTabOptions(res.sheets);
        setSelectedSheetTab((prev) => (prev && res.sheets.some((s) => s.title === prev) ? prev : res.sheets[0].title));
        showNotification(`Terhubung ke "${res.title}" (${res.sheets.length} tab ditemukan).`, 'success');
      } else {
        showNotification(res?.error || 'Gagal membaca daftar tab Spreadsheet.', 'error');
      }
    } catch (err) {
      showNotification(err?.message || 'Gagal membaca daftar tab Spreadsheet.', 'error');
    } finally {
      setLoadingSheetTabs(false);
    }
  };

  const handlePushRecapToSheets = async () => {
    if (!selectedExam) return;
    const hasVerifiedSA = Boolean(institution?.google_sa_verified && institution?.google_sa_enabled && institution?.google_sa_client_email);
    if (!hasVerifiedSA) {
      openAlert({
        title: 'Google Service Account Belum Aktif',
        message: 'Unggah & verifikasi file JSON Google Service Account di menu Pengaturan > Pengaturan Google terlebih dahulu.',
        variant: 'warning',
      });
      return;
    }
    const targetUrl = String(pushRecapUrl || tempSpreadsheetId || selectedExam.respon_base_url || '').trim();
    if (!targetUrl) {
      showNotification('Masukkan URL atau ID Google Spreadsheet tujuan.', 'warning');
      return;
    }
    setPushingRecap(true);
    try {
      const res = await dbService.pushRecapToGoogleSheet({
        examSessionId: selectedExam.id,
        spreadsheetUrl: targetUrl,
        sheetTitle: pushRecapTabTitle.trim() || `Rekap_${(selectedExam.subject || selectedExam.title || 'Ujian').slice(0, 40)}`,
      });
      if (res?.success) {
        setShowPushRecapModal(false);
        showNotification(
          `Berhasil kirim rekap (${res.totalStudents || 0} peserta) ke "${res.spreadsheetTitle}" → tab "${res.sheetTitle}"!`,
          'success'
        );
      } else {
        openAlert({
          title: 'Gagal Kirim Rekap ke Google Sheets',
          message: res?.error || 'Pastikan email bot Service Account diberi hak akses Editor pada Spreadsheet tujuan.',
          variant: 'error',
        });
      }
    } catch (err) {
      openAlert({
        title: 'Kendala Google Sheets API',
        message: err?.message || 'Gagal menulis rekap ke Google Sheets.',
        variant: 'error',
      });
    } finally {
      setPushingRecap(false);
    }
  };

  const handlePullDataFromGoogleForm = async () => {
    if (!selectedExam) return;
    if (scoreStatus !== 'draft') {
      openAlert({
        title: 'Status Penilaian Terkunci',
        message: 'Status sesi ujian ini sedang terkunci. Untuk menarik ulang data respon, ubah status ke "Draf" terlebih dahulu.',
        variant: 'warning',
      });
      return;
    }
    const hasVerifiedSA = Boolean(institution?.google_sa_verified && institution?.google_sa_enabled && institution?.google_sa_client_email);
    if (!hasVerifiedSA) {
      openAlert({
        title: 'Google Service Account Belum Aktif',
        message: 'Unggah & verifikasi file JSON Google Service Account di menu Pengaturan > Pengaturan Google > Google API Form & Spreadsheet terlebih dahulu.',
        variant: 'warning',
      });
      return;
    }
    if (!selectedExam.gform_api_id?.trim()) {
      openAlert({
        title: 'Google Form ID Belum Diatur',
        message: 'Buka Bank Soal > Edit sesi ujian ini, lalu tempel Link Editor Google Form (/forms/d/<FORM_ID>/edit) pada kolom Google Forms API.',
        variant: 'warning',
      });
      return;
    }
    setPullingGForm(true);
    try {
      const res = await dbService.syncGoogleFormResponses(selectedExam.id, { forceRefresh: true, syncScores: true });
      if (res && res.success) {
        if (Array.isArray(res.scores)) setScores(res.scores);
        else await loadScores(selectedExam.id);
        showNotification(
          `Berhasil tarik langsung dari Google Form! (${res.totalResponses || 0} respon, ${res.matchedStudents || 0} peserta cocok, ${res.updatedScores || 0} nilai diperbarui)`,
          'success'
        );
      } else {
        openAlert({
          title: 'Gagal Tarik Data Google Form',
          message: res?.error || 'Pastikan Google Form sudah dibagikan ke email bot Service Account.',
          variant: 'error',
        });
      }
    } catch (err) {
      openAlert({
        title: 'Kendala Google Forms API',
        message: err?.message || 'Gagal menghubungi Google Forms API.',
        variant: 'error',
      });
    } finally {
      setPullingGForm(false);
    }
  };

  // Filters for Level 2
  const [rombelFilter, setRombelFilter] = useState('ALL');
  const [ruangFilter, setRuangFilter] = useState('ALL');
  const [studentSearch, setStudentSearch] = useState('');

  // Formula & Bobot Editor State
  const [scoreMax, setScoreMax] = useState(100);
  const [scoreWeight, setScoreWeight] = useState(100);
  const [scoreFormula, setScoreFormula] = useState('linear'); // 'linear' | 'raw'
  const [scoreStatus, setScoreStatus] = useState('draft'); // 'draft' | 'locked_hidden' | 'locked_published'
  const [savingConfig, setSavingConfig] = useState(false);

  // Modal Manual Input / Edit Nilai
  const [showManualModal, setShowManualModal] = useState(false);
  const [editingScoreItem, setEditingScoreItem] = useState(null);
  const [manualStudentId, setManualStudentId] = useState('');
  const [manualStudentEmail, setManualStudentEmail] = useState('');
  const [manualSubmissionTime, setManualSubmissionTime] = useState('');
  const [manualRawScore, setManualRawScore] = useState('');
  const [manualFinalScore, setManualFinalScore] = useState('');
  const [manualNotes, setManualNotes] = useState('');
  const [savingManualScore, setSavingManualScore] = useState(false);

  // Modal Setting Spreadsheet ID / API Key jika belum diset
  const [showSheetsConfigModal, setShowSheetsConfigModal] = useState(false);
  const [tempSpreadsheetId, setTempSpreadsheetId] = useState('');

  // Sinkronkan selectedExam saat daftar exams dari parent diperbarui (mis. setelah Edit Bank Soal)
  useEffect(() => {
    if (!selectedExam?.id || !Array.isArray(exams)) return;
    const fresh = exams.find((e) => e.id === selectedExam.id);
    if (fresh && fresh !== selectedExam) {
      if (
        fresh.valid_question_count !== selectedExam.valid_question_count ||
        fresh.gform_api_id !== selectedExam.gform_api_id ||
        fresh.score_max !== selectedExam.score_max ||
        fresh.score_weight !== selectedExam.score_weight ||
        fresh.score_formula !== selectedExam.score_formula ||
        fresh.score_status !== selectedExam.score_status
      ) {
        setSelectedExam(fresh);
      }
    }
  }, [exams, selectedExam]);

  // Sinkronkan konfigurasi saat ujian dipilih
  useEffect(() => {
    if (selectedExam) {
      setScoreMax(selectedExam.score_max || 100);
      setScoreWeight(selectedExam.score_weight || 100);
      setScoreFormula((selectedExam.score_formula || 'linear').toLowerCase());
      setScoreStatus(selectedExam.score_status || 'draft');
      setTempSpreadsheetId(selectedExam.respon_base_url || selectedExam.response_spreadsheet_id || '');
      loadScores(selectedExam.id);
    } else {
      setScores([]);
    }
  }, [selectedExam]);

  const [refreshingValidQ, setRefreshingValidQ] = useState(false);
  const handleRefreshValidQuestionCount = async () => {
    if (!selectedExam?.gform_api_id) return;
    setRefreshingValidQ(true);
    try {
      const res = await dbService.validateGoogleForm(selectedExam.gform_api_id);
      if (res?.success) {
        const nextValidQ = Math.max(0, Number(res.validQuestionCount) || 0);
        const nextMax = Number(res.maxScore) > 0 ? Number(res.maxScore) : Number(scoreMax || selectedExam.score_max || 100);
        const updatedSession = {
          ...selectedExam,
          valid_question_count: nextValidQ,
          score_max: nextMax,
        };
        await dbService.saveExamSession(updatedSession);
        storageService.saveExamSession(updatedSession);
        setSelectedExam(updatedSession);
        setScoreMax(nextMax);
        onRefreshExams();
        showNotification(`Tervalidasi dari Google Form: ${nextValidQ} soal valid (Skor Max: ${nextMax}).`, 'success');
      } else {
        showNotification(res?.error || 'Gagal membaca jumlah soal valid dari Google Form.', 'error');
      }
    } catch (err) {
      showNotification(err?.message || 'Gagal menghubungi Google Forms API.', 'error');
    } finally {
      setRefreshingValidQ(false);
    }
  };

  const loadScores = async (examId) => {
    setLoadingScores(true);
    try {
      const res = await dbService.getScores(examId);
      if (Array.isArray(res)) {
        setScores(res);
      } else if (res && Array.isArray(res.scores)) {
        setScores(res.scores);
      } else {
        setScores([]);
      }
    } catch (err) {
      setScores([]);
      showNotification('Gagal memuat rekap nilai: ' + err.message, 'error');
    } finally {
      setLoadingScores(false);
    }
  };

  // Format angka 00.00 dan max 100 (tepat 100 tampil utuh "100")
  const formatScoreDisplay = (val) => {
    const num = Math.min(100, Math.max(0, Number(val) || 0));
    const rounded = Math.round(num * 100) / 100;
    if (rounded >= 100) return '100';
    const fixed = rounded.toFixed(2);
    return rounded < 10 ? `0${fixed}` : fixed;
  };

  // Hitung Nilai Akhir Otomatis (Format 00.00, Max 100)
  const calculateFinalScore = (raw, max, weight, formula) => {
    const numRaw = parseFloat(raw);
    if (isNaN(numRaw)) return '00.00';
    if (String(formula || 'linear').toLowerCase() === 'raw') {
      return formatScoreDisplay(numRaw);
    }
    const safeMax = Math.max(1, parseFloat(max) || 100);
    const safeWeight = Math.max(1, Math.min(100, parseFloat(weight) || 100));
    const calculated = (numRaw / safeMax) * safeWeight;
    return formatScoreDisplay(calculated);
  };

  // Simpan Konfigurasi Bobot & Status Ujian
  const handleSaveExamConfig = async (newStatus = null) => {
    if (!selectedExam) return;
    setSavingConfig(true);
    const targetStatus = newStatus || scoreStatus;
    const updatedSession = {
      ...selectedExam,
      score_max: Math.max(1, Number(scoreMax) || 100),
      score_weight: Math.max(1, Math.min(100, Number(scoreWeight) || 100)),
      score_formula: String(scoreFormula || 'linear').toLowerCase(),
      score_status: targetStatus,
      respon_base_url: tempSpreadsheetId.trim() || selectedExam.respon_base_url || '',
    };
    try {
      await dbService.saveExamSession(updatedSession);
      await dbService.updateSessionScoreStatus(selectedExam.id, targetStatus);
      storageService.saveExamSession(updatedSession);
      setSelectedExam(updatedSession);
      if (newStatus) setScoreStatus(newStatus);
      onRefreshExams();
      showNotification('Pengaturan penilaian & status berhasil diperbarui.', 'success');
    } catch (err) {
      showNotification('Gagal menyimpan pengaturan: ' + err.message, 'error');
    } finally {
      setSavingConfig(false);
    }
  };

  // Konfirmasi Perubahan Status Mapel (Draf / Kunci Hide / Tampilkan Nilai ke Portal Peserta)
  const handleRequestStatusChange = (targetStatus) => {
    if (!selectedExam || targetStatus === scoreStatus) return;

    const mapelLabel = `${selectedExam.subject || 'Mapel'} — ${selectedExam.title}`;
    if (targetStatus === 'draft') {
      openConfirm({
        title: 'Ubah Status Nilai ke Draf?',
        message: `Nilai untuk "${mapelLabel}" akan dibuka kembali ke mode Draf. Admin dapat menarik ulang atau mengubah skor, dan nilai TIDAK ditampilkan ke portal peserta.`,
        confirmText: 'Ya, Ubah ke Draf',
        variant: 'warning',
        onConfirm: () => handleSaveExamConfig('draft'),
      });
      return;
    }

    if (targetStatus === 'locked_hidden') {
      openConfirm({
        title: 'Kunci & Sembunyikan Nilai?',
        message: `Nilai untuk "${mapelLabel}" akan dikunci (tidak dapat ditarik ulang/diedit) dan DISEMBUNYIKAN dari portal peserta ujian.`,
        confirmText: 'Ya, Kunci & Sembunyikan',
        variant: 'warning',
        onConfirm: () => handleSaveExamConfig('locked_hidden'),
      });
      return;
    }

    if (targetStatus === 'locked_published') {
      openConfirm({
        title: 'Tampilkan Nilai ke Portal Peserta?',
        message: `Nilai untuk "${mapelLabel}" akan dikunci dan LANGSUNG DITAMPILKAN ke portal masing-masing peserta ujian. Pastikan seluruh skor sudah diperiksa dengan benar.`,
        confirmText: 'Ya, Tampilkan Nilai',
        variant: 'info',
        onConfirm: () => handleSaveExamConfig('locked_published'),
      });
    }
  };

  // Tarik Data Otomatis dari Google Sheets API
  const handlePullDataFromSheets = async () => {
    if (!selectedExam) return;
    if (scoreStatus !== 'draft') {
      openAlert({
        title: 'Status Penilaian Terkunci',
        message: 'Status sesi ujian ini sedang terkunci. Untuk menarik ulang data respon, ubah status ke "Draf" terlebih dahulu.',
        variant: 'warning',
      });
      return;
    }

    const hasVerifiedSA = Boolean(institution?.google_sa_verified && institution?.google_sa_enabled && institution?.google_sa_client_email);
    if (!hasVerifiedSA) {
      openAlert({
        title: 'Google Service Account Belum Aktif',
        message: 'Untuk menarik data respon secara aman (tanpa membuka link publik), unggah & verifikasi file JSON Google Service Account di menu Pengaturan > Pengaturan Google > Google API Form & Spreadsheet.',
        variant: 'warning',
      });
      return;
    }

    const spreadsheetUrl = tempSpreadsheetId?.trim() || selectedExam.respon_base_url?.trim() || selectedExam.response_spreadsheet_id?.trim() || '';
    if (!spreadsheetUrl) {
      setShowSheetsConfigModal(true);
      return;
    }

    setPullingData(true);
    try {
      const tabPrefix = selectedSheetTab ? `'${selectedSheetTab.replace(/'/g, "''")}'` : 'Form Responses 1';
      const res = await dbService.pullScoresFromSheets(selectedExam.id, spreadsheetUrl, `${tabPrefix}!A1:Z2000`);
      if (res && res.success) {
        const processed = res.processed ?? res.totalRows ?? 0;
        const matched = res.matchedStudents ?? 0;
        showNotification(
          `Berhasil menarik ${processed} baris respons! (${matched} email peserta terverifikasi SSO cocok)`,
          'success'
        );
        if (Array.isArray(res.scores)) {
          setScores(res.scores);
        } else {
          await loadScores(selectedExam.id);
        }
      } else {
        showNotification(res?.error || res?.message || 'Gagal menarik data respons.', 'error');
      }
    } catch (err) {
      showNotification('Terjadi kesalahan koneksi Google Sheets: ' + err.message, 'error');
    } finally {
      setPullingData(false);
    }
  };

  // Simpan Input Manual Nilai Peserta
  const handleSaveManualScore = async (e) => {
    e.preventDefault();
    if (!manualStudentId && !manualStudentEmail.trim()) {
      showNotification('Pilih peserta atau isi email terlebih dahulu.', 'error');
      return;
    }
    const student = users.find((u) => u.id === manualStudentId) || {};
    const resolvedEmail = (
      manualStudentEmail.trim() ||
      student.google_email ||
      student.email ||
      `${student.nisn || student.id || Date.now()}@manual.local`
    ).toLowerCase();

    setSavingManualScore(true);
    try {
      const finalVal = manualFinalScore !== ''
        ? parseFloat(manualFinalScore)
        : parseFloat(calculateFinalScore(manualRawScore, scoreMax, scoreWeight, scoreFormula));
      const payload = {
        id: editingScoreItem?.id,
        exam_session_id: selectedExam.id,
        student_id: student.id || editingScoreItem?.student_id || null,
        student_email: resolvedEmail,
        score_raw: parseFloat(manualRawScore) || 0,
        score_max: Math.max(1, Number(scoreMax) || 100),
        score_weight: Math.max(1, Math.min(100, Number(scoreWeight) || 100)),
        score_formula: String(scoreFormula || 'linear').toLowerCase(),
        score_final: Math.min(100, Math.max(0, isNaN(finalVal) ? 0 : finalVal)),
        submission_time: manualSubmissionTime.trim() || editingScoreItem?.submission_time || new Date().toISOString(),
        source: 'manual',
        status: scoreStatus || editingScoreItem?.status || 'draft',
      };

      await dbService.saveScore(payload);
      showNotification('Nilai peserta berhasil disimpan!', 'success');
      setShowManualModal(false);
      setEditingScoreItem(null);
      setManualStudentId('');
      setManualStudentEmail('');
      setManualSubmissionTime('');
      setManualRawScore('');
      setManualFinalScore('');
      setManualNotes('');
      await loadScores(selectedExam.id);
    } catch (err) {
      showNotification('Gagal menyimpan nilai: ' + err.message, 'error');
    } finally {
      setSavingManualScore(false);
    }
  };

  // Hapus Baris Nilai
  const handleDeleteScore = (scoreItem) => {
    if (scoreStatus !== 'draft') {
      openAlert({
        title: 'Status Terkunci',
        message: 'Nilai tidak dapat dihapus saat status terkunci.',
        variant: 'warning',
      });
      return;
    }

    openConfirm({
      title: 'Hapus Rekap Nilai Peserta?',
      message: `Apakah Anda yakin ingin menghapus nilai peserta ${scoreItem.student_name || scoreItem.student_email}? Tindakan ini tidak dapat dibatalkan.`,
      confirmText: 'Ya, Hapus Nilai',
      variant: 'danger',
      onConfirm: async () => {
        try {
          await dbService.deleteScore(scoreItem.id);
          showNotification('Nilai peserta berhasil dihapus.', 'success');
          loadScores(selectedExam.id);
        } catch (err) {
          showNotification('Gagal menghapus nilai: ' + err.message, 'error');
        }
      },
    });
  };

  // Ekspor Excel (CSV UTF-8 dengan BOM agar terbaca sempurna di Microsoft Excel)
  const handleExportExcel = () => {
    if (!selectedExam || scores.length === 0) {
      showNotification('Tidak ada data nilai untuk diekspor.', 'error');
      return;
    }

    const headers = [
      'No',
      'Nomor Ujian',
      'NISN',
      'Nama Peserta',
      'Rombel / Kelas',
      'Ruang',
      'Email Terverifikasi',
      'Mata Pelajaran',
      'Judul Ujian',
      'Skor Mentah',
      'Nilai Akhir (0-100)',
      'Waktu Kirim Respons',
      'Status Verifikasi',
    ];

    const rows = filteredScores.map((sc, index) => {
      const student = users.find((u) => u.id === sc.student_id) || {};
      const finalScoreStr = formatScoreDisplay(sc.score_final);
      return [
        index + 1,
        `"${student.nomor_ujian || sc.nomor_ujian || '-'}"`,
        `"${student.nisn || sc.student_nisn || '-'}"`,
        `"${(student.nama || sc.student_name || 'Peserta').replace(/"/g, '""')}"`,
        `"${student.kelas || sc.student_kelas || '-'}"`,
        `"${student.ruang || '-'}"`,
        `"${sc.student_email || student.google_email || student.email || '-'}"`,
        `"${(selectedExam.subject || '-').replace(/"/g, '""')}"`,
        `"${(selectedExam.title || '-').replace(/"/g, '""')}"`,
        sc.score_raw !== null && sc.score_raw !== undefined ? sc.score_raw : '-',
        finalScoreStr,
        `"${sc.submission_time ? new Date(sc.submission_time).toLocaleString('id-ID') : '-'}"`,
        `"${sc.source === 'gform' ? 'Tervalidasi Otomatis (GForm)' : 'Input Manual'}"`,
      ].join(';');
    });

    const csvContent = '\uFEFF' + [headers.join(';'), ...rows].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const safeTitle = (selectedExam.title || 'Rekap_Nilai').replace(/[^a-zA-Z0-9_-]/g, '_');
    a.download = `Rekap_Nilai_${safeTitle}_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showNotification('File rekap nilai berhasil diunduh (format Excel CSV).', 'success');
  };

  // Filter List Ujian (Level 1)
  const filteredExams = useMemo(() => {
    return exams.filter((ex) => {
      const q = examSearch.toLowerCase();
      const matchSearch =
        (ex.title || '').toLowerCase().includes(q) ||
        (ex.subject || '').toLowerCase().includes(q);
      const matchGrade = examGradeFilter === 'ALL' || Number(ex.grade_level) === Number(examGradeFilter);
      return matchSearch && matchGrade;
    });
  }, [exams, examSearch, examGradeFilter]);

  // Filter List Nilai Peserta (Level 2)
  const filteredScores = useMemo(() => {
    return scores.filter((sc) => {
      const student = users.find((u) => u.id === sc.student_id) || {};
      const q = studentSearch.toLowerCase();
      const matchSearch =
        (student.nama || sc.student_name || '').toLowerCase().includes(q) ||
        (student.nisn || sc.student_nisn || '').toLowerCase().includes(q) ||
        (student.nomor_ujian || '').toLowerCase().includes(q) ||
        (sc.student_email || '').toLowerCase().includes(q);
      const matchRombel = rombelFilter === 'ALL' || (student.kelas || sc.student_kelas) === rombelFilter;
      const matchRuang = ruangFilter === 'ALL' || (student.ruang || 'Ruang 01') === ruangFilter;
      return matchSearch && matchRombel && matchRuang;
    });
  }, [scores, users, studentSearch, rombelFilter, ruangFilter]);

  // Daftar opsi rombel & ruang untuk filter
  const rombelOptions = useMemo(() => {
    const list = new Set();
    users.filter((u) => u.role === 'student').forEach((u) => {
      if (u.kelas) list.add(u.kelas);
    });
    return Array.from(list).sort();
  }, [users]);

  const ruangOptions = useMemo(() => {
    const list = new Set();
    users.filter((u) => u.role === 'student').forEach((u) => {
      if (u.ruang) list.add(u.ruang);
    });
    return Array.from(list).sort();
  }, [users]);

  // ========================================================
  // LEVEL 1: DAFTAR UJIAN
  // ========================================================
  if (!selectedExam) {
    return (
      <div className="space-y-6 animate-in fade-in duration-200">
        {/* Header Card Rekap Nilai */}
        <div className="bg-white border border-zinc-200/80 rounded-2xl p-5 sm:p-6 shadow-2xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-zinc-100">
            <div className="flex items-start gap-3.5">
              <div className="w-11 h-11 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0 shadow-xs">
                <Award className="w-6 h-6 stroke-[1.75]" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-lg font-bold text-zinc-900 tracking-tight">
                    Rekapitulasi Nilai Ujian
                  </h2>
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300 uppercase tracking-wide">
                    Tingkat 1: Bank Sesi Ujian
                  </span>
                </div>
                <p className="text-xs text-zinc-500 mt-0.5">
                  Pilih salah satu sesi ujian di bawah untuk melihat rekapitulasi nilai peserta, menarik respon kuis Google Form, atau input skor manual.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  showNotification('Memuat ulang daftar ujian...', 'info');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-zinc-200 bg-white hover:bg-zinc-50 text-zinc-700 text-xs font-semibold shadow-2xs cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Segarkan</span>
              </button>
            </div>
          </div>

          {/* Filter Bar Level 1 */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-1">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={examSearch}
                onChange={(e) => setExamSearch(e.target.value)}
                placeholder="Cari mapel atau judul sesi ujian..."
                className="w-full pl-9 pr-4 py-2 bg-zinc-50/70 border border-zinc-200 rounded-xl text-xs text-zinc-800 placeholder-zinc-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all"
              />
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs text-zinc-500 font-medium">Jenjang:</span>
              <select
                value={examGradeFilter}
                onChange={(e) => setExamGradeFilter(e.target.value)}
                className="px-3 py-1.5 bg-zinc-50/70 border border-zinc-200 rounded-xl text-xs text-zinc-800 font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
              >
                <option value="ALL">Semua Jenjang</option>
                <option value="7">Kelas 7 / VII</option>
                <option value="8">Kelas 8 / VIII</option>
                <option value="9">Kelas 9 / IX</option>
                <option value="10">Kelas 10 / X</option>
                <option value="11">Kelas 11 / XI</option>
                <option value="12">Kelas 12 / XII</option>
              </select>
            </div>
          </div>

          {/* Tabel Level 1: Daftar Ujian */}
          <div className="rounded-xl border border-zinc-200/90 overflow-hidden shadow-2xs bg-white">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-zinc-700">
                <thead className="bg-zinc-50/80 text-[11px] font-bold text-zinc-600 uppercase tracking-wider border-b border-zinc-200">
                  <tr>
                    <th className="px-4 py-3 w-12 text-center">No</th>
                    <th className="px-4 py-3 w-28">Jenjang</th>
                    <th className="px-4 py-3">Mata Pelajaran</th>
                    <th className="px-4 py-3">Judul Sesi Ujian</th>
                    <th className="px-4 py-3 w-32 text-center">Jumlah</th>
                    <th className="px-4 py-3 w-32 text-center">Status Rekap</th>
                    <th className="px-4 py-3 w-36 text-center">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {filteredExams.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-12 text-center text-zinc-400">
                        <FileSpreadsheet className="w-8 h-8 mx-auto mb-2 text-zinc-300" />
                        <p className="font-semibold text-zinc-600">Tidak ada sesi ujian yang cocok</p>
                        <p className="text-[11px] text-zinc-400 mt-0.5">
                          Tambahkan sesi ujian Google Form di menu Bank Soal.
                        </p>
                      </td>
                    </tr>
                  ) : (
                    filteredExams.map((ex, idx) => {
                      const status = ex.score_status || 'draft';
                      const enteredCount = scoreCountByExamId.get(String(ex.id)) || 0;
                      const totalGradeStudents = getActiveStudentCountForGrade(ex.grade_level);
                      const isComplete = totalGradeStudents > 0 && enteredCount >= totalGradeStudents;
                      return (
                        <tr key={ex.id} className="hover:bg-zinc-50/80 transition-colors">
                          <td className="px-4 py-3 text-center font-mono text-zinc-400">
                            {idx + 1}
                          </td>
                          <td className="px-4 py-3">
                            <span className="inline-flex items-center px-2 py-0.5 rounded-lg text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                              {getGradeLabel(ex.grade_level)}
                            </span>
                          </td>
                          <td className="px-4 py-3 font-semibold text-zinc-900">
                            {ex.subject || 'Mata Pelajaran'}
                          </td>
                          <td className="px-4 py-3">
                            <div className="font-medium text-zinc-800">{ex.title}</div>
                            {(ex.respon_base_url || ex.response_spreadsheet_id) ? (
                              <span className="text-[10px] text-emerald-600 flex items-center gap-1 mt-0.5 font-mono">
                                <CheckCircle2 className="w-3 h-3" /> Spreadsheet Terhubung
                              </span>
                            ) : (
                              <span className="text-[10px] text-zinc-400 flex items-center gap-1 mt-0.5">
                                <Info className="w-3 h-3" /> Input Manual / Belum Di-link
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-center">
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold border ${
                                isComplete
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  : 'bg-rose-50 text-rose-700 border-rose-200'
                              }`}
                              title={`Nilai masuk: ${enteredCount} dari ${totalGradeStudents} peserta aktif`}
                            >
                              {enteredCount} / {totalGradeStudents}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-center">
                            {status === 'draft' ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                                <Clock className="w-2.5 h-2.5" /> Draf
                              </span>
                            ) : status === 'locked_hidden' ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-zinc-100 text-zinc-700 border border-zinc-200">
                                <Lock className="w-2.5 h-2.5" /> Kunci (Hide)
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                <Eye className="w-2.5 h-2.5" /> Kunci (Terbit)
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-center">
                            <div className="flex items-center justify-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setSelectedExam(ex)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-2xs transition-all active:scale-95 cursor-pointer"
                                title="Buka Rekapitulasi Nilai Peserta"
                              >
                                <Award className="w-3.5 h-3.5" />
                                <span>Lihat Nilai</span>
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ========================================================
  // LEVEL 2: DAFTAR PESERTA & NILAI UNTUK UJIAN TERPILIH
  // ========================================================
  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Header Level 2: Tombol Kembali + Keterangan Mapel */}
      <div className="bg-white border border-zinc-200/80 rounded-2xl p-5 sm:p-6 shadow-2xs space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-zinc-100">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSelectedExam(null)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-zinc-100 hover:bg-zinc-200 text-zinc-700 rounded-xl text-xs font-semibold transition-all shadow-2xs active:scale-95 cursor-pointer shrink-0"
              title="Kembali ke Daftar Bank Sesi Ujian"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Daftar Ujian</span>
            </button>

            <div className="h-5 w-px bg-zinc-200"></div>

            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base font-bold text-zinc-900 tracking-tight">
                  {selectedExam.subject || 'Mata Pelajaran'}
                </h2>
                <span className="px-2.5 py-0.5 rounded-md text-[11px] font-bold bg-blue-100 text-blue-700 border border-blue-200">
                  {selectedExam.title}
                </span>
              </div>
              {(() => {
                const totalGradeStudents = getActiveStudentCountForGrade(selectedExam.grade_level);
                const isAllSubmitted = totalGradeStudents > 0 && scores.length >= totalGradeStudents;
                return (
                  <p className="text-[11px] text-zinc-500 mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span>Jenjang: <strong className="text-zinc-800">{getGradeLabel(selectedExam.grade_level)}</strong></span>
                    <span>&bull;</span>
                    <span>Peserta Ujian: <strong className="text-zinc-800 font-mono">{totalGradeStudents}</strong></span>
                    <span>&bull;</span>
                    <span>
                      Sudah Kirim Jawaban:{' '}
                      <strong className={`font-mono ${isAllSubmitted ? 'text-emerald-700' : 'text-rose-600'}`}>
                        {scores.length} / {totalGradeStudents}
                      </strong>
                    </span>
                  </p>
                );
              })()}
            </div>
          </div>

          {/* Action Buttons: Tarik Data, Input Manual, Export Excel */}
          <div className="flex flex-wrap items-center gap-2">
            {selectedExam.gform_api_id && (
              <button
                type="button"
                onClick={handlePullDataFromGoogleForm}
                disabled={pullingGForm || scoreStatus !== 'draft'}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-semibold shadow-2xs transition-all active:scale-95 cursor-pointer disabled:opacity-50"
                title={scoreStatus === 'draft' ? "Tarik skor langsung dari Google Forms API (tanpa wajib Spreadsheet)" : "Status terkunci, ubah ke Draf untuk menarik ulang"}
              >
                <Download className={`w-3.5 h-3.5 ${pullingGForm ? 'animate-bounce' : ''}`} />
                <span>{pullingGForm ? 'Menarik Form...' : 'Tarik dari Google Form'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={handlePullDataFromSheets}
              disabled={pullingData || scoreStatus !== 'draft'}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-2xs transition-all active:scale-95 cursor-pointer disabled:opacity-50"
              title={scoreStatus === 'draft' ? "Tarik / Perbarui data respon otomatis dari Google Sheets" : "Status terkunci, ubah ke Draf untuk menarik ulang"}
            >
              <Download className={`w-3.5 h-3.5 ${pullingData ? 'animate-bounce' : ''}`} />
              <span>{pullingData ? 'Menarik Sheets...' : scores.length > 0 ? 'Perbarui dari Sheets' : 'Tarik dari Sheets'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setPushRecapUrl(tempSpreadsheetId || selectedExam.respon_base_url || '');
                setPushRecapTabTitle(`Rekap_${(selectedExam.subject || selectedExam.title || 'Ujian').slice(0, 40)}`);
                setShowPushRecapModal(true);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-2xs transition-all active:scale-95 cursor-pointer"
              title="Kirim rekap lengkap (Nilai, Presensi, Durasi, Pelanggaran) ke Google Spreadsheet sekolah"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Kirim Rekap ke Sheets</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setEditingScoreItem(null);
                setManualStudentId('');
                setManualStudentEmail('');
                setManualSubmissionTime(new Date().toISOString().slice(0, 16));
                setManualRawScore('');
                setManualFinalScore('');
                setManualNotes('');
                setShowManualModal(true);
              }}
              disabled={scoreStatus !== 'draft'}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-zinc-300 bg-white hover:bg-zinc-50 text-zinc-700 text-xs font-semibold shadow-2xs transition-all active:scale-95 cursor-pointer disabled:opacity-50"
              title="Input nilai manual untuk peserta"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Input Manual</span>
            </button>

            <button
              type="button"
              onClick={handleExportExcel}
              disabled={scores.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-semibold shadow-2xs transition-all active:scale-95 cursor-pointer disabled:opacity-50"
              title="Ekspor rekap nilai ke format Excel / CSV"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" />
              <span>Export Excel</span>
            </button>
          </div>
        </div>

        {/* Baris Pengaturan Formula & Status Penilaian */}
        <div className="p-3.5 bg-zinc-50/80 border border-zinc-200/90 rounded-xl flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-zinc-700">Formula Nilai:</span>
              <select
                value={scoreFormula}
                onChange={(e) => setScoreFormula(e.target.value)}
                disabled={scoreStatus !== 'draft'}
                className="px-2.5 py-1 bg-white border border-zinc-200 rounded-lg text-xs font-medium focus:ring-1 focus:ring-blue-500"
              >
                <option value="linear">Linear: (Skor / Max) × Bobot</option>
                <option value="raw">Skor Mentah Langsung (Max 100)</option>
              </select>
            </div>

            {scoreFormula === 'linear' ? (
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-1">
                  <span className="text-zinc-500 text-[11px]">Skor Max:</span>
                  <input
                    type="number"
                    min="1"
                    value={scoreMax}
                    onChange={(e) => setScoreMax(e.target.value)}
                    disabled={scoreStatus !== 'draft'}
                    className="w-16 px-2 py-0.5 bg-white border border-zinc-200 rounded-md font-mono text-center text-xs"
                  />
                </div>
                <div className="flex items-center gap-1">
                  <span className="text-zinc-500 text-[11px]">Bobot:</span>
                  <input
                    type="number"
                    min="1"
                    max="100"
                    value={scoreWeight}
                    onChange={(e) => setScoreWeight(e.target.value)}
                    disabled={scoreStatus !== 'draft'}
                    className="w-16 px-2 py-0.5 bg-white border border-zinc-200 rounded-md font-mono text-center text-xs"
                  />
                </div>
                {Number(selectedExam?.valid_question_count) > 0 && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-purple-50 text-purple-800 border border-purple-200 text-[11px] font-semibold" title="Jumlah soal yang memiliki nilai & kunci jawaban di Google Form">
                    Soal Valid: <strong className="font-mono">{selectedExam.valid_question_count}</strong>
                  </span>
                )}
                {scoreStatus === 'draft' && (
                  <button
                    type="button"
                    onClick={() => handleSaveExamConfig()}
                    disabled={savingConfig}
                    className="px-2.5 py-1 bg-zinc-900 hover:bg-zinc-800 text-white rounded-lg text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                  >
                    {savingConfig ? 'Menyimpan...' : 'Simpan Bobot'}
                  </button>
                )}
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2.5">
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-semibold ${
                    Number(selectedExam?.valid_question_count) > 0
                      ? 'bg-purple-50 text-purple-800 border-purple-200'
                      : 'bg-zinc-100 text-zinc-600 border-zinc-200'
                  }`}
                  title="Jumlah soal yang memiliki nilai dan kunci jawaban dari hasil Validasi Google Form"
                >
                  <span>Soal Valid:</span>
                  <strong className="font-mono">
                    {Number(selectedExam?.valid_question_count) > 0 ? `${selectedExam.valid_question_count} soal` : 'Belum divalidasi'}
                  </strong>
                  {selectedExam?.gform_api_id && (
                    <button
                      type="button"
                      onClick={handleRefreshValidQuestionCount}
                      disabled={refreshingValidQ}
                      className="ml-1 p-0.5 rounded hover:bg-purple-200/70 text-purple-700 cursor-pointer disabled:opacity-50"
                      title="Cek ulang jumlah soal valid langsung dari Google Form"
                    >
                      <RefreshCw className={`w-3 h-3 ${refreshingValidQ ? 'animate-spin' : ''}`} />
                    </button>
                  )}
                </span>
                {scoreStatus === 'draft' && (
                  <button
                    type="button"
                    onClick={() => handleSaveExamConfig()}
                    disabled={savingConfig}
                    className="px-2.5 py-1 bg-zinc-900 hover:bg-zinc-800 text-white rounded-lg text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                  >
                    {savingConfig ? 'Menyimpan...' : 'Simpan Formula'}
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Status Penilaian: Draf | Kunci (Hide) | Kunci (Terbit) + Tombol Tampilkan Nilai */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-zinc-700">Status Mapel:</span>
            <div className="flex items-center bg-zinc-200/80 p-0.5 rounded-lg">
              <button
                type="button"
                disabled={savingConfig}
                onClick={() => handleRequestStatusChange('draft')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all cursor-pointer disabled:opacity-50 ${
                  scoreStatus === 'draft' ? 'bg-white text-amber-800 shadow-2xs font-bold' : 'text-zinc-600 hover:text-zinc-900'
                }`}
                title="Draf: Admin masih bisa menarik ulang data dan mengubah skor"
              >
                Draf
              </button>
              <button
                type="button"
                disabled={savingConfig}
                onClick={() => handleRequestStatusChange('locked_hidden')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all cursor-pointer disabled:opacity-50 ${
                  scoreStatus === 'locked_hidden' ? 'bg-white text-zinc-900 shadow-2xs font-bold' : 'text-zinc-600 hover:text-zinc-900'
                }`}
                title="Kunci & Hide: Nilai terkunci paten dan TIDAK dikirim ke peserta"
              >
                Kunci (Hide)
              </button>
              <button
                type="button"
                disabled={savingConfig}
                onClick={() => handleRequestStatusChange('locked_published')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all cursor-pointer disabled:opacity-50 ${
                  scoreStatus === 'locked_published' ? 'bg-emerald-600 text-white shadow-2xs font-bold' : 'text-zinc-600 hover:text-zinc-900'
                }`}
                title="Kunci & Terbitkan: Nilai terkunci paten dan peserta DAPAT melihat di beranda"
              >
                Kunci (Terbit)
              </button>
            </div>

            {scoreStatus === 'locked_published' ? (
              <button
                type="button"
                disabled={savingConfig}
                onClick={() => handleRequestStatusChange('locked_hidden')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-500 text-amber-950 border border-amber-500 text-[11px] font-bold shadow-2xs transition-all cursor-pointer disabled:opacity-50"
                title="Nilai sedang ditampilkan di portal peserta. Klik untuk menyembunyikan kembali."
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Nilai Ditampilkan</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={savingConfig}
                onClick={() => handleRequestStatusChange('locked_published')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold shadow-2xs transition-all active:scale-95 cursor-pointer disabled:opacity-50"
                title="Izinkan nilai mapel ini tampil langsung di portal peserta ujian"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Tampilkan Nilai</span>
              </button>
            )}
          </div>
        </div>

        {/* Filter Bar Level 2 */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-1">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={studentSearch}
              onChange={(e) => setStudentSearch(e.target.value)}
              placeholder="Cari nama, NISN, atau no ujian..."
              className="w-full pl-9 pr-4 py-1.5 bg-zinc-50/70 border border-zinc-200 rounded-xl text-xs text-zinc-800 placeholder-zinc-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] text-zinc-500 font-medium">Rombel:</span>
              <select
                value={rombelFilter}
                onChange={(e) => setRombelFilter(e.target.value)}
                className="px-2.5 py-1 bg-zinc-50 border border-zinc-200 rounded-lg text-xs"
              >
                <option value="ALL">Semua Rombel</option>
                {rombelOptions.map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="text-[11px] text-zinc-500 font-medium">Ruang:</span>
              <select
                value={ruangFilter}
                onChange={(e) => setRuangFilter(e.target.value)}
                className="px-2.5 py-1 bg-zinc-50 border border-zinc-200 rounded-lg text-xs"
              >
                <option value="ALL">Semua Ruang</option>
                {ruangOptions.map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Tabel Level 2: Rekap Nilai Peserta */}
        <div className="rounded-xl border border-zinc-200/90 overflow-hidden shadow-2xs bg-white">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-zinc-700">
              <thead className="bg-zinc-50/80 text-[11px] font-bold text-zinc-600 uppercase tracking-wider border-b border-zinc-200">
                <tr>
                  <th className="px-4 py-3 w-12 text-center">No</th>
                  <th className="px-4 py-3 w-28">No. Ujian</th>
                  <th className="px-4 py-3">Nama Peserta</th>
                  <th className="px-4 py-3 w-28">Rombel</th>
                  <th className="px-4 py-3 w-24 text-center">
                    Skor{Number(scoreMax) > 0 ? ` / ${scoreMax}` : ''}
                  </th>
                  <th className="px-4 py-3 w-24 text-center">Nilai</th>
                  <th className="px-4 py-3 w-36 text-center">Waktu Kirim</th>
                  <th className="px-4 py-3 w-24 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {loadingScores ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-12 text-center text-zinc-400">
                      <RefreshCw className="w-6 h-6 mx-auto mb-2 text-blue-500 animate-spin" />
                      <span>Memuat data nilai dari server...</span>
                    </td>
                  </tr>
                ) : filteredScores.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-12 text-center text-zinc-400">
                      <FileSpreadsheet className="w-8 h-8 mx-auto mb-2 text-zinc-300" />
                      <p className="font-semibold text-zinc-600">Belum Ada Rekap Nilai</p>
                      <p className="text-[11px] text-zinc-400 mt-0.5">
                        Klik tombol <strong>Tarik Data GForm</strong> atau <strong>Input Manual</strong> untuk mengisi nilai.
                      </p>
                    </td>
                  </tr>
                ) : (
                  filteredScores.map((sc, idx) => {
                    const student = users.find((u) => u.id === sc.student_id) || {};
                    const finalValFormatted = formatScoreDisplay(sc.score_final);
                    return (
                      <tr key={sc.id || idx} className="hover:bg-zinc-50/80 transition-colors">
                        <td className="px-4 py-3 text-center font-mono text-zinc-400">
                          {idx + 1}
                        </td>
                        <td className="px-4 py-3 font-mono font-medium text-zinc-700">
                          {student.nomor_ujian || sc.nomor_ujian || '-'}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-semibold text-zinc-900">
                            {student.nama || sc.student_name || (sc.student_id ? 'Peserta' : 'Belum Tertaut SSO')}
                          </div>
                          <div className="text-[10px] text-zinc-400 font-mono">
                            {sc.student_email || student.google_email || student.email || '-'}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <span className="inline-flex items-center px-2 py-0.5 rounded bg-zinc-100 text-zinc-700 text-[10px] font-medium border border-zinc-200">
                            {student.kelas || sc.student_kelas || '-'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-center font-mono font-semibold text-zinc-600">
                          {sc.score_raw !== null && sc.score_raw !== undefined
                            ? `${sc.score_raw}${sc.score_max ? ` / ${sc.score_max}` : ''}`
                            : '-'}
                        </td>
                        <td className="px-4 py-3 text-center font-mono font-black text-emerald-600 text-sm">
                          {finalValFormatted}
                        </td>
                        <td className="px-4 py-3 text-center text-[10.5px] text-zinc-500">
                          {sc.submission_time ? (
                            new Date(sc.submission_time).toLocaleString('id-ID', {
                              dateStyle: 'short',
                              timeStyle: 'short',
                            })
                          ) : (
                            '-'
                          )}
                        </td>
                        <td className="px-4 py-3 text-center">
                          <div className="flex items-center justify-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingScoreItem(sc);
                                setManualStudentId(sc.student_id || '');
                                setManualStudentEmail(sc.student_email || '');
                                setManualSubmissionTime(sc.submission_time ? String(sc.submission_time).slice(0, 16) : '');
                                setManualRawScore(sc.score_raw ?? '');
                                setManualFinalScore(sc.score_final ?? '');
                                setManualNotes('');
                                setShowManualModal(true);
                              }}
                              disabled={scoreStatus !== 'draft'}
                              className="p-1 rounded text-zinc-500 hover:text-blue-600 hover:bg-blue-50 transition-colors cursor-pointer disabled:opacity-40"
                              title="Edit Skor"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteScore(sc)}
                              disabled={scoreStatus !== 'draft'}
                              className="p-1 rounded text-zinc-500 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer disabled:opacity-40"
                              title="Hapus Nilai"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* MODAL INPUT / EDIT MANUAL NILAI PESERTA */}
      {showManualModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-zinc-200 animate-in zoom-in-95 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-100">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 border border-blue-200 flex items-center justify-center shrink-0">
                  <Edit2 className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-sm text-zinc-900">
                    {editingScoreItem ? 'Edit Nilai Peserta' : 'Input Nilai Manual'}
                  </h3>
                  <p className="text-[10px] text-zinc-500">{selectedExam.title}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowManualModal(false)}
                className="p-1 rounded-lg text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveManualScore} className="space-y-3 text-xs">
              <div>
                <label className="block text-[11px] font-semibold text-zinc-700 mb-1">
                  Pilih Peserta Ujian <span className="text-rose-500">*</span>
                </label>
                <select
                  value={manualStudentId}
                  onChange={(e) => {
                    const sid = e.target.value;
                    setManualStudentId(sid);
                    const st = users.find((u) => u.id === sid);
                    if (st) {
                      setManualStudentEmail(st.google_email || st.email || '');
                    }
                  }}
                  disabled={Boolean(editingScoreItem)}
                  className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-xs focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">-- Pilih Peserta (atau isi Email manual) --</option>
                  {users
                    .filter((u) => u.role === 'student' && (!Number(selectedExam.grade_level) || Number(u.tingkat) === Number(selectedExam.grade_level)))
                    .map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.nama} ({s.kelas || '-'}) - {s.nomor_ujian || s.nisn}
                      </option>
                    ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-zinc-700 mb-1">
                    Email Peserta (GForm / SSO)
                  </label>
                  <input
                    type="email"
                    value={manualStudentEmail}
                    onChange={(e) => setManualStudentEmail(e.target.value)}
                    disabled={Boolean(editingScoreItem)}
                    placeholder="email.siswa@gmail.com"
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-zinc-700 mb-1">
                    Timestamp Kirim (Opsional)
                  </label>
                  <input
                    type="text"
                    value={manualSubmissionTime}
                    onChange={(e) => setManualSubmissionTime(e.target.value)}
                    placeholder="Otomatis waktu saat ini"
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-zinc-700 mb-1">
                    Skor Mentah
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={manualRawScore}
                    onChange={(e) => {
                      const val = e.target.value;
                      setManualRawScore(val);
                      setManualFinalScore(calculateFinalScore(val, scoreMax, scoreWeight, scoreFormula));
                    }}
                    placeholder="Contoh: 85"
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-mono"
                    required
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-zinc-700 mb-1">
                    Nilai Akhir (00.00 / 100)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    max={100}
                    value={manualFinalScore}
                    onChange={(e) => setManualFinalScore(e.target.value)}
                    placeholder="00.00"
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-mono font-bold text-emerald-700"
                    required
                  />
                </div>
              </div>

              <div className="p-3 bg-zinc-50 rounded-xl text-[11px] text-zinc-500 space-y-0.5">
                <div>Rumus aktif: <strong>(Skor / {scoreMax}) × {scoreWeight}</strong></div>
                <div>Nilai otomatis dibatasi maksimal 100 dengan format 2 desimal.</div>
              </div>

              <div className="pt-2 border-t border-zinc-100 flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowManualModal(false)}
                  className="flex-1 py-2 px-3 border border-zinc-200 text-zinc-600 rounded-xl font-semibold hover:bg-zinc-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingManualScore}
                  className="flex-1 py-2 px-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold shadow-xs cursor-pointer active:scale-95 disabled:opacity-50"
                >
                  {savingManualScore ? 'Menyimpan...' : 'Simpan Nilai'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL SETTING SPREADSHEET ID JIKA BELUM TERHUBUNG */}
      {showSheetsConfigModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-zinc-200 animate-in zoom-in-95 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-100">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-200 flex items-center justify-center shrink-0">
                  <FileSpreadsheet className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-sm text-zinc-900">Hubungkan Google Sheets Respon</h3>
                  <p className="text-[10px] text-zinc-500">{selectedExam.title}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowSheetsConfigModal(false)}
                className="p-1 rounded-lg text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <p className="text-zinc-600 leading-relaxed">
                Masukkan <strong>Spreadsheet ID</strong> atau tautan lengkap Google Sheets tanggapan kuis formulir ini:
              </p>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={tempSpreadsheetId}
                  onChange={(e) => {
                    const raw = e.target.value.trim();
                    const match = raw.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
                    if (match && match[1]) {
                      setTempSpreadsheetId(match[1]);
                    } else {
                      setTempSpreadsheetId(raw);
                    }
                  }}
                  placeholder="Contoh: 1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms"
                  className="flex-1 px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-mono"
                />
                <button
                  type="button"
                  onClick={() => handleLoadSheetTabs(tempSpreadsheetId)}
                  disabled={loadingSheetTabs || !tempSpreadsheetId.trim()}
                  className="inline-flex items-center gap-1 px-3 py-2 bg-zinc-900 hover:bg-zinc-800 disabled:opacity-50 text-white rounded-xl text-xs font-semibold cursor-pointer shrink-0"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingSheetTabs ? 'animate-spin' : ''}`} />
                  <span>Cek Tab</span>
                </button>
              </div>

              {sheetTabOptions.length > 0 && (
                <div>
                  <label className="block text-[11px] font-semibold text-zinc-700 mb-1">
                    Pilih Nama Tab (Sheet):
                  </label>
                  <select
                    value={selectedSheetTab}
                    onChange={(e) => setSelectedSheetTab(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-zinc-300 rounded-xl text-xs font-medium"
                  >
                    {sheetTabOptions.map((s) => (
                      <option key={s.sheetId || s.title} value={s.title}>
                        {s.title}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="p-3 bg-emerald-50/70 border border-emerald-200/80 rounded-xl text-[11px] text-emerald-900 space-y-1">
                <div className="font-semibold flex items-center gap-1">
                  <Info className="w-3.5 h-3.5 text-emerald-700" />
                  <span>Akses Private &amp; Aman (Service Account):</span>
                </div>
                <p>
                  File Spreadsheet <strong>tidak perlu dibuka publik</strong>. Cukup klik <strong>Bagikan (Share)</strong> di Google Sheets lalu tambahkan email bot berikut sebagai <em>Viewer / Editor</em>:
                </p>
                {institution?.google_sa_client_email ? (
                  <code className="block font-mono text-[10.5px] bg-white px-2 py-1 rounded border border-emerald-200 text-emerald-950 select-all break-all">
                    {institution.google_sa_client_email}
                  </code>
                ) : (
                  <p className="text-amber-700 font-medium">Belum ada Service Account aktif. Atur di Pengaturan &gt; Pengaturan Google.</p>
                )}
              </div>

              <div className="pt-2 border-t border-zinc-100 flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowSheetsConfigModal(false)}
                  className="flex-1 py-2 px-3 border border-zinc-200 text-zinc-600 rounded-xl font-semibold hover:bg-zinc-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await handleSaveExamConfig();
                    setShowSheetsConfigModal(false);
                    handlePullDataFromSheets();
                  }}
                  className="flex-1 py-2 px-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold shadow-xs cursor-pointer active:scale-95"
                >
                  Simpan &amp; Tarik Data
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Kirim Rekap Nilai, Presensi & Pelanggaran ke Google Spreadsheet (Fase 3) */}
      {showPushRecapModal && selectedExam && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-zinc-200 animate-in zoom-in-95 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-100">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 border border-blue-200 flex items-center justify-center shrink-0">
                  <Upload className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-sm text-zinc-900">Kirim Rekap ke Google Sheets</h3>
                  <p className="text-[10px] text-zinc-500">{selectedExam.title}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowPushRecapModal(false)}
                className="p-1 rounded-lg text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <p className="text-zinc-600 leading-relaxed">
                ExamGuard akan menulis tabel rekap lengkap (<strong>No. Ujian, NISN, Nama, Kelas, Ruang, Presensi, Status, Submit GForm, Waktu, Durasi, Pelanggaran, Skor &amp; Nilai Akhir</strong>) ke tab Spreadsheet pilihan Anda.
              </p>

              <div>
                <label className="block text-[11px] font-semibold text-zinc-700 mb-1">
                  URL / ID Google Spreadsheet Tujuan <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={pushRecapUrl}
                  onChange={(e) => setPushRecapUrl(e.target.value)}
                  placeholder="https://docs.google.com/spreadsheets/d/.../edit"
                  className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-mono"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-zinc-700 mb-1">
                  Nama Tab Tujuan (otomatis dibuat jika belum ada)
                </label>
                <input
                  type="text"
                  value={pushRecapTabTitle}
                  onChange={(e) => setPushRecapTabTitle(e.target.value)}
                  placeholder="Rekap_Matematika"
                  className="w-full px-3 py-2 bg-white border border-zinc-200 rounded-xl text-xs"
                />
              </div>

              <div className="p-3 bg-blue-50/70 border border-blue-200/80 rounded-xl text-[11px] text-blue-900 space-y-1">
                <div className="font-semibold flex items-center gap-1">
                  <Info className="w-3.5 h-3.5 text-blue-700" />
                  <span>Izin Editor Diperlukan:</span>
                </div>
                <p>
                  Pastikan Spreadsheet sudah di-<strong>Share sebagai Editor</strong> ke email bot:
                </p>
                {institution?.google_sa_client_email ? (
                  <code className="block font-mono text-[10.5px] bg-white px-2 py-1 rounded border border-blue-200 text-blue-950 select-all break-all">
                    {institution.google_sa_client_email}
                  </code>
                ) : (
                  <p className="text-amber-700 font-medium">Service Account belum aktif di Pengaturan.</p>
                )}
              </div>

              <div className="pt-2 border-t border-zinc-100 flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowPushRecapModal(false)}
                  className="flex-1 py-2 px-3 border border-zinc-200 text-zinc-600 rounded-xl font-semibold hover:bg-zinc-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handlePushRecapToSheets}
                  disabled={pushingRecap || !pushRecapUrl.trim()}
                  className="flex-1 py-2 px-3 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-xl font-bold shadow-xs cursor-pointer active:scale-95"
                >
                  {pushingRecap ? 'Mengirim...' : 'Kirim Rekap Sekarang'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
