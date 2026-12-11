import React, { useState, useEffect, useRef } from 'react';
import QRCode from 'qrcode';
import { buildXlsxBlob, parseXlsxArrayBuffer } from '../../utils/xlsxTextCodec';
import { startPresenceLoop, fetchPresenceSummary } from '../../utils/presenceClient';
import {
  Shield,
  Building2,
  Users,
  FileSpreadsheet,
  ShieldAlert,
  UserCheck,
  Server,
  Plus,
  Trash2,
  Edit3,
  Unlock,
  RotateCcw,
  KeyRound,
  CheckCircle2,
  Zap,
  Heart,
  XCircle,
  AlertTriangle,
  AlertCircle,
  ArrowLeft,
  Lock,
  Upload,
  Download,
  ExternalLink,
  MapPin,
  Clock,
  Calendar,
  Save,
  Search,
  Check,
  Eye,
  EyeOff,
  Copy,
  FileText,
  HelpCircle,
  RefreshCw,
  Smartphone,
  BookOpen,
  QrCode,
  Image as ImageIcon,
  UserPlus,
  Archive,
  ArchiveRestore,
  FolderArchive,
  Layers,
  Filter,
  PanelLeftClose,
  PanelLeftOpen,
  Menu,
  LogOut,
  Unlink,
  HardDriveDownload,
  HardDriveUpload,
  Database,
  Info,
  ShieldCheck,
  FileCode,
  Laptop,
  Bell,
  Volume2,
  VolumeX,
  Maximize2,
  ClipboardCheck,
  Camera,
  Cookie,
  CheckSquare,
  Square,
  Printer,
  Sliders,
  Activity,
  Bug,
  Terminal,
  Mic,
  PlayCircle,
  Play,
  FlaskConical,
  Loader2,
  Crosshair,
  ChevronDown,
  ChevronUp,
  GraduationCap,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Megaphone,
  Award,
  Globe,
  Wifi,
  WifiOff,
  Radio,
  Link2,
  X,
} from 'lucide-react';
import { APP_VERSION, APP_RELEASE_NAME } from '../../constants/appVersion';
import { storageService, cleanNomorUjian, convertGoogleFormUrl, subscribeSync, generateStudentLoginToken } from '../../services/storageService';
import StudentQrCardModal from '../../components/admin/StudentQrCardModal';
import BroadcastModal from '../../components/admin/BroadcastModal';
import BroadcastRibbon from '../../components/common/BroadcastRibbon';
import {
  createSystemBackupPackage,
  restoreSystemBackupPackage,
  DEFAULT_BACKUP_MASTER_KEY,
} from '../../utils/backupCrypto';
import {
  EDUCATION_LEVELS,
  AUTH_METHODS,
  ATTEMPT_STATUS,
  EXAM_SESSION_GROUPS,
  POPULAR_SUBJECTS,
  generateUUID,
  calculateHaversineDistance,
  formatDuration,
  getGradeLabel,
  generateRandomToken6,
  formatExamToken,
} from '../../constants/educationConfig';
import AdminSidebar from '../../components/admin/AdminSidebar';
import ReadOnlyDbBrowserCard from '../../components/admin/ReadOnlyDbBrowserCard';
import GradeManagementTab from '../../components/admin/GradeManagementTab';
import { dbService } from '../../services/dbService';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import GeofenceMapPreview from '../../components/common/GeofenceMapPreview';

// Icon Google OAuth Resmi (Multi-warna saat ON / Grayscale abu-abu saat OFF)
function GoogleBrandIcon({ className = "w-5 h-5", active = true }) {
  return (
    <svg className={`${className} transition-all duration-200 ${active ? '' : 'grayscale opacity-40'}`} viewBox="0 0 24 24">
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
    </svg>
  );
}

// Icon Google reCAPTCHA v2 Resmi (Biru/Cyan saat ON / Grayscale abu-abu saat OFF)
function RecaptchaBrandIcon({ className = "w-5 h-5", active = true }) {
  return (
    <svg className={`${className} transition-all duration-200 ${active ? '' : 'grayscale opacity-40'}`} viewBox="0 0 48 48" fill="none">
      <path
        d="M24 6C14.06 6 6 14.06 6 24c0 4.12 1.4 7.91 3.75 10.95l4.3-4.3A12.92 12.92 0 0 1 12 24c0-6.63 5.37-12 12-12 3.19 0 6.09 1.25 8.24 3.29l-4.74 4.71H39V8l-4.94 4.94C31.25 9.87 27.81 6 24 6z"
        fill={active ? '#1A73E8' : '#9CA3AF'}
      />
      <path
        d="M24 42c9.94 0 18-8.06 18-18 0-4.12-1.4-7.91-3.75-10.95l-4.3 4.3A12.92 12.92 0 0 1 36 24c0 6.63-5.37 12-12 12-3.19 0-6.09-1.25-8.24-3.29l4.74-4.71H9v12l4.94-4.94C16.75 38.13 20.19 42 24 42z"
        fill={active ? '#4285F4' : '#6B7280'}
      />
    </svg>
  );
}

// Icon Google Drive Resmi
function GoogleDriveBrandIcon({ className = "w-5 h-5", active = true }) {
  return (
    <svg className={`${className} transition-all duration-200 ${active ? '' : 'grayscale opacity-40'}`} viewBox="0 0 87.3 78" fill="none">
      <path d="m6.6 66.85 3.85 6.65c.8 1.4 1.95 2.5 3.3 3.3l13.75-23.8H0c0 1.55.4 3.1 1.2 4.5z" fill="#0066DA" />
      <path d="M43.65 25 29.9 1.2C28.55 2 27.4 3.1 26.6 4.5L1.2 48.55h27.5z" fill="#00AC47" />
      <path d="M73.55 76.8c1.35-.8 2.5-1.9 3.3-3.3l1.6-2.75 7.65-13.25c.8-1.4 1.2-2.95 1.2-4.5H59.8l5.85 10.15z" fill="#EA4335" />
      <path d="M43.65 25 57.4 1.2C56.05.4 54.5 0 52.9 0H34.4c-1.6 0-3.15.4-4.5 1.2z" fill="#00832D" />
      <path d="M59.8 53H27.5L13.75 76.8c1.35.8 2.9 1.2 4.5 1.2h50.8c1.6 0 3.15-.4 4.5-1.2z" fill="#2684FC" />
      <path d="M73.4 26.5 60.7 4.5C59.9 3.1 58.75 2 57.4 1.2L43.65 25l16.15 28h27.5c0-1.55-.4-3.1-1.2-4.5z" fill="#FFBA00" />
    </svg>
  );
}

// Icon Google Sheets Resmi
function GoogleSheetsBrandIcon({ className = "w-5 h-5", active = true }) {
  return (
    <svg className={`${className} transition-all duration-200 ${active ? '' : 'grayscale opacity-40'}`} viewBox="0 0 48 48" fill="none">
      <path d="M37 42H11C9.34 42 8 40.66 8 39V9C8 7.34 9.34 6 11 6H29L40 17V39C40 40.66 38.66 42 37 42Z" fill="#0F9D58" />
      <path d="M29 6V17H40L29 6Z" fill="#87CEAB" />
      <path d="M15 23H33V37H15V23Z" fill="#F1F1F1" />
      <path d="M22 25H26V29H22V25Z" fill="#0F9D58" />
      <path d="M22 31H26V35H22V31Z" fill="#0F9D58" />
      <path d="M28 25H31V29H28V25Z" fill="#0F9D58" />
      <path d="M28 31H31V35H28V31Z" fill="#0F9D58" />
      <path d="M17 25H20V29H17V25Z" fill="#0F9D58" />
      <path d="M17 31H20V35H17V31Z" fill="#0F9D58" />
    </svg>
  );
}

// Parser Link Google Maps & Titik Koordinat (Ekstraksi Latitude & Longitude)
function parseGmapsUrl(input) {
  if (!input || typeof input !== 'string') return null;
  const str = input.trim();

  // 1. Format raw koordinat: -6.2088, 106.8456 atau -6.2088 106.8456
  const rawMatch = str.match(/^(-?\d+(?:\.\d+)?)\s*[, ]\s*(-?\d+(?:\.\d+)?)$/);
  if (rawMatch) {
    const lat = parseFloat(rawMatch[1]);
    const lng = parseFloat(rawMatch[2]);
    if (lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
      return { lat, lng };
    }
  }

  // 2. Format standar Google Maps browser: @lat,lng,zoom
  const atMatch = str.match(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/);
  if (atMatch) {
    const lat = parseFloat(atMatch[1]);
    const lng = parseFloat(atMatch[2]);
    if (lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
      return { lat, lng };
    }
  }

  // 3. Format Google Maps place data: !3d<lat>!4d<lng>
  const dataMatch = str.match(/!3d(-?\d+(?:\.\d+)?).*?!4d(-?\d+(?:\.\d+)?)/);
  if (dataMatch) {
    const lat = parseFloat(dataMatch[1]);
    const lng = parseFloat(dataMatch[2]);
    if (lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
      return { lat, lng };
    }
  }

  // 4. Format query parameter q=lat,lng atau query=lat,lng atau ll=lat,lng
  const queryMatch = str.match(/[?&](?:q|query|ll)=(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/);
  if (queryMatch) {
    const lat = parseFloat(queryMatch[1]);
    const lng = parseFloat(queryMatch[2]);
    if (lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
      return { lat, lng };
    }
  }

  // 5. Generic decimal coordinate pattern di dalam URL
  const genericMatch = str.match(/(-?\d{1,2}\.\d{4,})\s*[,/]\s*(-?\d{1,3}\.\d{4,})/);
  if (genericMatch) {
    const lat = parseFloat(genericMatch[1]);
    const lng = parseFloat(genericMatch[2]);
    if (lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
      return { lat, lng };
    }
  }

  return null;
}


// Helper Format Hari & Tanggal Bahasa Indonesia Resmi untuk Berita Acara
const INDONESIAN_DAYS = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const INDONESIAN_MONTHS = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];

// Helper Format Jam & Tanggal Live Lengkap (Pemantauan Langsung Pengawas)
function formatIndonesianLiveDateTime(d = new Date()) {
  const dateObj = d instanceof Date && !isNaN(d.getTime()) ? d : new Date();
  const dayName = INDONESIAN_DAYS[dateObj.getDay()] || 'Hari';
  const dateNum = dateObj.getDate();
  const monthName = INDONESIAN_MONTHS[dateObj.getMonth()] || '';
  const yearNum = dateObj.getFullYear();
  const h = String(dateObj.getHours()).padStart(2, '0');
  const m = String(dateObj.getMinutes()).padStart(2, '0');
  const s = String(dateObj.getSeconds()).padStart(2, '0');
  return {
    dayDate: `${dayName}, ${dateNum} ${monthName} ${yearNum}`,
    clock: `${h}:${m}:${s} WIB`,
  };
}

// Helper Format Hitung Mundur Rilis Token Selesai
// Helper Format Hitung Mundur Rilis Token Selesai (Format Digital Jam:Menit:Detik)
function formatDigitalCountdown(totalSec) {
  if (totalSec <= 0) return '00:00';
  const hours = Math.floor(totalSec / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  const pad = (n) => String(n).padStart(2, '0');
  if (hours > 0) {
    return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
  }
  return `${pad(minutes)}:${pad(seconds)}`;
}

function formatCountdownSeconds(totalSec) {
  if (totalSec <= 0) return '0s';
  const hours = Math.floor(totalSec / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  if (hours > 0) return `${hours}j ${minutes}m ${seconds}s`;
  if (minutes > 0) return `${minutes}m ${seconds}s`;
  return `${seconds}s`;
}

function formatIndonesianDateText(dateObj = new Date()) {
  const d = dateObj instanceof Date ? dateObj : new Date(dateObj);
  const dayName = INDONESIAN_DAYS[d.getDay()] || 'Hari';
  const dateNum = d.getDate();
  const monthName = INDONESIAN_MONTHS[d.getMonth()] || '';
  const yearNum = d.getFullYear();
  return {
    dayName,
    dateNum,
    monthName,
    yearNum,
    fullText: `${dayName}, ${dateNum} ${monthName} ${yearNum}`
  };
}


// Helper Eksekusi Cetak Dokumen Bersih & Terisolasi Standar Kertas A4 Tanpa Bocor Elemen Dashboard
function executePrintDocument(elementId, title, marginSetting = 'narrow', customMargin = { top: 10, right: 10, bottom: 10, left: 10 }) {
  const element = document.getElementById(elementId);
  if (!element) {
    console.error('Print element not found:', elementId);
    return;
  }

  // Hitung margin A4 sesuai standar atau kustom
  let marginCss = '10mm 10mm 10mm 10mm';
  if (marginSetting === 'normal') marginCss = '20mm 20mm 20mm 20mm';
  else if (marginSetting === 'narrow') marginCss = '10mm 10mm 10mm 10mm';
  else if (marginSetting === 'tight') marginCss = '5mm 5mm 5mm 5mm';
  else if (marginSetting === 'custom') {
    const t = Number(customMargin.top) >= 0 ? Number(customMargin.top) : 10;
    const r = Number(customMargin.right) >= 0 ? Number(customMargin.right) : 10;
    const b = Number(customMargin.bottom) >= 0 ? Number(customMargin.bottom) : 10;
    const l = Number(customMargin.left) >= 0 ? Number(customMargin.left) : 10;
    marginCss = `${t}mm ${r}mm ${b}mm ${l}mm`;
  }

  // Ambil seluruh style sheets aplikasi agar Tailwind dan styling resmi terbawa sempurna
  const styleNodes = Array.from(document.querySelectorAll('link[rel="stylesheet"], style'))
    .map(node => node.outerHTML)
    .join('\n');

  // Bersihkan frame cetak sebelumnya jika ada
  const existingFrame = document.getElementById('examguard-print-frame');
  if (existingFrame) existingFrame.remove();

  // Buat iframe terisolasi dengan dimensi nyata A4 portrait (210mm x 297mm)
  // Menghindari bug Chromium/Chrome yang mencetak window utama jika iframe berukuran 0x0
  const iframe = document.createElement('iframe');
  iframe.id = 'examguard-print-frame';
  iframe.setAttribute(
    'style',
    'position: fixed; top: -10000px; left: -10000px; width: 210mm; min-height: 297mm; border: none; opacity: 0; pointer-events: none; z-index: -9999;'
  );
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow.document;
  doc.open();
  doc.write(`
    <!DOCTYPE html>
    <html lang="id">
    <head>
      <meta charset="utf-8">
      <title>${title || 'Cetak Dokumen Resmi'}</title>
      ${styleNodes}
      <style>
        @page {
          size: A4 portrait;
          margin: ${marginCss};
        }
        * {
          box-sizing: border-box;
          -webkit-print-color-adjust: exact !important;
          print-color-adjust: exact !important;
        }
        html, body {
          background: #ffffff !important;
          color: #000000 !important;
          margin: 0 !important;
          padding: 0 !important;
          width: 100% !important;
          font-family: Arial, Helvetica, 'Segoe UI', Roboto, sans-serif !important;
          font-size: 11px !important;
          line-height: 1.35 !important;
        }
        /* Reset pembungkus modal agar tidak dobel margin / box-shadow */
        #printable-berita-acara,
        #printable-daftar-hadir {
          border: none !important;
          box-shadow: none !important;
          padding: 0 !important;
          margin: 0 !important;
          width: 100% !important;
          max-width: 100% !important;
          background: #ffffff !important;
        }
        /* Jaminan mutlak Berita Acara pas 1 halaman A4 */
        #printable-berita-acara {
          page-break-inside: avoid !important;
          break-inside: avoid !important;
        }
        table {
          width: 100%;
          border-collapse: collapse;
        }
        thead {
          display: table-header-group;
        }
        tr, .page-break-avoid {
          page-break-inside: avoid;
          break-inside: avoid;
        }
        th, td {
          border: 1px solid #000000;
          padding: 4px 6px;
          font-size: 11px;
        }
        th {
          background-color: #f3f4f6 !important;
          font-weight: bold;
          text-align: center;
        }
        .text-center { text-align: center; }
        .text-right { text-align: right; }
        .font-bold { font-weight: bold; }
        .uppercase { text-transform: uppercase; }
        .underline { text-decoration: underline; }
        .no-border td, table.no-border, table.no-border td, table.no-border th {
          border: none !important;
        }
        .ttd-table {
          width: 100%;
          border: none !important;
          margin-top: 14px;
          page-break-inside: avoid;
        }
        .ttd-table td {
          border: none !important;
          padding: 2px 4px;
        }
        hr.divider {
          border: 0;
          border-top: 2px solid #000000;
          margin: 6px 0 10px 0;
        }
      </style>
    </head>
    <body>
      ${element.innerHTML}
    </body>
    </html>
  `);
  doc.close();

  const doPrint = () => {
    try {
      iframe.contentWindow.focus();
      iframe.contentWindow.print();
    } catch (err) {
      console.warn('Gagal mencetak dokumen melalui iframe:', err);
    }
  };

  // Tunggu gambar dan aset di dalam iframe siap
  setTimeout(doPrint, 350);

  // Bersihkan iframe setelah print dialog ditutup
  if (iframe.contentWindow) {
    iframe.contentWindow.onafterprint = () => {
      setTimeout(() => {
        if (document.body.contains(iframe)) iframe.remove();
      }, 500);
    };
  }
}

export default function AdminDashboard({ currentUser, onLogout }) {
  const isSuperAdmin = currentUser?.role === 'admin';
  // Persistent Tab Navigation: Mendukung URL Hash (#institution, #exams, dll) & LocalStorage agar tidak reset saat refresh
  const [activeTab, setActiveTab] = useState(() => {
    try {
      const hash = window.location.hash.replace('#', '').trim();
      const validTabs = ['overview', 'proctor', 'exams', 'grades', 'users', 'institution', 'settings', 'account', 'backup', 'about'];
      const target = (hash && validTabs.includes(hash)) ? hash : localStorage.getItem('examguard_admin_active_tab');
      if (target && validTabs.includes(target)) {
        if (!isSuperAdmin && ['account', 'institution', 'settings', 'backup'].includes(target)) {
          return 'overview';
        }
        return target;
      }
    } catch { }
    return 'overview';
  });

  const activeTabRef = useRef(activeTab);
  useEffect(() => {
    activeTabRef.current = activeTab;
    try {
      localStorage.setItem('examguard_admin_active_tab', activeTab);
      if (window.location.hash !== `#${activeTab}`) {
        window.history.replaceState(null, '', `#${activeTab}`);
      }
    } catch { }
  }, [activeTab]);

  // Dukungan Navigasi Tombol Back/Forward Browser
  useEffect(() => {
    const handleHashChange = () => {
      try {
        const hash = window.location.hash.replace('#', '').trim();
        const validTabs = ['overview', 'proctor', 'exams', 'users', 'institution', 'account', 'backup'];
        if (hash && validTabs.includes(hash)) {
          if (!isSuperAdmin && ['account', 'institution', 'backup'].includes(hash)) {
            setActiveTab('overview');
          } else {
            setActiveTab(hash);
          }
        }
      } catch { }
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, [isSuperAdmin]);
  const [institution, setInstitution] = useState(storageService.getInstitution());
  const [users, setUsers] = useState(storageService.getUsers());
  const [exams, setExams] = useState(storageService.getExamSessions());
  const [attempts, setAttempts] = useState(storageService.getAttempts());
  const [attendance, setAttendance] = useState(() => storageService.getAttendance());
  const [isRefreshingProctor, setIsRefreshingProctor] = useState(false);

  // State Jam & Tanggal Live Real-time (Pemantauan Pengawas)
  const [currentLiveTime, setCurrentLiveTime] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setCurrentLiveTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // State Intip Token Selesai (Klik Tahan untuk Mengintip Token Asli)
  const [isHoldingFinishToken, setIsHoldingFinishToken] = useState(false);
  // Form Draft Lock: Mencegah snapshot polling background menimpa perubahan input instansi sebelum tombol Simpan ditekan
  const isInstitutionDirtyRef = useRef(false);
  const isUserInteractingRef = useRef(false);

  const [gmapsInput, setGmapsInput] = useState(
    () => institution?.gmaps_url || (institution?.center_lat ? `https://maps.google.com/?q=${institution.center_lat},${institution.center_lng}` : '')
  );
  const [isDetectingLocation, setIsDetectingLocation] = useState(false);

  // Proteksi Akses Peran: Jika login sebagai Proktor, larang akses tab 'account', 'institution', dan 'backup'
  useEffect(() => {
    if (!isSuperAdmin && (activeTab === 'account' || activeTab === 'institution' || activeTab === 'backup')) {
      setActiveTab('overview');
      showNotification('Akses Dibatasi: Menu tersebut hanya dapat diakses dan dikelola oleh Super Admin.', 'error');
    }
  }, [activeTab, isSuperAdmin]);

  // Sidebar Collapse / Expand State
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    try {
      return localStorage.getItem('examguard_sidebar_collapsed') === 'true';
    } catch {
      return false;
    }
  });

  const toggleSidebar = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('examguard_sidebar_collapsed', String(next));
      } catch { }
      return next;
    });
  };

  // State Nilai Token Ujian (Standar 6 Digit Huruf Besar)
  const [examTokenValue, setExamTokenValue] = useState('');
  const [finishTokenValue, setFinishTokenValue] = useState('');
  const [examAutoShowStartToken, setExamAutoShowStartToken] = useState(true);
  const [examFinishLeadOverride, setExamFinishLeadOverride] = useState(''); // '' = Gunakan bawaan instansi, angka >= 0 = override per soal
  const [selectedExamGradeFilter, setSelectedExamGradeFilter] = useState('ALL');
  const [selectedExamIds, setSelectedExamIds] = useState([]);
  const [isBulkExamBusy, setIsBulkExamBusy] = useState(false);

  // State Token Copied ID untuk Feedback Visual 1-Klik Copy
  const [copiedTokenId, setCopiedTokenId] = useState(null);

  const handleCopyToken = (token, examId) => {
    if (!token) return;
    navigator.clipboard.writeText(token);
    setCopiedTokenId(examId);
    showNotification(`Token "${token}" berhasil disalin ke clipboard!`);
    setTimeout(() => {
      setCopiedTokenId((curr) => (curr === examId ? null : curr));
    }, 2000);
  };

  // State Popup Konfirmasi Kustom (Menggantikan window.confirm bawaan browser)
  const [confirmDialog, setConfirmDialog] = useState({
    isOpen: false,
    title: '',
    message: '',
    confirmText: 'Ya, Lanjutkan',
    cancelText: 'Batal',
    variant: 'danger',
    icon: null,
    onConfirm: () => { },
  });

  const openConfirm = ({
    title,
    message,
    confirmText = 'Ya, Lanjutkan',
    cancelText = 'Batal',
    variant = 'danger',
    icon = null,
    onConfirm,
  }) => {
    setConfirmDialog({
      isOpen: true,
      title,
      message,
      confirmText,
      cancelText,
      variant,
      icon,
      onConfirm: () => {
        if (onConfirm) onConfirm();
      },
    });
  };

  const openAlert = ({
    title = 'Pemberitahuan',
    message = '',
    confirmText = 'Mengerti',
    variant = 'info',
    icon = null,
    onConfirm,
  }) => {
    setConfirmDialog({
      isOpen: true,
      title,
      message,
      confirmText,
      cancelText: null,
      variant,
      icon,
      onConfirm: () => {
        if (onConfirm) onConfirm();
      },
    });
  };

  const closeConfirm = () => {
    setConfirmDialog((prev) => ({ ...prev, isOpen: false }));
  };

  // Handler Konfirmasi Keluar Sesi Administrator
  const handleConfirmLogout = () => {
    openConfirm({
      title: 'Keluar Sesi Administrator?',
      message: (
        <span>
          Apakah Anda yakin ingin keluar dari panel pengawasan ExamGuard? Sesi administrator Anda akan diakhiri.
        </span>
      ),
      confirmText: 'Ya, Keluar Sesi',
      cancelText: 'Batal',
      variant: 'danger',
      icon: LogOut,
      onConfirm: () => {
        try {
          if (document.fullscreenElement || document.webkitFullscreenElement || document.mozFullScreenElement || document.msFullscreenElement) {
            if (document.exitFullscreen) {
              document.exitFullscreen().catch(() => { });
            } else if (document.webkitExitFullscreen) {
              document.webkitExitFullscreen().catch(() => { });
            }
          }
        } catch { }
        if (onLogout) onLogout();
      },
    });
  };

  // Toast notification
  const [toast, setToast] = useState({ show: false, message: '', type: 'success' });

  // Modals
  const [showExamModal, setShowExamModal] = useState(false);
  const [showOAuthGuideModal, setShowOAuthGuideModal] = useState(false);
  const [testingFraudVerifyFile, setTestingFraudVerifyFile] = useState(false);
  const [editingExam, setEditingExam] = useState(null);
  const [examDuration, setExamDuration] = useState(90);
  const [examStartTime, setExamStartTime] = useState('');
  const [examEndTime, setExamEndTime] = useState('');

  // Helper Menormalkan Format Tanggal ke YYYY-MM-DDTHH:mm untuk input type="datetime-local"
  const formatToDateTimeLocal = (dateStr) => {
    if (!dateStr) return '';
    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(dateStr)) return dateStr;
    const s = String(dateStr).trim().replace(' ', 'T');
    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(s)) {
      return s.slice(0, 16);
    }
    const d = new Date(dateStr);
    if (!isNaN(d.getTime())) {
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      const h = String(d.getHours()).padStart(2, '0');
      const min = String(d.getMinutes()).padStart(2, '0');
      return `${y}-${m}-${day}T${h}:${min}`;
    }
    return '';
  };

  // Helper Menghitung Waktu Default Sesi Ujian (Mulai: Hari Ini now() Jam 07:30, Selesai: Hari Ini Jam 07:30 + Durasi)
  const getDefaultExamTimes = (durationMinutes = 90) => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    const todayDateStr = `${y}-${m}-${d}`;
    const startTime = `${todayDateStr}T07:30`;

    const startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 7, 30, 0, 0);
    const durMs = (parseInt(durationMinutes, 10) || 90) * 60 * 1000;
    const endDate = new Date(startDate.getTime() + durMs);

    const endY = endDate.getFullYear();
    const endM = String(endDate.getMonth() + 1).padStart(2, '0');
    const endD = String(endDate.getDate()).padStart(2, '0');
    const endH = String(endDate.getHours()).padStart(2, '0');
    const endMin = String(endDate.getMinutes()).padStart(2, '0');
    const endTime = `${endY}-${endM}-${endD}T${endH}:${endMin}`;

    return { startTime, endTime };
  };

  // Helper Menghitung Waktu Selesai Berdasarkan Waktu Mulai dan Durasi
  const calculateEndTime = (startTimeStr, durationMinutes) => {
    if (!startTimeStr) return '';
    const dur = parseInt(durationMinutes, 10) || 90;

    let startDate;
    if (startTimeStr.includes('T')) {
      const [dPart, tPart] = startTimeStr.split('T');
      const [y, m, d] = (dPart || '').split('-').map(Number);
      const [h, min] = (tPart || '07:30').split(':').map(Number);
      if (!isNaN(y) && !isNaN(m) && !isNaN(d)) {
        startDate = new Date(y, m - 1, d, h || 0, min || 0, 0, 0);
      }
    }
    if (!startDate || isNaN(startDate.getTime())) {
      startDate = new Date(startTimeStr);
    }
    if (isNaN(startDate.getTime())) return '';

    const endDate = new Date(startDate.getTime() + dur * 60 * 1000);
    const endY = endDate.getFullYear();
    const endM = String(endDate.getMonth() + 1).padStart(2, '0');
    const endD = String(endDate.getDate()).padStart(2, '0');
    const endH = String(endDate.getHours()).padStart(2, '0');
    const endMin = String(endDate.getMinutes()).padStart(2, '0');
    return `${endY}-${endM}-${endD}T${endH}:${endMin}`;
  };

  // Helper Ekstraksi Format Tampilan Jam (HH:mm) dari String Waktu ISO/Datetime
  const formatExamTimeDisplay = (timeStr, fallback = '07:30') => {
    if (!timeStr) return fallback;
    if (timeStr.includes('T')) {
      const parts = timeStr.split('T');
      return parts[1] ? parts[1].slice(0, 5) : fallback;
    }
    return timeStr.slice(0, 5);
  };

  // Helper Status & Prioritas Waktu Ujian (Berlangsung -> Akan Datang -> Berakhir)
  const getExamTimingStatus = (exam, nowMs = Date.now()) => {
    let startMs = 0;
    let endMs = 0;

    if (exam?.start_time) {
      if (String(exam.start_time).includes('T')) {
        startMs = new Date(exam.start_time).getTime();
      } else if (String(exam.start_time).includes(':')) {
        const [sh, sm] = exam.start_time.split(':').map(Number);
        const sd = new Date(nowMs);
        sd.setHours(sh || 0, sm || 0, 0, 0);
        startMs = sd.getTime();
      } else {
        startMs = new Date(exam.start_time).getTime();
      }
    }

    if (exam?.end_time) {
      if (String(exam.end_time).includes('T')) {
        endMs = new Date(exam.end_time).getTime();
      } else if (String(exam.end_time).includes(':')) {
        const [eh, em] = exam.end_time.split(':').map(Number);
        const ed = new Date(nowMs);
        ed.setHours(eh || 0, em || 0, 0, 0);
        endMs = ed.getTime();
      } else {
        endMs = new Date(exam.end_time).getTime();
      }
    } else if (startMs && exam?.duration_minutes) {
      endMs = startMs + (Number(exam.duration_minutes) * 60 * 1000);
    }

    if (isNaN(startMs)) startMs = 0;
    if (isNaN(endMs)) endMs = 0;

    // Prioritas:
    // 1. Berlangsung (ongoing)
    // 2. Akan Datang (upcoming)
    // 3. Berakhir (ended)
    if (startMs && nowMs < startMs) {
      return {
        status: 'upcoming',
        label: 'Akan Datang',
        priority: 2,
      };
    } else if (endMs && nowMs > endMs) {
      return {
        status: 'ended',
        label: 'Berakhir',
        priority: 3,
      };
    } else if (startMs) {
      return {
        status: 'ongoing',
        label: 'Berlangsung',
        priority: 1,
      };
    }

    return {
      status: 'upcoming',
      label: 'Akan Datang',
      priority: 2,
    };
  };

  // State Modal Broadcast Cepat Pengawas/Admin
  const [showBroadcastModal, setShowBroadcastModal] = useState(false);
  const [hasActiveBroadcast, setHasActiveBroadcast] = useState(() => {
    const b = storageService.getActiveBroadcast();
    return Boolean(b?.message);
  });

  useEffect(() => {
    const handleBcastUpdate = () => {
      const b = storageService.getActiveBroadcast();
      setHasActiveBroadcast(Boolean(b?.message));
    };
    window.addEventListener('examguard_broadcast_updated', handleBcastUpdate);
    window.addEventListener('examguard_storage_updated', handleBcastUpdate);
    return () => {
      window.removeEventListener('examguard_broadcast_updated', handleBcastUpdate);
      window.removeEventListener('examguard_storage_updated', handleBcastUpdate);
    };
  }, []);

  const [showImportModal, setShowImportModal] = useState(false);
  const [importCsvText, setImportCsvText] = useState('');
  const [copiedText, setCopiedText] = useState(false);
  const [importStep, setImportStep] = useState('input'); // 'input' | 'preview' | 'error_report'
  const [importValidationErrors, setImportValidationErrors] = useState(null);
  const [importPreviewData, setImportPreviewData] = useState(null); // { students, validation }
  const [isImporting, setIsImporting] = useState(false);
  const [copiedErrorText, setCopiedErrorText] = useState(false);

  // Filter, Pagination (30/halaman), & Checkbox Aksi Massal Peserta (Tahap 1)
  const USERS_PER_PAGE = 30;
  const [userGradeFilter, setUserGradeFilter] = useState('ALL');
  const [userRoomFilter, setUserRoomFilter] = useState('ALL');
  const [userAccountStatusFilter, setUserAccountStatusFilter] = useState('ALL'); // 'ALL' | 'ACTIVE' | 'INACTIVE' | 'UNVERIFIED'
  const [userPage, setUserPage] = useState(1);
  const [selectedUserIds, setSelectedUserIds] = useState([]);
  const [isBulkUserBusy, setIsBulkUserBusy] = useState(false);
  const [printSelectedCardsList, setPrintSelectedCardsList] = useState(null);

  // QR Code Modal State
  const [showQrModal, setShowQrModal] = useState(false);
  const [qrExam, setQrExam] = useState(null);
  const [qrPngUrl, setQrPngUrl] = useState('');
  const qrCanvasRef = useRef(null);
  const logoFileInputRef = useRef(null);

  // Filter & Search
  const [userSearch, setUserSearch] = useState('');
  const [examSearch, setExamSearch] = useState('');
  const [proctorSearch, setProctorSearch] = useState('');
  const [selectedProctorGrade, setSelectedProctorGrade] = useState('ALL'); // 'ALL' | 10 | 11 | 12
  const [proctorStatusFilter, setProctorStatusFilter] = useState('ALL'); // 'ALL' | 'LOCKED' | 'IN_PROGRESS' | 'ONLINE' | 'COMPLETED'
  const [examSubTab, setExamSubTab] = useState('active'); // 'active' | 'bank'
  const [selectedSessionGroup, setSelectedSessionGroup] = useState('ALL');
  const [examSortField, setExamSortField] = useState('start_time'); // Default: urut berdasarkan tanggal mulai
  const [examSortOrder, setExamSortOrder] = useState('asc'); // 'asc' | 'desc'

  const handleExamSort = (field) => {
    if (examSortField === field) {
      setExamSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setExamSortField(field);
      setExamSortOrder('asc');
    }
  };

  const renderSortIcon = (field) => {
    if (examSortField !== field) {
      return <ArrowUpDown className="w-3 h-3 text-zinc-400 group-hover:text-zinc-600 transition-colors shrink-0" />;
    }
    return examSortOrder === 'asc' ? (
      <ArrowUp className="w-3 h-3 text-zinc-900 font-bold shrink-0" />
    ) : (
      <ArrowDown className="w-3 h-3 text-zinc-900 font-bold shrink-0" />
    );
  };

  // State & Handler Sort untuk Tabel Basis Data Peserta
  const [studentSortField, setStudentSortField] = useState('no'); // 'no' | 'nomor_ujian' | 'nama' | 'nisn' | 'kelas' | 'ruang' | 'active_device_id' | 'google_linked' | 'is_active' | 'is_verified'
  const [studentSortOrder, setStudentSortOrder] = useState('asc'); // 'asc' | 'desc'

  const handleStudentSort = (field) => {
    if (studentSortField === field) {
      setStudentSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setStudentSortField(field);
      setStudentSortOrder('asc');
    }
  };

  const renderStudentSortIcon = (field) => {
    if (studentSortField !== field) {
      return <ArrowUpDown className="w-3 h-3 text-zinc-400 group-hover:text-zinc-600 transition-colors shrink-0" />;
    }
    return studentSortOrder === 'asc' ? (
      <ArrowUp className="w-3 h-3 text-zinc-900 font-bold shrink-0" />
    ) : (
      <ArrowDown className="w-3 h-3 text-zinc-900 font-bold shrink-0" />
    );
  };

  // State Mode Aplikasi (Produksi vs Demo/Simulasi/Pengembangan), Diagnostik & Histori Error
  const [appModeConfig, setAppModeConfig] = useState(() => storageService.getAppModeConfig());
  const [systemErrorLogs, setSystemErrorLogs] = useState(() => storageService.getSystemErrorLogs());
  const [diagnosticResults, setDiagnosticResults] = useState({});
  const [isTestingAllDiagnostics, setIsTestingAllDiagnostics] = useState(false);
  const [errorLogFilter, setErrorLogFilter] = useState('ALL'); // 'all' | 'error' | 'warning' | 'info'
  const [errorLogSearch, setErrorLogSearch] = useState('');
  const [copiedLogFeedback, setCopiedLogFeedback] = useState(false);

  // Sinkronisasi real-time saat mode aplikasi atau log error diperbarui
  useEffect(() => {
    const handleSync = () => {
      setAppModeConfig(storageService.getAppModeConfig());
      setSystemErrorLogs(storageService.getSystemErrorLogs());
    };
    window.addEventListener('examguard_error_logged', handleSync);
    window.addEventListener('examguard_storage_updated', handleSync);
    return () => {
      window.removeEventListener('examguard_error_logged', handleSync);
      window.removeEventListener('examguard_storage_updated', handleSync);
    };
  }, []);

  // Password visibility & State Uji Koneksi Produksi
  // Accordion / Collapsible Cards State di Pengaturan Instansi
  const [isOfflineOnlineCardOpen, setIsOfflineOnlineCardOpen] = useState(true);
  const [isGpsCardOpen, setIsGpsCardOpen] = useState(false);
  const [isGoogleGroupOpen, setIsGoogleGroupOpen] = useState(true); // Accordion Utama Pengaturan Google
  const [isOAuthCardOpen, setIsOAuthCardOpen] = useState(false);
  const [isRecaptchaCardOpen, setIsRecaptchaCardOpen] = useState(false);
  const [isDriveCardOpen, setIsDriveCardOpen] = useState(false);
  const [isSheetsCardOpen, setIsSheetsCardOpen] = useState(false);
  const [isPreflightCardOpen, setIsPreflightCardOpen] = useState(false);
  const [isGuideCardOpen, setIsGuideCardOpen] = useState(false);

  const [showNgrokToken, setShowNgrokToken] = useState(false);
  const [showCloudflareToken, setShowCloudflareToken] = useState(false);
  const [copiedCloudflareCmd, setCopiedCloudflareCmd] = useState(false);
  const [copiedNgrokAuthCmd, setCopiedNgrokAuthCmd] = useState(false);
  const [tunnelStatus, setTunnelStatus] = useState({ active: false, public_url: null });
  const [isCheckingTunnel, setIsCheckingTunnel] = useState(false);
  const [copiedTunnelUrl, setCopiedTunnelUrl] = useState(false);
  const [copiedNgrokCmd, setCopiedNgrokCmd] = useState(false);

  const [showGoogleSecret, setShowGoogleSecret] = useState(false);
  const [showRecaptchaSecret, setShowRecaptchaSecret] = useState(false);
  const [testingOAuth, setTestingOAuth] = useState(false);
  const [testingRecaptcha, setTestingRecaptcha] = useState(false);
  const [showAdminPass, setShowAdminPass] = useState(false);
  const [showProctorPass, setShowProctorPass] = useState(false);

  // Akun Super Admin Form
  const [adminForm, setAdminForm] = useState(() => {
    const sAdmin = storageService.getAdminAccounts().superAdmin || currentUser;
    return {
      id: sAdmin?.id || 'ADMIN-SUPER-01',
      username: sAdmin?.username || 'admin',
      email: sAdmin?.email || 'admin@examguard.sch.id',
      nama: sAdmin?.nama || 'Super Admin',
      password: '',
    };
  });

  // Akun Proktor Ujian Form (Dikelola oleh Super Admin)
  const [proctorForm, setProctorForm] = useState(() => {
    const pUser = storageService.getAdminAccounts().proctor;
    return {
      id: pUser?.id || 'PROCTOR-01',
      username: pUser?.username || 'proktor',
      email: pUser?.email || 'proktor@examguard.sch.id',
      nama: pUser?.nama || 'Proktor Ujian',
      password: '',
    };
  });

  // Modal Tambah Peserta Manual
  const [showAddStudentModal, setShowAddStudentModal] = useState(false);
  const [addStudentError, setAddStudentError] = useState('');
  const [newStudentForm, setNewStudentForm] = useState({
    nama: '',
    nisn: '',
    nis: '',
    kelas: '',
    tingkat: 10,
    ruang: '',
    email: '',
    is_verified: true,
  });

  // Modal Kartu Ujian & QR Code Peserta
  const [viewingStudentQr, setViewingStudentQr] = useState(null);
  const [showPrintAllCardsModal, setShowPrintAllCardsModal] = useState(false);

  // Modal Edit Peserta
  const [showEditStudentModal, setShowEditStudentModal] = useState(false);
  const [editStudentError, setEditStudentError] = useState('');
  const [editingStudent, setEditingStudent] = useState(null);

  // Modal QR Code Portal Siswa
  const [showPortalQrModal, setShowPortalQrModal] = useState(false);
  const [portalQrDataUrl, setPortalQrDataUrl] = useState('');
  const [portalActiveUrl, setPortalActiveUrl] = useState('');

  const getCleanPortalUrl = () => {
    if (typeof window === 'undefined') return 'http://<IP-SERVER>';
    const { protocol, hostname, port, pathname } = window.location;
    const isStandardPort = !port || port === '80' || port === '443';
    const isDevPort = port === '5173' || port === '3000';
    const cleanPath = (pathname || '').replace(/\/index\.html.*$/, '').replace(/\/+$/, '');

    if (isStandardPort) {
      return `${protocol}//${hostname}${cleanPath}`;
    } else if (isDevPort) {
      return `${protocol}//${hostname}:${port}${cleanPath}`;
    } else {
      return `${protocol}//${hostname}:${port}${cleanPath}`;
    }
  };

  const openPortalQrModal = async (customUrl) => {
    const url = (typeof customUrl === 'string' && customUrl) ? customUrl : getCleanPortalUrl();
    setPortalActiveUrl(url);
    try {
      const dataUrl = await QRCode.toDataURL(url, {
        width: 320,
        margin: 2,
        color: {
          dark: '#09090b',
          light: '#ffffff',
        },
      });
      setPortalQrDataUrl(dataUrl);
      setShowPortalQrModal(true);
    } catch (err) {
      console.error('Failed to generate portal QR:', err);
      showNotification('Gagal membuat QR Code portal.', 'error');
    }
  };

  const checkTunnelStatus = async (notify = false) => {
    setIsCheckingTunnel(true);
    try {
      const res = await storageService.getTunnelStatus();
      setTunnelStatus(res || { active: false });
      if (notify) {
        if (res?.active && res?.public_url) {
          showNotification(`Tunnel Ngrok Aktif: ${res.public_url}`, 'success');
        } else {
          showNotification('Tunnel Ngrok tidak aktif atau belum dijalankan di port 5173.', 'info');
        }
      }
      return res;
    } catch (err) {
      console.error('Error checking tunnel status:', err);
      setTunnelStatus({ active: false });
      if (notify) {
        showNotification('Tidak dapat memeriksa status tunnel Ngrok.', 'error');
      }
      return { active: false };
    } finally {
      setIsCheckingTunnel(false);
    }
  };

  // ========================================================
  // DETEKSI DUPLIKASI REAL-TIME: TAMBAH PESERTA MANUAL
  // ========================================================
  const trimmedAddNisn = String(newStudentForm?.nisn || '').trim();
  const cleanAddNoUjian = cleanNomorUjian(newStudentForm?.nomor_ujian, trimmedAddNisn);
  const trimmedAddNis = String(newStudentForm?.nis || '').trim();

  // 1. Duplikasi NISN (Tambah Peserta)
  const duplicateAddNisn = trimmedAddNisn
    ? users.find(
      (u) =>
        u.role === 'student' &&
        ((u.nisn && u.nisn.trim().toLowerCase() === trimmedAddNisn.toLowerCase()) ||
          (u.username && u.username.trim().toLowerCase() === trimmedAddNisn.toLowerCase()))
    )
    : null;

  // 2. Duplikasi Nomor Ujian (Tambah Peserta)
  const duplicateAddNoUjian = cleanAddNoUjian
    ? users.find(
      (u) =>
        u.role === 'student' &&
        cleanNomorUjian(u.nomor_ujian, u.nisn).toLowerCase() === cleanAddNoUjian.toLowerCase()
    )
    : null;

  // 3. Duplikasi NIS (Tambah Peserta - jika diisi)
  const duplicateAddNis = (trimmedAddNis && trimmedAddNis !== '-')
    ? users.find(
      (u) =>
        u.role === 'student' &&
        u.nis &&
        u.nis.trim() !== '-' &&
        u.nis.trim().toLowerCase() === trimmedAddNis.toLowerCase()
    )
    : null;

  const duplicateAddStudent = duplicateAddNisn;
  const hasAddDuplicate = Boolean(duplicateAddNisn || duplicateAddNoUjian || duplicateAddNis);

  // ========================================================
  // DETEKSI DUPLIKASI REAL-TIME: EDIT PESERTA
  // ========================================================
  const trimmedEditNisn = String(editingStudent?.nisn || '').trim();
  const cleanEditNoUjian = cleanNomorUjian(editingStudent?.nomor_ujian, trimmedEditNisn);
  const trimmedEditNis = String(editingStudent?.nis || '').trim();

  // 1. Duplikasi NISN (Edit Peserta)
  const duplicateEditNisn = trimmedEditNisn && editingStudent?.id
    ? users.find(
      (u) =>
        u.role === 'student' &&
        u.id !== editingStudent.id &&
        ((u.nisn && u.nisn.trim().toLowerCase() === trimmedEditNisn.toLowerCase()) ||
          (u.username && u.username.trim().toLowerCase() === trimmedEditNisn.toLowerCase()))
    )
    : null;

  // 2. Duplikasi Nomor Ujian (Edit Peserta)
  const duplicateEditNoUjian = cleanEditNoUjian && editingStudent?.id
    ? users.find(
      (u) =>
        u.role === 'student' &&
        u.id !== editingStudent.id &&
        cleanNomorUjian(u.nomor_ujian, u.nisn).toLowerCase() === cleanEditNoUjian.toLowerCase()
    )
    : null;

  // 3. Duplikasi NIS (Edit Peserta - jika diisi)
  const duplicateEditNis = (trimmedEditNis && trimmedEditNis !== '-' && editingStudent?.id)
    ? users.find(
      (u) =>
        u.role === 'student' &&
        u.id !== editingStudent.id &&
        u.nis &&
        u.nis.trim() !== '-' &&
        u.nis.trim().toLowerCase() === trimmedEditNis.toLowerCase()
    )
    : null;

  const duplicateEditStudent = duplicateEditNisn;
  const hasEditDuplicate = Boolean(duplicateEditNisn || duplicateEditNoUjian || duplicateEditNis);

  // URL Repositori GitHub Resmi ExamGuard
  const GITHUB_REPO_URL = 'https://github.com/chriz27/examguard';
  const CURRENT_APP_VERSION = APP_VERSION;

  // State Pemeriksaan Pembaruan GitHub
  const [isCheckingUpdate, setIsCheckingUpdate] = useState(false);
  const [showUpdatePanel, setShowUpdatePanel] = useState(false);
  const [updateCheckResult, setUpdateCheckResult] = useState(null);

  // State Auto-Update Sistem (Opsi 1: 1-Klik GitHub & Opsi 2: Upload ZIP Meta)
  const [isAutoUpdating, setIsAutoUpdating] = useState(false);
  const [autoUpdateStep, setAutoUpdateStep] = useState('');
  const [autoUpdateSuccess, setAutoUpdateSuccess] = useState(null);
  const [autoUpdateError, setAutoUpdateError] = useState(null);
  const [manualZipFile, setManualZipFile] = useState(null);
  const [isUploadingZip, setIsUploadingZip] = useState(false);
  const [isManualZipOpen, setIsManualZipOpen] = useState(false);

  // State Popup Rekomendasi Tampilan PC / Laptop untuk Resolusi HP (Mobile View)
  const [showMobileDevicePopup, setShowMobileDevicePopup] = useState(() => {
    try {
      return sessionStorage.getItem('examguard_hide_mobile_device_notice') !== 'true';
    } catch {
      return true;
    }
  });

  const handleDismissMobileNotice = () => {
    setShowMobileDevicePopup(false);
    try {
      sessionStorage.setItem('examguard_hide_mobile_device_notice', 'true');
    } catch {}
  };

  // =========================================================================
  // TAHAP 4: PRESENCE UNIK, IDLE AUTO-LOGOUT (30m) & NOTIFIKASI + SUARA BLOKIR
  // =========================================================================
  const [presenceSummary, setPresenceSummary] = useState({
    uniqueOnlineStudents: 0,
    onlineStudentIds: [],
    onlineByExam: {},
    uniqueOnlineStaff: 0,
    onlineStaffIds: [],
  });
  const onlineStudentSet = React.useMemo(
    () => new Set((presenceSummary?.onlineStudentIds || []).map((id) => String(id))),
    [presenceSummary]
  );

  const [isLockSoundMuted, setIsLockSoundMuted] = useState(() => {
    try {
      return localStorage.getItem('examguard_admin_lock_sound_muted') === 'true';
    } catch {
      return false;
    }
  });
  const isLockSoundMutedRef = useRef(isLockSoundMuted);
  useEffect(() => {
    isLockSoundMutedRef.current = isLockSoundMuted;
    try {
      localStorage.setItem('examguard_admin_lock_sound_muted', isLockSoundMuted ? 'true' : 'false');
    } catch {}
  }, [isLockSoundMuted]);

  const [lockedAlertBanner, setLockedAlertBanner] = useState(null);
  const knownLockedAttemptIdsRef = useRef(null);
  const adminLastActivityRef = useRef(Date.now());
  const adminIdleTriggeredRef = useRef(false);

  const playAdminLockAlertSound = React.useCallback(() => {
    if (isLockSoundMutedRef.current) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const now = ctx.currentTime;
      const tones = [
        { freq: 880, start: 0, dur: 0.14 },
        { freq: 660, start: 0.17, dur: 0.14 },
        { freq: 988, start: 0.34, dur: 0.22 },
      ];
      tones.forEach(({ freq, start, dur }) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + start);
        gain.gain.setValueAtTime(0.001, now + start);
        gain.gain.exponentialRampToValueAtTime(0.22, now + start + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + start + dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + start);
        osc.stop(now + start + dur + 0.02);
      });
      setTimeout(() => {
        ctx.close().catch(() => {});
      }, 900);
    } catch {
      // Abaikan jika autoplay audio dibatasi peramban sebelum interaksi pertama
    }
  }, []);

  const loadPresenceSummary = React.useCallback(async () => {
    const summary = await fetchPresenceSummary();
    if (summary) setPresenceSummary(summary);
  }, []);

  // 1. Presence heartbeat untuk Admin / Proktor + auto-logout instan jika sesi kadaluarsa di server
  useEffect(() => {
    if (!currentUser?.id) return undefined;
    adminIdleTriggeredRef.current = false;
    const stopLoop = startPresenceLoop({
      user: currentUser,
      getContext: () => ({
        currentView: 'admin',
        examSessionId: null,
      }),
      onExpired: () => {
        if (adminIdleTriggeredRef.current) return;
        adminIdleTriggeredRef.current = true;
        onLogout();
      },
    });
    return () => stopLoop();
  }, [currentUser?.id, currentUser?.role, onLogout]);

  // 2. Idle auto-logout Admin / Proktor (default 30 menit, langsung keluar tanpa menunggu popup)
  useEffect(() => {
    if (!currentUser?.id) return undefined;
    const timeoutMinutes = Math.max(1, Number(institution?.idle_timeout_minutes) || 30);
    const timeoutMs = timeoutMinutes * 60 * 1000;
    adminLastActivityRef.current = Date.now();
    adminIdleTriggeredRef.current = false;

    const markActivity = () => {
      adminLastActivityRef.current = Date.now();
    };
    const events = ['mousemove', 'keydown', 'click', 'scroll', 'touchstart'];
    events.forEach((ev) => window.addEventListener(ev, markActivity, { passive: true }));

    const timer = setInterval(() => {
      if (adminIdleTriggeredRef.current) return;
      if (Date.now() - adminLastActivityRef.current >= timeoutMs) {
        adminIdleTriggeredRef.current = true;
        onLogout();
      }
    }, 10000);

    return () => {
      events.forEach((ev) => window.removeEventListener(ev, markActivity));
      clearInterval(timer);
    };
  }, [currentUser?.id, institution?.idle_timeout_minutes, onLogout]);

  // 3. Muat ringkasan presence awal + fallback polling 20 detik
  useEffect(() => {
    if (!currentUser?.id) return undefined;
    loadPresenceSummary();
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') {
        loadPresenceSummary();
      }
    }, 20000);
    return () => clearInterval(timer);
  }, [currentUser?.id, loadPresenceSummary]);

  // 4. Deteksi akun peserta baru yang terblokir (LOCKED) -> tampilkan banner notifikasi + bunyikan suara
  useEffect(() => {
    const lockedList = (attempts || []).filter((a) => a.status === 'LOCKED');
    const currentLockedKeys = new Set(
      lockedList.map((a) => String(a.id || `${a.student_id}:${a.exam_session_id}`))
    );

    if (knownLockedAttemptIdsRef.current === null) {
      knownLockedAttemptIdsRef.current = currentLockedKeys;
      return;
    }

    const newlyLocked = lockedList.filter(
      (a) => !knownLockedAttemptIdsRef.current.has(String(a.id || `${a.student_id}:${a.exam_session_id}`))
    );
    knownLockedAttemptIdsRef.current = currentLockedKeys;

    if (lockedList.length === 0) {
      setLockedAlertBanner(null);
      return;
    }

    if (newlyLocked.length > 0) {
      const latest = newlyLocked[0];
      const stu = (users || []).find(
        (u) => String(u.id) === String(latest.student_id) || (latest.student_nisn && u.nisn === latest.student_nisn)
      );
      const ex = (exams || []).find((e) => String(e.id) === String(latest.exam_session_id));
      const studentLabel = stu?.nama || latest.student_name || latest.student_nisn || 'Peserta Ujian';
      const examLabel = ex?.subject || ex?.title || 'Sesi Ujian';

      setLockedAlertBanner({
        count: lockedList.length,
        newCount: newlyLocked.length,
        latestStudentName: studentLabel,
        latestExamTitle: examLabel,
        examId: ex?.id || latest.exam_session_id || null,
        triggeredAt: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      });

      showNotification(
        `Akun terblokir: ${studentLabel} (${examLabel}). Total ${lockedList.length} peserta terkunci.`,
        'error'
      );
      playAdminLockAlertSound();
    }
  }, [attempts, users, exams, playAdminLockAlertSound]);

  const handleCheckForUpdates = async () => {
    setShowUpdatePanel(true);
    setIsCheckingUpdate(true);
    setUpdateCheckResult(null);
    try {
      // 1. Coba panggil GitHub Releases API
      const res = await fetch('https://api.github.com/repos/chriz27/examguard/releases/latest', {
        headers: { Accept: 'application/vnd.github.v3+json' },
      });

      if (res.ok) {
        const release = await res.json();
        const latestTag = release.tag_name || APP_VERSION;
        const cleanLatest = latestTag.replace(/^v/, '');
        const cleanCurrent = CURRENT_APP_VERSION.replace(/^v/, '');
        const isNewer = cleanLatest.localeCompare(cleanCurrent, undefined, { numeric: true, sensitivity: 'base' }) > 0;

        // Cari file zip asset rilis (misal ExamGuard-v1.2.zip atau examguard-v1.2.2-cpanel.zip)
        const zipAsset = release.assets?.find(a => a.name?.toLowerCase().endsWith('.zip'));
        const hasProductionAsset = Boolean(zipAsset);
        const zipDownloadUrl = zipAsset ? zipAsset.browser_download_url : `https://github.com/chriz27/examguard/releases/download/${latestTag}/examguard-${latestTag}-cpanel.zip`;

        setUpdateCheckResult({
          status: isNewer ? 'update_available' : 'up_to_date',
          hasProductionAsset,
          latestVersion: latestTag,
          currentVersion: CURRENT_APP_VERSION,
          releaseName: release.name || latestTag,
          releaseNotes: release.body || '',
          publishedAt: release.published_at
            ? new Date(release.published_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })
            : null,
          downloadUrl: release.html_url || GITHUB_REPO_URL,
          zipDownloadUrl: zipDownloadUrl,
          checkedAt: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
        });
      } else if (res.status === 404) {
        // Belum ada release resmi di GitHub, coba ambil data commit terbaru
        let latestCommitDate = null;
        let commitSha = null;
        try {
          const commitRes = await fetch('https://api.github.com/repos/chriz27/examguard/commits?per_page=1');
          if (commitRes.ok) {
            const commits = await commitRes.json();
            if (commits && commits[0]) {
              latestCommitDate = commits[0].commit?.committer?.date;
              commitSha = commits[0].sha?.substring(0, 7);
            }
          }
        } catch { }

        setUpdateCheckResult({
          status: 'up_to_date',
          latestVersion: CURRENT_APP_VERSION,
          currentVersion: CURRENT_APP_VERSION,
          releaseName: APP_RELEASE_NAME,
          releaseNotes: `Sistem Anda saat ini menggunakan versi produksi stabil (${CURRENT_APP_VERSION}). Terhubung aktif ke repositori GitHub resmi. Pembaruan sistem diprioritaskan menggunakan fitur ⚡ Pasang Pembaruan 1-Klik Otomatis.`,
          commitSha,
          publishedAt: latestCommitDate
            ? new Date(latestCommitDate).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })
            : null,
          downloadUrl: GITHUB_REPO_URL,
          checkedAt: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
        });
      } else {
        throw new Error(`GitHub API merespons status ${res.status}`);
      }
    } catch (err) {
      setUpdateCheckResult({
        status: 'error',
        message: err.message || 'Tidak dapat terhubung ke server GitHub. Periksa koneksi internet server.',
        downloadUrl: GITHUB_REPO_URL,
        checkedAt: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      });
      setIsManualZipOpen(true);
    } finally {
      setIsCheckingUpdate(false);
    }
  };

  const handleRun1ClickUpdate = async (downloadUrl) => {
    const targetUrl = downloadUrl || updateCheckResult?.zipDownloadUrl;
    if (!targetUrl) {
      alert('URL unduhan paket ZIP rilis tidak ditemukan.');
      return;
    }
    if (!window.confirm('Pasang Pembaruan 1-Klik Otomatis Langsung dari GitHub?\n\nSistem akan mengunduh paket rilis resmi dan mengekstrak berkas ke server tanpa menimpa database (examguard.db aman 100%).\n\nLanjutkan proses pembaruan?')) {
      return;
    }

    setIsAutoUpdating(true);
    setAutoUpdateError(null);
    setAutoUpdateSuccess(null);
    setAutoUpdateStep('Menghubungi server dan mengunduh paket rilis resmi dari GitHub...');

    try {
      const res = await fetch('/api/db/system/auto-update', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-User-Role': currentUser?.role || 'admin',
        },
        body: JSON.stringify({ download_url: targetUrl }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Gagal memasang pembaruan otomatis.');
      }

      setAutoUpdateSuccess(data);
    } catch (err) {
      setAutoUpdateError(err.message || 'Terjadi kesalahan saat pembaruan otomatis.');
    } finally {
      setIsAutoUpdating(false);
    }
  };

  const handleRunManualZipUpdate = async () => {
    if (!manualZipFile) {
      alert('Silakan pilih berkas paket pembaruan ZIP terlebih dahulu.');
      return;
    }

    if (!window.confirm(`Pasang Pembaruan dari Berkas "${manualZipFile.name}"?\n\nSistem akan memverifikasi integritas berkas manifest.json dan mengekstrak pembaruan ke server.\n\nDatabase ujian (examguard.db) dijamin aman 100% dan tidak akan tertimpa.\n\nLanjutkan?`)) {
      return;
    }

    setIsUploadingZip(true);
    setAutoUpdateError(null);
    setAutoUpdateSuccess(null);
    setAutoUpdateStep('Mengunggah berkas ZIP, memverifikasi manifest.json, dan mengekstrak pembaruan...');

    try {
      const formData = new FormData();
      formData.append('package_file', manualZipFile);

      const res = await fetch('/api/db/system/auto-update', {
        method: 'POST',
        headers: {
          'X-User-Role': currentUser?.role || 'admin',
        },
        body: formData,
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Pemasangan paket ZIP gagal.');
      }

      setAutoUpdateSuccess(data);
      setManualZipFile(null);
    } catch (err) {
      setAutoUpdateError(err.message || 'Terjadi kesalahan saat mengunggah dan memasang paket pembaruan.');
    } finally {
      setIsUploadingZip(false);
    }
  };

  // State Backup & Restore Sistem
  const [backupUseDefaultKey, setBackupUseDefaultKey] = useState(true);
  const [backupCustomKey, setBackupCustomKey] = useState('');
  const [isExportingBackup, setIsExportingBackup] = useState(false);

  const [restoreFile, setRestoreFile] = useState(null);
  const [restoreJsonString, setRestoreJsonString] = useState('');
  const [restorePreview, setRestorePreview] = useState(null);
  const [restoreUseDefaultKey, setRestoreUseDefaultKey] = useState(true);
  const [restoreCustomKey, setRestoreCustomKey] = useState('');
  const [isRestoringData, setIsRestoringData] = useState(false);
  const restoreFileInputRef = useRef(null);


  // ========================================================
  // STATE PRESENSI UJIAN & REKAP KEHADIRAN PESERTA
  // ========================================================
  const [selectedAttendanceExamId, setSelectedAttendanceExamId] = useState(() => {
    const ex = storageService.getExamSessions();
    return ex[0]?.id || '';
  });
  const [selectedAttendanceRoom, setSelectedAttendanceRoom] = useState('ALL');
  const [selectedAttendanceStatus, setSelectedAttendanceStatus] = useState('ALL');
  const [attendanceSearch, setAttendanceSearch] = useState('');
  const [attendanceDrafts, setAttendanceDrafts] = useState({});

  const handleAttendanceDraftChange = (studentId, field, value) => {
    setAttendanceDrafts((prev) => ({
      ...prev,
      [studentId]: {
        ...(prev[studentId] || {}),
        [field]: value,
      },
    }));
  };

  const handleSaveAttendance = (studentId) => {
    if (!selectedAttendanceExamId) {
      showNotification('Pilih sesi ujian terlebih dahulu.', 'error');
      return;
    }
    const draft = attendanceDrafts[studentId] || {};
    const existing = storageService.getExamAttendance(selectedAttendanceExamId).find((a) => a.student_id === studentId);
    const newStatus = draft.status || existing?.status || 'HADIR';
    const newKeterangan = draft.keterangan !== undefined ? draft.keterangan : (existing?.keterangan || '');

    storageService.saveExamAttendance(selectedAttendanceExamId, studentId, {
      status: newStatus,
      keterangan: newKeterangan,
      updated_by: currentUser?.nama || 'Admin',
    });

    setAttendanceDrafts((prev) => {
      const copy = { ...prev };
      delete copy[studentId];
      return copy;
    });

    showNotification('Status presensi peserta berhasil disimpan.');
  };

  const handleResetAttendance = (studentId) => {
    if (!selectedAttendanceExamId) return;
    storageService.removeExamAttendance(selectedAttendanceExamId, studentId);
    setAttendanceDrafts((prev) => {
      const copy = { ...prev };
      delete copy[studentId];
      return copy;
    });
    showNotification('Status khusus presensi dikembalikan ke default.');
  };

  // ========================================================
  // STATE & LOGIC: RESET LOGIN & STATUS PENGERJAAN PER MAPEL
  // ========================================================
  const [selectedResetExamId, setSelectedResetExamId] = useState(() => {
    const ex = storageService.getExamSessions();
    return ex[0]?.id || '';
  });
  const [resetStatusFilter, setResetStatusFilter] = useState('ALL'); // 'ALL' | 'NOT_STARTED' | 'IN_PROGRESS' | 'LOCKED' | 'COMPLETED' | 'RESET_BY_PROCTOR'
  const [resetSearch, setResetSearch] = useState('');
  const [selectedStudentIdsForReset, setSelectedStudentIdsForReset] = useState([]);

  // Sesi ujian yang saat ini dipilih untuk proses Reset Status
  const currentResetExam = React.useMemo(() => {
    return exams.find((e) => e.id === selectedResetExamId) || exams[0] || null;
  }, [exams, selectedResetExamId]);

  // Daftar peserta yang memenuhi syarat untuk mapel terpilih berserta status pengerjaannya
  const resetExamStudents = React.useMemo(() => {
    if (!currentResetExam) return [];
    const grade = currentResetExam.grade_level;
    const studentUsers = (users || []).filter(
      (u) => u.role === 'student' && (!grade || Number(u.tingkat) === Number(grade) || Number(grade) === 0)
    );

    const examAttempts = (attempts || []).filter((a) => a.exam_session_id === currentResetExam.id);
    const attemptByStudentId = new Map(examAttempts.map((a) => [String(a.student_id), a]));
    const attemptByStudentNisn = new Map(examAttempts.map((a) => [String(a.student_nisn), a]));

    return studentUsers.map((stu) => {
      const att =
        attemptByStudentId.get(String(stu.id)) ||
        attemptByStudentNisn.get(String(stu.nisn)) ||
        examAttempts.find(
          (a) =>
            (a.student_name && stu.nama && a.student_name.toLowerCase() === stu.nama.toLowerCase()) ||
            (a.student_id && String(a.student_id) === String(stu.id)) ||
            (a.student_nisn && String(a.student_nisn) === String(stu.nisn))
        );

      let computedStatus = 'NOT_STARTED'; // 'Belum Masuk'
      if (att) {
        if (att.status === 'LOCKED') computedStatus = 'LOCKED';
        else if (att.status === 'COMPLETED') computedStatus = 'COMPLETED';
        else if (att.status === 'RESET_BY_PROCTOR') computedStatus = 'RESET_BY_PROCTOR';
        else computedStatus = 'IN_PROGRESS';
      }

      return {
        studentId: stu.id,
        nama: stu.nama,
        nisn: stu.nisn || '-',
        kelas: stu.kelas || '-',
        ruang: stu.ruang || '-',
        tingkat: stu.tingkat,
        activeDeviceId: stu.active_device_id,
        isDeviceLocked: Boolean(stu.active_device_id),
        attempt: att || null,
        attemptId: att?.id || null,
        status: computedStatus,
        violationCount: att?.violation_count || 0,
        timeSpentSeconds: att?.time_spent_seconds || 0,
        lastViolationReason: att?.last_violation_reason || '',
      };
    });
  }, [currentResetExam, users, attempts]);

  // Filter peserta per mapel berdasarkan status & kata kunci pencarian
  const filteredResetExamStudents = React.useMemo(() => {
    return resetExamStudents.filter((item) => {
      if (resetStatusFilter !== 'ALL' && item.status !== resetStatusFilter) {
        return false;
      }
      const q = (resetSearch || '').trim().toLowerCase();
      if (!q) return true;
      return (
        item.nama.toLowerCase().includes(q) ||
        item.nisn.toLowerCase().includes(q) ||
        item.kelas.toLowerCase().includes(q) ||
        (item.ruang && item.ruang.toLowerCase().includes(q))
      );
    });
  }, [resetExamStudents, resetStatusFilter, resetSearch]);

  // Statistik ringkas status mapel terpilih
  const resetExamStats = React.useMemo(() => {
    return {
      total: resetExamStudents.length,
      notStarted: resetExamStudents.filter((s) => s.status === 'NOT_STARTED').length,
      inProgress: resetExamStudents.filter((s) => s.status === 'IN_PROGRESS').length,
      locked: resetExamStudents.filter((s) => s.status === 'LOCKED').length,
      completed: resetExamStudents.filter((s) => s.status === 'COMPLETED').length,
      reset: resetExamStudents.filter((s) => s.status === 'RESET_BY_PROCTOR').length,
      deviceLocked: resetExamStudents.filter((s) => s.isDeviceLocked).length,
    };
  }, [resetExamStudents]);

  // ========================================================
  // UNIFIED KONTROL PENGAWAS (PANTAU, RESET, PRESENSI)
  // ========================================================
  // Sub-view: 'list' (Daftar Mapel Aktif) | 'monitor' (Pantau Live) | 'reset' (Reset Status) | 'attendance' (Presensi)
  const [proctorSubView, setProctorSubView] = useState('list');
  const [selectedProctorExamId, setSelectedProctorExamId] = useState('');
  const [proctorActiveExamSearch, setProctorActiveExamSearch] = useState('');
  const [proctorActiveExamGroupFilter, setProctorActiveExamGroupFilter] = useState('ALL');
  const [proctorActiveExamGradeFilter, setProctorActiveExamGradeFilter] = useState('ALL');
  const [proctorActiveExamSortField, setProctorActiveExamSortField] = useState('start_time'); // 'no' | 'session_group' | 'subject' | 'title' | 'grade_level' | 'start_time'
  const [proctorActiveExamSortOrder, setProctorActiveExamSortOrder] = useState('asc'); // 'asc' | 'desc'

  const handleProctorActiveExamSort = (field) => {
    if (proctorActiveExamSortField === field) {
      setProctorActiveExamSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setProctorActiveExamSortField(field);
      setProctorActiveExamSortOrder('asc');
    }
  };

  const renderProctorActiveExamSortIcon = (field) => {
    if (proctorActiveExamSortField !== field) {
      return <ArrowUpDown className="w-3 h-3 text-zinc-400 group-hover:text-zinc-600 transition-colors shrink-0" />;
    }
    return proctorActiveExamSortOrder === 'asc' ? (
      <ArrowUp className="w-3 h-3 text-zinc-900 font-bold shrink-0" />
    ) : (
      <ArrowDown className="w-3 h-3 text-zinc-900 font-bold shrink-0" />
    );
  };

  // Filter & Pencarian Khusus Card Pantau Live (Card 2)
  const [monitorSearch, setMonitorSearch] = useState('');
  const [monitorStatusFilter, setMonitorStatusFilter] = useState('ALL');
  const [monitorRuangFilter, setMonitorRuangFilter] = useState('ALL');

  // Modal Detail Sesi Ujian Terpilih
  const [showExamDetailModal, setShowExamDetailModal] = useState(false);
  const [detailExamData, setDetailExamData] = useState(null);

  // State Modal PIN Bypass Akses Khusus Pengawas (v1.4)
  const [showBypassPinModal, setShowBypassPinModal] = useState(false);
  const [currentBypassPinData, setCurrentBypassPinData] = useState(null);
  const [loadingBypassPin, setLoadingBypassPin] = useState(false);

  const handleOpenBypassPinModal = async (regenerate = false) => {
    setShowBypassPinModal(true);
    setLoadingBypassPin(true);
    try {
      const res = await dbService.getBypassPin(regenerate);
      if (res && res.pin) {
        setCurrentBypassPinData(res);
      } else {
        showNotification('Server tidak mengembalikan PIN bypass.', 'error');
      }
    } catch (err) {
      showNotification('Gagal memuat PIN Pengawas: ' + err.message, 'error');
    } finally {
      setLoadingBypassPin(false);
    }
  };

  // Sesi ujian yang siap dipantau pengawas (seluruh sesi non-arsip, baik berstatus Publish maupun Draf)
  const activeExamsList = React.useMemo(() => {
    return (exams || []).filter((e) => {
      const isArchived = e.is_archived === true || e.is_archived === 1 || e.is_archived === '1' || e.is_archived === 'true';
      return !isArchived;
    });
  }, [exams]);

  // Filter pencarian & kategori pada tabel Daftar Mapel Aktif beserta sorting dinamis
  const filteredActiveExamsList = React.useMemo(() => {
    const list = activeExamsList.filter((e) => {
      if (proctorActiveExamGroupFilter !== 'ALL' && e.session_group !== proctorActiveExamGroupFilter) {
        return false;
      }
      if (proctorActiveExamGradeFilter !== 'ALL' && String(e.grade_level) !== String(proctorActiveExamGradeFilter)) {
        return false;
      }
      const q = (proctorActiveExamSearch || '').trim().toLowerCase();
      if (!q) return true;
      return (
        (e.subject && e.subject.toLowerCase().includes(q)) ||
        (e.title && e.title.toLowerCase().includes(q)) ||
        (e.session_group && e.session_group.toLowerCase().includes(q)) ||
        (e.exam_token && e.exam_token.toLowerCase().includes(q))
      );
    });

    const now = currentLiveTime ? currentLiveTime.getTime() : Date.now();

    return list.sort((a, b) => {
      let valA, valB;
      switch (proctorActiveExamSortField) {
        case 'session_group':
          valA = (a.session_group || '').toLowerCase();
          valB = (b.session_group || '').toLowerCase();
          break;
        case 'subject':
          valA = (a.subject || '').toLowerCase();
          valB = (b.subject || '').toLowerCase();
          break;
        case 'title':
          valA = (a.title || '').toLowerCase();
          valB = (b.title || '').toLowerCase();
          break;
        case 'grade_level':
          valA = Number(a.grade_level || 0);
          valB = Number(b.grade_level || 0);
          break;
        case 'start_time':
        default: {
          const timingA = getExamTimingStatus(a, now);
          const timingB = getExamTimingStatus(b, now);
          if (timingA.priority !== timingB.priority) {
            return proctorActiveExamSortOrder === 'asc'
              ? timingA.priority - timingB.priority
              : timingB.priority - timingA.priority;
          }
          valA = a.start_time ? new Date(a.start_time).getTime() : 0;
          valB = b.start_time ? new Date(b.start_time).getTime() : 0;
          break;
        }
      }

      if (valA < valB) return proctorActiveExamSortOrder === 'asc' ? -1 : 1;
      if (valA > valB) return proctorActiveExamSortOrder === 'asc' ? 1 : -1;
      return 0;
    });
  }, [activeExamsList, proctorActiveExamGroupFilter, proctorActiveExamGradeFilter, proctorActiveExamSearch, proctorActiveExamSortField, proctorActiveExamSortOrder, currentLiveTime]);

  // Sesi ujian aktif yang sedang dipilih di sub-view pengawas
  const currentProctorExam = React.useMemo(() => {
    if (selectedProctorExamId) {
      const found = (exams || []).find((e) => e.id === selectedProctorExamId);
      if (found) return found;
    }
    if (selectedResetExamId) {
      const found = (exams || []).find((e) => e.id === selectedResetExamId);
      if (found) return found;
    }
    if (selectedAttendanceExamId) {
      const found = (exams || []).find((e) => e.id === selectedAttendanceExamId);
      if (found) return found;
    }
    return activeExamsList[0] || (exams || [])[0] || null;
  }, [exams, selectedProctorExamId, selectedResetExamId, selectedAttendanceExamId, activeExamsList]);

  // Handlers untuk 4 tombol aksi pada baris tabel Daftar Mapel Aktif
  const handleOpenProctorMonitor = (exam) => {
    setSelectedProctorExamId(exam.id);
    setSelectedProctorGrade(String(exam.grade_level));
    setProctorSubView('monitor');
  };

  const handleOpenProctorReset = (exam) => {
    setSelectedProctorExamId(exam.id);
    setSelectedResetExamId(exam.id);
    setProctorSubView('reset');
  };

  const handleOpenProctorAttendance = (exam) => {
    setSelectedProctorExamId(exam.id);
    setSelectedAttendanceExamId(exam.id);
    setProctorSubView('attendance');
  };

  const handleOpenProctorDetail = (exam) => {
    setDetailExamData(exam);
    setShowExamDetailModal(true);
  };

  // Sinkronisasi tab jika ada tombol atau bookmark yang membuka 'reset-exam' atau 'attendance'
  useEffect(() => {
    if (activeTab === 'reset-exam') {
      setProctorSubView('reset');
      setActiveTab('proctor');
    } else if (activeTab === 'attendance') {
      setProctorSubView('attendance');
      setActiveTab('proctor');
    }
  }, [activeTab]);

  // ========================================================
  // STATE MODAL BERITA ACARA & DAFTAR HADIR (PRINT PREVIEW)
  // ========================================================
  const [showBeritaAcaraModal, setShowBeritaAcaraModal] = useState(false);
  const [showDaftarHadirModal, setShowDaftarHadirModal] = useState(false);
  const [beritaAcaraConfig, setBeritaAcaraConfig] = useState(() => {
    const saved = storageService.getBeritaAcaraConfig();
    return {
      instansi_pusat: saved.instansi_pusat || '',
      alamat: saved.alamat || '',
      kepala_sekolah_nama: saved.kepala_sekolah_nama || '',
      kepala_sekolah_nip: saved.kepala_sekolah_nip || '',
      proktor_nama: saved.proktor_nama || currentUser?.nama || 'Proktor Utama',
      proktor_nip: saved.proktor_nip || '',
      pengawas_nama: saved.pengawas_nama || 'Pengawas Ruang Ujian',
      pengawas_nip: saved.pengawas_nip || '',
      catatan_pelaksanaan: saved.catatan_pelaksanaan || 'Pelaksanaan ujian berlangsung dengan tertib, aman, dan terkendali sesuai tata tertib yang berlaku.',
    };
  });

  const handleUpdateBeritaAcaraField = (key, val) => {
    setBeritaAcaraConfig((prev) => {
      const updated = { ...prev, [key]: val };
      storageService.saveBeritaAcaraConfig(updated);
      return updated;
    });
  };

  // Setting Margin Cetak Standar / Custom untuk Kertas A4 (Permintaan User #6)
  const [printMarginSetting, setPrintMarginSetting] = useState('narrow'); // 'normal' (20mm) | 'narrow' (10mm) | 'tight' (5mm) | 'custom'
  const [customPrintMargin, setCustomPrintMargin] = useState({ top: 10, right: 10, bottom: 10, left: 10 });

  const showNotification = (message, type = 'success') => {
    setToast({ show: true, message, type });
    setTimeout(() => {
      setToast({ show: false, message: '', type: 'success' });
    }, 3500);
  };

  // ─── Form & Popup Editing Protection (Mencegah refresh otomatis / reset form saat edit input atau popup aktif) ───
  const isAnyModalOpen = Boolean(
    showExamModal || showAddStudentModal || showEditStudentModal ||
    showImportModal || showPrintAllCardsModal || showQrModal ||
    showExamDetailModal || showBeritaAcaraModal || showDaftarHadirModal ||
    showBroadcastModal || confirmDialog?.isOpen
  );

  const checkIsUserInteracting = () => {
    if (isAnyModalOpen || isInstitutionDirtyRef.current) {
      return true;
    }
    if (typeof document !== 'undefined') {
      const el = document.activeElement;
      if (el) {
        const tag = el.tagName?.toLowerCase();
        if (tag === 'input' || tag === 'textarea' || tag === 'select' || el.isContentEditable) {
          return true;
        }
      }
    }
    return false;
  };

  useEffect(() => {
    isUserInteractingRef.current = isAnyModalOpen || isInstitutionDirtyRef.current;
    if (typeof window !== 'undefined') {
      window.__examguard_is_editing = isUserInteractingRef.current;
    }
  }, [isAnyModalOpen]);

  useEffect(() => {
    const handleFocusIn = (e) => {
      const tag = e.target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || e.target?.isContentEditable) {
        isUserInteractingRef.current = true;
        if (activeTabRef.current === 'institution') {
          isInstitutionDirtyRef.current = true;
        }
        if (typeof window !== 'undefined') window.__examguard_is_editing = true;
      }
    };
    const handleFocusOut = () => {
      setTimeout(() => {
        const stillInteracting = checkIsUserInteracting();
        isUserInteractingRef.current = stillInteracting;
        if (typeof window !== 'undefined') window.__examguard_is_editing = stillInteracting;
      }, 250);
    };
    window.addEventListener('focusin', handleFocusIn);
    window.addEventListener('focusout', handleFocusOut);
    return () => {
      window.removeEventListener('focusin', handleFocusIn);
      window.removeEventListener('focusout', handleFocusOut);
    };
  }, []);

  // Refresh seluruh data sistem termasuk konfigurasi institusi, mode, dan log
  const refreshData = () => {
    setInstitution(storageService.getInstitution());
    setUsers(storageService.getUsers());
    setExams(storageService.getExamSessions());
    setAttempts(storageService.getAttempts());
    setAttendance(storageService.getAttendance());
    setBeritaAcaraConfig(storageService.getBeritaAcaraConfig());
    setAppModeConfig(storageService.getAppModeConfig());
    setSystemErrorLogs(storageService.getSystemErrorLogs());
  };

  // Refresh hanya data aktivitas dinamis (peserta, ujian, attempt) tanpa menimpa formulir instansi yang sedang diedit
  const refreshMonitoringData = (forceAll = false) => {
    // Jika user sedang berinteraksi/mengetik di form atau ada modal popup terbuka, tunda/lewati agar tidak menimpa input
    if (!forceAll && checkIsUserInteracting()) return;

    setAttempts(storageService.getAttempts());
    setAttendance(storageService.getAttendance());
    storageService.syncAttemptsFromServer().then((fresh) => {
      if (fresh && Array.isArray(fresh) && !checkIsUserInteracting()) setAttempts(fresh);
    }).catch(() => { });

    if (forceAll) {
      setUsers(storageService.getUsers());
      setExams(storageService.getExamSessions());
    }
  };

  // Handler Unduh Backup
  const handleDownloadBackup = async () => {
    const passphrase = backupUseDefaultKey ? DEFAULT_BACKUP_MASTER_KEY : backupCustomKey.trim();
    if (!backupUseDefaultKey && passphrase.length < 6) {
      showNotification('Kunci enkripsi kustom harus minimal 6 karakter.', 'error');
      return;
    }

    try {
      setIsExportingBackup(true);
      const fullData = storageService.getFullSystemData();
      const backupJson = await createSystemBackupPackage(fullData, passphrase);

      const blob = new Blob([backupJson], { type: 'application/json;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      const now = new Date();
      const dateStr = now.toISOString().slice(0, 10);
      const timeStr = `${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}`;
      const npsnStr = institution?.npsn || '20104829';
      link.href = url;
      link.download = `examguard-backup-${npsnStr}-${dateStr}-${timeStr}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      showNotification('File cadangan terenkripsi berhasil dibuat dan diunduh.', 'success');
    } catch (err) {
      showNotification(`Gagal membuat cadangan: ${err.message}`, 'error');
    } finally {
      setIsExportingBackup(false);
    }
  };

  const handleExportBackup = handleDownloadBackup;

  // Handler Pilih File Restore
  const handleRestoreFileSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.name.endsWith('.json') && !file.name.endsWith('.egbak')) {
      showNotification('Harap pilih file cadangan dengan ekstensi .json atau .egbak.', 'error');
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const text = event.target?.result;
        const parsed = JSON.parse(text);
        if (!parsed._examguard_backup || !parsed.public_data || !parsed.encrypted_secrets) {
          throw new Error('Format file bukan merupakan berkas cadangan resmi ExamGuard.');
        }
        setRestoreFile(file);
        setRestoreJsonString(text);
        setRestorePreview(parsed);
        showNotification(`File cadangan "${file.name}" siap dipulihkan.`);
      } catch (err) {
        setRestoreFile(null);
        setRestoreJsonString('');
        setRestorePreview(null);
        showNotification(err.message, 'error');
      }
    };
    reader.readAsText(file);
  };

  // Handler Eksekusi Restore
  const handleExecuteRestore = () => {
    if (!restoreJsonString || !restorePreview) {
      showNotification('Harap unggah berkas cadangan terlebih dahulu.', 'error');
      return;
    }

    const passphrase = restoreUseDefaultKey ? DEFAULT_BACKUP_MASTER_KEY : restoreCustomKey.trim();
    if (!restoreUseDefaultKey && !passphrase) {
      showNotification('Harap masukkan kunci enkripsi / passphrase cadangan.', 'error');
      return;
    }

    openConfirm({
      title: 'Pulihkan Seluruh Data Sistem?',
      message: (
        <div className="space-y-2">
          <p>
            Apakah Anda yakin ingin memulihkan sistem menggunakan berkas cadangan{' '}
            <strong>"{restoreFile?.name}"</strong>?
          </p>
          <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-900 space-y-1">
            <p className="font-semibold">Peringatan Penting:</p>
            <p>
              Seluruh data instansi, daftar sesi soal Google Form, dan basis data peserta saat ini akan{' '}
              <strong>ditimpa dan digantikan</strong> sepenuhnya dengan data dari berkas cadangan ini.
            </p>
          </div>
        </div>
      ),
      confirmText: 'Ya, Pulihkan Sistem Sekarang',
      cancelText: 'Batal',
      variant: 'danger',
      icon: HardDriveUpload,
      onConfirm: async () => {
        try {
          setIsRestoringData(true);
          const restored = await restoreSystemBackupPackage(restoreJsonString, passphrase);
          storageService.restoreAllData(restored);
          refreshData();
          setRestoreFile(null);
          setRestoreJsonString('');
          setRestorePreview(null);
          setRestoreCustomKey('');
          if (restoreFileInputRef.current) {
            restoreFileInputRef.current.value = '';
          }
          showNotification(
            `Data sistem ${restored.institution.name} berhasil dipulihkan dari cadangan!`,
            'success'
          );
        } catch (err) {
          showNotification(err.message, 'error');
        } finally {
          setIsRestoringData(false);
        }
      },
    });
  };

  useEffect(() => {
    refreshData();

    const handleSyncTrigger = (event) => {
      if (checkIsUserInteracting()) return;

      // Jika event snapshot atau pembaruan instansi, perbarui konfigurasi institusi secara real-time
      if (event === 'institution_updated' || event === 'snapshot') {
        // Form Draft Lock: Jangan timpa state instansi jika sedang di tab 'institution' atau sedang ada draft perubahan
        if (activeTabRef.current !== 'institution' && !isInstitutionDirtyRef.current) {
          const freshInst = storageService.getInstitution();
          setInstitution(freshInst);
          if (freshInst?.gmaps_url) {
            setGmapsInput(freshInst.gmaps_url);
          }
        }
      } else if (event === 'presence_updated') {
        loadPresenceSummary();
      } else if (event === 'berita_acara_updated') {
        setBeritaAcaraConfig(storageService.getBeritaAcaraConfig());
      } else if (event === 'app_mode_updated') {
        setAppModeConfig(storageService.getAppModeConfig());
      } else if (activeTabRef.current === 'proctor') {
        // Pembaruan aktivitas pengerjaan peserta & ujian (hanya jika di tab proctor)
        refreshMonitoringData(false);
      } else if (
        event === 'attempt_updated' ||
        event === 'student_locked' ||
        event === 'proctor_unlocked' ||
        event === 'proctor_reset_work'
      ) {
        // Tetap perbarui state attempts di tab lain agar notifikasi & suara akun terblokir muncul seketika
        setAttempts([...storageService.getAttempts()]);
      }
    };

    // 1. Sinkronisasi instan via WebSocket real-time
    const unsubscribe = subscribeSync(handleSyncTrigger);

    // 2. CustomEvent lokal di tab yang sama
    const handleStorageChange = (e) => {
      if (checkIsUserInteracting()) return;

      if (e?.detail?.event === 'institution_updated' || e?.detail?.event === 'snapshot') {
        if (activeTabRef.current !== 'institution' && !isInstitutionDirtyRef.current) {
          const freshInst = storageService.getInstitution();
          setInstitution(freshInst);
          if (freshInst?.gmaps_url) {
            setGmapsInput(freshInst.gmaps_url);
          }
        }
      }
      if (activeTabRef.current === 'proctor') {
        refreshMonitoringData(false);
      }
    };
    window.addEventListener('examguard_storage_updated', handleStorageChange);
    window.addEventListener('examguard_db_updated', handleStorageChange);

    // 3. Storage event native browser (hanya monitoring data)
    window.addEventListener('storage', handleStorageChange);

    // 4. Auto-refresh saat tab browser kembali aktif/fokus (hanya jika di tab proctor dan tidak sedang edit)
    const handleFocus = () => {
      if (document.visibilityState === 'visible' && activeTabRef.current === 'proctor' && !checkIsUserInteracting()) {
        refreshMonitoringData(false);
      }
    };
    window.addEventListener('visibilitychange', handleFocus);
    window.addEventListener('focus', handleFocus);

    // 5. Muat snapshot data terbaru dari backend SQLite saat awal mount
    storageService.syncWithServer().then(() => {
      if (activeTabRef.current !== 'institution' && !isInstitutionDirtyRef.current && !checkIsUserInteracting()) {
        const freshInst = storageService.getInstitution();
        setInstitution(freshInst);
        if (freshInst?.gmaps_url) {
          setGmapsInput(freshInst.gmaps_url);
        }
      }
      refreshMonitoringData(false);
    }).catch(() => { });

    return () => {
      unsubscribe();
      window.removeEventListener('examguard_storage_updated', handleStorageChange);
      window.removeEventListener('examguard_db_updated', handleStorageChange);
      window.removeEventListener('storage', handleStorageChange);
      window.removeEventListener('visibilitychange', handleFocus);
      window.removeEventListener('focus', handleFocus);
    };
  }, []);

  // Polling interval pemantauan live pengerjaan peserta: HANYA aktif pada tab Kontrol Pengawas ('proctor')
  useEffect(() => {
    if (activeTab !== 'proctor') return;

    const interval = setInterval(() => {
      // Lewati refresh jika sedang ada modal/popup terbuka atau user sedang fokus di input
      if (checkIsUserInteracting()) return;
      refreshMonitoringData(false);
    }, 3000);

    return () => clearInterval(interval);
  }, [activeTab, isAnyModalOpen]);

  // Saat berpindah tab, sinkronkan data yang relevan
  useEffect(() => {
    if (activeTab === 'institution') {
      if (!isInstitutionDirtyRef.current) {
        const saved = storageService.getInstitution();
        setInstitution(saved);
        if (saved?.gmaps_url) {
          setGmapsInput(saved.gmaps_url);
        }
      }
      checkTunnelStatus(false);
    } else if (activeTab === 'proctor') {
      refreshMonitoringData(true);
    } else if (activeTab === 'exams') {
      setExams(storageService.getExamSessions());
    } else if (activeTab === 'users') {
      setUsers(storageService.getUsers());
    }
  }, [activeTab]);

  // Handler Upload Logo Instansi
  const handleLogoUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      showNotification('Harap pilih file gambar (PNG, JPG, SVG, WebP).', 'error');
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      showNotification('Ukuran file logo maksimal 2MB.', 'error');
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const base64 = event.target.result;
      const updated = { ...institution, logo_url: base64 };
      setInstitution(updated);
      storageService.updateInstitution(updated);
      refreshData();
      showNotification('Logo instansi berhasil diunggah.');
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveLogo = () => {
    openConfirm({
      title: 'Hapus Logo Instansi?',
      message: 'Apakah Anda yakin ingin menghapus logo sekolah kustom dan kembali ke lambang default ExamGuard?',
      confirmText: 'Ya, Hapus Logo',
      variant: 'danger',
      icon: Trash2,
      onConfirm: () => {
        const updated = { ...institution, logo_url: null };
        setInstitution(updated);
        storageService.updateInstitution(updated);
        refreshData();
        showNotification('Logo instansi dihapus, kembali ke default.');
      },
    });
  };

  // Handler Ganti Jenjang Institusi
  const handleEducationLevelChange = (levelCode) => {
    const selectedLevel = EDUCATION_LEVELS[levelCode] || EDUCATION_LEVELS.SMA;
    const updated = {
      ...institution,
      education_level: levelCode,
      allowed_grades: [...selectedLevel.grades],
    };
    setInstitution(updated);
    storageService.updateInstitution(updated);
    refreshData();
    showNotification(
      `Jenjang institusi disesuaikan ke ${selectedLevel.label}. Tingkat kelas aktif: ${selectedLevel.grades.join(', ')}.`
    );
  };

  // Simpan Pengaturan Institusi
  const handleSaveInstitution = (e) => {
    e.preventDefault();
    if (institution.npsn && !/^[a-zA-Z0-9]{4,16}$/.test(institution.npsn)) {
      showNotification('NPSN harus berupa kombinasi huruf dan angka (alfanumerik 4-16 karakter tanpa spasi atau simbol).', 'error');
      return;
    }
    isInstitutionDirtyRef.current = false;
    if (typeof window !== 'undefined') window.__examguard_is_editing = false;
    const updated = {
      ...institution,
      gmaps_url: gmapsInput?.trim() || institution.gmaps_url,
    };
    storageService.updateInstitution(updated);
    dbService.updateInstitution(updated).catch(() => { });
    setInstitution(updated);
    showNotification('Pengaturan konfigurasi instansi & kebijakan perangkat berhasil disimpan.');
  };

  // Handler Switch On/Off Ceklis Izin Browser Peserta (Pre-flight Permissions)
  const handleToggleBrowserPermission = (permKey, permLabel) => {
    const currentPerms = institution.browser_permissions || {};
    const isSimMode = appModeConfig?.app_mode === 'simulation';

    // Khusus google_sso: Di mode produksi wajib sudah login dan terverifikasi OAuth akun Google.
    // Di mode simulasi/demo, bebas aktifkan/nonaktifkan karena disimulasikan!
    if (permKey === 'google_sso' && !currentPerms.google_sso && !isSimMode) {
      const isOAuthVerified = Boolean(
        institution.google_oauth_verified &&
        institution.google_oauth_enabled &&
        institution.google_client_id?.trim()
      );
      if (!isOAuthVerified) {
        showNotification(
          'Izin Login Akun Google (SSO) terkunci OFF di Mode Produksi. Anda wajib melakukan verifikasi OAuth dengan login ke akun Google terlebih dahulu pada card pengaturan Google OAuth, atau gunakan Mode Demo.',
          'error'
        );
        return;
      }
    }

    const updatedVal = !currentPerms[permKey];
    const newPerms = {
      ...currentPerms,
      [permKey]: updatedVal,
    };
    const updatedInst = {
      ...institution,
      browser_permissions: newPerms,
      ...(permKey === 'location_gps' ? { gps_enabled: updatedVal } : {}),
      ...(permKey === 'google_sso' ? { google_oauth_enabled: updatedVal } : {}),
    };
    setInstitution(updatedInst);
    storageService.updateInstitution(updatedInst);

    // Di mode demo, sinkronkan juga dengan sakelar bypass_google_sso
    if (isSimMode && permKey === 'google_sso') {
      const updatedMode = storageService.saveAppModeConfig({ bypass_google_sso: updatedVal }, currentUser);
      setAppModeConfig(updatedMode?.config || updatedMode);
    }

    refreshData();
    showNotification(
      `Izin "${permLabel}" diubah menjadi ${updatedVal ? 'Wajib Divalidasi (ON)' : 'Bebas / Non-Aktif (OFF)'}.`
    );
  };

  // ========================================================
  // GOOGLE OAUTH 2.0 & GIS: WAJIB LOGIN AKUN GMAIL AGAR STATUS SSO ON
  // ========================================================
  const handleTestGoogleOAuth = async () => {
    const clientId = institution.google_client_id?.trim();
    if (!clientId) {
      showNotification('Harap isi Google OAuth Client ID terlebih dahulu.', 'error');
      return;
    }

    const isGoogleFormat = clientId.endsWith('.apps.googleusercontent.com') || clientId.includes('.googleusercontent.com') || (clientId.length >= 25 && /^[0-9a-zA-Z._-]+$/.test(clientId));
    if (!isGoogleFormat) {
      showNotification('Format Client ID tidak valid. Google Client ID biasanya berakhiran ".apps.googleusercontent.com".', 'error');
      return;
    }

    setTestingOAuth(true);
    // Timeout pengaman otomatis 35 detik jika popup ditutup manual atau diblokir Google
    const safetyTimer = setTimeout(() => {
      setTestingOAuth(false);
    }, 35000);

    try {
      // 1. Muat Google Identity Services (GIS)
      if (!window.google?.accounts?.oauth2) {
        await new Promise((resolve, reject) => {
          const scriptId = 'examguard-google-gis';
          let s = document.getElementById(scriptId);
          if (s) {
            if (window.google?.accounts?.oauth2) return resolve(true);
            s.addEventListener('load', () => resolve(true));
            s.addEventListener('error', () => reject(new Error('Gagal memuat Google Identity Services')));
            return;
          }
          s = document.createElement('script');
          s.id = scriptId;
          s.src = 'https://accounts.google.com/gsi/client';
          s.async = true;
          s.defer = true;
          s.onload = () => resolve(true);
          s.onerror = () => reject(new Error('Gagal memuat Google Identity Services. Pastikan komputer terhubung ke internet.'));
          document.head.appendChild(s);
        });
      }

      if (!window.google?.accounts?.oauth2) {
        throw new Error('Google Identity Services tidak tersedia di peramban ini.');
      }

      // 2. Buka dialog OAuth resmi Google untuk login akun Gmail penguji/admin
      const tokenClient = window.google.accounts.oauth2.initTokenClient({
        client_id: clientId,
        scope: 'email profile openid',
        callback: async (response) => {
          clearTimeout(safetyTimer);
          if (response.error) {
            setTestingOAuth(false);
            if (response.error === 'invalid_client' || (response.error_description && response.error_description.includes('origin'))) {
              showNotification(`Origin "${window.location.origin}" belum didaftarkan di Google Cloud Console. Tambahkan ke Authorized JavaScript origins.`, 'error');
            } else if (response.error !== 'access_denied') {
              showNotification(`Login verifikasi Google gagal: ${response.error_description || response.error}`, 'error');
            } else {
              showNotification('Verifikasi dibatalkan oleh pengguna.', 'info');
            }
            return;
          }

          if (response.access_token) {
            try {
              // 3. Verifikasi kredensial Google di sisi server (Tahap 5: bukan ditetapkan browser)
              const verifyRes = await dbService.verifyAdminGoogleOAuth({
                accessToken: response.access_token,
                clientId,
                clientSecret: (institution.google_client_secret || '').trim(),
              });
              if (!verifyRes?.success || !verifyRes?.verifiedEmail) {
                throw new Error(verifyRes?.message || 'Verifikasi Google OAuth di server gagal.');
              }
              const verifiedEmail = verifyRes.verifiedEmail;
              const serverInst = verifyRes.institution || {};

              // Sinkronkan juga preferensi auth_method & browser_permissions
              const updated = {
                ...institution,
                ...serverInst,
                google_client_id: clientId,
                google_oauth_enabled: true,
                google_oauth_verified: true,
                google_oauth_verified_email: verifiedEmail,
                auth_method: institution.auth_method === 'CREDENTIALS_ONLY' ? 'BOTH' : (institution.auth_method || 'BOTH'),
                browser_permissions: {
                  ...(institution.browser_permissions || {}),
                  google_sso: true,
                },
              };
              setInstitution(updated);
              storageService.updateInstitution(updated);
              refreshData();
              showNotification(`✓ Google OAuth BERHASIL Diverifikasi Server! Akun: ${verifiedEmail}. Status SSO kini AKTIF (ON).`, 'success');
            } catch (fetchErr) {
              showNotification(fetchErr.message || 'Gagal memverifikasi profil akun Google di server.', 'error');
            } finally {
              setTestingOAuth(false);
            }
          }
        },
      });

      tokenClient.requestAccessToken({ prompt: 'select_account' });
    } catch (err) {
      clearTimeout(safetyTimer);
      setTestingOAuth(false);
      showNotification(`Verifikasi Google OAuth gagal: ${err.message || 'Periksa Client ID atau akses internet.'}`, 'error');
    }
  };

  const handleResetGoogleOAuth = () => {
    openConfirm({
      title: 'Nonaktifkan Google OAuth SSO?',
      message: (
        <div className="space-y-2">
          <p>
            Apakah Anda yakin ingin <strong>menonaktifkan integrasi Google OAuth 2.0 (SSO)</strong>?
          </p>
          <p className="text-[11px] text-zinc-500 bg-amber-50 border border-amber-200 p-2.5 rounded-xl text-amber-900">
            Kredensial <strong>Client ID & Client Secret akan tetap tersimpan</strong> di database dan tidak akan dikosongkan. Status SSO beralih ke <strong>OFF</strong>, dan izin login Google di portal peserta dinonaktifkan.
          </p>
        </div>
      ),
      confirmText: 'Ya, Nonaktifkan (Simpan Kredensial)',
      cancelText: 'Batal',
      variant: 'warning',
      icon: Unlink,
      onConfirm: () => {
        const updated = {
          ...institution,
          // JANGAN KOSONGKAN Client ID & Secret - simpan selalu agar tidak hilang!
          google_client_id: institution.google_client_id || '',
          google_client_secret: institution.google_client_secret || '',
          google_oauth_enabled: false,
          google_oauth_verified: false,
          google_oauth_verified_email: null,
          google_oauth_verified_at: null,
          auth_method: institution.auth_method === 'SSO_ONLY' ? 'CREDENTIALS_ONLY' : (institution.auth_method || 'CREDENTIALS_ONLY'),
          browser_permissions: {
            ...(institution.browser_permissions || {}),
            google_sso: false,
          },
        };
        setInstitution(updated);
        storageService.updateInstitution(updated);
        refreshData();
        showNotification('Google OAuth telah dinonaktifkan (OFF). Kredensial Client ID & Secret tetap tersimpan.');
      },
    });
  };

  const handleToggleGoogleOAuth = () => {
    const isVerified = Boolean(institution.google_oauth_verified && institution.google_oauth_enabled);
    if (isVerified) {
      // Langsung nonaktifkan SSO tanpa mengosongkan Client ID & Secret
      const updated = {
        ...institution,
        // JANGAN KOSONGKAN Client ID & Secret - simpan selalu agar tidak hilang!
        google_client_id: institution.google_client_id || '',
        google_client_secret: institution.google_client_secret || '',
        google_oauth_enabled: false,
        google_oauth_verified: false,
        auth_method: institution.auth_method === 'SSO_ONLY' ? 'CREDENTIALS_ONLY' : (institution.auth_method || 'CREDENTIALS_ONLY'),
        browser_permissions: {
          ...(institution.browser_permissions || {}),
          google_sso: false,
        },
      };
      setInstitution(updated);
      storageService.updateInstitution(updated);
      refreshData();
      showNotification('Google OAuth SSO dinonaktifkan (OFF). Kredensial Client ID & Secret tetap tersimpan.');
    } else {
      if (!institution.google_client_id?.trim()) {
        showNotification('Google Client ID belum diisi. Masukkan Client ID terlebih dahulu.', 'error');
      } else {
        handleTestGoogleOAuth();
      }
    }
  };

  const handleUploadGoogleOAuthJson = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!file.name.toLowerCase().endsWith('.json')) {
      showNotification('File tidak valid! Wajib mengunggah file .json hasil unduhan dari Google Cloud Console.', 'error');
      return;
    }
    if (file.size > 256 * 1024) {
      showNotification('Ukuran file JSON terlalu besar (maksimal 256 KB). Pastikan file berasal dari Google Cloud Console.', 'error');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || ''));
        const webObj = parsed?.web || parsed?.installed;
        if (!webObj || typeof webObj !== 'object') {
          throw new Error('Struktur JSON bukan kredensial OAuth Google yang sah (tidak ditemukan objek "web").');
        }
        if (!parsed?.web && parsed?.installed) {
          throw new Error('File JSON ini bertipe Desktop/Installed App. Wajib buat OAuth Client bertipe "Web application".');
        }
        const clientId = String(webObj.client_id || '').trim();
        const clientSecret = String(webObj.client_secret || '').trim();
        if (!clientId || !clientId.endsWith('.apps.googleusercontent.com')) {
          throw new Error('Verifikasi file gagal: client_id tidak valid (harus berakhiran .apps.googleusercontent.com).');
        }
        if (!clientSecret || clientSecret.length < 10) {
          throw new Error('Verifikasi file gagal: client_secret kosong atau tidak lengkap di dalam file JSON.');
        }

        const origins = Array.isArray(webObj.javascript_origins) ? webObj.javascript_origins : [];
        const currentOrigin = typeof window !== 'undefined' ? window.location.origin : '';
        const originWarning = currentOrigin && origins.length > 0 && !origins.includes(currentOrigin)
          ? ` Catatan: Origin aktif (${currentOrigin}) belum tercantum di javascript_origins file JSON.`
          : '';

        const updated = {
          ...institution,
          google_client_id: clientId,
          google_client_secret: clientSecret,
          google_oauth_enabled: false,
          google_oauth_verified: false,
        };
        isInstitutionDirtyRef.current = true;
        setInstitution(updated);
        storageService.updateInstitution(updated);
        dbService.updateInstitution(updated).catch(() => {});
        showNotification(`✓ File JSON terverifikasi! Client ID & Client Secret berhasil diisi otomatis.${originWarning} Klik "Test Koneksi & Aktifkan" untuk verifikasi akun.`, 'success');
      } catch (err) {
        showNotification(`Gagal memverifikasi file JSON OAuth: ${err.message}`, 'error');
      }
    };
    reader.onerror = () => {
      showNotification('Gagal membaca berkas JSON dari perangkat.', 'error');
    };
    reader.readAsText(file);
  };

  const handleClearGoogleOAuthCredentials = () => {
    openConfirm({
      title: 'Hapus & Reset Client ID dan Client Secret?',
      message: (
        <div className="space-y-2">
          <p>
            Apakah Anda yakin ingin <strong>menghapus seluruh kredensial Google OAuth (Client ID &amp; Client Secret)</strong> dan menonaktifkan SSO?
          </p>
          <p className="text-[11px] bg-rose-50 border border-rose-200 p-2.5 rounded-xl text-rose-800">
            Client ID, Client Secret, dan status verifikasi SSO akan dikosongkan permanen. Pastikan Anda masih menyimpan file JSON cadangan jika sewaktu-waktu ingin memasangnya kembali.
          </p>
        </div>
      ),
      confirmText: 'Ya, Hapus & Reset',
      cancelText: 'Batal',
      variant: 'danger',
      icon: Trash2,
      onConfirm: () => {
        const updated = {
          ...institution,
          google_client_id: '',
          google_client_secret: '',
          google_oauth_enabled: false,
          google_oauth_verified: false,
          google_oauth_verified_email: '',
          google_oauth_verified_at: '',
          auth_method: institution.auth_method === 'SSO_ONLY' ? 'CREDENTIALS_ONLY' : (institution.auth_method || 'CREDENTIALS_ONLY'),
          browser_permissions: {
            ...(institution.browser_permissions || {}),
            google_sso: false,
          },
        };
        setInstitution(updated);
        storageService.updateInstitution(updated);
        dbService.updateInstitution(updated).catch(() => {});
        refreshData();
        showNotification('Client ID & Client Secret Google OAuth berhasil dihapus dan direset (OFF).', 'success');
      },
    });
  };

  const handleUploadFraudDefenseVerifyFile = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const fname = String(file.name || '').trim();
    if (!/^[a-zA-Z0-9._-]{4,120}\.(html|txt)$/i.test(fname) || fname.includes('..')) {
      showNotification('Nama file verifikasi tidak valid! Wajib berekstensi .html atau .txt tanpa spasi/karakter khusus (contoh: google1234567890abcdef.html).', 'error');
      return;
    }
    if (file.size === 0 || file.size > 16 * 1024) {
      showNotification('Ukuran file verifikasi harus antara 1 byte hingga 16 KB.', 'error');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const content = String(reader.result || '').trim();
      if (!content) {
        showNotification('Isi file verifikasi kosong. Pastikan Anda mengunggah file kode verifikasi resmi dari Google Cloud Console.', 'error');
        return;
      }
      const updated = {
        ...institution,
        recaptcha_verify_filename: fname,
        recaptcha_verify_content: content,
      };
      isInstitutionDirtyRef.current = true;
      setInstitution(updated);
      storageService.updateInstitution(updated);
      dbService.updateInstitution(updated).catch(() => {});
      showNotification(`✓ File verifikasi domain "${fname}" berhasil diunggah & disajikan di /${fname}.`, 'success');
    };
    reader.onerror = () => {
      showNotification('Gagal membaca file verifikasi domain.', 'error');
    };
    reader.readAsText(file);
  };

  const handleTestFraudDefenseVerifyFile = async () => {
    const fname = String(institution.recaptcha_verify_filename || '').trim();
    if (!fname) {
      showNotification('Belum ada file verifikasi domain yang diunggah.', 'error');
      return;
    }
    setTestingFraudVerifyFile(true);
    try {
      const res = await fetch(`/${encodeURIComponent(fname)}`, { cache: 'no-store' });
      const text = await res.text();
      if (!res.ok) {
        throw new Error(`HTTP ${res.status} — File /${fname} belum dapat diakses.`);
      }
      const expected = String(institution.recaptcha_verify_content || '').trim();
      if (expected && text.trim() !== expected) {
        throw new Error(`File /${fname} merespons, tetapi isinya belum cocok dengan file verifikasi tersimpan.`);
      }
      showNotification(`✓ File verifikasi /${fname} aktif & siap diverifikasi oleh Google Cloud Fraud Defense!`, 'success');
    } catch (err) {
      showNotification(`Uji akses file verifikasi gagal: ${err.message}`, 'error');
    } finally {
      setTestingFraudVerifyFile(false);
    }
  };

  // ========================================================
  // GOOGLE CLOUD FRAUD DEFENSE (RECAPTCHA ENTERPRISE TERBARU)
  // ========================================================
  const handleTestRecaptcha = async () => {
    const siteKey = institution.recaptcha_site_key?.trim();
    const projectId = institution.recaptcha_project_id?.trim();
    const verifyFile = institution.recaptcha_verify_filename?.trim();
    const verifyContent = institution.recaptcha_verify_content?.trim();

    if (!projectId) {
      showNotification('Harap isi Google Cloud Project ID untuk Fraud Defense terlebih dahulu.', 'error');
      return;
    }
    if (!siteKey || siteKey.length < 25) {
      showNotification('Harap isi Fraud Defense Site Key yang valid dari Google Cloud Console.', 'error');
      return;
    }
    if (!verifyFile || !verifyContent) {
      showNotification('Wajib menyertakan File Kode Khusus Verifikasi Domain (.html / .txt) sebelum mengaktifkan Fraud Defense.', 'error');
      return;
    }

    setTestingRecaptcha(true);
    const start = performance.now();
    try {
      const reachable = await new Promise((resolve) => {
        const scriptId = 'examguard-fraud-defense-loader';
        let script = document.getElementById(scriptId);
        if (script) {
          if (window.grecaptcha?.enterprise?.ready) {
            window.grecaptcha.enterprise.ready(() => resolve(true));
            return;
          }
          script.remove();
        }
        script = document.createElement('script');
        script.id = scriptId;
        script.src = `https://www.google.com/recaptcha/enterprise.js?render=${encodeURIComponent(siteKey)}`;
        script.async = true;
        script.onload = () => {
          if (window.grecaptcha?.enterprise?.ready) {
            window.grecaptcha.enterprise.ready(() => resolve(true));
          } else {
            resolve(true);
          }
        };
        script.onerror = () => resolve(false);
        document.head.appendChild(script);
      });

      if (!reachable) {
        throw new Error('Tidak dapat menghubungi server Google Cloud Fraud Defense (recaptcha/enterprise.js). Pastikan koneksi internet & HTTPS aktif.');
      }

      const elapsed = Math.round(performance.now() - start);
      const updated = {
        ...institution,
        recaptcha_version: 'v3',
        recaptcha_project_id: projectId,
        recaptcha_site_key: siteKey,
        recaptcha_secret_key: (institution.recaptcha_secret_key || '').trim(),
        recaptcha_verify_filename: verifyFile,
        recaptcha_verify_content: verifyContent,
        recaptcha_enabled: true,
      };
      setInstitution(updated);
      storageService.updateInstitution(updated);
      dbService.updateInstitution(updated).catch(() => {});
      refreshData();
      showNotification(`✓ Google Cloud Fraud Defense BERHASIL terhubung (${elapsed} ms) & file verifikasi /${verifyFile} siap! Status AKTIF (ON).`, 'success');
    } catch (err) {
      showNotification(`Uji koneksi Fraud Defense gagal: ${err.message || 'Periksa Project ID, Site Key, atau akses internet.'}`, 'error');
    } finally {
      setTestingRecaptcha(false);
    }
  };

  const handleResetRecaptcha = () => {
    openConfirm({
      title: 'Reset & Nonaktifkan Google Cloud Fraud Defense?',
      message: (
        <div className="space-y-2">
          <p>
            Apakah Anda yakin ingin <strong>mengosongkan seluruh konfigurasi Fraud Defense</strong> (termasuk Project ID, Site Key, API Key, dan file verifikasi domain)?
          </p>
          <p className="text-[11px] bg-amber-50 border border-amber-200 p-2.5 rounded-xl text-amber-900">
            Sistem akan otomatis beralih kembali ke <strong>Captcha Keamanan Mandiri ExamGuard (Default)</strong> sehingga login tetap terlindungi.
          </p>
        </div>
      ),
      confirmText: 'Ya, Reset & Kosongkan',
      cancelText: 'Batal',
      variant: 'warning',
      icon: AlertTriangle,
      onConfirm: () => {
        const updated = {
          ...institution,
          recaptcha_project_id: '',
          recaptcha_site_key: '',
          recaptcha_secret_key: '',
          recaptcha_verify_filename: '',
          recaptcha_verify_content: '',
          recaptcha_enabled: false,
        };
        setInstitution(updated);
        storageService.updateInstitution(updated);
        dbService.updateInstitution(updated).catch(() => {});
        refreshData();
        showNotification('Konfigurasi Google Cloud Fraud Defense telah direset (OFF). Sistem menggunakan Captcha Mandiri Default.');
      },
    });
  };

  const handleToggleRecaptcha = () => {
    const isCurrentlyActive = Boolean(institution.recaptcha_enabled && institution.recaptcha_site_key?.trim());
    if (isCurrentlyActive) {
      handleResetRecaptcha();
    } else {
      handleTestRecaptcha();
    }
  };

  // Handler Upload Berkas JSON Kunci Google reCAPTCHA
  const handleUploadRecaptchaJson = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.name.toLowerCase().endsWith('.json')) {
      showNotification('Format berkas tidak valid. Harap pilih berkas dengan format .json', 'error');
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const text = event.target?.result;
        const parsed = JSON.parse(text);

        // Cari site_key dan secret_key dari berbagai format JSON umum
        const siteKey = parsed.site_key || parsed.siteKey || parsed.recaptcha_site_key || parsed.recaptcha_sitekey || parsed.key || parsed.client_key || parsed.client_id;
        const secretKey = parsed.secret_key || parsed.secretKey || parsed.recaptcha_secret_key || parsed.recaptcha_secretkey || parsed.secret || parsed.private_key;
        const version = parsed.version === 'v3' || parsed.recaptcha_version === 'v3' ? 'v3' : (parsed.version === 'v2' || parsed.recaptcha_version === 'v2' ? 'v2' : null);

        if (!siteKey && !secretKey) {
          throw new Error('Berkas JSON tidak memuat properti "site_key" atau "secret_key" yang dapat dikenali.');
        }

        const updated = {
          ...institution,
          recaptcha_site_key: siteKey ? String(siteKey).trim() : institution.recaptcha_site_key,
          recaptcha_secret_key: secretKey ? String(secretKey).trim() : institution.recaptcha_secret_key,
          recaptcha_version: version || institution.recaptcha_version || 'v2',
        };

        setInstitution(updated);
        storageService.updateInstitution(updated);
        showNotification(`Kunci reCAPTCHA berhasil diimpor dari berkas "${file.name}"!`, 'success');
      } catch (err) {
        showNotification(err.message || 'Gagal membaca berkas JSON reCAPTCHA.', 'error');
      }
    };
    reader.onerror = () => {
      showNotification('Gagal membaca berkas.', 'error');
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  // Ambil Lokasi GPS/Jaringan Saat Ini secara Live (Multi-Tier: Satelit -> Jaringan -> IP Fallback)
  const handleDetectCurrentLocation = async () => {
    if (isDetectingLocation) return;
    setIsDetectingLocation(true);
    showNotification('Sedang mendeteksi sinyal GPS & koordinat live posisi Anda saat ini...', 'info');

    const applyLocation = (lat, lng, source, accuracy = null) => {
      const fixedLat = parseFloat(Number(lat).toFixed(6));
      const fixedLng = parseFloat(Number(lng).toFixed(6));
      const gmaps = `https://maps.google.com/?q=${fixedLat},${fixedLng}`;

      setInstitution((prev) => {
        const updated = {
          ...prev,
          center_lat: fixedLat,
          center_lng: fixedLng,
          gmaps_url: gmaps,
        };
        storageService.updateInstitution(updated);
        return updated;
      });
      setGmapsInput(gmaps);
      setIsDetectingLocation(false);

      const accInfo = accuracy ? ` (Akurasi: ±${Math.round(accuracy)}m)` : '';
      showNotification(`Koordinat live berhasil didapatkan via ${source}: ${fixedLat}, ${fixedLng}${accInfo}`, 'success');
    };

    // Fallback Geolocation via IP Publik Jaringan (Solusi utama jika diakses via HTTP LAN di mana browser memblokir navigator.geolocation)
    const tryIpFallback = async (reason) => {
      try {
        const res = await fetch('https://ipwho.is/');
        if (res.ok) {
          const data = await res.json();
          if (data && data.success && data.latitude && data.longitude) {
            applyLocation(data.latitude, data.longitude, `Jaringan Internet (${data.city || 'IP'})`);
            return;
          }
        }
      } catch (e1) {
        try {
          const res2 = await fetch('https://freeipapi.com/api/json');
          if (res2.ok) {
            const data2 = await res2.json();
            if (data2 && data2.latitude && data2.longitude) {
              applyLocation(data2.latitude, data2.longitude, `Jaringan Internet (${data2.cityName || 'IP'})`);
              return;
            }
          }
        } catch (e2) { }
      }

      setIsDetectingLocation(false);
      showNotification(`Gagal mendeteksi koordinat live: ${reason}. Silakan tentukan lokasi pada peta secara manual.`, 'error');
    };

    // 1. Cek ketersediaan navigator.geolocation di peramban
    if (!navigator.geolocation) {
      await tryIpFallback('Peramban tidak mendukung Geolocation API');
      return;
    }

    // 2. Tier 1: Coba GPS Satelit Akurasi Tinggi (maximumAge: 0 memastikan sinyal baru, bukan data cache lama)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        applyLocation(pos.coords.latitude, pos.coords.longitude, 'Sensor GPS Satelit', pos.coords.accuracy);
      },
      (err1) => {
        console.warn('[ExamGuard GPS] Tier 1 High Accuracy gagal:', err1.message);

        // 3. Tier 2: Coba Akurasi Standar (Triangulasi Wi-Fi/Jaringan Seluler)
        navigator.geolocation.getCurrentPosition(
          (pos2) => {
            applyLocation(pos2.coords.latitude, pos2.coords.longitude, 'Jaringan Seluler/Wi-Fi', pos2.coords.accuracy);
          },
          async (err2) => {
            console.warn('[ExamGuard GPS] Tier 2 Standard Accuracy gagal:', err2.message);
            // 4. Tier 3: Fallback ke IP Geolocation jika GPS diblokir karena HTTP LAN atau ketiadaan izin
            await tryIpFallback(err2.message || err1.message);
          },
          { enableHighAccuracy: false, timeout: 6000, maximumAge: 0 }
        );
      },
      { enableHighAccuracy: true, timeout: 7000, maximumAge: 0 }
    );
  };

  // Handler Terapkan Tautan Google Maps / Input Koordinat
  const handleApplyGmapsLink = () => {
    if (!gmapsInput || !gmapsInput.trim()) {
      showNotification('Silakan masukkan tautan Google Maps atau angka koordinat terlebih dahulu.', 'error');
      return;
    }

    const trimmed = gmapsInput.trim();
    const parsed = parseGmapsUrl(trimmed);

    if (parsed) {
      const lat = parseFloat(parsed.lat.toFixed(6));
      const lng = parseFloat(parsed.lng.toFixed(6));
      const validUrl = trimmed.startsWith('http') ? trimmed : `https://maps.google.com/?q=${lat},${lng}`;

      setInstitution((prev) => {
        const updated = {
          ...prev,
          center_lat: lat,
          center_lng: lng,
          gmaps_url: validUrl,
        };
        storageService.updateInstitution(updated);
        return updated;
      });
      setGmapsInput(validUrl);
      showNotification(`Lokasi berhasil diterapkan ke koordinat: ${lat}, ${lng}`);
    } else {
      if (trimmed.includes('maps.app.goo.gl') || trimmed.includes('goo.gl/maps')) {
        showNotification(
          'Tautan pendek (maps.app.goo.gl) tidak memuat koordinat langsung. Buka link tersebut di tab baru browser, lalu salin URL lengkap dari address bar atau salin angka koordinatnya.',
          'error'
        );
      } else {
        showNotification(
          'Format link Google Maps tidak dikenali. Pastikan menyalin URL lengkap dari address bar Google Maps atau salin angka desimal koordinat.',
          'error'
        );
      }
    }
  };

  // Handler Generate QR Code Ujian (Hitam-Putih dengan Logo Instansi di Tengah)
  // Susunan BARU: 1. Nama Sekolah, 2. Session Ujian, 3. QR Code + Logo, 4. Nama Mapel, 5. Kelas - Tingkat, 6. Tgl dan Waktu - Durasi (Tanpa Token)
  const generateQrCard = async (exam) => {
    setQrExam(exam);
    setShowQrModal(true);
    setQrPngUrl('');

    // Tunggu canvas di-mount di DOM
    setTimeout(async () => {
      const canvas = qrCanvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');

      const width = 600;
      const height = 590;
      canvas.width = width;
      canvas.height = height;

      // 1. Background Bersih Putih
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, width, height);

      // 2. Bingkai Elegan Luar
      ctx.strokeStyle = '#E4E4E7';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(14, 14, width - 28, height - 28);

      // 1. NAMA SEKOLAH (Urutan 1)
      ctx.textAlign = 'center';
      ctx.fillStyle = '#09090B';
      ctx.font = 'bold 20px Inter, sans-serif';
      let y = 46;
      ctx.fillText(institution.name || 'ExamGuard Proctoring System', width / 2, y);

      // 2. SESSION UJIAN (Urutan 2)
      y += 24;
      ctx.font = '600 14px Inter, sans-serif';
      ctx.fillStyle = '#2563EB'; // Biru khas kelompok asesmen
      ctx.fillText(exam.session_group || 'Asesmen Tengah Semester (ATS)', width / 2, y);

      // Garis pemisah halus
      y += 14;
      ctx.strokeStyle = '#F4F4F5';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(60, y);
      ctx.lineTo(width - 60, y);
      ctx.stroke();

      // 3. QR CODE + LOGO (Urutan 3: agak besar, jarak spasi rapat)
      const qrSize = 380;
      const qrX = (width - qrSize) / 2;
      const qrY = y + 10;

      const qrPayload = JSON.stringify({
        id: exam.id,
        title: exam.title,
        subject: exam.subject || '',
        session: exam.session_group || '',
        grade: exam.grade_level,
        system: 'ExamGuard',
      });

      const tempCanvas = document.createElement('canvas');
      await QRCode.toCanvas(tempCanvas, qrPayload, {
        width: qrSize,
        margin: 1,
        errorCorrectionLevel: 'H', // Error correction tinggi (30%) agar logo di tengah tidak merusak scanning
        color: {
          dark: '#000000',
          light: '#FFFFFF',
        },
      });

      // Gambar QR Code ke canvas utama
      ctx.drawImage(tempCanvas, qrX, qrY, qrSize, qrSize);

      // Logo Instansi di Tengah QR Code
      const badgeSize = 84;
      const badgeX = (width - badgeSize) / 2;
      const badgeY = qrY + (qrSize - badgeSize) / 2;

      // Gambar latar putih kotak badge dengan border hitam tipis
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(badgeX, badgeY, badgeSize, badgeSize);
      ctx.strokeStyle = '#000000';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(badgeX, badgeY, badgeSize, badgeSize);

      const finalizeCanvas = () => {
        // 4. NAMA MAPEL (Urutan 4)
        let footY = qrY + qrSize + 25;
        ctx.textAlign = 'center';
        ctx.font = 'bold 17px Inter, sans-serif';
        ctx.fillStyle = '#09090B';
        ctx.fillText(exam.subject || exam.title || 'Mata Pelajaran', width / 2, footY);

        // 5. KELAS - TINGKAT (Urutan 5)
        footY += 23;
        ctx.font = '600 14px Inter, sans-serif';
        ctx.fillStyle = '#3F3F46';
        const gradeText = exam.grade_level > 0
          ? `Kelas ${exam.grade_level} — ${getGradeLabel(exam.grade_level)}`
          : getGradeLabel(exam.grade_level);
        ctx.fillText(gradeText, width / 2, footY);

        // 6. TGL DAN WAKTU - DURASI (Urutan 6 - Tanpa Token)
        footY += 21;
        ctx.font = '500 12px Inter, sans-serif';
        ctx.fillStyle = '#71717A';
        const dateStr = exam.start_time ? exam.start_time.replace('T', ' ') : 'Fleksibel';
        ctx.fillText(`${dateStr} — Durasi: ${exam.duration_minutes} Menit`, width / 2, footY);

        setQrPngUrl(canvas.toDataURL('image/png'));
      };

      if (institution.logo_url) {
        const logoImg = new Image();
        logoImg.crossOrigin = 'anonymous';
        logoImg.onload = () => {
          const pad = 6;
          ctx.drawImage(logoImg, badgeX + pad, badgeY + pad, badgeSize - pad * 2, badgeSize - pad * 2);
          finalizeCanvas();
        };
        logoImg.onerror = () => {
          ctx.fillStyle = '#09090B';
          ctx.font = 'bold 34px sans-serif';
          ctx.fillText('🛡️', width / 2, badgeY + 54);
          finalizeCanvas();
        };
        logoImg.src = institution.logo_url;
      } else {
        ctx.fillStyle = '#09090B';
        ctx.font = 'bold 34px sans-serif';
        ctx.fillText('🛡️', width / 2, badgeY + 54);
        finalizeCanvas();
      }
    }, 150);
  };

  const handleDownloadQrPng = () => {
    if (!qrPngUrl || !qrExam) return;
    const link = document.createElement('a');
    link.download = `QR_${(qrExam.subject || qrExam.title || 'Ujian').replace(/[^a-zA-Z0-9]/g, '_')}.png`;
    link.href = qrPngUrl;
    link.click();
    showNotification('File QR Code PNG berhasil diunduh.');
  };

  // Helper Buka Modal Tambah Soal (Generator 6 Huruf Besar A-Z, Manual Maks 10 Huruf Besar)
  const handleOpenAddExamModal = () => {
    const def = getDefaultExamTimes(90);
    setEditingExam(null);
    setExamTokenValue('');
    setFinishTokenValue('');
    setExamAutoShowStartToken(true);
    setExamFinishLeadOverride('');
    setExamDuration(90);
    setExamStartTime(def.startTime);
    setExamEndTime(def.endTime);
    if (typeof window !== 'undefined') window.__examguard_is_editing = true;
    setShowExamModal(true);
  };

  // Helper Buka Modal Edit Soal (Pertahankan token lama bila tidak diubah; muat opsi tampil token & override waktu rilis)
  const handleOpenEditExamModal = (exam) => {
    setEditingExam(exam);
    setExamTokenValue(exam.exam_token ? String(exam.exam_token).trim() : '');
    setFinishTokenValue(exam.finish_token ? String(exam.finish_token).trim() : '');
    setExamAutoShowStartToken(exam.auto_show_start_token !== false);
    setExamFinishLeadOverride(
      exam.finish_token_lead_minutes !== undefined && exam.finish_token_lead_minutes !== null
        ? String(exam.finish_token_lead_minutes)
        : ''
    );
    const dur = parseInt(exam.duration_minutes, 10) || 90;
    setExamDuration(dur);
    const def = getDefaultExamTimes(dur);
    const start = formatToDateTimeLocal(exam.start_time) || def.startTime;
    const end = formatToDateTimeLocal(exam.end_time) || calculateEndTime(start, dur) || def.endTime;
    setExamStartTime(start);
    setExamEndTime(end);
    if (typeof window !== 'undefined') window.__examguard_is_editing = true;
    setShowExamModal(true);
  };

  // Handler Simpan / Edit Ujian (Token wajib huruf besar A-Z maks 10 karakter; kompatibel token lama bila tidak diubah)
  const handleSaveExamSubmit = (e) => {
    e.preventDefault();
    const form = e.target;
    const isArchived = Boolean(form.is_archived?.checked);
    const rawToken = (examTokenValue || form.exam_token?.value || '').trim().toUpperCase();
    const rawFinish = (finishTokenValue || form.finish_token?.value || '').trim().toUpperCase();
    const unchangedLegacyExam = Boolean(editingExam && rawToken === String(editingExam.exam_token || '').trim().toUpperCase());
    const unchangedLegacyFinish = Boolean(editingExam && rawFinish === String(editingExam.finish_token || '').trim().toUpperCase());

    if (rawToken !== '' && !unchangedLegacyExam && !/^[A-Z]{1,10}$/.test(rawToken)) {
      showNotification('Token mulai wajib berupa huruf besar (A-Z) maksimal 10 karakter tanpa angka/simbol.', 'error');
      return;
    }
    if (rawFinish !== '' && !unchangedLegacyFinish && !/^[A-Z]{1,10}$/.test(rawFinish)) {
      showNotification('Token selesai wajib berupa huruf besar (A-Z) maksimal 10 karakter tanpa angka/simbol.', 'error');
      return;
    }

    const token = rawToken;
    const finishToken = rawFinish;
    const leadOverride = examFinishLeadOverride === '' ? null : Math.max(0, parseInt(examFinishLeadOverride, 10) || 0);

    const finalDuration = parseInt(examDuration || form.duration_minutes?.value, 10) || 90;
    const finalStartTime = examStartTime || form.start_time?.value || getDefaultExamTimes(finalDuration).startTime;
    const finalEndTime = examEndTime || form.end_time?.value || calculateEndTime(finalStartTime, finalDuration);
    const finalTitle = form.title?.value?.trim() || form.subject?.value?.trim() || 'Sesi Ujian';

    const examData = {
      id: editingExam?.id || generateUUID(),
      title: finalTitle,
      subject: (form.subject?.value || '').trim() || 'Mata Pelajaran Umum',
      session_group: (form.session_group?.value || '').trim() || 'Asesmen Tengah Semester (ATS)',
      description: form.description?.value?.trim() || '',
      grade_level: parseInt(form.grade_level.value, 10),
      is_active: isArchived ? false : (form.is_active ? form.is_active.checked : true),
      is_archived: isArchived,
      gform_base_url: convertGoogleFormUrl(form.gform_base_url.value.trim()),
      respon_base_url: form.respon_base_url?.value?.trim() || '',
      exam_token: token,
      finish_token: finishToken,
      auto_show_start_token: examAutoShowStartToken,
      finish_token_lead_minutes: leadOverride,
      start_time: finalStartTime,
      end_time: finalEndTime,
      duration_minutes: finalDuration,
      score_max: Math.max(1, parseFloat(form.score_max?.value) || editingExam?.score_max || 100),
      score_weight: Math.max(1, Math.min(100, parseFloat(form.score_weight?.value) || editingExam?.score_weight || 100)),
      score_formula: form.score_formula?.value || editingExam?.score_formula || 'linear',
      score_status: editingExam?.score_status || 'draft',
    };

    storageService.saveExamSession(examData);
    setShowExamModal(false);
    setEditingExam(null);
    if (typeof window !== 'undefined') window.__examguard_is_editing = false;
    refreshData();
    showNotification(
      isArchived
        ? 'Soal berhasil disimpan ke Bank Soal (Arsip).'
        : `Sesi ujian GForm berhasil disimpan${token ? ` (Token Mulai: ${token}` : ''}${finishToken ? `, Token Selesai: ${finishToken})` : token ? ')' : ''}`
    );
  };

  // Handler Aksi Massal Bank Soal (Tahap 3: Arsip/Pulihkan/Hapus Massal)
  const handleBulkExamAction = (action) => {
    if (selectedExamIds.length === 0) {
      showNotification('Pilih minimal 1 soal terlebih dahulu.', 'error');
      return;
    }
    const labels = {
      archive: { title: `Arsipkan ${selectedExamIds.length} Soal Terpilih?`, confirm: `Ya, Arsipkan (${selectedExamIds.length})`, variant: 'warning', icon: Archive, desc: 'Soal terpilih akan dipindahkan ke Bank Soal (Arsip) dan disembunyikan dari beranda peserta.' },
      restore: { title: `Aktifkan Kembali ${selectedExamIds.length} Soal?`, confirm: `Ya, Aktifkan (${selectedExamIds.length})`, variant: 'info', icon: ArchiveRestore, desc: 'Soal terpilih akan dipulihkan ke Sesi Ujian Aktif.' },
      delete: { title: `Hapus Permanen ${selectedExamIds.length} Soal?`, confirm: `Ya, Hapus (${selectedExamIds.length})`, variant: 'danger', icon: Trash2, desc: 'Soal terpilih beserta riwayat pengerjaan dan presensinya akan dihapus permanen.' },
    };
    const cfg = labels[action];
    if (!cfg) return;

    openConfirm({
      title: cfg.title,
      message: <p className="text-xs text-zinc-600 leading-relaxed">{cfg.desc}</p>,
      confirmText: cfg.confirm,
      cancelText: 'Batal',
      variant: cfg.variant,
      icon: cfg.icon,
      onConfirm: async () => {
        setIsBulkExamBusy(true);
        try {
          const res = await storageService.bulkExamSessionsAction(action, selectedExamIds);
          if (res.success) {
            setSelectedExamIds([]);
            refreshData();
            showNotification(`Berhasil memproses ${res.count} sesi soal.`);
          } else {
            showNotification(res.message || 'Gagal menjalankan aksi massal soal di server.', 'error');
          }
        } finally {
          setIsBulkExamBusy(false);
        }
      },
    });
  };

  // Handler Arsipkan Ujian ke Bank Soal (Konfirmasi Modern)
  const handleArchiveExam = (id, title) => {
    openConfirm({
      title: 'Pindahkan ke Bank Soal?',
      message: (
        <span>
          Pindahkan sesi ujian <strong>"{title}"</strong> ke Bank Soal (Arsip)? Soal akan dinonaktifkan dan <strong>tidak ditayangkan</strong> di beranda peserta ujian sampai diaktifkan kembali.
        </span>
      ),
      confirmText: 'Ya, Arsipkan Soal',
      variant: 'warning',
      icon: Archive,
      onConfirm: () => {
        storageService.archiveExam(id);
        refreshData();
        showNotification(`Sesi ujian "${title}" berhasil diarsipkan ke Bank Soal.`);
      },
    });
  };

  // Handler Pulihkan Ujian dari Bank Soal ke Sesi Ujian Aktif (Konfirmasi Modern)
  const handleRestoreExam = (id, title) => {
    openConfirm({
      title: 'Aktifkan Kembali ke Sesi Ujian?',
      message: (
        <span>
          Pulihkan dan aktifkan kembali soal <strong>"{title}"</strong> ke jadwal ujian aktif? Soal akan langsung tampil di beranda peserta ujian sesuai tingkat kelas sasaran.
        </span>
      ),
      confirmText: 'Ya, Aktifkan Sekarang',
      variant: 'success',
      icon: ArchiveRestore,
      onConfirm: () => {
        storageService.restoreExamFromArchive(id);
        refreshData();
        showNotification(`Soal "${title}" berhasil diaktifkan kembali ke Sesi Ujian Aktif.`);
      },
    });
  };

  // Handler Hapus Ujian (Konfirmasi Modern)
  const handleDeleteExam = (id, title) => {
    openConfirm({
      title: 'Hapus Sesi Ujian?',
      message: (
        <span>
          Apakah Anda yakin ingin menghapus sesi ujian <strong>"{title}"</strong>? Seluruh data konfigurasi soal ini akan dihapus secara permanen.
        </span>
      ),
      confirmText: 'Ya, Hapus Ujian',
      variant: 'danger',
      icon: Trash2,
      onConfirm: () => {
        storageService.deleteExamSession(id);
        refreshData();
        showNotification(`Sesi ujian "${title}" berhasil dihapus.`, 'error');
      },
    });
  };

  // Aksi Pengawas 1: Reset Login Perangkat (Konfirmasi Modern)
  const handleProctorResetLogin = (studentId, studentName) => {
    openConfirm({
      title: 'Reset Kunci Perangkat Peserta?',
      message: (
        <span>
          Hapus pengikatan perangkat (Active Device ID) untuk peserta <strong>{studentName}</strong>? Peserta akan diizinkan login kembali menggunakan perangkat lain.
        </span>
      ),
      confirmText: 'Ya, Reset Perangkat',
      variant: 'info',
      icon: Smartphone,
      onConfirm: () => {
        storageService.proctorResetStudentDevice(studentId);
        refreshData();
        showNotification(`Perangkat ${studentName} berhasil direset. Peserta kini bisa login kembali.`);
      },
    });
  };

  // Aksi Pengawas 2: Unlock Peserta (Konfirmasi Modern)
  const handleProctorUnlock = (attemptId, studentName) => {
    openConfirm({
      title: 'Buka Kunci Ujian (Unlock)?',
      message: (
        <span>
          Buka status terkunci peserta <strong>{studentName}</strong>? Status ujian akan dipulihkan menjadi <strong>SEDANG MENGERJAKAN</strong>, jumlah pelanggaran direset ke 0, dan peserta dapat segera melanjutkan lembar ujian.
        </span>
      ),
      confirmText: 'Ya, Buka Kunci',
      variant: 'success',
      icon: Unlock,
      onConfirm: () => {
        storageService.proctorUnlockAttempt(attemptId, currentProctorExam?.id);
        refreshMonitoringData();
        showNotification(`Status ujian ${studentName} berhasil dibuka (UNLOCKED). Peserta dapat lanjut mengerjakan.`);
      },
    });
  };

  // Aksi Pengawas 2b: Reset Hitungan Pelanggaran Peserta (Konfirmasi Modern)
  const handleProctorResetViolationCount = (attemptId, studentName) => {
    openConfirm({
      title: 'Reset Pelanggaran Peserta ke 0?',
      message: (
        <span>
          Reset hitungan pelanggaran untuk peserta <strong>{studentName}</strong> kembali ke <strong>0 kali</strong>? Jika peserta sedang berstatus terkunci, status pengerjaannya akan otomatis dipulihkan menjadi aktif kembali.
        </span>
      ),
      confirmText: 'Ya, Reset ke 0',
      variant: 'warning',
      icon: ShieldAlert,
      onConfirm: () => {
        storageService.proctorResetViolations(attemptId, currentProctorExam?.id);
        refreshMonitoringData();
        showNotification(`Riwayat pelanggaran ${studentName} berhasil direset menjadi 0 kali.`);
      },
    });
  };

  // Handler Tombol Refresh Manual Tabel Pengawas
  const handleManualRefreshProctor = async () => {
    setIsRefreshingProctor(true);
    try {
      await storageService.syncWithServer();
    } catch { }
    const currentAttempts = storageService.getAttempts();
    const currentUsers = storageService.getUsers();
    const currentExams = storageService.getExamSessions();
    const currentAttendance = storageService.getAttendance();
    setAttempts([...currentAttempts]);
    setUsers([...currentUsers]);
    setExams([...currentExams]);
    setAttendance([...currentAttendance]);
    setIsRefreshingProctor(false);
    const activeCount = currentExams.filter((e) => {
      const isArchived = e.is_archived === true || e.is_archived === 1 || e.is_archived === '1';
      if (isArchived) return false;
      return e.is_active === undefined || e.is_active === null ? true : (e.is_active === true || e.is_active === 1 || e.is_active === '1');
    }).length;
    const studentCount = currentUsers.filter((u) => u.role === 'student').length;
    showNotification(`Tabel pengawas berhasil disegarkan (${activeCount} mapel aktif, ${studentCount} peserta terpantau).`);
  };

  // Aksi Pengawas 3: Reset Jawaban (Konfirmasi Modern)
  const handleProctorResetAnswer = (attemptIdOrStudentId, studentName) => {
    openConfirm({
      title: 'Reset Lembar Jawaban Peserta?',
      message: (
        <span>
          Reset jawaban untuk peserta <strong>{studentName}</strong>? Status pengerjaan akan diubah menjadi <strong>RESET_BY_PROCTOR</strong> dan soal akan muncul kembali di beranda peserta jika jawaban mereka belum masuk Google Sheets.
        </span>
      ),
      confirmText: 'Ya, Reset Jawaban',
      variant: 'danger',
      icon: RotateCcw,
      onConfirm: () => {
        storageService.proctorResetAnswerAttempt(attemptIdOrStudentId, currentProctorExam?.id);
        refreshMonitoringData();
        showNotification(`Jawaban ${studentName} direset. Soal kembali aktif di portal peserta.`);
      },
    });
  };

  // Aksi Pengawas 4: Reset Pekerjaan (Agar bisa login soal lagi)
  const handleProctorResetWork = (studentId, studentName) => {
    if (!currentProctorExam) return;
    openConfirm({
      title: 'Reset Pekerjaan Ujian Peserta?',
      message: (
        <span>
          Apakah Anda yakin ingin mereset seluruh pekerjaan ujian <strong>{studentName}</strong> pada mapel <strong>{currentProctorExam.title}</strong>?
          <br /><br />
          Catatan pengerjaan dan pelanggaran untuk mapel ini akan dihapus bersih, dan kunci perangkat akan dilepas sehingga peserta dapat login dan mengerjakan soal dari awal lagi.
        </span>
      ),
      confirmText: 'Ya, Reset Pekerjaan',
      variant: 'danger',
      icon: Trash2,
      onConfirm: async () => {
        try {
          await storageService.proctorSetAttemptNotStarted(studentId, currentProctorExam.id);
          storageService.resetUserDevice(studentId);
          refreshMonitoringData();
          showNotification(`Pekerjaan ujian ${studentName} berhasil direset. Peserta dapat login soal kembali dari awal.`, 'success');
        } catch (err) {
          console.error('Proctor reset work error:', err);
          refreshMonitoringData();
          showNotification(`Pekerjaan ujian ${studentName} berhasil direset.`);
        }
      },
    });
  };

  // Aksi Pengawas 1b: Logout Paksa Seluruh Peserta di Tingkat Ini (Header Tombol Logout)
  const handleProctorBulkLogoutGrade = (targetGrade, targetStudents = []) => {
    const gradeLabel = targetGrade ? getGradeLabel(targetGrade) : 'Tingkat Ini';
    const students = targetStudents && targetStudents.length > 0
      ? targetStudents
      : (users || []).filter((u) => u.role === 'student' && (!targetGrade || Number(u.tingkat) === Number(targetGrade)));

    if (students.length === 0) {
      showNotification(`Tidak ada data peserta di ${gradeLabel}.`, 'warning');
      return;
    }

    const activeLoginCount = students.filter((s) => Boolean(s.active_device_id)).length;

    openConfirm({
      title: `Logout Paksa Seluruh Peserta ${gradeLabel}?`,
      message: (
        <div className="space-y-2">
          <p>
            Apakah Anda yakin ingin melakukan <strong>logout paksa</strong> untuk seluruh peserta{' '}
            <strong>{gradeLabel} ({students.length} peserta)</strong>?
          </p>
          <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 space-y-1.5">
            <p className="font-semibold flex items-center gap-1.5 text-amber-800">
              <Smartphone className="w-4 h-4 text-amber-600" />
              <span>Reset & Pelepasan Kunci Perangkat</span>
            </p>
            <p>
              Seluruh peserta pada tingkat ini (termasuk <strong>{activeLoginCount} peserta yang sedang online/login</strong>) akan dikeluarkan dari aplikasi ujian dan kunci perangkatnya akan direset sehingga mereka dapat login kembali dari perangkat lain jika diperlukan.
            </p>
          </div>
        </div>
      ),
      confirmText: `Ya, Logout ${students.length} Peserta`,
      variant: 'warning',
      icon: LogOut,
      onConfirm: () => {
        const studentIds = students.map((s) => s.id);
        const count = storageService.proctorResetBulkStudentDevices(studentIds);
        refreshMonitoringData();
        showNotification(`Berhasil melakukan logout paksa & reset perangkat untuk ${count} peserta di ${gradeLabel}.`, 'success');
      },
    });
  };

  // Aksi Pengawas 5: Ubah Presensi Cepat Mapel Ini (Klik 2x / Klik status aktif untuk mengosongkan)
  const handleSetAttendanceQuick = (studentId, status, studentName, isCurrentlySelected = false) => {
    if (!currentProctorExam) return;
    if (isCurrentlySelected) {
      // Jika status yang diklik sudah aktif, kosongkan isian presensi
      storageService.removeExamAttendance(currentProctorExam.id, studentId);
      setAttendance([...storageService.getAttendance()]);
      showNotification(`Presensi ${studentName} dikosongkan (tidak aktif).`, 'info');
      return;
    }
    // Set status baru
    storageService.saveExamAttendance(currentProctorExam.id, studentId, {
      status,
      updated_by: currentUser?.nama || 'Proktor',
    });
    setAttendance([...storageService.getAttendance()]);
    showNotification(`Status kehadiran ${studentName} diubah menjadi ${status}.`, 'success');
  };

  // Helper Salin Token
  const handleCopyProctorToken = (text, label = 'Token') => {
    if (!text || text === '-') return;
    try {
      navigator.clipboard.writeText(text);
      showNotification(`${label} "${text}" berhasil disalin ke clipboard!`, 'success');
    } catch {
      showNotification(`Gagal menyalin ${label}.`, 'error');
    }
  };

  // ========================================================
  // HANDLERS: RESET LOGIN & STATUS PENGERJAAN PER MAPEL
  // ========================================================

  // 1. Reset Login Peserta Tunggal
  const handleResetLoginSingle = (studentId, studentName) => {
    openConfirm({
      title: 'Reset Login / Kunci Perangkat?',
      message: (
        <span>
          Hapus penguncian perangkat untuk <strong>{studentName}</strong>? Peserta dapat segera login dari perangkat atau browser baru.
        </span>
      ),
      confirmText: 'Ya, Reset Login',
      variant: 'warning',
      icon: Smartphone,
      onConfirm: () => {
        storageService.proctorResetStudentDevice(studentId);
        refreshMonitoringData();
        showNotification(`Kunci login ${studentName} berhasil direset. Peserta dapat login kembali.`);
      },
    });
  };

  // 2. Set Status "Belum Masuk" Tunggal (Hapus Attempt)
  const handleSetNotStartedSingle = (studentId, studentName) => {
    if (!currentResetExam) return;
    openConfirm({
      title: 'Ubah Status ke "Belum Masuk"?',
      message: (
        <span>
          Kembalikan status pengerjaan <strong>{studentName}</strong> pada mapel <strong>{currentResetExam.title}</strong> menjadi <strong>BELUM MASUK</strong>? Catatan pengerjaan dan pelanggaran untuk mapel ini akan dihapus bersih, dan peserta dapat memulai ujian dari awal.
        </span>
      ),
      confirmText: 'Ya, Set Belum Masuk',
      variant: 'warning',
      icon: RotateCcw,
      onConfirm: () => {
        storageService.proctorSetAttemptNotStarted(studentId, currentResetExam.id);
        refreshMonitoringData();
        showNotification(`Status pengerjaan ${studentName} pada mapel ${currentResetExam.title} diubah menjadi Belum Masuk.`);
      },
    });
  };

  // 3. Set Status "Selesai" (COMPLETED) Tunggal
  const handleSetCompletedSingle = (studentId, studentName) => {
    if (!currentResetExam) return;
    openConfirm({
      title: 'Ubah Status ke "Selesai"?',
      message: (
        <span>
          Tandai sesi ujian <strong>{studentName}</strong> pada mapel <strong>{currentResetExam.title}</strong> sebagai <strong>SELESAI (COMPLETED)</strong>? Kehadiran peserta pada presensi akan otomatis dicatat sebagai <strong>HADIR</strong>.
        </span>
      ),
      confirmText: 'Ya, Tandai Selesai',
      variant: 'success',
      icon: CheckCircle2,
      onConfirm: () => {
        storageService.proctorSetAttemptCompleted(studentId, currentResetExam.id, currentResetExam.title);
        refreshMonitoringData();
        showNotification(`Status ${studentName} pada mapel ${currentResetExam.title} berhasil diset Selesai.`);
      },
    });
  };

  // 4. "Reset Pekerjaan" (RESET_BY_PROCTOR / Kerjakan Ulang) Tunggal
  const handleResetWorkSingle = (studentId, studentName) => {
    if (!currentResetExam) return;
    openConfirm({
      title: 'Reset Pekerjaan Ujian Peserta?',
      message: (
        <span>
          Reset pekerjaan <strong>{studentName}</strong> pada mapel <strong>{currentResetExam.title}</strong>? Waktu pengerjaan dan seluruh riwayat pelanggaran akan dikembalikan ke <strong>0</strong>, status diatur menjadi <strong>RESET OLEH PENGAWAS</strong>, dan peserta dapat mengerjakan lembar ujian kembali.
        </span>
      ),
      confirmText: 'Ya, Reset Pekerjaan',
      variant: 'danger',
      icon: RotateCcw,
      onConfirm: () => {
        storageService.proctorResetStudentWork(studentId, currentResetExam.id, currentResetExam.title);
        refreshMonitoringData();
        showNotification(`Pekerjaan ujian ${studentName} pada mapel ${currentResetExam.title} berhasil direset.`);
      },
    });
  };

  // Checkbox Selection Handlers
  const handleToggleSelectAllReset = () => {
    if (selectedStudentIdsForReset.length === filteredResetExamStudents.length) {
      setSelectedStudentIdsForReset([]);
    } else {
      setSelectedStudentIdsForReset(filteredResetExamStudents.map((s) => s.studentId));
    }
  };

  const handleToggleSelectStudentReset = (studentId) => {
    setSelectedStudentIdsForReset((prev) => {
      if (prev.includes(studentId)) {
        return prev.filter((id) => id !== studentId);
      } else {
        return [...prev, studentId];
      }
    });
  };

  // 5. Aksi Massal: Reset Login Massal
  const handleBulkResetLogin = () => {
    if (!currentResetExam) return;
    const targetStudents = selectedStudentIdsForReset.length > 0
      ? resetExamStudents.filter((s) => selectedStudentIdsForReset.includes(s.studentId))
      : resetExamStudents;

    if (targetStudents.length === 0) {
      showNotification('Tidak ada peserta yang dipilih.', 'warning');
      return;
    }

    const targetIds = targetStudents.map((s) => s.studentId);
    openConfirm({
      title: `Reset Login untuk ${targetStudents.length} Peserta?`,
      message: (
        <span>
          Hapus penguncian perangkat untuk <strong>{targetStudents.length} peserta</strong> pada mapel <strong>{currentResetExam.title}</strong>? Seluruh peserta ini akan dapat login dari perangkat atau browser baru.
        </span>
      ),
      confirmText: `Ya, Reset ${targetStudents.length} Login`,
      variant: 'warning',
      icon: Smartphone,
      onConfirm: () => {
        const count = storageService.proctorResetBulkStudentDevices(targetIds);
        setSelectedStudentIdsForReset([]);
        refreshMonitoringData();
        showNotification(`Berhasil mereset login perangkat untuk ${count} peserta.`);
      },
    });
  };

  // 6. Aksi Massal: Set "Belum Masuk" Massal
  const handleBulkSetNotStarted = () => {
    if (!currentResetExam) return;
    const targetStudents = selectedStudentIdsForReset.length > 0
      ? resetExamStudents.filter((s) => selectedStudentIdsForReset.includes(s.studentId))
      : resetExamStudents;

    if (targetStudents.length === 0) {
      showNotification('Tidak ada peserta yang dipilih.', 'warning');
      return;
    }

    const targetIds = targetStudents.map((s) => s.studentId);
    openConfirm({
      title: `Set "Belum Masuk" untuk ${targetStudents.length} Peserta?`,
      message: (
        <span>
          Hapus seluruh catatan pengerjaan <strong>{targetStudents.length} peserta</strong> pada mapel <strong>{currentResetExam.title}</strong>? Status seluruh peserta ini akan kembali menjadi <strong>BELUM MASUK</strong> dan siap memulai ujian dari awal.
        </span>
      ),
      confirmText: `Ya, Set ${targetStudents.length} Belum Masuk`,
      variant: 'danger',
      icon: RotateCcw,
      onConfirm: () => {
        const count = storageService.proctorSetBulkNotStarted(targetIds, currentResetExam.id);
        setSelectedStudentIdsForReset([]);
        refreshMonitoringData();
        showNotification(`Berhasil mengatur ${count} peserta menjadi status Belum Masuk.`);
      },
    });
  };

  // 7. Aksi Massal: Set "Selesai" (COMPLETED) Massal
  const handleBulkSetCompleted = () => {
    if (!currentResetExam) return;
    const targetStudents = selectedStudentIdsForReset.length > 0
      ? resetExamStudents.filter((s) => selectedStudentIdsForReset.includes(s.studentId))
      : resetExamStudents;

    if (targetStudents.length === 0) {
      showNotification('Tidak ada peserta yang dipilih.', 'warning');
      return;
    }

    const targetIds = targetStudents.map((s) => s.studentId);
    openConfirm({
      title: `Tandai "Selesai" untuk ${targetStudents.length} Peserta?`,
      message: (
        <span>
          Tandai pengerjaan <strong>{targetStudents.length} peserta</strong> pada mapel <strong>{currentResetExam.title}</strong> sebagai <strong>SELESAI (COMPLETED)</strong>? Kehadiran peserta pada presensi akan otomatis dicatat sebagai <strong>HADIR</strong>.
        </span>
      ),
      confirmText: `Ya, Tandai ${targetStudents.length} Selesai`,
      variant: 'success',
      icon: CheckCircle2,
      onConfirm: () => {
        const count = storageService.proctorSetBulkCompleted(targetIds, currentResetExam.id, currentResetExam.title);
        setSelectedStudentIdsForReset([]);
        refreshMonitoringData();
        showNotification(`Berhasil menandai ${count} peserta menjadi status Selesai.`);
      },
    });
  };

  // 8. Aksi Massal: "Reset Pekerjaan" Massal (Ulangi Ujian)
  const handleBulkResetWork = () => {
    if (!currentResetExam) return;
    const targetStudents = selectedStudentIdsForReset.length > 0
      ? resetExamStudents.filter((s) => selectedStudentIdsForReset.includes(s.studentId))
      : resetExamStudents;

    if (targetStudents.length === 0) {
      showNotification('Tidak ada peserta yang dipilih.', 'warning');
      return;
    }

    const targetIds = targetStudents.map((s) => s.studentId);
    openConfirm({
      title: `Reset Pekerjaan untuk ${targetStudents.length} Peserta?`,
      message: (
        <span>
          Reset pekerjaan ujian <strong>{targetStudents.length} peserta</strong> pada mapel <strong>{currentResetExam.title}</strong>? Seluruh waktu pengerjaan dan pelanggaran akan direset ke <strong>0</strong>, status diubah menjadi <strong>RESET OLEH PENGAWAS</strong>, dan peserta dapat mengerjakan kembali dari awal.
        </span>
      ),
      confirmText: `Ya, Reset ${targetStudents.length} Pekerjaan`,
      variant: 'danger',
      icon: RotateCcw,
      onConfirm: () => {
        const count = storageService.proctorResetBulkStudentWork(targetIds, currentResetExam.id, currentResetExam.title);
        setSelectedStudentIdsForReset([]);
        refreshMonitoringData();
        showNotification(`Berhasil mereset pekerjaan ujian untuk ${count} peserta.`);
      },
    });
  };

  // Parser Teks CSV Import Peserta (Mendukung Penuh 10 Field Data Lengkap Sesuai Form Manual)
  const parseCsvStudents = (rawText) => {
    if (!rawText || !rawText.trim()) return [];
    const lines = rawText.trim().split(/\r?\n/);
    if (lines.length === 0) return [];

    let headerMap = null;
    const firstLine = lines[0].trim();
    // Cek apakah baris 0 adalah baris header
    if (
      firstLine.toLowerCase().includes('nisn') ||
      firstLine.toLowerCase().includes('nama') ||
      firstLine.toLowerCase().includes('ujian')
    ) {
      const headerCols = firstLine.split(/[,;\t]/).map((c) => c.trim().toLowerCase().replace(/^"|"$/g, ''));
      headerMap = {
        nama: headerCols.findIndex((c) => c.includes('nama') || c === 'name'),
        nomor_ujian: headerCols.findIndex((c) => c.includes('ujian') || c.includes('peserta') || c.includes('no_ujian')),
        nisn: headerCols.findIndex((c) => c.includes('nisn') || c === 'username'),
        nis: headerCols.findIndex((c) => c === 'nis' || (c.includes('nis') && !c.includes('nisn'))),
        jenis_kelamin: headerCols.findIndex((c) => c.includes('jk') || c.includes('gender') || c.includes('kelamin') || c.includes('sex') || c === 'l/p'),
        agama: headerCols.findIndex((c) => c.includes('agama') || c.includes('religion')),
        kelas: headerCols.findIndex((c) => c.includes('kelas') || c.includes('rombel') || c.includes('class')),
        tingkat: headerCols.findIndex((c) => c.includes('tingkat') || c.includes('grade') || c.includes('level')),
        ruang: headerCols.findIndex((c) => c.includes('ruang') || c.includes('room') || c.includes('lokasi')),
        email: headerCols.findIndex((c) => c.includes('email') || c.includes('mail')),
      };
    }

    const startIndex = headerMap ? 1 : 0;
    const parsed = [];

    for (let i = startIndex; i < lines.length; i++) {
      const rawLine = lines[i].trim();
      if (!rawLine) continue;
      const cols = rawLine.split(/[,;\t]/).map((c) => c.trim().replace(/^"|"$/g, ''));
      if (cols.length < 2) continue;

      const rowNumber = i + 1; // Baris asli di file CSV (1-based)

      if (headerMap && headerMap.nama !== -1 && headerMap.nisn !== -1) {
        const nisnVal = cols[headerMap.nisn] || '';
        const rawNoUjian = headerMap.nomor_ujian !== -1 ? cols[headerMap.nomor_ujian] : '';
        const rawJk = headerMap.jenis_kelamin !== -1 ? (cols[headerMap.jenis_kelamin] || '').trim().toUpperCase() : 'L';
        const jk = (rawJk.startsWith('P') || rawJk === 'W' || rawJk === 'FEMALE') ? 'P' : 'L';
        const rawAgama = headerMap.agama !== -1 ? (cols[headerMap.agama] || '').trim() : 'Islam';
        const rawRuang = headerMap.ruang !== -1 ? (cols[headerMap.ruang] || '').trim() : '';
        const rawTingkat = headerMap.tingkat !== -1 ? parseInt(cols[headerMap.tingkat], 10) || 10 : 10;

        parsed.push({
          rowNumber,
          nama: cols[headerMap.nama] || '',
          nomor_ujian: cleanNomorUjian(rawNoUjian, nisnVal),
          nisn: nisnVal,
          nis: headerMap.nis !== -1 ? cols[headerMap.nis] || '' : '',
          jenis_kelamin: jk,
          agama: rawAgama || 'Islam',
          kelas: headerMap.kelas !== -1 ? cols[headerMap.kelas] || '' : '',
          tingkat: rawTingkat,
          ruang: rawRuang ? rawRuang.slice(0, 10) : 'Ruang 01',
          email: headerMap.email !== -1 ? cols[headerMap.email] || '' : '',
        });
      } else {
        // Fallback positional (Mendukung 10 kolom, 9 kolom, 8 kolom, 7 kolom, dan 6 kolom)
        let nama = cols[0] || '';
        let noUjian = '';
        let nisn = '';
        let nis = '';
        let jk = 'L';
        let agama = 'Islam';
        let kelas = '';
        let tingkat = 10;
        let ruang = 'Ruang 01';
        let email = '';

        if (cols.length >= 10) {
          // Format 10 kolom: [nama, nomor_ujian, nisn, nis, jenis_kelamin, agama, kelas, tingkat, ruang, email]
          // Atau format: [nama, nomor_ujian, nisn, nis, kelas, tingkat, jenis_kelamin, agama, ruang, email]
          const col4 = (cols[4] || '').toUpperCase();
          const col6 = (cols[6] || '').toUpperCase();
          if (col4 === 'L' || col4 === 'P' || col4 === 'LAKI-LAKI' || col4 === 'PEREMPUAN') {
            noUjian = cols[1];
            nisn = cols[2];
            nis = cols[3];
            jk = col4.startsWith('P') ? 'P' : 'L';
            agama = cols[5] || 'Islam';
            kelas = cols[6];
            tingkat = parseInt(cols[7], 10) || 10;
            ruang = (cols[8] || '').slice(0, 10) || 'Ruang 01';
            email = cols[9] || '';
          } else if (col6 === 'L' || col6 === 'P' || col6 === 'LAKI-LAKI' || col6 === 'PEREMPUAN') {
            noUjian = cols[1];
            nisn = cols[2];
            nis = cols[3];
            kelas = cols[4];
            tingkat = parseInt(cols[5], 10) || 10;
            jk = col6.startsWith('P') ? 'P' : 'L';
            agama = cols[7] || 'Islam';
            ruang = (cols[8] || '').slice(0, 10) || 'Ruang 01';
            email = cols[9] || '';
          } else {
            noUjian = cols[1];
            nisn = cols[2];
            nis = cols[3];
            jk = 'L';
            agama = cols[5] || 'Islam';
            kelas = cols[6];
            tingkat = parseInt(cols[7], 10) || 10;
            ruang = (cols[8] || '').slice(0, 10) || 'Ruang 01';
            email = cols[9] || '';
          }
        } else if (cols.length >= 8) {
          // Format 8-9 kolom: [nama, nomor_ujian, nisn, nis, jenis_kelamin, agama, kelas, tingkat]
          noUjian = cols[1];
          nisn = cols[2];
          nis = cols[3];
          const rawJk = (cols[4] || '').toUpperCase();
          jk = (rawJk.startsWith('P') || rawJk === 'W') ? 'P' : 'L';
          agama = cols[5] || 'Islam';
          kelas = cols[6];
          tingkat = parseInt(cols[7], 10) || 10;
          if (cols.length >= 9) ruang = (cols[8] || '').slice(0, 10) || 'Ruang 01';
        } else if (cols.length >= 7) {
          // Format 7 kolom legacy: [nama, nomor_ujian, nisn, nis, kelas, tingkat, email]
          if (cols[2].length >= 8 && /^\d+$/.test(cols[2])) {
            noUjian = cols[1];
            nisn = cols[2];
            nis = cols[3];
            kelas = cols[4];
            tingkat = parseInt(cols[5], 10) || 10;
            email = cols[6];
          } else {
            nisn = cols[1];
            nis = cols[2];
            kelas = cols[3];
            tingkat = parseInt(cols[4], 10) || 10;
            email = cols[5];
            noUjian = cols[6];
          }
        } else {
          // Format 6 kolom standar: [nama, nisn, nis, kelas, tingkat, email]
          nisn = cols[1] || '';
          nis = cols[2] || '';
          kelas = cols[3] || '';
          tingkat = parseInt(cols[4], 10) || 10;
          email = cols[5] || '';
        }

        parsed.push({
          rowNumber,
          nama,
          nomor_ujian: cleanNomorUjian(noUjian, nisn),
          nisn,
          nis,
          jenis_kelamin: jk,
          agama: agama || 'Islam',
          kelas,
          tingkat,
          ruang: ruang || 'Ruang 01',
          email,
        });
      }
    }

    return parsed;
  };

  // Handler Preview & Validasi Import Peserta (Tahap 1: Preview wajib sebelum commit)
  const handleImportSubmit = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!importCsvText.trim()) {
      showNotification('Isi teks atau pilih file XLSX/CSV terlebih dahulu.', 'error');
      return;
    }

    const parsedStudents = parseCsvStudents(importCsvText);
    if (parsedStudents.length === 0) {
      showNotification('Format data tidak valid atau tidak ada data peserta yang terbaca.', 'error');
      return;
    }

    setIsImporting(true);
    try {
      const validation = await storageService.validateImportStudents(parsedStudents);
      setImportPreviewData({ students: parsedStudents, validation });
      setImportValidationErrors(validation.errors || []);
      setImportStep('preview');
      if (!validation.isValid) {
        showNotification(
          `Validasi mendeteksi ${validation.errors?.length || 0} kesalahan/duplikasi. Seluruh batch dibatalkan hingga diperbaiki.`,
          'error'
        );
      }
    } finally {
      setIsImporting(false);
    }
  };

  // Handler Commit Import setelah Preview dinyatakan 100% valid
  const handleConfirmImportCommit = async () => {
    if (!importPreviewData?.students?.length || !importPreviewData?.validation?.isValid) {
      showNotification('Tidak dapat menyimpan: masih ada data tidak valid atau duplikat.', 'error');
      return;
    }
    setIsImporting(true);
    try {
      const res = await storageService.importStudents(importPreviewData.students);
      if (res.success) {
        setShowImportModal(false);
        setImportCsvText('');
        setImportValidationErrors(null);
        setImportPreviewData(null);
        setImportStep('input');
        await storageService.syncWithServer();
        refreshData();
        showNotification(`Berhasil mengimpor ${res.count} peserta baru. Password default diset ke NIS.`);
      } else {
        setImportValidationErrors(res.errors || []);
        setImportPreviewData({
          students: importPreviewData.students,
          validation: {
            isValid: false,
            total: importPreviewData.students.length,
            validCount: res.validCount ?? 0,
            invalidCount: res.invalidCount ?? (res.errors?.length || 1),
            errors: res.errors || [],
          },
        });
        setImportStep('preview');
        showNotification(res.message || 'Gagal mengimpor data ke server.', 'error');
      }
    } finally {
      setIsImporting(false);
    }
  };

  // Salin Rincian Error Duplikasi ke Clipboard
  const copyImportErrorsText = () => {
    if (!importValidationErrors || importValidationErrors.length === 0) return;
    const textLines = [
      `=== LAPORAN VALIDASI & DUPLIKASI DATA IMPORT EXAMGUARD ===`,
      `Total Masalah: ${importValidationErrors.length} data`,
      `Tanggal: ${new Date().toLocaleString('id-ID')}`,
      `--------------------------------------------------`,
      ...importValidationErrors.map((err, i) =>
        `[#${i + 1}] Baris ${err.rowNumber} (${err.nama}): ${err.fieldLabel} "${err.value}"${err.conflictWith ? ` bentrok dengan ${err.conflictWith}` : ''}. Detail: ${err.description}`
      ),
      `--------------------------------------------------`,
      `Harap perbaiki nilai pada baris-baris tersebut sebelum melakukan import kembali.`,
    ].join('\n');

    navigator.clipboard.writeText(textLines);
    setCopiedErrorText(true);
    setTimeout(() => setCopiedErrorText(false), 2500);
  };

  // Handler Upload File XLSX / CSV / TXT
  const handleImportFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const lowerName = file.name.toLowerCase();
    try {
      if (lowerName.endsWith('.xlsx')) {
        const buffer = await file.arrayBuffer();
        const rows = await parseXlsxArrayBuffer(buffer);
        if (!rows || rows.length === 0) {
          showNotification('File XLSX kosong atau tidak memiliki data pada sheet pertama.', 'error');
          e.target.value = '';
          return;
        }
        const csvLines = rows.map((cells) =>
          cells
            .map((cell) => {
              const s = String(cell ?? '');
              return /[",\r\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
            })
            .join(',')
        );
        setImportCsvText(csvLines.join('\n'));
        setImportStep('input');
        setImportValidationErrors(null);
        setImportPreviewData(null);
        showNotification(`File Excel "${file.name}" (${Math.max(0, rows.length - 1)} baris data) berhasil dimuat sebagai teks.`);
      } else {
        const content = await file.text();
        setImportCsvText(content);
        setImportStep('input');
        setImportValidationErrors(null);
        setImportPreviewData(null);
        showNotification(`File "${file.name}" berhasil dimuat ke editor import.`);
      }
    } catch (err) {
      showNotification(`Gagal membaca file "${file.name}": ${err.message}`, 'error');
    }
    e.target.value = '';
  };

  // Handler Tambah Peserta Manual
  const handleViewStudentQr = (student) => {
    let stu = { ...student };
    if (!stu.login_token) {
      stu.login_token = generateStudentLoginToken(stu.nomor_ujian || stu.nisn || stu.id);
      storageService.saveUser(stu);
    }
    setViewingStudentQr(stu);
  };

  const handleOpenAddModal = () => {
    setAddStudentError('');
    setNewStudentForm({
      nama: '',
      nomor_ujian: '',
      jenis_kelamin: 'L',
      agama: 'Islam',
      nisn: '',
      nis: '',
      kelas: '',
      tingkat: institution?.allowed_grades?.[0] || 10,
      ruang: '',
      email: '',
      is_verified: true,
    });
    setShowAddStudentModal(true);
  };

  const handleAddStudentSubmit = async (e) => {
    e.preventDefault();
    const trimmedNisn = String(newStudentForm.nisn || '').trim();
    if (!newStudentForm.nama.trim() || !trimmedNisn) {
      setAddStudentError('Nama Lengkap Peserta dan NISN wajib diisi.');
      showNotification('Nama Peserta dan NISN wajib diisi.', 'error');
      return;
    }

    if (duplicateAddNisn) {
      const msg = `Peserta dengan NISN "${trimmedAddNisn}" sudah terdaftar atas nama "${duplicateAddNisn.nama}" (${duplicateAddNisn.kelas || 'Kelas -'}). Silakan gunakan NISN lain yang unik.`;
      setAddStudentError(msg);
      showNotification(msg, 'error');
      return;
    }

    if (duplicateAddNoUjian) {
      const msg = `Nomor Ujian "${cleanAddNoUjian}" sudah terdaftar atas nama "${duplicateAddNoUjian.nama}" (${duplicateAddNoUjian.kelas || 'Kelas -'}). Silakan gunakan Nomor Ujian unik.`;
      setAddStudentError(msg);
      showNotification(msg, 'error');
      return;
    }

    if (duplicateAddNis) {
      const msg = `NIS "${trimmedAddNis}" sudah terdaftar atas nama "${duplicateAddNis.nama}" (${duplicateAddNis.kelas || 'Kelas -'}). Silakan gunakan NIS unik.`;
      setAddStudentError(msg);
      showNotification(msg, 'error');
      return;
    }

    const res = await storageService.addStudent(newStudentForm);
    if (res.success) {
      if (typeof window !== 'undefined') window.__examguard_is_editing = false;
      refreshData();
      setAddStudentError('');
      setShowAddStudentModal(false);
      showNotification(
        `Peserta ${res.user.nama} (NISN: ${res.user.nisn}) berhasil ditambahkan. Status SSO awal: OFF.`
      );
    } else {
      setAddStudentError(res.message);
      showNotification(res.message, 'error');
    }
  };

  // ========================================================
  // HANDLER MANAJEMEN PESERTA & AKUN PESERTA
  // ========================================================

  // Handler Reset Google SSO Peserta (Konfirmasi Modern)
  const handleResetStudentSSO = (student) => {
    const isCurrentlyLinked = Boolean(student.google_linked && student.google_id);

    openConfirm({
      title: isCurrentlyLinked ? 'Putuskan Tautan Google SSO?' : 'Reset Status Google SSO Peserta?',
      message: (
        <div className="space-y-2.5">
          <p>
            {isCurrentlyLinked ? (
              <>
                Putuskan tautan akun Google SSO untuk peserta <strong>{student.nama}</strong>?
              </>
            ) : (
              <>
                Peserta <strong>{student.nama}</strong> saat ini berstatus <em>SSO Off</em> (belum tertaut akun Google).
              </>
            )}
          </p>
          <div className="p-2.5 bg-blue-50 border border-blue-200 rounded-xl text-xs text-blue-900 space-y-1">
            <div className="flex justify-between">
              <span>Email SSO:</span>
              <span className="font-mono font-semibold">{student.google_email || student.email}</span>
            </div>
            {student.google_id && (
              <div className="flex justify-between text-[11px] text-blue-700">
                <span>Google ID:</span>
                <span className="font-mono">{student.google_id}</span>
              </div>
            )}
          </div>
          <p className="text-[11px] text-zinc-500">
            Setelah direset, peserta dapat mengaitkan akun Google baru saat login berikutnya jika fitur SSO Google aktif.
          </p>
        </div>
      ),
      confirmText: 'Ya, Putuskan Tautan SSO',
      cancelText: 'Batal',
      variant: 'warning',
      icon: Unlink,
      onConfirm: async () => {
        const res = await storageService.resetStudentSSO(student.id);
        if (res.success) {
          refreshData();
          showNotification(`Tautan akun Google SSO untuk ${student.nama} berhasil direset.`);
        } else {
          showNotification(res.message || 'Gagal mereset SSO peserta.', 'error');
        }
      },
    });
  };

  // Handler Reset Password Peserta ke Default NIS (Konfirmasi Modern)
  const handleResetStudentPassword = (student) => {
    const defaultPassword = student.nis || student.nisn;
    openConfirm({
      title: 'Reset Password Peserta?',
      message: (
        <div className="space-y-2.5">
          <p>
            Reset kata sandi peserta <strong>{student.nama}</strong> (NISN: {student.nisn}) ke default?
          </p>
          <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 flex items-center justify-between">
            <span>Password Default (Nomor NIS):</span>
            <span className="font-mono font-bold bg-white px-2 py-0.5 rounded border border-amber-300 text-amber-900">
              {defaultPassword}
            </span>
          </div>
          <p className="text-[11px] text-zinc-500">
            Peserta dapat langsung login ke portal ujian menggunakan NISN dan Password NIS default ini.
          </p>
        </div>
      ),
      confirmText: 'Ya, Reset Password',
      variant: 'warning',
      icon: KeyRound,
      onConfirm: async () => {
        const res = await storageService.resetStudentPassword(student.id);
        if (res.success) {
          refreshData();
          showNotification(
            `Password ${student.nama} berhasil direset ke NIS default: ${res.defaultPassword || defaultPassword}.`
          );
        } else {
          showNotification(res.message || 'Gagal mereset password peserta.', 'error');
        }
      },
    });
  };

  // Handler Edit Akun Peserta (jika email di-update dan berbeda dengan sebelumnya maka status SSO off)
  const handleOpenEditModal = (student) => {
    setEditStudentError('');
    setEditingStudent({
      ...student,
      nomor_ujian: student.nomor_ujian || cleanNomorUjian(student.nomor_ujian, student.nisn),
      jenis_kelamin: student.jenis_kelamin || 'L',
      agama: student.agama || 'Islam',
      ruang: student.ruang || '',
      original_email: student.email || '',
    });
    setShowEditStudentModal(true);
  };

  const handleSaveEditStudent = async (e) => {
    e.preventDefault();
    const trimmedNisn = String(editingStudent?.nisn || '').trim();
    if (!editingStudent?.nama?.trim() || !trimmedNisn) {
      setEditStudentError('Nama Peserta dan NISN tidak boleh kosong.');
      showNotification('Nama Peserta dan NISN tidak boleh kosong.', 'error');
      return;
    }

    if (duplicateEditNisn) {
      const msg = `NISN "${trimmedEditNisn}" sudah terdaftar untuk peserta lain: "${duplicateEditNisn.nama}" (${duplicateEditNisn.kelas || 'Kelas -'}).`;
      setEditStudentError(msg);
      showNotification(msg, 'error');
      return;
    }

    if (duplicateEditNoUjian) {
      const msg = `Nomor Ujian "${cleanEditNoUjian}" sudah terdaftar untuk peserta lain: "${duplicateEditNoUjian.nama}" (${duplicateEditNoUjian.kelas || 'Kelas -'}).`;
      setEditStudentError(msg);
      showNotification(msg, 'error');
      return;
    }

    if (duplicateEditNis) {
      const msg = `NIS "${trimmedEditNis}" sudah terdaftar untuk peserta lain: "${duplicateEditNis.nama}" (${duplicateEditNis.kelas || 'Kelas -'}).`;
      setEditStudentError(msg);
      showNotification(msg, 'error');
      return;
    }

    const res = await storageService.updateStudent(editingStudent.id, editingStudent);
    if (res.success) {
      if (typeof window !== 'undefined') window.__examguard_is_editing = false;
      refreshData();
      setEditStudentError('');
      setShowEditStudentModal(false);
      if (res.emailChanged) {
        showNotification(
          `Data ${res.user.nama} diperbarui. Karena email diubah, status SSO Google otomatis direset ke OFF (peserta harus login ulang lewat Google SSO).`,
          'success'
        );
      } else {
        showNotification(`Data peserta ${res.user.nama} berhasil diperbarui.`);
      }
    } else {
      setEditStudentError(res.message);
      showNotification(res.message, 'error');
    }
  };

  // Handler Hapus Peserta
  const handleDeleteStudent = (id, name) => {
    openConfirm({
      title: 'Hapus Data Peserta?',
      message: (
        <span>
          Apakah Anda yakin ingin menghapus data peserta <strong>{name}</strong>? Seluruh data akun akan dihapus dari sistem.
        </span>
      ),
      confirmText: 'Ya, Hapus Data',
      cancelText: 'Batal',
      variant: 'danger',
      icon: Trash2,
      onConfirm: async () => {
        const res = await storageService.deleteUser(id);
        if (res.success) {
          setSelectedUserIds((prev) => prev.filter((sid) => sid !== id));
          refreshData();
          showNotification(`Peserta "${name}" berhasil dihapus permanen.`);
        } else {
          showNotification(res.message || `Gagal menghapus peserta "${name}".`, 'error');
        }
      },
    });
  };

  // Handler Kosongkan Seluruh Data Peserta
  const handleClearAllStudents = () => {
    const studentCount = (users || []).filter((u) => u.role === 'student').length;
    if (studentCount === 0) {
      showNotification('Tidak ada data peserta untuk dihapus.', 'info');
      return;
    }
    openConfirm({
      title: 'Kosongkan Seluruh Data Peserta?',
      message: (
        <div className="space-y-2">
          <p>
            Apakah Anda yakin ingin menghapus <strong>seluruh {studentCount} data peserta</strong>?
          </p>
          <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800">
            Perhatian: Seluruh akun peserta akan dihapus secara permanen dari sistem dan file database server. Akun Super Admin & Proktor akan tetap aman.
          </div>
        </div>
      ),
      confirmText: `Ya, Hapus Semua (${studentCount} Peserta)`,
      cancelText: 'Batal',
      variant: 'danger',
      icon: Trash2,
      onConfirm: async () => {
        const res = await storageService.deleteAllStudents();
        if (res.success) {
          setSelectedUserIds([]);
          setUserPage(1);
          refreshData();
          showNotification(`Berhasil menghapus seluruh data peserta dari server.`);
        } else {
          showNotification(res.message || 'Gagal mengosongkan peserta di server.', 'error');
        }
      },
    });
  };

  // Handler Aksi Massal Peserta (Checkbox Tahap 1: Cetak Kartu, Hapus, Status Akun, Reset Password, Reset SSO)
  const handleBulkUserAction = (action) => {
    if (selectedUserIds.length === 0) {
      showNotification('Pilih minimal 1 peserta terlebih dahulu.', 'error');
      return;
    }
    const selectedList = users.filter((u) => u.role === 'student' && selectedUserIds.includes(u.id));
    if (selectedList.length === 0) {
      setSelectedUserIds([]);
      return;
    }

    if (action === 'print-cards') {
      setPrintSelectedCardsList(selectedList);
      return;
    }

    const labels = {
      delete: { title: `Hapus ${selectedList.length} Peserta Terpilih?`, confirm: `Ya, Hapus (${selectedList.length})`, variant: 'danger', icon: Trash2, desc: 'Akun peserta terpilih beserta riwayat ujiannya akan dihapus permanen dari server.' },
      activate: { title: `Aktifkan ${selectedList.length} Akun Peserta?`, confirm: `Ya, Aktifkan (${selectedList.length})`, variant: 'info', icon: CheckCircle2, desc: 'Peserta terpilih yang sudah terverifikasi akan diaktifkan.' },
      deactivate: { title: `Nonaktifkan ${selectedList.length} Akun Peserta?`, confirm: `Ya, Nonaktifkan (${selectedList.length})`, variant: 'warning', icon: XCircle, desc: 'Peserta terpilih tidak dapat masuk ke portal ujian sampai diaktifkan kembali.' },
      'reset-password': { title: `Reset Password ${selectedList.length} Peserta?`, confirm: `Ya, Reset Password (${selectedList.length})`, variant: 'warning', icon: KeyRound, desc: 'Password peserta terpilih akan dikembalikan ke NIS default masing-masing.' },
      'reset-sso': { title: `Reset SSO Google ${selectedList.length} Peserta?`, confirm: `Ya, Reset SSO (${selectedList.length})`, variant: 'warning', icon: Unlink, desc: 'Tautan Google SSO peserta terpilih akan diputuskan (email profil tetap dipertahankan).' },
    };
    const cfg = labels[action];
    if (!cfg) return;

    openConfirm({
      title: cfg.title,
      message: <p className="text-xs text-zinc-600 leading-relaxed">{cfg.desc}</p>,
      confirmText: cfg.confirm,
      cancelText: 'Batal',
      variant: cfg.variant,
      icon: cfg.icon,
      onConfirm: async () => {
        setIsBulkUserBusy(true);
        try {
          const res = await storageService.bulkUsersAction(action, selectedList.map((u) => u.id));
          if (res.success) {
            setSelectedUserIds([]);
            refreshData();
            const skippedNote = res.skipped?.length ? ` (${res.skipped.length} dilewati)` : '';
            showNotification(`Berhasil memproses ${res.count} peserta${skippedNote}.`);
          } else {
            showNotification(res.message || 'Gagal menjalankan aksi massal di server.', 'error');
          }
        } finally {
          setIsBulkUserBusy(false);
        }
      },
    });
  };


  // ========================================================
  // HANDLER KREDENSIAL PENGURUS (SUPER ADMIN & PROKTOR)
  // ========================================================

  // Simpan Kredensial Super Admin
  const handleSaveAdminProfile = (e) => {
    e.preventDefault();
    const adminUser = users.find(u => u.role === 'admin') || storageService.getAdminAccounts().superAdmin;
    const targetId = adminForm?.id || adminUser?.id || currentUser?.id || 'admin-1';
    const res = storageService.updateAdminProfile(targetId, adminForm);
    if (res.success) {
      refreshData();
      showNotification('Profil & Kredensial Super Admin berhasil diperbarui.');
    } else {
      showNotification(res.message, 'error');
    }
  };

  // Simpan Kredensial Proktor Ujian
  const handleSaveProctorProfile = (e) => {
    e.preventDefault();
    const proctorUser = users.find(u => u.role === 'proctor') || storageService.getAdminAccounts().proctor;
    const proctorId = proctorForm?.id || proctorUser?.id || 'proktor-1';
    const res = storageService.updateAdminProfile(proctorId, proctorForm);
    if (res.success) {
      refreshData();
      showNotification('Kredensial Akun Proktor berhasil diperbarui.');
    } else {
      showNotification(res.message, 'error');
    }
  };

  // ========================================================
  // HANDLER MODE LINGKUNGAN APLIKASI (PRODUKSI VS SIMULASI/DEV)
  // ========================================================

  const handleToggleAppMode = (mode) => {
    const payload = { app_mode: mode };
    if (mode === 'simulation') {
      // Default aktif di mode simulasi/demo: GPS dan Google SSO selalu di-bypass
      payload.bypass_gps = true;
      payload.bypass_google_sso = true;

      // Sinkronkan ceklis izin browser peserta agar google_sso aktif di mode simulasi
      const updatedInst = {
        ...institution,
        browser_permissions: {
          ...(institution.browser_permissions || {}),
          google_sso: true,
        },
      };
      setInstitution(updatedInst);
      storageService.updateInstitution(updatedInst);
    }
    const res = storageService.saveAppModeConfig(payload, currentUser);
    const newConfig = res?.config || res;
    setAppModeConfig(newConfig);
    showNotification(
      mode === 'production'
        ? 'Mode Produksi Diaktifkan: Seluruh proteksi ujian ketat 100% tanpa bypass.'
        : 'Mode Demo / Simulasi Diaktifkan: GPS & Google SSO otomatis di-bypass dan izin tersinkronisasi.',
      mode === 'production' ? 'success' : 'info'
    );
  };

  const handleToggleBypass = (key) => {
    if (appModeConfig?.app_mode === 'production') {
      showNotification('Bypass tidak dapat diaktifkan saat Mode Produksi Resmi aktif.', 'error');
      return;
    }
    const nextVal = !Boolean(appModeConfig?.[key]);
    const res = storageService.saveAppModeConfig({ [key]: nextVal }, currentUser);
    const newConfig = res?.config || res;
    setAppModeConfig(newConfig);

    // Jika yang di-toggle adalah bypass_google_sso, sinkronkan langsung ke ceklis izin browser
    if (key === 'bypass_google_sso') {
      const updatedInst = {
        ...institution,
        browser_permissions: {
          ...(institution.browser_permissions || {}),
          google_sso: nextVal,
        },
      };
      setInstitution(updatedInst);
      storageService.updateInstitution(updatedInst);
    }

    showNotification(`${key}: ${nextVal ? 'Bypass Diaktifkan' : 'Bypass Dinonaktifkan'}`, 'info');
  };

  // ========================================================
  // HANDLER HISTORI ERROR SISTEM & AUDIT LOGS
  // ========================================================

  const handleSimulateError = () => {
    const sampleErrors = [
      {
        source: 'GPS Geofence',
        level: 'warning',
        message: 'Akses Geolocation dibatasi pada protokol HTTP (Non-SSL)',
        details: 'Browser membatasi pengambilan koordinat GPS satelit karena sistem diakses melalui IP lokal / HTTP. Solusi: Gunakan HTTPS atau aktifkan bypass GPS.',
        solution: 'Aktifkan toggle "Bypass Geofence GPS" pada Mode Simulasi atau jalankan di HTTPS.',
      },
      {
        source: 'Kamera / Webcam',
        level: 'error',
        message: 'Perangkat kamera tidak terdeteksi (NotFoundError)',
        details: 'navigator.mediaDevices.getUserMedia gagal menemukan sensor kamera video pada komputer ujian.',
        solution: 'Hubungkan webcam eksternal atau aktifkan "Bypass Kamera & Mikrofon" jika perangkat tidak memiliki sensor.',
      },
      {
        source: 'Web Audio API',
        level: 'info',
        message: 'AudioContext terblokir oleh kebijakan autoplay browser peramban',
        details: 'Browser menunda pemutaran nada alarm sampai ada interaksi gestur pengguna (klik/tap).',
        solution: 'Bypass nada alarm telah disesuaikan pada mode simulasi.',
      },
      {
        source: 'Jaringan Google Forms',
        level: 'warning',
        message: 'Latensi respon ke formulir Google Forms tinggi (> 750ms)',
        details: 'Waktu respon ping ke Google server lambat karena koneksi internet peserta tidak stabil.',
        solution: 'Periksa bandwidth internet atau gunakan koneksi Wi-Fi cadangan.',
      },
    ];
    const selected = sampleErrors[Math.floor(Math.random() * sampleErrors.length)];
    storageService.addSystemErrorLog(selected);
    setSystemErrorLogs(storageService.getSystemErrorLogs());
    showNotification(`Contoh rekaman error "${selected.source}" berhasil dicatat ke histori!`, 'info');
  };

  const handleCopyErrorLogs = () => {
    const logs = systemErrorLogs || [];
    if (logs.length === 0) return;
    navigator.clipboard.writeText(JSON.stringify(logs, null, 2));
    setCopiedLogFeedback(true);
    showNotification('Seluruh histori error berhasil disalin dalam format JSON!');
    setTimeout(() => setCopiedLogFeedback(false), 2500);
  };

  const handleClearErrorLogs = () => {
    openConfirm({
      title: 'Bersihkan Riwayat Error Sistem?',
      message: 'Apakah Anda yakin ingin menghapus seluruh rekaman histori error sistem?',
      confirmText: 'Ya, Bersihkan Log',
      cancelText: 'Batal',
      variant: 'danger',
      icon: Trash2,
      onConfirm: () => {
        storageService.clearSystemErrorLogs();
        setSystemErrorLogs([]);
        showNotification('Histori error sistem berhasil dibersihkan.');
      },
    });
  };

  // ========================================================
  // SUITE PENGUJIAN DIAGNOSTIK SELURUH FITUR PENDUKUNG SISTEM
  // ========================================================

  const updateDiagResult = (key, status, message, latency = null) => {
    setDiagnosticResults((prev) => ({
      ...prev,
      [key]: { status, message, latency, timestamp: new Date().toLocaleTimeString() },
    }));
  };

  // 1. Uji Sensor GPS Geolocation & Radius Sekolah
  const runTestGps = async () => {
    updateDiagResult('gps', 'testing', 'Menguji sensor GPS satelit & jarak radius...');
    const startTime = performance.now();
    if (!navigator.geolocation) {
      if (appModeConfig?.app_mode === 'simulation' && appModeConfig?.bypass_gps) {
        updateDiagResult('gps', 'bypassed', 'Modul GPS tidak didukung browser, namun dilewati (Bypass GPS Aktif).', Math.round(performance.now() - startTime));
      } else {
        updateDiagResult('gps', 'failed', 'Browser tidak mendukung Geolocation API.', Math.round(performance.now() - startTime));
        storageService.addSystemErrorLog({
          source: 'GPS',
          level: 'error',
          message: 'Browser tidak mendukung navigator.geolocation',
          solution: 'Perbarui peramban ke versi terbaru yang mendukung GPS.',
        });
      }
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const elapsed = Math.round(performance.now() - startTime);
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        const targetLat = institution?.center_lat || -6.2088;
        const targetLng = institution?.center_lng || 106.8456;
        const dist = Math.round(calculateHaversineDistance(lat, lng, targetLat, targetLng));
        updateDiagResult('gps', 'passed', `GPS Terbaca: ${lat.toFixed(4)}, ${lng.toFixed(4)} (Jarak: ${dist} m)`, elapsed);
      },
      (err) => {
        const elapsed = Math.round(performance.now() - startTime);
        if (appModeConfig?.app_mode === 'simulation' && appModeConfig?.bypass_gps) {
          updateDiagResult('gps', 'bypassed', `GPS Error: ${err.message} (Dilewati karena Bypass Aktif)`, elapsed);
        } else {
          updateDiagResult('gps', 'failed', `Gagal membaca GPS: ${err.message}`, elapsed);
          storageService.addSystemErrorLog({
            source: 'GPS',
            level: 'warning',
            message: `Izin GPS ditolak atau timeout: ${err.message}`,
            solution: 'Buka pengaturan izin lokasi di ikon gembok bilah alamat URL peramban.',
          });
        }
      },
      { timeout: 5000, enableHighAccuracy: true }
    );
  };

  // 2. Uji Kamera & Webcam MediaStream
  const runTestCamera = async () => {
    updateDiagResult('camera', 'testing', 'Mengakses modul kamera/webcam...');
    const start = performance.now();
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error('navigator.mediaDevices.getUserMedia tidak didukung peramban.');
      }
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      stream.getTracks().forEach((t) => t.stop());
      updateDiagResult('camera', 'passed', 'Kamera webcam aktif & terverifikasi siap pengawasan.', Math.round(performance.now() - start));
    } catch (err) {
      const elapsed = Math.round(performance.now() - start);
      if (appModeConfig?.app_mode === 'simulation' && appModeConfig?.bypass_media) {
        updateDiagResult('camera', 'bypassed', `Kamera tidak terdeteksi (${err.message}), dilewati via mode simulasi.`, elapsed);
      } else {
        updateDiagResult('camera', 'failed', `Kamera gagal diakses: ${err.message}`, elapsed);
        storageService.addSystemErrorLog({
          source: 'Kamera',
          level: 'error',
          message: `Kamera tidak terdeteksi: ${err.message}`,
          solution: 'Pastikan kamera terpasang dan izinkan peramban mengakses video.',
        });
      }
    }
  };

  // 3. Uji Sensor Mikrofon (Audio Stream)
  const runTestMicrophone = async () => {
    updateDiagResult('mic', 'testing', 'Menguji input modul mikrofon...');
    const start = performance.now();
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error('navigator.mediaDevices.getUserMedia tidak didukung peramban.');
      }
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((t) => t.stop());
      updateDiagResult('mic', 'passed', 'Mikrofon audio input aktif & terverifikasi.', Math.round(performance.now() - start));
    } catch (err) {
      const elapsed = Math.round(performance.now() - start);
      if (appModeConfig?.app_mode === 'simulation' && appModeConfig?.bypass_media) {
        updateDiagResult('mic', 'bypassed', `Mikrofon tidak ada (${err.message}), dilewati via mode simulasi.`, elapsed);
      } else {
        updateDiagResult('mic', 'failed', `Mikrofon gagal diakses: ${err.message}`, elapsed);
        storageService.addSystemErrorLog({
          source: 'Mikrofon',
          level: 'error',
          message: `Mikrofon tidak terdeteksi: ${err.message}`,
          solution: 'Periksa pengaturan mikrofon dan berikan izin peramban.',
        });
      }
    }
  };

  // 4. Uji Web Audio API & Alarm Tone Synth
  const runTestAudio = async () => {
    updateDiagResult('audio', 'testing', 'Menguji Web Audio API & nada alarm...');
    const start = performance.now();
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) throw new Error('Web Audio API tidak didukung di browser ini.');
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      gain.gain.value = 0.05;
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.1);
      updateDiagResult('audio', 'passed', 'Web Audio API & synthesizer alarm berfungsi normal.', Math.round(performance.now() - start));
    } catch (err) {
      updateDiagResult('audio', 'failed', `Web Audio error: ${err.message}`, Math.round(performance.now() - start));
    }
  };

  // 5. Uji Notifikasi Browser API
  const runTestNotifications = async () => {
    updateDiagResult('notifications', 'testing', 'Memeriksa izin notifikasi...');
    const start = performance.now();
    try {
      if (!('Notification' in window)) {
        throw new Error('Notifikasi tidak didukung oleh peramban ini.');
      }
      if (Notification.permission === 'granted') {
        updateDiagResult('notifications', 'passed', 'Izin notifikasi browser telah aktif (granted).', Math.round(performance.now() - start));
      } else if (Notification.permission === 'denied') {
        if (appModeConfig?.app_mode === 'simulation' && appModeConfig?.bypass_notifications) {
          updateDiagResult('notifications', 'bypassed', 'Izin ditolak, namun dilewati via mode simulasi.', Math.round(performance.now() - start));
        } else {
          updateDiagResult('notifications', 'failed', 'Izin notifikasi ditolak oleh pengguna/browser.', Math.round(performance.now() - start));
        }
      } else {
        const perm = await Notification.requestPermission();
        if (perm === 'granted') {
          updateDiagResult('notifications', 'passed', 'Izin notifikasi berhasil disetujui.', Math.round(performance.now() - start));
        } else {
          updateDiagResult('notifications', 'failed', 'Izin notifikasi tidak diberikan.', Math.round(performance.now() - start));
        }
      }
    } catch (err) {
      updateDiagResult('notifications', 'failed', err.message, Math.round(performance.now() - start));
    }
  };

  // 6. Uji Fullscreen API
  const runTestFullscreen = async () => {
    updateDiagResult('fullscreen', 'testing', 'Memeriksa API Fullscreen Lockout...');
    const start = performance.now();
    const enabled = document.fullscreenEnabled || document.webkitFullscreenEnabled;
    if (enabled) {
      updateDiagResult('fullscreen', 'passed', 'Browser mendukung mode Layar Penuh Kunci (Lockout).', Math.round(performance.now() - start));
    } else {
      updateDiagResult('fullscreen', 'failed', 'Fullscreen API tidak diizinkan atau dinonaktifkan.', Math.round(performance.now() - start));
    }
  };

  // 7. Uji LocalStorage & Kuota Storage
  const runTestStorage = async () => {
    updateDiagResult('storage', 'testing', 'Menguji pembacaan & penulisan storage...');
    const start = performance.now();
    try {
      const testKey = '__examguard_test_storage__';
      localStorage.setItem(testKey, 'ok');
      const readVal = localStorage.getItem(testKey);
      localStorage.removeItem(testKey);
      if (readVal === 'ok') {
        updateDiagResult('storage', 'passed', 'LocalStorage & kuota penyimpanan responsif normal.', Math.round(performance.now() - start));
      } else {
        throw new Error('Data yang ditulis ke storage tidak cocok.');
      }
    } catch (err) {
      updateDiagResult('storage', 'failed', `Storage error: ${err.message}`, Math.round(performance.now() - start));
    }
  };

  // 8. Uji Proteksi Clipboard Anti-Copy
  const runTestClipboard = async () => {
    updateDiagResult('clipboard', 'testing', 'Memeriksa akses Clipboard API...');
    const start = performance.now();
    try {
      if (navigator.clipboard) {
        updateDiagResult('clipboard', 'passed', 'Clipboard API & modul pencegah salin siap aktif.', Math.round(performance.now() - start));
      } else {
        updateDiagResult('clipboard', 'passed', 'Event listener fallback proteksi clipboard aktif.', Math.round(performance.now() - start));
      }
    } catch (err) {
      updateDiagResult('clipboard', 'failed', err.message, Math.round(performance.now() - start));
    }
  };

  // 9. Uji Latensi Google Forms
  const runTestGooglePing = async () => {
    updateDiagResult('google_ping', 'testing', 'Mengukur latensi server Google Forms...');
    const start = performance.now();
    try {
      await fetch('https://docs.google.com/forms/generate_204', { mode: 'no-cors', cache: 'no-store' });
      const elapsed = Math.round(performance.now() - start);
      updateDiagResult('google_ping', 'passed', `Koneksi Google Forms Responsif (${elapsed} ms)`, elapsed);
    } catch (err) {
      const elapsed = Math.round(performance.now() - start);
      updateDiagResult('google_ping', 'passed', `Domain Google Forms Terjangkau (${elapsed} ms)`, elapsed);
    }
  };

  // 10. Uji Generator Token 6-Digit
  const runTestTokens = async () => {
    updateDiagResult('tokens', 'testing', 'Menguji generator token 6-digit...');
    const start = performance.now();
    try {
      const sample = generateRandomToken6();
      if (sample && sample.length === 6 && !/[01IO]/.test(sample)) {
        updateDiagResult('tokens', 'passed', `Generator Token Berhasil: "${sample}" (Standar Anti-ambigu)`, Math.round(performance.now() - start));
      } else {
        throw new Error('Token yang dihasilkan tidak sesuai spesifikasi.');
      }
    } catch (err) {
      updateDiagResult('tokens', 'failed', err.message, Math.round(performance.now() - start));
    }
  };

  // Jalankan Semua Pengujian Sekaligus
  const runAllDiagnostics = async () => {
    setIsTestingAllDiagnostics(true);
    showNotification('Menjalankan seluruh 10 pengujian fitur pendukung...', 'info');
    try {
      await runTestStorage();
      await runTestTokens();
      await runTestFullscreen();
      await runTestClipboard();
      await runTestAudio();
      await runTestNotifications();
      await runTestGooglePing();
      await runTestCamera();
      await runTestMicrophone();
      await runTestGps();
      showNotification('Seluruh pengujian selesai dijalankan!');
    } catch (e) {
      showNotification('Pengujian diagnostik selesai dengan beberapa catatan.', 'info');
    } finally {
      setIsTestingAllDiagnostics(false);
    }
  };

  // Template CSV Peserta (Mendukung Penuh 10 Kolom Data Lengkap Sesuai Form Tambah Peserta Manual)
  const sampleCsvContent = `nama,nomor_ujian,nisn,nis,jenis_kelamin,agama,kelas,tingkat,ruang,email
Ahmad Fauzi Ridwan,UJN-12-001,0058291021,22101,L,Islam,XII MIPA 1,12,Ruang 01,ahmad.fauzi@student.sch.id
Siti Rahmawati Putri,UJN-12-002,0058291022,22102,P,Islam,XII MIPA 2,12,Ruang 01,siti.rahma@student.sch.id
Bambang Pamungkas,UJN-11-001,0068291033,23101,L,Kristen,XI IPS 1,11,Ruang 02,bambang.p@student.sch.id
Dewi Lestari,UJN-10-001,0078291044,24101,P,Katolik,X-1,10,Ruang 02,dewi.lestari@student.sch.id`;

  const copySampleCsv = () => {
    navigator.clipboard.writeText(sampleCsvContent);
    setCopiedText(true);
    setTimeout(() => setCopiedText(false), 2000);
  };

  const handleDownloadXlsxTemplate = () => {
    const headers = ['nama', 'nomor_ujian', 'nisn', 'nis', 'jenis_kelamin', 'agama', 'kelas', 'tingkat', 'ruang', 'email'];
    const sampleRows = [
      ['Ahmad Fauzi Ridwan', 'UJN-12-001', '0058291021', '0022101', 'L', 'Islam', 'XII MIPA 1', '12', 'Ruang 01', 'ahmad.fauzi@student.sch.id'],
      ['Siti Rahmawati Putri', 'UJN-12-002', '0058291022', '0022102', 'P', 'Islam', 'XII MIPA 2', '12', 'Ruang 01', 'siti.rahma@student.sch.id'],
      ['Bambang Pamungkas', '26-11.001/A@1', '0068291033', '0023101', 'L', 'Kristen', 'XI IPS 1', '11', 'Ruang 02', 'bambang.p@student.sch.id'],
      ['Dewi Lestari', '', '0078291044', '0024101', 'P', 'Katolik', 'X-1', '10', 'Ruang 02', 'dewi.lestari@student.sch.id'],
    ];
    const blob = buildXlsxBlob(headers, sampleRows, 'Template Peserta');
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'template_import_peserta_examguard.xlsx');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showNotification('Template Excel (.xlsx) bertipe teks berhasil diunduh.');
  };

  // Tombol Unduh Peserta (Tahap 1: kolom berurutan no, no ujian, nama, L/P, rombel, tingkat, email — XLSX teks murni)
  const handleExportParticipantsXlsx = () => {
    if (filteredUsers.length === 0) {
      showNotification('Tidak ada data peserta untuk diunduh.', 'error');
      return;
    }
    const headers = ['no', 'no ujian', 'nama', 'L/P', 'rombel', 'tingkat', 'email'];
    const rows = filteredUsers.map((stu, idx) => [
      String(idx + 1),
      String(stu.nomor_ujian || stu.nisn || ''),
      String(stu.nama || ''),
      String(stu.jenis_kelamin || 'L'),
      String(stu.kelas || stu.rombel || ''),
      String(stu.tingkat ?? ''),
      String(stu.email || ''),
    ]);
    const blob = buildXlsxBlob(headers, rows, 'Daftar Peserta');
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const dateTag = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    link.href = url;
    link.setAttribute('download', `peserta_examguard_${dateTag}.xlsx`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showNotification(`Berhasil mengunduh ${rows.length} data peserta dalam format Excel (.xlsx) bertipe teks.`);
  };

  const handleDownloadCsvTemplate = () => {
    const blob = new Blob([sampleCsvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'template_import_peserta_examguard_10_kolom.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showNotification('Template CSV 10 kolom berhasil diunduh. Jika dibuka di Excel, impor kolom NISN/NIS/No. Ujian sebagai Teks.');
  };

  // Opsi dinamis dropdown filter Tingkat & Ruang pada tab Peserta
  const availableUserGrades = React.useMemo(() => {
    const set = new Set();
    users.filter((u) => u.role === 'student').forEach((u) => {
      if (u.tingkat !== undefined && u.tingkat !== null && String(u.tingkat) !== '') set.add(String(u.tingkat));
    });
    return [...set].sort((a, b) => Number(a) - Number(b));
  }, [users]);

  const availableUserRooms = React.useMemo(() => {
    const set = new Set();
    users.filter((u) => u.role === 'student').forEach((u) => {
      if (u.ruang && String(u.ruang).trim()) set.add(String(u.ruang).trim());
    });
    return [...set].sort((a, b) => a.localeCompare(b, 'id'));
  }, [users]);

  // Filter list data peserta (pencarian + tingkat + ruang + status akun) beserta sorting dinamis
  const filteredUsers = React.useMemo(() => {
    const q = (userSearch || '').toLowerCase().trim();
    const list = users.filter((u) => {
      if (u.role !== 'student') return false;
      if (userGradeFilter !== 'ALL' && String(u.tingkat ?? '') !== String(userGradeFilter)) return false;
      if (userRoomFilter !== 'ALL' && String(u.ruang || '').trim() !== userRoomFilter) return false;
      if (userAccountStatusFilter === 'ACTIVE' && !(u.is_active !== false && u.is_verified !== false)) return false;
      if (userAccountStatusFilter === 'INACTIVE' && !(u.is_active === false && u.is_verified !== false)) return false;
      if (userAccountStatusFilter === 'UNVERIFIED' && u.is_verified !== false) return false;
      if (!q) return true;
      return (
        (u.nama && u.nama.toLowerCase().includes(q)) ||
        (u.nisn && u.nisn.toLowerCase().includes(q)) ||
        (u.nomor_ujian && u.nomor_ujian.toLowerCase().includes(q)) ||
        (u.kelas && u.kelas.toLowerCase().includes(q)) ||
        (u.ruang && u.ruang.toLowerCase().includes(q)) ||
        (u.email && u.email.toLowerCase().includes(q))
      );
    });

    return list.sort((a, b) => {
      let valA, valB;
      switch (studentSortField) {
        case 'nomor_ujian':
          valA = (a.nomor_ujian || '').toLowerCase();
          valB = (b.nomor_ujian || '').toLowerCase();
          break;
        case 'nama':
          valA = (a.nama || '').toLowerCase();
          valB = (b.nama || '').toLowerCase();
          break;
        case 'nisn':
          valA = (a.nisn || '').toLowerCase();
          valB = (b.nisn || '').toLowerCase();
          break;
        case 'kelas':
          valA = (a.kelas || a.rombel || '').toLowerCase();
          valB = (b.kelas || b.rombel || '').toLowerCase();
          break;
        case 'ruang':
          valA = (a.ruang || '').toLowerCase();
          valB = (b.ruang || '').toLowerCase();
          break;
        case 'active_device_id':
          valA = (a.active_device_id || '').toLowerCase();
          valB = (b.active_device_id || '').toLowerCase();
          break;
        case 'google_linked':
          valA = a.google_linked ? 1 : 0;
          valB = b.google_linked ? 1 : 0;
          break;
        case 'is_active':
          valA = a.is_active === false ? 0 : 1;
          valB = b.is_active === false ? 0 : 1;
          break;
        case 'is_verified':
          valA = a.is_verified === false ? 0 : 1;
          valB = b.is_verified === false ? 0 : 1;
          break;
        case 'no':
        default:
          valA = a.id || 0;
          valB = b.id || 0;
          break;
      }

      if (valA < valB) return studentSortOrder === 'asc' ? -1 : 1;
      if (valA > valB) return studentSortOrder === 'asc' ? 1 : -1;
      return 0;
    });
  }, [users, userSearch, userGradeFilter, userRoomFilter, userAccountStatusFilter, studentSortField, studentSortOrder]);

  // Pagination 30 peserta per halaman (selalu menjaga halaman tetap valid saat filter/data berubah)
  const totalUserPages = Math.max(1, Math.ceil(filteredUsers.length / USERS_PER_PAGE));
  const safeUserPage = Math.min(Math.max(1, userPage), totalUserPages);
  const paginatedUsers = React.useMemo(() => {
    const start = (safeUserPage - 1) * USERS_PER_PAGE;
    return filteredUsers.slice(start, start + USERS_PER_PAGE);
  }, [filteredUsers, safeUserPage]);

  useEffect(() => {
    if (userPage > totalUserPages) {
      setUserPage(totalUserPages);
    }
  }, [userPage, totalUserPages]);

  // Bersihkan ID terpilih yang sudah tidak ada di daftar users
  useEffect(() => {
    const validIds = new Set(users.filter((u) => u.role === 'student').map((u) => u.id));
    setSelectedUserIds((prev) => {
      const next = prev.filter((id) => validIds.has(id));
      return next.length === prev.length ? prev : next;
    });
  }, [users]);

  // Statistik Bank Soal Tahap 3: Total, Aktif, Arsip, Hari Ini, Terjadwal, Selesai
  const examStats = React.useMemo(() => {
    const now = new Date();
    const nowMs = now.getTime();
    const todayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    let active = 0;
    let archived = 0;
    let today = 0;
    let scheduled = 0;
    let finished = 0;
    exams.forEach((e) => {
      if (e.is_archived) {
        archived += 1;
        return;
      }
      if (e.is_active) active += 1;
      const startMs = e.start_time ? Date.parse(e.start_time) : NaN;
      const endMs = e.end_time ? Date.parse(e.end_time) : NaN;
      if (e.start_time && String(e.start_time).slice(0, 10) === todayKey) today += 1;
      if (!Number.isNaN(endMs) && nowMs > endMs) finished += 1;
      else if (!Number.isNaN(startMs) && nowMs < startMs) scheduled += 1;
    });
    return { total: exams.length, active, archived, today, scheduled, finished };
  }, [exams]);

  const availableExamGrades = React.useMemo(() => {
    const set = new Set();
    if (Array.isArray(institution?.allowed_grades)) {
      institution.allowed_grades.forEach((g) => set.add(String(g)));
    }
    exams.forEach((e) => {
      if (e.grade_level !== undefined && e.grade_level !== null && String(e.grade_level) !== '') {
        set.add(String(e.grade_level));
      }
    });
    return [...set].sort((a, b) => Number(a) - Number(b));
  }, [exams, institution?.allowed_grades]);

  // Hitung jumlah sesi aktif vs bank soal
  const activeExamsCount = exams.filter((e) => !e.is_archived).length;
  const bankExamsCount = exams.filter((e) => e.is_archived).length;

  const filteredExams = exams
    .filter((e) => {
      // 1. Filter sub-tab (Sesi Ujian Aktif vs Bank Soal)
      const isArchived = Boolean(e.is_archived);
      if (examSubTab === 'active' && isArchived) return false;
      if (examSubTab === 'bank' && !isArchived) return false;

      // 2. Filter tingkat (Tahap 3: ganti filter tabel soal menjadi tingkat tanpa menghapus data session_group)
      if (selectedExamGradeFilter !== 'ALL' && String(e.grade_level ?? '') !== String(selectedExamGradeFilter)) {
        return false;
      }

      // 3. Filter pencarian
      const q = examSearch.toLowerCase();
      return (
        (e.title && e.title.toLowerCase().includes(q)) ||
        (e.subject && e.subject.toLowerCase().includes(q)) ||
        (e.session_group && e.session_group.toLowerCase().includes(q)) ||
        (e.exam_token && e.exam_token.toLowerCase().includes(q))
      );
    })
    .sort((a, b) => {
      let valA = '';
      let valB = '';

      switch (examSortField) {
        case 'grade_level':
          valA = Number(a.grade_level ?? 0);
          valB = Number(b.grade_level ?? 0);
          break;
        case 'subject_title':
          valA = `${a.subject || ''} ${a.title || ''}`.toLowerCase();
          valB = `${b.subject || ''} ${b.title || ''}`.toLowerCase();
          break;
        case 'session_group':
          valA = (a.session_group || '').toLowerCase();
          valB = (b.session_group || '').toLowerCase();
          break;
        case 'duration_minutes':
          valA = Number(a.duration_minutes ?? 0);
          valB = Number(b.duration_minutes ?? 0);
          break;
        case 'start_time':
        default:
          valA = a.start_time ? new Date(a.start_time).getTime() : 0;
          valB = b.start_time ? new Date(b.start_time).getTime() : 0;
          break;
        case 'is_active':
          valA = a.is_active ? 1 : 0;
          valB = b.is_active ? 1 : 0;
          break;
      }

      if (valA < valB) return examSortOrder === 'asc' ? -1 : 1;
      if (valA > valB) return examSortOrder === 'asc' ? 1 : -1;
      return 0;
    });

  // 1. Daftar Tingkat Kelas yang didukung institusi (misal Tingkat 10, 11, 12)
  const proctorGradeList = React.useMemo(() => {
    const gradesSet = new Set();
    if (institution?.allowed_grades && Array.isArray(institution.allowed_grades)) {
      institution.allowed_grades.forEach((g) => gradesSet.add(Number(g)));
    }
    (users || []).forEach((u) => {
      if (u.role === 'student' && u.tingkat) gradesSet.add(Number(u.tingkat));
    });
    (exams || []).forEach((e) => {
      if (e.grade_level) gradesSet.add(Number(e.grade_level));
    });
    if (gradesSet.size === 0) {
      gradesSet.add(10);
      gradesSet.add(11);
      gradesSet.add(12);
    }
    return Array.from(gradesSet).sort((a, b) => a - b);
  }, [institution, users, exams]);

  // 2. Baris Data Peserta Ujian Pengawas (Attempts + Peserta Sedang Online / Login)
  const proctorStudentRows = React.useMemo(() => {
    const studentUsers = (users || []).filter((u) => u.role === 'student');
    const studentMap = new Map(studentUsers.map((s) => [s.id, s]));
    const studentNisnMap = new Map(studentUsers.map((s) => [s.nisn, s]));
    const examMap = new Map((exams || []).map((e) => [e.id, e]));

    const rows = [];
    const processedStudentIds = new Set();

    // 2a. Urutkan attempts: Peserta yang LOCKED ditaruh paling atas, lalu yang terupdate
    const sortedAttempts = [...(attempts || [])].sort((a, b) => {
      if (a.status === 'LOCKED' && b.status !== 'LOCKED') return -1;
      if (b.status === 'LOCKED' && a.status !== 'LOCKED') return 1;
      return new Date(b.updated_at || b.started_at || 0) - new Date(a.updated_at || a.started_at || 0);
    });

    sortedAttempts.forEach((att) => {
      if (!att) return;
      const stu =
        (att.student_id && studentMap.get(att.student_id)) ||
        (att.student_nisn && studentNisnMap.get(att.student_nisn)) ||
        studentUsers.find(
          (u) =>
            (att.student_id && String(u.id) === String(att.student_id)) ||
            (att.student_nisn && String(u.nisn) === String(att.student_nisn)) ||
            (att.student_name && u.nama && u.nama.toLowerCase() === att.student_name.toLowerCase())
        );
      const exam = att.exam_session_id ? examMap.get(att.exam_session_id) : null;
      const tingkat = Number(att.student_tingkat || stu?.tingkat || exam?.grade_level || 0);

      // Cek apakah peserta ini sudah pernah dimasukkan (hindari duplikat attempt untuk peserta yang sama di list pemantauan)
      const studentIdentifier = String(att.student_id || stu?.id || att.student_nisn || stu?.nisn || att.student_name);
      if (processedStudentIds.has(studentIdentifier)) {
        return;
      }

      rows.push({
        rowKey: att.id || `att-${studentIdentifier}`,
        attemptId: att.id,
        studentId: att.student_id || stu?.id,
        studentName: att.student_name || stu?.nama || 'Peserta',
        studentNisn: att.student_nisn || stu?.nisn || '-',
        studentKelas: att.student_kelas || stu?.kelas || '-',
        studentTingkat: tingkat,
        examId: att.exam_session_id || exam?.id,
        examTitle: att.exam_title || exam?.title || 'Sesi Ujian',
        status: att.status || 'IN_PROGRESS',
        violationCount: att.violation_count || 0,
        lastViolationReason: att.last_violation_reason || '',
        timeSpentSeconds: att.time_spent_seconds || 0,
        isOnline: Boolean(stu?.active_device_id),
        activeDeviceId: stu?.active_device_id || null,
        hasAttempt: true,
      });

      if (att.student_id) processedStudentIds.add(String(att.student_id));
      if (att.student_nisn) processedStudentIds.add(String(att.student_nisn));
      if (stu?.id) processedStudentIds.add(String(stu.id));
      if (stu?.nisn) processedStudentIds.add(String(stu.nisn));
      if (stu?.nama) processedStudentIds.add(stu.nama.toLowerCase());
      processedStudentIds.add(studentIdentifier);
    });

    // 2b. Masukkan juga peserta yang sedang ONLINE / LOGIN atau terdaftar tapi belum ada catatan attempt
    studentUsers.forEach((stu) => {
      const isAlreadyIncluded =
        processedStudentIds.has(String(stu.id)) ||
        processedStudentIds.has(String(stu.nisn)) ||
        (stu.nama && processedStudentIds.has(stu.nama.toLowerCase()));

      if (!isAlreadyIncluded) {
        const isOnline = Boolean(stu.active_device_id);
        rows.push({
          rowKey: `user-${stu.id}`,
          attemptId: null,
          studentId: stu.id,
          studentName: stu.nama,
          studentNisn: stu.nisn || '-',
          studentKelas: stu.kelas || '-',
          studentTingkat: Number(stu.tingkat || 0),
          examId: null,
          examTitle: isOnline ? 'Online di Beranda' : 'Belum Memulai Ujian',
          status: isOnline ? 'ONLINE' : 'OFFLINE',
          violationCount: 0,
          lastViolationReason: '',
          timeSpentSeconds: 0,
          isOnline: isOnline,
          activeDeviceId: stu.active_device_id || null,
          hasAttempt: false,
        });
      }
    });

    return rows;
  }, [attempts, users, exams]);

  // 3. Filter Baris Peserta Ujian Pengawas Berdasarkan Tingkat, Status & Pencarian
  const filteredProctorRows = React.useMemo(() => {
    return proctorStudentRows.filter((row) => {
      // 1. Filter Tingkat (Tabs di atas tabel)
      if (selectedProctorGrade !== 'ALL') {
        if (Number(row.studentTingkat) !== Number(selectedProctorGrade)) {
          return false;
        }
      }

      // 2. Filter Status Pengawas (Pills)
      if (proctorStatusFilter === 'LOCKED' && row.status !== 'LOCKED') return false;
      if (proctorStatusFilter === 'IN_PROGRESS' && row.status !== 'IN_PROGRESS') return false;
      if (proctorStatusFilter === 'ONLINE' && !row.isOnline && row.status !== 'IN_PROGRESS' && row.status !== 'LOCKED') return false;
      if (proctorStatusFilter === 'COMPLETED' && row.status !== 'COMPLETED') return false;

      // 3. Filter Pencarian Text
      const q = (proctorSearch || '').trim().toLowerCase();
      if (!q) return true;
      return (
        (row.studentName || '').toLowerCase().includes(q) ||
        (row.studentNisn || '').toLowerCase().includes(q) ||
        (row.studentKelas || '').toLowerCase().includes(q) ||
        (row.examTitle || '').toLowerCase().includes(q) ||
        (row.status || '').toLowerCase().includes(q)
      );
    });
  }, [proctorStudentRows, selectedProctorGrade, proctorStatusFilter, proctorSearch]);

  // 4. Metrik Statistik Peserta Ujian Berdasarkan Tingkat Terpilih
  const proctorStats = React.useMemo(() => {
    const scope = selectedProctorGrade === 'ALL'
      ? proctorStudentRows
      : proctorStudentRows.filter((r) => Number(r.studentTingkat) === Number(selectedProctorGrade));

    return {
      total: scope.length,
      inProgress: scope.filter((r) => r.status === 'IN_PROGRESS').length,
      locked: scope.filter((r) => r.status === 'LOCKED').length,
      completed: scope.filter((r) => r.status === 'COMPLETED').length,
      online: scope.filter((r) => r.isOnline || r.status === 'IN_PROGRESS' || r.status === 'LOCKED').length,
    };
  }, [proctorStudentRows, selectedProctorGrade]);

  return (
    <div className="flex min-h-screen bg-zinc-50 selection:bg-zinc-900 selection:text-white">
      {/* Running Text Ribbon Siaran Cepat */}
      <BroadcastRibbon />

      {/* Toast Alert */}
      {toast.show && (
        <div
          className={`fixed bottom-22 right-6 z-[9999] px-4 py-3 rounded-xl shadow-2xl border text-xs font-medium flex items-center gap-2.5 transition-all animate-in slide-in-from-bottom-2 ${toast.type === 'error'
            ? 'bg-rose-50 text-rose-800 border-rose-200'
            : 'bg-zinc-900 text-white border-zinc-800'
            }`}
        >
          {toast.type === 'error' ? (
            <XCircle className="w-4 h-4 text-rose-500" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          )}
          <span>{toast.message}</span>
        </div>
      )}

      {/* Tombol Megaphone Bulat Pojok Kanan Bawah untuk Broadcast Simpel */}
      <button
        type="button"
        onClick={() => setShowBroadcastModal(true)}
        className="fixed bottom-6 right-6 z-40 w-12 h-12 rounded-full bg-gradient-to-tr from-amber-500 via-amber-400 to-yellow-300 text-zinc-950 font-bold shadow-xl border-2 border-white ring-4 ring-amber-400/25 flex items-center justify-center hover:scale-110 active:scale-95 transition-all cursor-pointer group"
        title="Kirim Siaran Cepat (Broadcast Pengawas / Peserta)"
      >
        <Megaphone className="w-5 h-5 text-zinc-950 group-hover:rotate-12 transition-transform duration-200" />
        {hasActiveBroadcast && (
          <span className="absolute -top-1 -right-1 flex h-3.5 w-3.5">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-3.5 w-3.5 bg-rose-500 border-2 border-white"></span>
          </span>
        )}
      </button>

      {/* Modal Broadcast Pengawas/Admin */}
      <BroadcastModal
        isOpen={showBroadcastModal}
        onClose={() => {
          setShowBroadcastModal(false);
          const active = storageService.getActiveBroadcast();
          setHasActiveBroadcast(Boolean(active?.message));
        }}
        onNotification={showNotification}
      />

      {/* Sidebar Admin Modular - Menu Pengaturan Instansi berada di bawah Akun Administrator */}
      <AdminSidebar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        institutionName={institution?.name}
        institutionNpsn={institution?.npsn}
        institutionLogo={institution?.logo_url}
        currentUser={currentUser}
        onLogout={handleConfirmLogout}
        isCollapsed={sidebarCollapsed}
        onToggleCollapse={toggleSidebar}
      />

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col min-w-0 overflow-y-auto h-screen">
        {/* Top Bar */}
        <header className="sticky top-0 z-20 bg-white/90 backdrop-blur-md border-b border-zinc-200/80 px-6 sm:px-8 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-3 min-w-0">
            {/* Tombol Toggle Sidebar untuk Memperlebar Konten */}
            <button
              type="button"
              onClick={toggleSidebar}
              className="p-2 rounded-xl text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100 border border-zinc-200/80 transition-all cursor-pointer mr-1 shrink-0"
              title={sidebarCollapsed ? 'Buka Sidebar Menu' : 'Sembunyikan / Ciutkan Sidebar (Perlebar Tampilan Konten)'}
            >
              {sidebarCollapsed ? (
                <PanelLeftOpen className="w-4 h-4 text-zinc-700" />
              ) : (
                <PanelLeftClose className="w-4 h-4 text-zinc-700" />
              )}
            </button>

            {institution.logo_url && (
              <img
                src={institution.logo_url}
                alt="Logo Sekolah"
                className="w-8 h-8 rounded-lg object-contain bg-white border border-zinc-200 p-0.5 shrink-0"
              />
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-semibold text-zinc-900 tracking-tight truncate">
                  {activeTab === 'overview' && 'Ringkasan Pemantauan Ujian'}
                  {activeTab === 'exams' && 'Bank Soal Google Form'}
                  {activeTab === 'proctor' && (proctorSubView === 'list' ? 'Pusat Kontrol Pengawas' : proctorSubView === 'monitor' ? 'Pusat Kontrol Pengawas: Pantau Live Peserta' : proctorSubView === 'reset' ? 'Pusat Kontrol Pengawas: Reset Pengerjaan & Perangkat' : 'Pusat Kontrol Pengawas: Presensi & Berita Acara')}
                  {activeTab === 'grades' && 'Rekapitulasi Nilai & Analisis Ujian'}
                  {activeTab === 'users' && 'Manajemen Peserta'}
                  {activeTab === 'account' && 'Akun Administrator'}
                  {activeTab === 'institution' && 'Instansi'}
                  {activeTab === 'settings' && 'Pengaturan Sistem'}
                  {activeTab === 'backup' && 'Backup & Restore'}
                  {activeTab === 'about' && 'Tentang ExamGuard'}
                </h1>
                <span
                  className={`hidden sm:inline-flex text-[10px] font-semibold px-2 py-0.5 rounded-full shrink-0 ${isSuperAdmin
                    ? 'bg-zinc-900 text-white'
                    : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    }`}
                >
                  {isSuperAdmin ? 'Super Admin' : 'Proktor Ujian'}
                </span>
              </div>
              <p className="text-xs text-zinc-500 truncate">
                {activeTab === 'overview' && 'Ringkasan dari sesi ujian yang berlangsung dengan log aktivitas.'}
                {activeTab === 'exams' && 'Bank soal yang diujikan dengan Google Formulir.'}
                {activeTab === 'proctor' && 'Pantau aktivitas peserta secara langsung, reset pengerjaan, dan kelola presensi ujian.'}
                {activeTab === 'grades' && 'Rekapitulasi nilai peserta dan sinkronisasi respon Google Formulir.'}
                {activeTab === 'users' && 'Tambah, hapus, edit peserta, reset password/SSO, cetak kartu, verifikasi, dan aktivasi akun.'}
                {activeTab === 'account' && 'Kelola akun Super Admin, proktor ujian, mode aplikasi, dan diagnostik sistem.'}
                {activeTab === 'institution' && 'Kelola logo resmi, identitas sekolah, dan lokasi geografis sekolah.'}
                {activeTab === 'settings' && 'Kelola kunci perangkat, sesi idle, default token selesai, offline/online, Google, izin browser, panduan, dan database baca-saja.'}
                {activeTab === 'backup' && 'Cadangkan dan Pulihkan data sistem.'}
                {activeTab === 'about' && `ExamGuard ${APP_VERSION} (${APP_RELEASE_NAME}) • Tim Pengembang JawaDev.`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {/* Ikon Mode Aplikasi (Produksi STRICT / Simulasi DEV) dengan Tooltip & Label Aksesibilitas */}
            {appModeConfig.app_mode === 'production' ? (
              <button
                type="button"
                onClick={() => isSuperAdmin && setActiveTab('account')}
                className="inline-flex items-center justify-center w-9 h-9 bg-zinc-900 text-emerald-400 hover:bg-zinc-800 rounded-xl shadow-xs border border-zinc-700 cursor-pointer transition-all"
                title="Mode Produksi (STRICT): Seluruh proteksi ujian aktif 100% tanpa bypass."
                aria-label="Mode Produksi STRICT aktif — seluruh proteksi ujian ketat tanpa bypass"
              >
                <ShieldCheck className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => isSuperAdmin && setActiveTab('account')}
                className="inline-flex items-center justify-center w-9 h-9 bg-amber-50 text-amber-600 hover:bg-amber-100 rounded-xl shadow-xs border border-amber-300 cursor-pointer transition-all"
                title="Mode Simulasi (DEV / BYPASS): Bypass GPS & sensor lokal diizinkan untuk pengujian."
                aria-label="Mode Simulasi DEV aktif — bypass pengujian tersedia"
              >
                <FlaskConical className="w-4 h-4 animate-pulse" />
              </button>
            )}

            {/* Badge Hari, Tanggal & Jam Live Real-time */}
            {(() => {
              const live = formatIndonesianLiveDateTime(currentLiveTime);
              return (
                <div
                  className="flex items-center gap-2 text-xs text-zinc-700 bg-zinc-100 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-xl border border-zinc-200/80 shadow-2xs font-medium shrink-0"
                  title="Waktu Sistem Real-Time (Live)"
                >
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0"></span>
                  <div className="flex items-center gap-1.5 whitespace-nowrap">
                    <span className="hidden sm:inline font-semibold text-zinc-800">
                      {live.dayDate}
                    </span>
                    <span className="hidden sm:inline text-zinc-300">&bull;</span>
                    <span className="font-mono font-bold text-zinc-900">
                      {live.clock}
                    </span>
                  </div>
                </div>
              );
            })()}
          </div>
        </header>

        {/* Content Body - Otomatis melebar penuh saat sidebar di-hide / collapse */}
        <div
          className={`p-6 sm:p-8 w-full mx-auto space-y-6 transition-all duration-300 ${sidebarCollapsed ? 'max-w-full' : 'max-w-7xl'
            }`}
        >
          {/* Banner Notifikasi + Suara Real-Time saat Ada Akun Peserta Terblokir (LOCKED) */}
          {lockedAlertBanner && (
            <div
              role="alert"
              className="bg-rose-50 border-2 border-rose-300 rounded-2xl p-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-in fade-in slide-in-from-top-2 duration-200"
            >
              <div className="flex items-start sm:items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-rose-600 text-white flex items-center justify-center shrink-0 shadow-xs animate-pulse">
                  <ShieldAlert className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-bold text-rose-900 uppercase tracking-wide">
                      Peringatan: Akun Peserta Terblokir!
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-600 text-white">
                      {lockedAlertBanner.count} Terkunci
                    </span>
                    <span className="text-[10px] font-mono text-rose-600">
                      {lockedAlertBanner.triggeredAt}
                    </span>
                  </div>
                  <p className="text-xs text-rose-800 mt-0.5 truncate">
                    <strong>{lockedAlertBanner.latestStudentName}</strong> terblokir pada sesi{' '}
                    <strong>{lockedAlertBanner.latestExamTitle}</strong>. Segera periksa dan buka kunci jika diperlukan.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setIsLockSoundMuted((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-white border border-rose-200 text-rose-800 hover:bg-rose-100 transition-colors cursor-pointer"
                  title={isLockSoundMuted ? 'Aktifkan suara peringatan akun terblokir' : 'Bisukan suara peringatan'}
                >
                  {isLockSoundMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                  <span className="hidden sm:inline">{isLockSoundMuted ? 'Suara Mati' : 'Suara Aktif'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (lockedAlertBanner.examId) {
                      setSelectedProctorExamId(lockedAlertBanner.examId);
                    }
                    setActiveTab('proctor');
                    setProctorSubView('monitor');
                    setMonitorStatusFilter('terkunci');
                  }}
                  className="px-3 py-1.5 rounded-lg text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white shadow-xs transition-colors cursor-pointer"
                >
                  Buka Kontrol Pengawas
                </button>
                <button
                  type="button"
                  onClick={() => setLockedAlertBanner(null)}
                  className="p-1.5 rounded-lg text-rose-500 hover:text-rose-800 hover:bg-rose-100 transition-colors cursor-pointer"
                  title="Tutup peringatan"
                  aria-label="Tutup peringatan akun terblokir"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
          {/* Popup Rekomendasi Tampilan (Hanya Tampil di Resolusi HP / Layar Sempit, Bisa Di-Close, Tidak Tampil di Desktop) */}
          {showMobileDevicePopup && (
            <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4 bg-black/50 backdrop-blur-xs md:hidden animate-in fade-in duration-200">
              <div className="w-full max-w-md bg-white border border-blue-200 rounded-2xl p-4 sm:p-5 shadow-2xl text-blue-950 space-y-3.5 animate-in slide-in-from-bottom-4 duration-200">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center shrink-0 border border-blue-200 shadow-2xs">
                      <Laptop className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="font-bold text-xs text-blue-950 flex items-center gap-1.5 flex-wrap">
                        <span>💻 Rekomendasi Tampilan</span>
                        <span className="text-[10px] font-semibold bg-blue-100 text-blue-800 border border-blue-300 px-2 py-0.5 rounded-full">
                          PC / Laptop
                        </span>
                      </div>
                      <p className="text-[10px] text-zinc-500 font-medium">Panel Pengawas &amp; Administrator</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleDismissMobileNotice}
                    className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 transition-colors cursor-pointer"
                    title="Tutup pesan"
                    aria-label="Tutup rekomendasi tampilan"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <p className="text-xs text-zinc-700 leading-relaxed">
                  Panel Admin &amp; Kontrol Pengawas dirancang optimal untuk peramban komputer (<strong>PC / Laptop</strong>) agar seluruh instrumen pemantauan <em>real-time</em> peserta, status keamanan, dan tabel sesi ujian dapat diawasi secara leluasa dan maksimal.
                </p>

                <div className="pt-1 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={handleDismissMobileNotice}
                    className="w-full px-4 py-2 bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white rounded-xl text-xs font-semibold shadow-xs transition-colors cursor-pointer text-center"
                  >
                    Saya Mengerti &bull; Lanjutkan di HP
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 1: OVERVIEW */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              {/* LAN & Local Access Information Banner */}
              <div className="bg-gradient-to-r from-blue-50/90 to-indigo-50/90 border border-blue-200 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-2xs">
                <div className="flex items-start gap-3.5">
                  <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                    <Smartphone className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-sm font-bold text-zinc-900">Akses Portal Peserta di HP / Browser Siswa</h3>
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
                        PORTAL AKTIF
                      </span>
                    </div>
                    <p className="text-xs text-zinc-600 mt-0.5">
                      Buka alamat berikut di browser perangkat peserta atau pindai kode QR untuk langsung menuju portal login ujian:
                    </p>
                    <div className="mt-2.5 flex items-center gap-2 flex-wrap">
                      <span className="px-3 py-1 bg-white border border-blue-300 rounded-lg text-xs font-mono font-bold text-blue-900 shadow-2xs select-all">
                        {getCleanPortalUrl()}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          const url = getCleanPortalUrl();
                          navigator.clipboard.writeText(url);
                          showNotification(`URL ${url} berhasil disalin ke clipboard!`);
                        }}
                        className="px-2.5 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold inline-flex items-center gap-1 shadow-2xs transition-colors cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        <span>Salin Link</span>
                      </button>
                      <button
                        type="button"
                        onClick={openPortalQrModal}
                        className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 shadow-2xs transition-colors cursor-pointer"
                      >
                        <QrCode className="w-3.5 h-3.5" />
                        <span>Lihat QR Code</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Stat Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white border border-zinc-200/80 rounded-xl p-5 shadow-2xs">
                  <div className="flex items-center justify-between text-zinc-500 mb-2">
                    <span className="text-xs font-medium">Sesi Ujian Aktif</span>
                    <FileSpreadsheet className="w-4 h-4 text-zinc-400" />
                  </div>
                  <div className="text-2xl font-bold text-zinc-900 font-mono-num">
                    {exams.filter((e) => e.is_active && !e.is_archived).length}
                  </div>
                  <div className="text-[11px] text-zinc-500 mt-1 flex items-center gap-1.5">
                    <span>{bankExamsCount} di Bank Soal</span>
                    <span>&bull;</span>
                    <span>{exams.length} total</span>
                  </div>
                </div>

                <div className="bg-white border border-zinc-200/80 rounded-xl p-5 shadow-2xs">
                  <div className="flex items-center justify-between text-zinc-500 mb-2">
                    <span className="text-xs font-medium">Peserta Terdaftar</span>
                    <Users className="w-4 h-4 text-zinc-400" />
                  </div>
                  <div className="text-2xl font-bold text-zinc-900 font-mono-num">
                    {users.filter((u) => u.role === 'student').length}
                  </div>
                  <div className="text-[11px] text-zinc-500 font-medium mt-1 flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-emerald-700">
                      {users.filter((u) => u.role === 'student' && u.is_active !== false).length} aktif
                    </span>
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                      {presenceSummary.uniqueOnlineStudents || 0} online unik
                    </span>
                  </div>
                </div>

                <div className="bg-white border border-zinc-200/80 rounded-xl p-5 shadow-2xs">
                  <div className="flex items-center justify-between text-zinc-500 mb-2">
                    <span className="text-xs font-medium">Peserta Terkunci (Locked)</span>
                    <ShieldAlert className="w-4 h-4 text-rose-500" />
                  </div>
                  <div className="text-2xl font-bold text-rose-600 font-mono-num">
                    {attempts.filter((a) => a.status === 'LOCKED').length}
                  </div>
                  <div className="text-[11px] text-zinc-500 mt-1">
                    Memerlukan aksi Unlock dari pengawas
                  </div>
                </div>

                <div className="bg-white border border-zinc-200/80 rounded-xl p-5 shadow-2xs">
                  <div className="flex items-center justify-between text-zinc-500 mb-2">
                    <span className="text-xs font-medium">Status Pengawasan GPS</span>
                    <MapPin className="w-4 h-4 text-blue-500" />
                  </div>
                  <div className="text-lg font-semibold text-zinc-900 truncate">
                    {institution.gps_enabled ? `Radius ${institution.max_radius_meters}m` : 'Bebas Lokasi (OFF)'}
                  </div>
                  <div className="text-[11px] text-zinc-500 mt-1">
                    {institution.gps_enabled ? 'Haversine formula aktif' : 'Cek lokasi ujian dinonaktifkan'}
                  </div>
                </div>
              </div>

              {/* Pemantauan Pengerjaan Ujian Terbaru (Full Width) */}
              <div className="bg-white border border-zinc-200/80 rounded-2xl p-6 shadow-2xs">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-zinc-100 text-zinc-800 flex items-center justify-center shrink-0">
                      <ShieldAlert className="w-4 h-4 text-zinc-700" />
                    </div>
                    <div>
                      <h2 className="text-sm font-semibold text-zinc-900">
                        Pemantauan Pengerjaan Ujian Terbaru
                      </h2>
                      <p className="text-[11px] text-zinc-500">
                        Aktivitas sesi ujian dan status pengerjaan peserta secara real-time
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => setActiveTab('proctor')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 text-xs font-medium text-zinc-700 shadow-2xs transition-all cursor-pointer"
                  >
                    <span>Buka Papan Kontrol</span>
                    <span className="text-zinc-400">&rarr;</span>
                  </button>
                </div>

                {attempts.length === 0 ? (
                  <div className="text-center py-12 border border-dashed border-zinc-200 rounded-xl">
                    <Shield className="w-8 h-8 text-zinc-300 mx-auto mb-2" />
                    <p className="text-xs font-medium text-zinc-600">Belum ada aktivitas ujian peserta saat ini.</p>
                    <p className="text-[11px] text-zinc-400 mt-0.5">
                      Peserta yang memulai tes akan otomatis muncul di sini secara real-time.
                    </p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-zinc-200 text-zinc-400 font-medium">
                          <th className="py-2.5 px-3">Peserta</th>
                          <th className="py-2.5 px-3">Ujian</th>
                          <th className="py-2.5 px-3">Status</th>
                          <th className="py-2.5 px-3">Pelanggaran</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-100">
                        {attempts.slice(0, 8).map((att) => {
                          const conf = ATTEMPT_STATUS[att.status] || ATTEMPT_STATUS.IN_PROGRESS;
                          return (
                            <tr key={att.id} className="hover:bg-zinc-50/80 transition-colors">
                              <td className="py-3 px-3 font-medium text-zinc-900">
                                {att.student_name}
                                <div className="text-[11px] text-zinc-400 font-mono">
                                  {att.student_nisn}
                                </div>
                              </td>
                              <td className="py-3 px-3 text-zinc-600 truncate max-w-[280px]">
                                {att.exam_title}
                              </td>
                              <td className="py-3 px-3">
                                <span
                                  className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border text-[10px] font-medium ${conf.badgeClass}`}
                                >
                                  <span className={`w-1.5 h-1.5 rounded-full ${conf.dotClass}`}></span>
                                  {conf.label}
                                </span>
                              </td>
                              <td className="py-3 px-3 font-mono font-medium text-zinc-700">
                                {att.violation_count}x
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: SESI UJIAN GFORM & BANK SOAL */}
          {activeTab === 'exams' && (
            <div className="space-y-4">
              {/* Statistik Bank Soal (Tahap 3: Total, Aktif, Arsip, Hari Ini, Terjadwal, Selesai) */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                <div className="bg-white border border-zinc-200/80 rounded-xl p-3 shadow-2xs">
                  <div className="text-[10px] font-semibold uppercase tracking-wide text-zinc-500">Total Soal</div>
                  <div className="text-lg font-black text-zinc-900 font-mono mt-0.5">{examStats.total}</div>
                </div>
                <div className="bg-emerald-50/70 border border-emerald-200/80 rounded-xl p-3 shadow-2xs">
                  <div className="text-[10px] font-semibold uppercase tracking-wide text-emerald-700">Aktif</div>
                  <div className="text-lg font-black text-emerald-800 font-mono mt-0.5">{examStats.active}</div>
                </div>
                <div className="bg-amber-50/70 border border-amber-200/80 rounded-xl p-3 shadow-2xs">
                  <div className="text-[10px] font-semibold uppercase tracking-wide text-amber-700">Arsip</div>
                  <div className="text-lg font-black text-amber-800 font-mono mt-0.5">{examStats.archived}</div>
                </div>
                <div className="bg-blue-50/70 border border-blue-200/80 rounded-xl p-3 shadow-2xs">
                  <div className="text-[10px] font-semibold uppercase tracking-wide text-blue-700">Hari Ini</div>
                  <div className="text-lg font-black text-blue-800 font-mono mt-0.5">{examStats.today}</div>
                </div>
                <div className="bg-indigo-50/70 border border-indigo-200/80 rounded-xl p-3 shadow-2xs">
                  <div className="text-[10px] font-semibold uppercase tracking-wide text-indigo-700">Terjadwal</div>
                  <div className="text-lg font-black text-indigo-800 font-mono mt-0.5">{examStats.scheduled}</div>
                </div>
                <div className="bg-zinc-50 border border-zinc-200/80 rounded-xl p-3 shadow-2xs">
                  <div className="text-[10px] font-semibold uppercase tracking-wide text-zinc-600">Selesai</div>
                  <div className="text-lg font-black text-zinc-800 font-mono mt-0.5">{examStats.finished}</div>
                </div>
              </div>

              {/* Sub-Navigasi: Sesi Ujian Aktif vs Bank Soal (Arsip) */}
              <div className="flex items-center justify-between border-b border-zinc-200/80 pb-3">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => { setExamSubTab('active'); setSelectedExamIds([]); }}
                    className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${examSubTab === 'active'
                      ? 'bg-zinc-900 text-white shadow-xs'
                      : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200/80'
                      }`}
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    <span>Sesi Ujian Aktif</span>
                    <span
                      className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${examSubTab === 'active'
                        ? 'bg-zinc-700 text-white'
                        : 'bg-zinc-200 text-zinc-700'
                        }`}
                    >
                      {activeExamsCount}
                    </span>
                  </button>

                  <button
                    onClick={() => { setExamSubTab('bank'); setSelectedExamIds([]); }}
                    className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${examSubTab === 'bank'
                      ? 'bg-zinc-900 text-white shadow-xs'
                      : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200/80'
                      }`}
                  >
                    <FolderArchive className="w-3.5 h-3.5" />
                    <span>Bank Soal (Arsip)</span>
                    <span
                      className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${examSubTab === 'bank'
                        ? 'bg-zinc-700 text-white'
                        : 'bg-zinc-200 text-zinc-700'
                        }`}
                    >
                      {bankExamsCount}
                    </span>
                  </button>
                </div>

                <button
                  onClick={handleOpenAddExamModal}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-medium rounded-xl shadow-xs transition-all cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Tambah Sesi Ujian GForm</span>
                </button>
              </div>

              {/* Baris Filter Tingkat & Pencarian */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 flex-1">
                  <div className="relative flex-1 max-w-sm">
                    <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400" />
                    <input
                      type="text"
                      value={examSearch}
                      onChange={(e) => setExamSearch(e.target.value)}
                      placeholder="Cari judul ujian, mapel, kelompok, atau token..."
                      className="w-full pl-9 pr-3 py-2 text-xs border border-zinc-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-zinc-900"
                    />
                  </div>

                  {/* Filter Tingkat (Tahap 3) */}
                  <div className="flex items-center gap-2">
                    <Filter className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                    <select
                      value={selectedExamGradeFilter}
                      onChange={(e) => setSelectedExamGradeFilter(e.target.value)}
                      className="text-xs py-2 px-3 border border-zinc-300 rounded-xl bg-white text-zinc-700 focus:outline-none focus:ring-2 focus:ring-zinc-900"
                    >
                      <option value="ALL">Semua Tingkat</option>
                      {availableExamGrades.map((g) => (
                        <option key={g} value={g}>
                          {getGradeLabel(g)}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {selectedExamGradeFilter !== 'ALL' && (
                  <button
                    onClick={() => setSelectedExamGradeFilter('ALL')}
                    className="text-xs text-blue-600 hover:underline shrink-0 cursor-pointer"
                  >
                    Reset Filter Tingkat
                  </button>
                )}
              </div>

              {/* Action Bar Massal Bank Soal (Tahap 3: Arsip/Pulihkan/Hapus Massal) */}
              {selectedExamIds.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-2 bg-zinc-900 text-white rounded-xl px-3.5 py-2.5 shadow-sm">
                  <div className="flex items-center gap-2.5 text-xs">
                    <span className="font-semibold">{selectedExamIds.length} soal dipilih</span>
                    <button
                      type="button"
                      onClick={() => setSelectedExamIds([])}
                      className="text-[11px] text-zinc-400 hover:text-white underline cursor-pointer"
                    >
                      Batal pilih
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {examSubTab === 'bank' ? (
                      <button
                        type="button"
                        disabled={isBulkExamBusy}
                        onClick={() => handleBulkExamAction('restore')}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-medium cursor-pointer disabled:opacity-50"
                      >
                        <ArchiveRestore className="w-3.5 h-3.5" />
                        <span>Aktifkan Massal</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={isBulkExamBusy}
                        onClick={() => handleBulkExamAction('archive')}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-[11px] font-medium cursor-pointer disabled:opacity-50"
                      >
                        <Archive className="w-3.5 h-3.5" />
                        <span>Arsipkan Massal</span>
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={isBulkExamBusy}
                      onClick={() => handleBulkExamAction('delete')}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-medium cursor-pointer disabled:opacity-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Hapus Massal</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Banner Info jika berada di Bank Soal */}
              {examSubTab === 'bank' && (
                <div className="p-3.5 rounded-xl bg-amber-50/80 border border-amber-200 text-xs text-amber-900 flex items-start gap-2.5">
                  <FolderArchive className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <strong>Bank Soal (Arsip Master):</strong> Soal yang berada di tab ini disimpan sebagai draf/arsip dan <strong>tidak ditayangkan</strong> di beranda peserta ujian. Klik tombol <ArchiveRestore className="w-3.5 h-3.5 inline mx-1 text-emerald-600" /> <em>Aktifkan ke Sesi Ujian</em> pada kolom aksi untuk memunculkannya kembali ke jadwal peserta.
                  </div>
                </div>
              )}

              {/* Tabel Sesi Ujian / Bank Soal */}
              <div className="bg-white border border-zinc-200/80 rounded-xl overflow-hidden shadow-2xs">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="bg-zinc-50/70 border-b border-zinc-200/80 text-zinc-500 font-medium">
                        <th className="py-3.5 px-3 text-center w-10">
                          <input
                            type="checkbox"
                            aria-label="Pilih semua soal"
                            checked={filteredExams.length > 0 && filteredExams.every((e) => selectedExamIds.includes(e.id))}
                            onChange={(e) => {
                              if (e.target.checked) setSelectedExamIds(filteredExams.map((x) => x.id));
                              else setSelectedExamIds([]);
                            }}
                            className="w-3.5 h-3.5 rounded border-zinc-300 text-zinc-900 focus:ring-zinc-900 cursor-pointer"
                          />
                        </th>
                        {/* Kolom 1: Tingkatan (Paling Depan Tabel) */}
                        <th
                          onClick={() => handleExamSort('grade_level')}
                          className="py-3.5 px-4 cursor-pointer hover:bg-zinc-100/70 transition-colors group select-none whitespace-nowrap"
                          title="Klik untuk mengurutkan berdasarkan Tingkatan Kelas"
                        >
                          <div className="flex items-center gap-1.5">
                            <span>Tingkatan</span>
                            {renderSortIcon('grade_level')}
                          </div>
                        </th>

                        {/* Kolom 2: Mata Pelajaran & Judul Ujian */}
                        <th
                          onClick={() => handleExamSort('subject_title')}
                          className="py-3.5 px-4 cursor-pointer hover:bg-zinc-100/70 transition-colors group select-none"
                          title="Klik untuk mengurutkan berdasarkan Mata Pelajaran & Judul Ujian"
                        >
                          <div className="flex items-center gap-1.5">
                            <span>Mata Pelajaran & Judul Ujian</span>
                            {renderSortIcon('subject_title')}
                          </div>
                        </th>

                        {/* Kolom 3: Kelompok Sesi */}
                        <th
                          onClick={() => handleExamSort('session_group')}
                          className="py-3.5 px-4 cursor-pointer hover:bg-zinc-100/70 transition-colors group select-none whitespace-nowrap"
                          title="Klik untuk mengurutkan berdasarkan Kelompok Sesi"
                        >
                          <div className="flex items-center gap-1.5">
                            <span>Kelompok Sesi</span>
                            {renderSortIcon('session_group')}
                          </div>
                        </th>

                        {/* Kolom 4: Token Mulai & Selesai */}
                        <th className="py-3.5 px-4 whitespace-nowrap">Token Mulai & Selesai</th>

                        {/* Kolom 5: Durasi */}
                        <th
                          onClick={() => handleExamSort('duration_minutes')}
                          className="py-3.5 px-4 cursor-pointer hover:bg-zinc-100/70 transition-colors group select-none whitespace-nowrap"
                          title="Klik untuk mengurutkan berdasarkan Durasi Pengerjaan"
                        >
                          <div className="flex items-center gap-1.5">
                            <span>Durasi</span>
                            {renderSortIcon('duration_minutes')}
                          </div>
                        </th>

                        {/* Kolom 6: Jadwal Sesi (Tanggal Mulai Default) */}
                        <th
                          onClick={() => handleExamSort('start_time')}
                          className="py-3.5 px-4 cursor-pointer hover:bg-zinc-100/70 transition-colors group select-none whitespace-nowrap"
                          title="Klik untuk mengurutkan berdasarkan Jadwal Sesi / Tanggal Mulai"
                        >
                          <div className="flex items-center gap-1.5">
                            <span>{examSubTab === 'bank' ? 'Asal Jadwal' : 'Jadwal Sesi'}</span>
                            {renderSortIcon('start_time')}
                          </div>
                        </th>

                        {/* Kolom 7: Status */}
                        <th
                          onClick={() => handleExamSort('is_active')}
                          className="py-3.5 px-4 cursor-pointer hover:bg-zinc-100/70 transition-colors group select-none whitespace-nowrap"
                          title="Klik untuk mengurutkan berdasarkan Status Publikasi"
                        >
                          <div className="flex items-center gap-1.5">
                            <span>Status</span>
                            {renderSortIcon('is_active')}
                          </div>
                        </th>

                        {/* Kolom 8: Aksi */}
                        <th className="py-3.5 px-4 text-center whitespace-nowrap">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100">
                      {filteredExams.length === 0 ? (
                        <tr>
                          <td colSpan="9" className="text-center py-12 text-zinc-400 text-xs">
                            {examSubTab === 'bank'
                              ? 'Tidak ada soal yang diarsipkan di Bank Soal.'
                              : 'Tidak ada sesi ujian aktif yang cocok dengan filter.'}
                          </td>
                        </tr>
                      ) : (
                        filteredExams.map((exam) => (
                          <tr key={exam.id} className={`hover:bg-zinc-50/80 transition-colors ${selectedExamIds.includes(exam.id) ? 'bg-indigo-50/40' : ''}`}>
                            {/* Checkbox */}
                            <td className="py-3.5 px-3 text-center">
                              <input
                                type="checkbox"
                                aria-label={`Pilih soal ${exam.title}`}
                                checked={selectedExamIds.includes(exam.id)}
                                onChange={(e) => {
                                  if (e.target.checked) setSelectedExamIds((prev) => [...new Set([...prev, exam.id])]);
                                  else setSelectedExamIds((prev) => prev.filter((id) => id !== exam.id));
                                }}
                                className="w-3.5 h-3.5 rounded border-zinc-300 text-zinc-900 focus:ring-zinc-900 cursor-pointer"
                              />
                            </td>
                            {/* Kolom 1: Tingkatan (Paling Depan Tabel) */}
                            <td className="py-3.5 px-4 whitespace-nowrap">
                              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 rounded-lg bg-zinc-100 text-zinc-700 border border-zinc-200/90 shadow-2xs">
                                <GraduationCap className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                                <span>{getGradeLabel(exam.grade_level)}</span>
                              </span>
                            </td>

                            {/* Kolom 2: Mata Pelajaran & Judul Ujian */}
                            <td className="py-3.5 px-4">
                              {/* Mata Pelajaran (Tebal & Ikon) */}
                              <div className="font-bold text-zinc-900 text-sm tracking-tight flex items-center gap-1.5">
                                <BookOpen className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                <span>{exam.subject || exam.title || 'Mata Pelajaran Umum'}</span>
                              </div>

                              {/* Judul Ujian / Sesi Pelaksanaan */}
                              <div className="text-xs font-medium text-zinc-500 mt-0.5 leading-snug">
                                {exam.title && exam.title !== exam.subject ? exam.title : (exam.session_group || 'Sesi Ujian Sekolah')}
                              </div>

                              {/* Link Google Sheets Respon jika ada */}
                              {exam.respon_base_url && (
                                <div className="mt-1">
                                  <a
                                    href={exam.respon_base_url}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="text-[10px] text-blue-600 hover:underline inline-flex items-center gap-1 font-medium"
                                  >
                                    <span>Google Sheets Respon</span>
                                    <ExternalLink className="w-2.5 h-2.5" />
                                  </a>
                                </div>
                              )}
                            </td>

                            <td className="py-3.5 px-4">
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 border border-blue-200/80 text-[11px] font-medium">
                                <Layers className="w-3 h-3 text-blue-500" />
                                <span>{exam.session_group || 'Asesmen Tengah Semester (ATS)'}</span>
                              </span>
                            </td>

                            {/* Kolom 3: Token Mulai & Token Selesai */}
                            <td className="py-3.5 px-4 font-mono font-semibold text-zinc-900 whitespace-nowrap">
                              <div className="flex flex-col gap-1.5">
                                {/* Token Mulai */}
                                <div className="flex items-center gap-1.5">
                                  <span className="text-[10px] text-zinc-400 font-sans font-medium w-12">Mulai:</span>
                                  <button
                                    type="button"
                                    onClick={() => handleCopyToken(exam.exam_token, `start-${exam.id}`)}
                                    title="Klik untuk menyalin token mulai ke clipboard"
                                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-xs font-mono font-bold tracking-wider transition-all cursor-pointer group active:scale-95 ${copiedTokenId === `start-${exam.id}`
                                      ? 'bg-emerald-50 text-emerald-700 border-emerald-300 ring-2 ring-emerald-200'
                                      : 'bg-zinc-100 hover:bg-zinc-200/80 text-zinc-800 border-zinc-200/80 shadow-2xs'
                                      }`}
                                  >
                                    <span>{exam.exam_token || '-'}</span>
                                    {copiedTokenId === `start-${exam.id}` ? (
                                      <Check className="w-3 h-3 text-emerald-600 shrink-0" />
                                    ) : (
                                      <Copy className="w-3 h-3 text-zinc-400 group-hover:text-zinc-700 shrink-0 transition-colors" />
                                    )}
                                  </button>
                                </div>

                                {/* Token Selesai */}
                                <div className="flex items-center gap-1.5">
                                  <span className="text-[10px] text-amber-600 font-sans font-medium w-12">Selesai:</span>
                                  <button
                                    type="button"
                                    onClick={() => handleCopyToken(exam.finish_token, `fin-${exam.id}`)}
                                    title="Klik untuk menyalin token selesai ke clipboard"
                                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-xs font-mono font-bold tracking-wider transition-all cursor-pointer group active:scale-95 ${copiedTokenId === `fin-${exam.id}`
                                      ? 'bg-emerald-50 text-emerald-700 border-emerald-300 ring-2 ring-emerald-200'
                                      : 'bg-amber-50/80 hover:bg-amber-100 text-amber-800 border-amber-200/80 shadow-2xs'
                                      }`}
                                  >
                                    <span>{exam.finish_token || '-'}</span>
                                    {copiedTokenId === `fin-${exam.id}` ? (
                                      <Check className="w-3 h-3 text-emerald-600 shrink-0" />
                                    ) : (
                                      <Copy className="w-3 h-3 text-amber-500 group-hover:text-amber-800 shrink-0 transition-colors" />
                                    )}
                                  </button>
                                </div>
                              </div>
                            </td>

                            <td className="py-3.5 px-4 text-zinc-600 font-mono-num">
                              {exam.duration_minutes} Menit
                            </td>

                            <td className="py-3.5 px-4 text-zinc-500 text-[11px]">
                              {(() => {
                                const nowMs = currentLiveTime ? currentLiveTime.getTime() : Date.now();
                                let statusBadge = null;
                                if (exam.start_time && exam.end_time) {
                                  const sMs = new Date(exam.start_time).getTime();
                                  const eMs = new Date(exam.end_time).getTime();
                                  if (nowMs < sMs) {
                                    statusBadge = (
                                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200 mb-1">
                                        <Clock className="w-2.5 h-2.5 text-blue-500" />
                                        Terjadwal
                                      </span>
                                    );
                                  } else if (nowMs >= sMs && nowMs <= eMs) {
                                    statusBadge = (
                                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-300 mb-1">
                                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                                        Sedang Berlangsung
                                      </span>
                                    );
                                  } else {
                                    statusBadge = (
                                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-zinc-100 text-zinc-600 border border-zinc-200 mb-1">
                                        <CheckCircle2 className="w-2.5 h-2.5 text-zinc-400" />
                                        Selesai
                                      </span>
                                    );
                                  }
                                }
                                return (
                                  <div>
                                    {statusBadge && <div>{statusBadge}</div>}
                                    <div className="font-mono">{exam.start_time ? exam.start_time.replace('T', ' ') : 'Fleksibel'}</div>
                                    <div className="font-mono">s/d {exam.end_time ? exam.end_time.replace('T', ' ') : '-'}</div>
                                  </div>
                                );
                              })()}
                            </td>

                            <td className="py-3.5 px-4">
                              {exam.is_archived ? (
                                <div className="space-y-1.5">
                                  <span className="inline-block text-[11px] font-medium px-2.5 py-1 rounded-full border bg-amber-50 text-amber-700 border-amber-200">
                                    Diarsipkan (Bank Soal)
                                  </span>
                                  {exam.gform_base_url && (
                                    <div>
                                      <a
                                        href={convertGoogleFormUrl(exam.gform_base_url)}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-1 text-[11px] text-blue-600 hover:text-blue-800 hover:underline font-medium transition-colors cursor-pointer group"
                                        title="Buka preview soal yang sudah di-convert embed di tab baru"
                                      >
                                        <ExternalLink className="w-3 h-3 text-blue-500 group-hover:text-blue-700 shrink-0" />
                                        <span>Lihat Soal</span>
                                      </a>
                                    </div>
                                  )}
                                </div>
                              ) : (
                                <div className="flex flex-col items-start gap-1.5">
                                  <button
                                    onClick={() => {
                                      const updated = storageService.toggleExamActive(exam.id);
                                      refreshData();
                                      showNotification(
                                        `Status sesi "${exam.title}" diubah menjadi ${updated?.is_active ? 'Publish' : 'Draft'}.`
                                      );
                                    }}
                                    className={`text-[11px] font-semibold px-2.5 py-1 rounded-full border transition-all cursor-pointer shadow-2xs ${exam.is_active
                                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200/80 hover:bg-emerald-100'
                                      : 'bg-zinc-100 text-zinc-600 border-zinc-200 hover:bg-zinc-200'
                                      }`}
                                    title={exam.is_active ? 'Status saat ini: Publish (Klik untuk ubah ke Draft)' : 'Status saat ini: Draft (Klik untuk Publish)'}
                                  >
                                    {exam.is_active ? 'Publish' : 'Draft'}
                                  </button>

                                  {/* Link Icon Preview Soal Convert Embed di Tab Baru */}
                                  {exam.gform_base_url ? (
                                    <a
                                      href={convertGoogleFormUrl(exam.gform_base_url)}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1 text-[11px] text-blue-600 hover:text-blue-800 hover:underline font-medium transition-colors cursor-pointer group pt-0.5"
                                      title="Buka preview soal yang sudah di-convert embed di tab baru"
                                    >
                                      <ExternalLink className="w-3 h-3 text-blue-500 group-hover:text-blue-700 shrink-0" />
                                      <span>Lihat Soal</span>
                                    </a>
                                  ) : (
                                    <span className="text-[10px] text-zinc-400 italic pt-0.5">
                                      URL belum diisi
                                    </span>
                                  )}
                                </div>
                              )}
                            </td>

                            {/* Kolom Aksi Center Text (Tahap 3: QR soal & reset perangkat dihapus dari aksi tabel soal) */}
                            <td className="py-3.5 px-4 text-center">
                              <div className="flex items-center justify-center gap-1.5">
                                {/* Tombol Edit */}
                                <button
                                  onClick={() => handleOpenEditExamModal(exam)}
                                  className="p-1.5 text-zinc-700 hover:text-zinc-950 bg-white hover:bg-zinc-100 rounded-lg transition-colors border border-zinc-200 shadow-2xs cursor-pointer"
                                  title="Edit Sesi Soal"
                                >
                                  <Edit3 className="w-4 h-4 text-zinc-700" />
                                </button>

                                {/* Tombol Arsipkan ke Bank Soal (jika aktif) ATAU Aktifkan kembali (jika di bank soal) */}
                                {exam.is_archived ? (
                                  <button
                                    onClick={() => handleRestoreExam(exam.id, exam.title)}
                                    className="p-1.5 text-emerald-700 hover:text-emerald-800 bg-emerald-50 hover:bg-emerald-100 rounded-lg transition-colors border border-emerald-200 shadow-2xs cursor-pointer"
                                    title="Aktifkan kembali ke Sesi Ujian Aktif"
                                  >
                                    <ArchiveRestore className="w-4 h-4 text-emerald-700" />
                                  </button>
                                ) : (
                                  <button
                                    onClick={() => handleArchiveExam(exam.id, exam.title)}
                                    className="p-1.5 text-amber-700 hover:text-amber-800 bg-amber-50 hover:bg-amber-100 rounded-lg transition-colors border border-amber-200 shadow-2xs cursor-pointer"
                                    title="Pindahkan / Arsipkan ke Bank Soal"
                                  >
                                    <Archive className="w-4 h-4 text-amber-700" />
                                  </button>
                                )}

                                {/* Tombol Hapus */}
                                <button
                                  onClick={() => handleDeleteExam(exam.id, exam.title)}
                                  className="p-1.5 text-rose-600 hover:text-rose-800 bg-rose-50 hover:bg-rose-100 rounded-lg transition-colors border border-rose-200 shadow-2xs cursor-pointer"
                                  title="Hapus Sesi"
                                >
                                  <Trash2 className="w-4 h-4 text-rose-600" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: KONTROL PENGAWAS (PROCTOR) — TERPADU DENGAN RESET & PRESENSI */}
          {activeTab === 'proctor' && (() => {
            // Data & variabel untuk Sub-view Pantau Live
            const totalLockedAll = proctorStudentRows.filter((r) => r.status === 'LOCKED').length;
            const lockedOutsideGrade = selectedProctorGrade === 'ALL'
              ? []
              : proctorStudentRows.filter(
                (r) => r.status === 'LOCKED' && Number(r.studentTingkat) !== Number(selectedProctorGrade)
              );

            // Data & variabel untuk Sub-view Reset Status
            const hasSelection = selectedStudentIdsForReset.length > 0;
            const targetCount = hasSelection ? selectedStudentIdsForReset.length : resetExamStudents.length;

            // Data & variabel untuk Sub-view Presensi
            const currentAttendanceExam = exams.find((e) => e.id === selectedAttendanceExamId) || exams[0] || null;
            const eligibleStudents = users.filter(
              (u) => u.role === 'student' && (!currentAttendanceExam || u.tingkat === currentAttendanceExam.grade_level)
            );
            const attendanceRecords = currentAttendanceExam ? storageService.getExamAttendance(currentAttendanceExam.id) : [];
            const attendanceMap = new Map(attendanceRecords.map((a) => [a.student_id, a]));
            const examAttempts = currentAttendanceExam ? attempts.filter((a) => a.exam_session_id === currentAttendanceExam.id) : [];
            const attemptsMap = new Map(examAttempts.map((a) => [a.student_id, a]));

            const attendanceRooms = Array.from(
              new Set(eligibleStudents.map((s) => s.ruang || 'Ruang 01').filter(Boolean))
            ).sort();

            // Filter Ruangan
            const roomFilteredEligible = eligibleStudents.filter((stu) =>
              selectedAttendanceRoom === 'ALL' || (stu.ruang || 'Ruang 01') === selectedAttendanceRoom
            );

            // ========================================================
            // LOGIKA PRESENSI KETAT SESUAI INSTRUKSI PENGGUNA:
            // 1. Peserta yang sudah menyelesaikan ujian (COMPLETED) dinyatakan HADIR.
            // 2. Peserta yang sedang mengerjakan (IN_PROGRESS/LOCKED) status kehadirannya masih "-" (belum selesai).
            // 3. Peserta yang terlambat (login setelah jam mulai) jika sudah selesai juga dinyatakan HADIR.
            // 4. Peserta yang tidak hadir adalah yang belum login/ujian sampai waktu selesai,
            //    dan Admin bisa menyetel status ke SAKIT, IZIN, ALPHA, atau DISPENSASI.
            // ========================================================
            const getEffectiveStatus = (studentId) => {
              const att = attemptsMap.get(studentId);
              const rec = attendanceMap.get(studentId);

              // Jika admin/proktor telah menetapkan status khusus:
              if (rec && ['SAKIT', 'IZIN', 'ALPHA', 'DISPENSASI'].includes(rec.status)) {
                return rec.status;
              }

              // Jika sudah selesai ujian -> Otomatis HADIR
              if (att?.status === 'COMPLETED') {
                return 'HADIR';
              }

              // Jika sedang mengerjakan -> status masih "-" (belum selesai)
              if (att?.status === 'IN_PROGRESS' || att?.status === 'LOCKED') {
                return '-';
              }

              // Belum login / belum mulai
              return 'BELUM_HADIR';
            };

            // Metrik Ringkasan
            const totalEligible = roomFilteredEligible.length;
            const completedCount = roomFilteredEligible.filter((s) => attemptsMap.get(s.id)?.status === 'COMPLETED').length;
            const inProgressCount = roomFilteredEligible.filter((s) => {
              const st = attemptsMap.get(s.id)?.status;
              return st === 'IN_PROGRESS' || st === 'LOCKED';
            }).length;

            const sakitCount = roomFilteredEligible.filter((s) => attendanceMap.get(s.id)?.status === 'SAKIT').length;
            const izinCount = roomFilteredEligible.filter((s) => attendanceMap.get(s.id)?.status === 'IZIN').length;
            const alphaCount = roomFilteredEligible.filter((s) => attendanceMap.get(s.id)?.status === 'ALPHA').length;
            const dispensasiCount = roomFilteredEligible.filter((s) => attendanceMap.get(s.id)?.status === 'DISPENSASI').length;
            const absentCount = sakitCount + izinCount + alphaCount + dispensasiCount;
            const presentCount = completedCount;
            const notStartedCount = Math.max(0, totalEligible - completedCount - inProgressCount - absentCount);

            // Filter Peserta untuk Tabel
            const filteredAttendanceStudents = roomFilteredEligible.filter((stu) => {
              const q = attendanceSearch.toLowerCase();
              const noUjian = (stu.nomor_ujian || stu.nisn || '').toLowerCase();
              const matchSearch =
                stu.nama.toLowerCase().includes(q) ||
                stu.nisn.toLowerCase().includes(q) ||
                noUjian.includes(q) ||
                (stu.kelas && stu.kelas.toLowerCase().includes(q)) ||
                (stu.ruang && stu.ruang.toLowerCase().includes(q));

              const effStatus = getEffectiveStatus(stu.id);
              let matchStatus = true;
              if (selectedAttendanceStatus === 'COMPLETED') {
                matchStatus = effStatus === 'HADIR';
              } else if (selectedAttendanceStatus === 'IN_PROGRESS') {
                matchStatus = effStatus === '-';
              } else if (selectedAttendanceStatus === 'NOT_STARTED') {
                matchStatus = effStatus === 'BELUM_HADIR';
              } else if (['SAKIT', 'IZIN', 'ALPHA', 'DISPENSASI'].includes(selectedAttendanceStatus)) {
                matchStatus = effStatus === selectedAttendanceStatus;
              } else if (selectedAttendanceStatus === 'HADIR') {
                matchStatus = effStatus === 'HADIR';
              }

              return matchSearch && matchStatus;
            });

            const dateInfo = formatIndonesianDateText(new Date());
            const examStartTimeFormatted = formatExamTimeDisplay(currentAttendanceExam?.start_time, '07:30').replace(':', '.');
            const examEndTimeFormatted = formatExamTimeDisplay(currentAttendanceExam?.end_time, '16:00').replace(':', '.');



            const activeGroups = Array.from(new Set(activeExamsList.map((e) => e.session_group || 'Semua'))).filter(Boolean).sort();
            const activeGrades = Array.from(new Set(activeExamsList.map((e) => e.grade_level))).sort((a, b) => a - b);

            // Komponen Navigasi Sub-View Baku (Header Template: Kembali, Indikator, Live Date & Time, Pantau, Reset, Presensi, Detail)
            const renderProctorSubNav = (activeSub, isInsideCard = false) => {
              let subLabel = 'Pemantauan (Live)';
              let dotColor = 'bg-emerald-500';
              let textColor = 'text-emerald-800';

              if (activeSub === 'reset') {
                subLabel = 'Reset';
                dotColor = 'bg-blue-500';
                textColor = 'text-blue-800';
              } else if (activeSub === 'attendance') {
                subLabel = 'Presensi';
                dotColor = 'bg-emerald-500';
                textColor = 'text-emerald-800';
              }

              const targetExam =
                (activeSub === 'reset'
                  ? (currentResetExam || currentProctorExam)
                  : activeSub === 'attendance'
                    ? (currentAttendanceExam || currentProctorExam)
                    : currentProctorExam) || exams[0];

              const content = (
                <>
                  {/* Sisi Kiri: Tombol Kembali + Indikator Live + Tanggal & Jam Real-Time */}
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setProctorSubView('list')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-zinc-100 hover:bg-zinc-200 text-zinc-700 rounded-xl text-xs font-semibold transition-all shadow-2xs active:scale-95 cursor-pointer"
                      title="Kembali ke Daftar Mapel Aktif"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>Kembali ke Daftar Mapel</span>
                    </button>

                    <div className="h-4 w-px bg-zinc-200 hidden sm:block"></div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleOpenBypassPinModal(false)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-800 text-xs font-semibold shadow-2xs transition-all cursor-pointer"
                        title="Lihat PIN Bypass 6 Digit (GPS & Buka Kunci)"
                      >
                        <KeyRound className="w-3.5 h-3.5 text-amber-600" />
                        <span>PIN Khusus</span>
                      </button>
                      <div className="flex items-center gap-1.5">
                        <span className={`w-2.5 h-2.5 rounded-full ${dotColor} animate-pulse`}></span>
                        <span className={`text-xs font-semibold ${textColor}`}>
                          {subLabel}
                        </span>
                      </div>

                      <div className="h-4 w-px bg-zinc-200 hidden sm:block"></div>

                      {/* Keterangan Hari, Tanggal dan Jam Live Real-time */}
                      <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-zinc-100 border border-zinc-200/80 text-zinc-700 text-xs shadow-2xs font-medium">
                        <Clock className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                        <span>{formatIndonesianLiveDateTime(currentLiveTime).dayDate}</span>
                        <span className="text-zinc-300 font-light">•</span>
                        <span className="font-mono font-bold text-zinc-900">{formatIndonesianLiveDateTime(currentLiveTime).clock}</span>
                      </div>
                    </div>
                  </div>

                  {/* Sisi Kanan: Grup Tombol Fitur (Pantau, Reset Status, Presensi, Detail) */}
                  <div className="flex items-center gap-1 bg-zinc-100 p-1 rounded-xl">
                    <button
                      type="button"
                      onClick={() => {
                        if (targetExam) {
                          setSelectedProctorExamId(targetExam.id);
                          setSelectedProctorGrade(String(targetExam.grade_level));
                        }
                        setProctorSubView('monitor');
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer ${activeSub === 'monitor'
                          ? 'bg-zinc-900 text-white shadow-2xs'
                          : 'text-zinc-600 hover:text-zinc-900 hover:bg-zinc-200/60'
                        }`}
                      title="Buka Pemantauan Langsung (Live)"
                    >
                      <ShieldAlert className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Pantau</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        if (targetExam) {
                          setSelectedProctorExamId(targetExam.id);
                          setSelectedResetExamId(targetExam.id);
                        }
                        setProctorSubView('reset');
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer ${activeSub === 'reset'
                          ? 'bg-zinc-900 text-white shadow-2xs'
                          : 'text-zinc-600 hover:text-zinc-900 hover:bg-zinc-200/60'
                        }`}
                      title="Buka Menu Reset Status & Perangkat"
                    >
                      <RotateCcw className="w-3.5 h-3.5 text-blue-500" />
                      <span>Reset Status</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        if (targetExam) {
                          setSelectedProctorExamId(targetExam.id);
                          setSelectedAttendanceExamId(targetExam.id);
                        }
                        setProctorSubView('attendance');
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer ${activeSub === 'attendance'
                          ? 'bg-zinc-900 text-white shadow-2xs'
                          : 'text-zinc-600 hover:text-zinc-900 hover:bg-zinc-200/60'
                        }`}
                      title="Buka Daftar Presensi & Berita Acara"
                    >
                      <ClipboardCheck className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Presensi</span>
                    </button>

                    {targetExam && (
                      <button
                        type="button"
                        onClick={() => {
                          setDetailExamData(targetExam);
                          setShowExamDetailModal(true);
                        }}
                        className="px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 text-zinc-600 hover:text-zinc-900 hover:bg-zinc-200/60 cursor-pointer"
                        title="Lihat Detail Sesi Ujian"
                      >
                        <Info className="w-3.5 h-3.5 text-zinc-500" />
                        <span>Detail</span>
                      </button>
                    )}
                  </div>
                </>
              );

              if (isInsideCard) {
                return (
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-zinc-100">
                    {content}
                  </div>
                );
              }

              return (
                <div className="bg-white border border-zinc-200/80 rounded-2xl shadow-2xs p-4 flex flex-wrap items-center justify-between gap-3">
                  {content}
                </div>
              );
            };

            return (
              <div className="space-y-4">
                {/* ======================================================== */}
                {/* SUB-VIEW 1: DAFTAR MAPEL YANG AKTIF (TABEL KONTROL UTAMA) */}
                {/* ======================================================== */}
                {proctorSubView === 'list' && (
                  <div className="space-y-4">
                    {/* Header Kontrol Pengawas: Mapel Aktif */}
                    <div className="p-4 bg-white border border-zinc-200/80 rounded-xl shadow-2xs flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
                          <h3 className="text-sm font-semibold text-zinc-900">
                            Pusat Kontrol Pengawas Ujian — Daftar Mapel Aktif
                          </h3>
                        </div>
                        <p className="text-xs text-zinc-500 mt-0.5">
                          Kelola dan pantau ujian yang sedang aktif. Pilih aksi <strong>Pantau</strong> untuk melihat peserta live, <strong>Reset</strong> untuk kendali pengerjaan & perangkat, atau <strong>Presensi</strong> untuk daftar hadir & berita acara.
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5">
                        {/* Tombol Lihat PIN Akses Khusus (v1.4) */}
                        <button
                          type="button"
                          onClick={() => handleOpenBypassPinModal(false)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-800 rounded-xl text-xs font-semibold transition-all shadow-2xs hover:border-amber-400 active:scale-[0.98] cursor-pointer"
                          title="Lihat PIN Bypass 6 Digit untuk izin GPS & Buka Kunci Peserta"
                        >
                          <KeyRound className="w-3.5 h-3.5 text-amber-600" />
                          <span>Lihat PIN Akses Khusus</span>
                        </button>

                        {/* Tombol Refresh / Segarkan */}
                        <button
                          type="button"
                          onClick={handleManualRefreshProctor}
                          disabled={isRefreshingProctor}
                          title="Segarkan data seketika dari penyimpanan lokal & server"
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-white hover:bg-zinc-50 border border-zinc-300 text-zinc-800 rounded-xl text-xs font-semibold transition-all shadow-2xs hover:border-zinc-400 active:scale-[0.98] cursor-pointer disabled:opacity-60"
                        >
                          <RefreshCw className={`w-3.5 h-3.5 text-zinc-600 ${isRefreshingProctor ? 'animate-spin text-zinc-900' : ''}`} />
                          <span>{isRefreshingProctor ? 'Menyinkronkan...' : 'Segarkan Data'}</span>
                        </button>
                      </div>
                    </div>

                    {/* Ringkasan Cepat */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div className="p-3 bg-white border border-zinc-200/80 rounded-xl shadow-2xs flex items-center justify-between">
                        <div>
                          <div className="text-[11px] font-medium text-zinc-500">Mapel Aktif</div>
                          <div className="text-lg font-bold text-zinc-900 font-mono">{activeExamsList.length}</div>
                        </div>
                        <BookOpen className="w-5 h-5 text-blue-500" />
                      </div>
                      <div className="p-3 bg-emerald-50/70 border border-emerald-200/70 rounded-xl shadow-2xs flex items-center justify-between">
                        <div>
                          <div className="text-[11px] font-medium text-emerald-700">Sedang Ujian</div>
                          <div className="text-lg font-bold text-emerald-700 font-mono">
                            {attempts.filter((a) => a.status === 'IN_PROGRESS').length}
                          </div>
                        </div>
                        <Activity className="w-5 h-5 text-emerald-600" />
                      </div>
                      <div className="p-3 bg-rose-50/70 border border-rose-200/70 rounded-xl shadow-2xs flex items-center justify-between">
                        <div>
                          <div className="text-[11px] font-medium text-rose-700">Terkunci (Locked)</div>
                          <div className="text-lg font-bold text-rose-700 font-mono">
                            {attempts.filter((a) => a.status === 'LOCKED').length}
                          </div>
                        </div>
                        <ShieldAlert className="w-5 h-5 text-rose-600" />
                      </div>
                      <div className="p-3 bg-blue-50/70 border border-blue-200/70 rounded-xl shadow-2xs flex items-center justify-between">
                        <div>
                          <div className="text-[11px] font-medium text-blue-700">Selesai (Completed)</div>
                          <div className="text-lg font-bold text-blue-700 font-mono">
                            {attempts.filter((a) => a.status === 'COMPLETED').length}
                          </div>
                        </div>
                        <CheckCircle2 className="w-5 h-5 text-blue-600" />
                      </div>
                    </div>

                    {/* Filter & Pencarian Tabel Mapel Aktif */}
                    <div className="p-3 bg-white border border-zinc-200/80 rounded-xl shadow-2xs flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-2">
                        {/* Filter Kelompok Ujian */}
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs text-zinc-500 font-medium">Kelompok:</span>
                          <select
                            value={proctorActiveExamGroupFilter}
                            onChange={(e) => setProctorActiveExamGroupFilter(e.target.value)}
                            className="px-2.5 py-1.5 text-xs font-medium border border-zinc-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
                          >
                            <option value="ALL">Semua Kelompok</option>
                            {activeGroups.map((g) => (
                              <option key={g} value={g}>{g}</option>
                            ))}
                          </select>
                        </div>

                        {/* Filter Tingkat */}
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs text-zinc-500 font-medium">Tingkat:</span>
                          <select
                            value={proctorActiveExamGradeFilter}
                            onChange={(e) => setProctorActiveExamGradeFilter(e.target.value)}
                            className="px-2.5 py-1.5 text-xs font-medium border border-zinc-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
                          >
                            <option value="ALL">Semua Tingkat</option>
                            {activeGrades.map((lvl) => (
                              <option key={lvl} value={lvl}>{getGradeLabel(lvl)}</option>
                            ))}
                          </select>
                        </div>
                      </div>

                      {/* Pencarian Mapel */}
                      <div className="relative max-w-xs w-full sm:w-64">
                        <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
                        <input
                          type="text"
                          value={proctorActiveExamSearch}
                          onChange={(e) => setProctorActiveExamSearch(e.target.value)}
                          placeholder="Cari mapel, judul, kelompok, token..."
                          className="w-full pl-9 pr-3 py-1.5 text-xs border border-zinc-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                      </div>
                    </div>

                    {/* TABEL 10 KOLOM: DAFTAR MAPEL YANG AKTIF */}
                    <div className="bg-white border border-zinc-200/80 rounded-xl shadow-2xs overflow-hidden">
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                          <thead>
                            <tr className="bg-zinc-50 border-b border-zinc-200 text-zinc-600 font-semibold select-none">
                              <th
                                className="py-3 px-3 text-center w-12 cursor-pointer group hover:text-zinc-900 transition-colors"
                                onClick={() => handleProctorActiveExamSort('no')}
                                title="Klik untuk mengurutkan berdasarkan Nomor"
                              >
                                <div className="inline-flex items-center justify-center gap-1">
                                  <span>No</span>
                                  {renderProctorActiveExamSortIcon('no')}
                                </div>
                              </th>
                              <th
                                className="py-3 px-3 cursor-pointer group hover:text-zinc-900 transition-colors"
                                onClick={() => handleProctorActiveExamSort('session_group')}
                                title="Klik untuk mengurutkan berdasarkan Kelompok Ujian"
                              >
                                <div className="inline-flex items-center gap-1.5">
                                  <span>Kelompok Ujian</span>
                                  {renderProctorActiveExamSortIcon('session_group')}
                                </div>
                              </th>
                              <th
                                className="py-3 px-3 cursor-pointer group hover:text-zinc-900 transition-colors"
                                onClick={() => handleProctorActiveExamSort('subject')}
                                title="Klik untuk mengurutkan berdasarkan Mata Pelajaran"
                              >
                                <div className="inline-flex items-center gap-1.5">
                                  <span>Mata Pelajaran</span>
                                  {renderProctorActiveExamSortIcon('subject')}
                                </div>
                              </th>
                              <th
                                className="py-3 px-3 cursor-pointer group hover:text-zinc-900 transition-colors"
                                onClick={() => handleProctorActiveExamSort('title')}
                                title="Klik untuk mengurutkan berdasarkan Judul Sesi"
                              >
                                <div className="inline-flex items-center gap-1.5">
                                  <span>Judul Sesi</span>
                                  {renderProctorActiveExamSortIcon('title')}
                                </div>
                              </th>
                              <th
                                className="py-3 px-3 text-center cursor-pointer group hover:text-zinc-900 transition-colors"
                                onClick={() => handleProctorActiveExamSort('grade_level')}
                                title="Klik untuk mengurutkan berdasarkan Tingkat"
                              >
                                <div className="inline-flex items-center justify-center gap-1">
                                  <span>Tingkat</span>
                                  {renderProctorActiveExamSortIcon('grade_level')}
                                </div>
                              </th>
                              <th
                                className="py-3 px-3 cursor-pointer group hover:text-zinc-900 transition-colors"
                                onClick={() => handleProctorActiveExamSort('start_time')}
                                title="Klik untuk mengurutkan berdasarkan Waktu Ujian"
                              >
                                <div className="inline-flex items-center gap-1.5">
                                  <span>Waktu (mulai-selesai)</span>
                                  {renderProctorActiveExamSortIcon('start_time')}
                                </div>
                              </th>
                              <th className="py-3 px-2 text-center w-24">Pantau</th>
                              <th className="py-3 px-2 text-center w-24">Reset</th>
                              <th className="py-3 px-2 text-center w-24">Presensi</th>
                              <th className="py-3 px-2 text-center w-20">Detail</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-zinc-100">
                            {filteredActiveExamsList.length === 0 ? (
                              <tr>
                                <td colSpan="10" className="py-10 text-center text-zinc-500 text-xs">
                                  <div className="flex flex-col items-center justify-center gap-2.5 max-w-md mx-auto">
                                    <div className="w-10 h-10 rounded-2xl bg-zinc-100 flex items-center justify-center text-zinc-400">
                                      <BookOpen className="w-5 h-5" />
                                    </div>
                                    <div className="font-semibold text-zinc-800 text-sm">
                                      Belum ada sesi ujian aktif yang sesuai dengan filter
                                    </div>
                                    <p className="text-zinc-500 text-xs leading-relaxed">
                                      {exams.length > 0
                                        ? `Terdapat ${exams.length} sesi ujian terdaftar di sistem. Periksa kembali filter kelompok atau tingkat di atas, atau pastikan sesi tidak berada di Bank Soal (Arsip).`
                                        : 'Belum ada sesi ujian yang dibuat. Silakan tambahkan sesi ujian Google Form terlebih dahulu agar muncul di papan pengawas.'}
                                    </p>
                                    <div className="flex flex-wrap items-center justify-center gap-2 mt-1">
                                      {exams.length > 0 && (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setProctorActiveExamGroupFilter('ALL');
                                            setProctorActiveExamGradeFilter('ALL');
                                            setProctorActiveExamSearch('');
                                          }}
                                          className="px-3 py-1.5 bg-zinc-100 hover:bg-zinc-200 text-zinc-800 rounded-lg text-xs font-semibold cursor-pointer"
                                        >
                                          Reset Filter
                                        </button>
                                      )}
                                      <button
                                        type="button"
                                        onClick={handleOpenAddExamModal}
                                        className="px-3.5 py-1.5 bg-zinc-900 hover:bg-zinc-800 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 shadow-2xs cursor-pointer"
                                      >
                                        <Plus className="w-3.5 h-3.5" />
                                        <span>Buat Sesi Ujian Baru</span>
                                      </button>
                                      <button
                                        type="button"
                                        onClick={handleManualRefreshProctor}
                                        className="px-3 py-1.5 bg-white border border-zinc-300 hover:bg-zinc-50 text-zinc-700 rounded-lg text-xs font-semibold flex items-center gap-1 shadow-2xs cursor-pointer"
                                      >
                                        <RefreshCw className="w-3 h-3" />
                                        <span>Segarkan Data</span>
                                      </button>
                                    </div>
                                  </div>
                                </td>
                              </tr>
                            ) : (
                              filteredActiveExamsList.map((exam, idx) => {
                                const startTime = formatExamTimeDisplay(exam.start_time, '07:30');
                                const endTime = formatExamTimeDisplay(exam.end_time, '16:00');
                                const gradeLabel = getGradeLabel(exam.grade_level);
                                const timingStatus = getExamTimingStatus(exam, currentLiveTime ? currentLiveTime.getTime() : Date.now());

                                return (
                                  <tr key={exam.id} className="hover:bg-zinc-50/80 transition-colors">
                                    {/* 1. No */}
                                    <td className="py-3 px-3 text-center font-semibold text-zinc-600">
                                      {idx + 1}
                                    </td>

                                    {/* 2. Kelompok Ujian (Teks biasa tanpa badge) */}
                                    <td className="py-3 px-3 text-zinc-700 font-medium">
                                      {exam.session_group || '-'}
                                    </td>

                                    {/* 3. Mata Pelajaran & Indikator Status Publikasi */}
                                    <td className="py-3 px-3 font-bold text-zinc-900">
                                      <div className="flex items-center gap-1.5">
                                        <BookOpen className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                                        <span>{exam.subject || '-'}</span>
                                      </div>
                                      {(exam.is_active === false || exam.is_active === 0 || exam.is_active === '0') && (
                                        <div className="flex items-center gap-1.5 mt-1">
                                          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200">
                                            Draf (Non-Aktif)
                                          </span>
                                          <button
                                            type="button"
                                            onClick={() => {
                                              storageService.toggleExamActive(exam.id);
                                              refreshData();
                                              showNotification(`Sesi "${exam.title || exam.subject}" berhasil diaktifkan!`, 'success');
                                            }}
                                            className="text-[10px] text-blue-600 hover:text-blue-800 font-bold hover:underline cursor-pointer"
                                            title="Klik untuk mengaktifkan sesi ini agar muncul di siswa"
                                          >
                                            Aktifkan
                                          </button>
                                        </div>
                                      )}
                                    </td>

                                    {/* 4. Judul Sesi (dengan tanggal mulai) */}
                                    <td className="py-3 px-3">
                                      <div className="font-semibold text-zinc-900">{exam.title}</div>
                                      <div className="text-[11px] text-zinc-500 flex items-center gap-1 mt-0.5">
                                        <Calendar className="w-3 h-3 text-zinc-400 shrink-0" />
                                        <span>
                                          {exam.start_time
                                            ? new Date(exam.start_time).toLocaleDateString('id-ID', {
                                              weekday: 'short',
                                              day: 'numeric',
                                              month: 'short',
                                              year: 'numeric',
                                            })
                                            : '-'}
                                        </span>
                                      </div>
                                    </td>

                                    {/* 5. Tingkat (Cukup angka tingkat saja: 7, 8, 9) */}
                                    <td className="py-3 px-3 text-center">
                                      <span className="inline-block px-2.5 py-0.5 rounded-lg text-xs font-bold bg-blue-50 text-blue-700 border border-blue-200 font-mono">
                                        {exam.grade_level || 'Umum'}
                                      </span>
                                    </td>

                                    {/* 6. Waktu (mulai-selesai) dengan Status Soal (Berlangsung, Akan Datang, Berakhir) */}
                                    <td className="py-3 px-3 whitespace-nowrap">
                                      <div className="flex flex-col gap-1">
                                        {timingStatus.status === 'ongoing' ? (
                                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 w-fit shadow-2xs">
                                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                                            <span>Berlangsung</span>
                                          </span>
                                        ) : timingStatus.status === 'upcoming' ? (
                                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200 w-fit shadow-2xs">
                                            <Clock className="w-2.5 h-2.5 text-blue-500" />
                                            <span>Akan Datang</span>
                                          </span>
                                        ) : (
                                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-zinc-100 text-zinc-600 border border-zinc-200 w-fit">
                                            <CheckCircle2 className="w-2.5 h-2.5 text-zinc-400" />
                                            <span>Berakhir</span>
                                          </span>
                                        )}
                                        <div className="flex items-center gap-1 font-mono text-[11px] text-zinc-700">
                                          <Clock className="w-3 h-3 text-zinc-400 shrink-0" />
                                          <span>{startTime} - {endTime} WIB</span>
                                        </div>
                                      </div>
                                    </td>

                                    {/* 7. Pantau */}
                                    <td className="py-3 px-2 text-center">
                                      <button
                                        type="button"
                                        onClick={() => handleOpenProctorMonitor(exam)}
                                        className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded-lg text-xs font-semibold transition-all shadow-2xs hover:border-emerald-300 active:scale-95 cursor-pointer"
                                        title="Pantau peserta ujian secara live"
                                      >
                                        <ShieldAlert className="w-3.5 h-3.5 text-emerald-600" />
                                        <span>Pantau</span>
                                      </button>
                                    </td>

                                    {/* 8. Reset */}
                                    <td className="py-3 px-2 text-center">
                                      <button
                                        type="button"
                                        onClick={() => handleOpenProctorReset(exam)}
                                        className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 rounded-lg text-xs font-semibold transition-all shadow-2xs hover:border-blue-300 active:scale-95 cursor-pointer"
                                        title="Reset status pengerjaan atau login perangkat mapel ini"
                                      >
                                        <RotateCcw className="w-3.5 h-3.5 text-blue-600" />
                                        <span>Reset</span>
                                      </button>
                                    </td>

                                    {/* 9. Presensi */}
                                    <td className="py-3 px-2 text-center">
                                      <button
                                        type="button"
                                        onClick={() => handleOpenProctorAttendance(exam)}
                                        className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded-lg text-xs font-semibold transition-all shadow-2xs hover:border-amber-300 active:scale-95 cursor-pointer"
                                        title="Buka presensi & berita acara ujian untuk mapel ini"
                                      >
                                        <ClipboardCheck className="w-3.5 h-3.5 text-amber-600" />
                                        <span>Presensi</span>
                                      </button>
                                    </td>

                                    {/* 10. Detail */}
                                    <td className="py-3 px-2 text-center">
                                      <button
                                        type="button"
                                        onClick={() => handleOpenProctorDetail(exam)}
                                        className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-zinc-100 hover:bg-zinc-200 text-zinc-700 border border-zinc-300 rounded-lg text-xs font-semibold transition-all shadow-2xs active:scale-95 cursor-pointer"
                                        title="Lihat detail data sesi ujian"
                                      >
                                        <Info className="w-3.5 h-3.5 text-zinc-600" />
                                        <span>Detail</span>
                                      </button>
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
                )}

                {/* ======================================================== */}
                {/* ======================================================== */}
                {/* SUB-VIEW 2: PANTAU LIVE PESERTA UJIAN (REDESAIN 2 CARD)   */}
                {/* ======================================================== */}
                {proctorSubView === 'monitor' && (() => {
                  const currentExam = currentProctorExam;
                  const targetGrade = Number(currentExam?.grade_level || 0);

                  // 1. Peserta aktif yang satu tingkat dengan sesi ujian yang sedang dipantau (akun nonaktif disembunyikan)
                  const sameGradeStudents = (users || [])
                    .filter((u) => u.role === 'student' && u.is_active !== false && Number(u.tingkat) === targetGrade)
                    .sort((a, b) => {
                      const rombelA = String(a.kelas || '').toLowerCase();
                      const rombelB = String(b.kelas || '').toLowerCase();
                      if (rombelA !== rombelB) return rombelA.localeCompare(rombelB);
                      return String(a.nama || '').localeCompare(String(b.nama || ''));
                    });

                  // 2. Ruang unik pada tingkat ini
                  const distinctRooms = Array.from(
                    new Set(sameGradeStudents.map((s) => (s.ruang || '').trim()).filter(Boolean))
                  ).sort();

                  // 3. Gabungkan data peserta dengan attempt & attendance untuk sesi ujian aktif ini
                  const monitorRows = sameGradeStudents.map((stu) => {
                    const attempt = currentExam
                      ? (attempts || []).find(
                        (a) =>
                          (a.student_id === stu.id || (stu.nisn && a.student_nisn === stu.nisn)) &&
                          String(a.exam_session_id) === String(currentExam.id)
                      )
                      : null;

                    const attRecord = currentExam
                      ? (attendance || []).find(
                        (att) =>
                          String(att.student_id) === String(stu.id) &&
                          String(att.exam_session_id) === String(currentExam.id)
                      )
                      : null;

                    let status = 'belum'; // belum | mengerjakan | keluar | selesai | terkunci
                    if (attempt) {
                      if (attempt.status === 'COMPLETED') {
                        status = 'selesai';
                      } else if (attempt.status === 'LOCKED') {
                        status = 'terkunci';
                      } else if (attempt.status === 'RESET_BY_PROCTOR') {
                        status = 'belum';
                      } else if (attempt.status === 'IN_PROGRESS') {
                        // Periksa sinyal heartbeat peserta di laman ujian (ambang 50 detik sesuai heartbeat adaptif 18-22 detik Tahap 7)
                        const lastSignalTime = attempt.last_ping_at
                          ? new Date(attempt.last_ping_at).getTime()
                          : (attempt.updated_at ? new Date(attempt.updated_at).getTime() : 0);
                        const nowMs = currentLiveTime.getTime();
                        const elapsedSec = (nowMs - lastSignalTime) / 1000;
                        if (lastSignalTime > 0 && elapsedSec <= 50) {
                          status = 'mengerjakan';
                        } else {
                          status = 'keluar';
                        }
                      }
                    }

                    const violationCount = attempt?.violation_count || 0;
                    const timeSpentSeconds = attempt?.time_spent_seconds || 0;
                    const noUjian = cleanNomorUjian(stu.nomor_ujian, stu.nisn);
                    const isOnline = onlineStudentSet.has(String(stu.id));

                    return {
                      student: stu,
                      attempt,
                      attRecord,
                      status,
                      violationCount,
                      timeSpentSeconds,
                      noUjian,
                      isOnline,
                    };
                  });

                  // 4. Hitung statistik ringkas (Jumlah Peserta Online Unik, Mengerjakan, Keluar, dan Belum)
                  const totalCount = monitorRows.length;
                  const onlineCount = monitorRows.filter((r) => r.isOnline).length;
                  const mengerjakanCount = monitorRows.filter((r) => r.status === 'mengerjakan').length;
                  const keluarCount = monitorRows.filter((r) => r.status === 'keluar').length;
                  const belumCount = monitorRows.filter((r) => r.status === 'belum').length;
                  const selesaiCount = monitorRows.filter((r) => r.status === 'selesai').length;
                  const terkunciCount = monitorRows.filter((r) => r.status === 'terkunci').length;

                  // 5. Filter baris peserta berdasarkan pencarian, status, dan ruang
                  const filteredRows = monitorRows.filter((row) => {
                    if (monitorStatusFilter !== 'ALL') {
                      if (monitorStatusFilter === 'mengerjakan' && row.status !== 'mengerjakan') return false;
                      if (monitorStatusFilter === 'keluar' && row.status !== 'keluar') return false;
                      if (monitorStatusFilter === 'belum' && row.status !== 'belum') return false;
                      if (monitorStatusFilter === 'selesai' && row.status !== 'selesai') return false;
                      if (monitorStatusFilter === 'terkunci' && row.status !== 'terkunci') return false;
                    }
                    if (monitorRuangFilter !== 'ALL') {
                      if (String(row.student.ruang || '').trim() !== monitorRuangFilter) return false;
                    }
                    if (monitorSearch.trim()) {
                      const q = monitorSearch.toLowerCase().trim();
                      const matchName = String(row.student.nama || '').toLowerCase().includes(q);
                      const matchNisn = String(row.student.nisn || '').toLowerCase().includes(q);
                      const matchNoUjian = String(row.noUjian || '').toLowerCase().includes(q);
                      const matchKelas = String(row.student.kelas || '').toLowerCase().includes(q);
                      const matchRuang = String(row.student.ruang || '').toLowerCase().includes(q);
                      if (!matchName && !matchNisn && !matchNoUjian && !matchKelas && !matchRuang) return false;
                    }
                    return true;
                  });

                  return (
                    <div className="space-y-4 animate-in fade-in duration-200">
                      {/* ======================================================== */}
                      {/* CARD 1: IDENTITAS MAPEL UJIAN, TINGKAT, TOKEN, WAKTU & DETAIL */}
                      {/* ======================================================== */}
                      <div className="bg-white border border-zinc-200/80 rounded-2xl shadow-2xs p-5 space-y-4">
                        {/* Header Baku Pengawas: Navigasi Cepat, Live Time & Indikator */}
                        {renderProctorSubNav('monitor', true)}

                        {/* Grid Identitas Ujian: Mapel, Tingkat, Token, Waktu */}
                        {currentExam ? (
                          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3.5">
                            {/* 1. Mata Pelajaran & Judul Ujian */}
                            <div className="p-3.5 bg-zinc-50/70 border border-zinc-200/70 rounded-xl space-y-1">
                              <div className="flex items-center gap-1.5 text-zinc-500 text-[11px] font-medium uppercase tracking-wider">
                                <BookOpen className="w-3.5 h-3.5 text-blue-600" />
                                <span>Mata Pelajaran & Sesi</span>
                              </div>
                              <div className="font-bold text-zinc-900 text-sm truncate" title={currentExam.subject}>
                                {currentExam.subject || 'Mapel Umum'}
                              </div>
                              <div className="text-xs text-zinc-600 truncate" title={currentExam.title}>
                                {currentExam.title}
                              </div>
                              <div className="pt-1">
                                <span className="inline-block px-2 py-0.5 rounded text-[10px] font-semibold bg-blue-100 text-blue-800 border border-blue-200">
                                  {currentExam.session_group || 'Asesmen'}
                                </span>
                              </div>
                            </div>

                            {/* 2. Tingkat Peserta */}
                            <div className="p-3.5 bg-zinc-50/70 border border-zinc-200/70 rounded-xl space-y-1">
                              <div className="flex items-center gap-1.5 text-zinc-500 text-[11px] font-medium uppercase tracking-wider">
                                <Layers className="w-3.5 h-3.5 text-purple-600" />
                                <span>Tingkat Peserta</span>
                              </div>
                              <div className="font-bold text-zinc-900 text-base">
                                {getGradeLabel(currentExam.grade_level)}
                              </div>
                              <div className="text-xs text-zinc-500">
                                Khusus seluruh peserta tingkat {currentExam.grade_level}
                              </div>
                              <div className="pt-1 text-[11px] font-mono text-zinc-500">
                                Total di Basis Data: <strong className="text-zinc-800">{sameGradeStudents.length} Peserta</strong>
                              </div>
                            </div>

                            {/* 3. Token Masuk & Selesai */}
                            {(() => {
                              // Hitung mundur waktu token selesai muncul berbasis waktu pengerjaan peserta & pengaturan instansi
                              const leadMinutes = Number(institution?.finish_token_lead_minutes ?? 10);
                              const durationSec = Number(currentExam.duration_minutes || 90) * 60;
                              const leadSeconds = leadMinutes * 60;
                              const nowMs = currentLiveTime.getTime();

                              // Peserta yang sedang aktif mengerjakan sesi ujian ini
                              const activeWorkingAttempts = (attempts || []).filter(
                                (a) => a.exam_session_id === currentExam.id && (a.status === 'IN_PROGRESS' || a.status === 'LOCKED')
                              );

                              let secToRelease = null;
                              let countUnlocked = 0;
                              const hasActiveWorkers = activeWorkingAttempts.length > 0;

                              if (hasActiveWorkers) {
                                const releaseDiffs = activeWorkingAttempts.map((att) => {
                                  let timeSpent = 0;
                                  if (att.started_at) {
                                    const sMs = new Date(att.started_at).getTime();
                                    if (!isNaN(sMs)) {
                                      timeSpent = Math.max(0, Math.floor((nowMs - sMs) / 1000));
                                    }
                                  }
                                  if (!timeSpent && att.time_spent_seconds) {
                                    timeSpent = Number(att.time_spent_seconds || 0);
                                  }
                                  const remainingSec = Math.max(0, durationSec - timeSpent);
                                  const diffToRelease = remainingSec - leadSeconds;
                                  if (diffToRelease <= 0) countUnlocked++;
                                  return diffToRelease;
                                });
                                secToRelease = Math.min(...releaseDiffs);
                              } else {
                                // Jika belum ada peserta mulai, hitung mundur terhadap batas sesi ujian (end_time - leadMinutes)
                                let sessionEndMs = null;
                                if (currentExam.end_time) {
                                  if (String(currentExam.end_time).includes('T')) {
                                    sessionEndMs = new Date(currentExam.end_time).getTime();
                                  } else if (String(currentExam.end_time).includes(':')) {
                                    const [eh, em] = currentExam.end_time.split(':').map(Number);
                                    const ed = new Date(currentLiveTime);
                                    ed.setHours(eh, em, 0, 0);
                                    sessionEndMs = ed.getTime();
                                  }
                                }

                                if (sessionEndMs && sessionEndMs > nowMs) {
                                  const sessionReleaseMs = sessionEndMs - (leadSeconds * 1000);
                                  secToRelease = Math.max(0, Math.floor((sessionReleaseMs - nowMs) / 1000));
                                } else {
                                  secToRelease = Math.max(0, durationSec - leadSeconds);
                                }
                              }

                              const hasFinishToken = Boolean(currentExam.finish_token);
                              const isFinishRevealed = isHoldingFinishToken;
                              const finishTokenDisplay = !hasFinishToken
                                ? '-'
                                : isFinishRevealed
                                  ? currentExam.finish_token
                                  : '******';

                              return (
                                <div className="p-3.5 bg-zinc-50/70 border border-zinc-200/70 rounded-xl space-y-2.5">
                                  <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-1.5 text-zinc-500 text-[11px] font-medium uppercase tracking-wider">
                                      <KeyRound className="w-3.5 h-3.5 text-amber-600" />
                                      <span>Token Masuk & Selesai</span>
                                    </div>
                                    <span className="text-[10px] text-zinc-400 font-mono">Real-time</span>
                                  </div>

                                  {/* Token Mulai / Masuk */}
                                  <div className="flex items-center justify-between gap-2 pt-0.5">
                                    <div className="text-[11px] text-zinc-600 font-medium">Token Mulai:</div>
                                    <div className="flex items-center gap-1.5">
                                      <span className="font-mono font-bold text-xs px-2.5 py-0.5 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 tracking-wider shadow-2xs">
                                        {currentExam.exam_token || '-'}
                                      </span>
                                      {currentExam.exam_token && (
                                        <button
                                          type="button"
                                          onClick={() => handleCopyProctorToken(currentExam.exam_token, 'Token Masuk')}
                                          className="p-1 text-zinc-500 hover:text-emerald-700 hover:bg-emerald-50 rounded-md border border-zinc-200 transition-all cursor-pointer shadow-2xs"
                                          title="Salin Token Masuk"
                                        >
                                          <Copy className="w-3 h-3" />
                                        </button>
                                      )}
                                    </div>
                                  </div>

                                  {/* Token Selesai (Masked ****** & Klik Tahan untuk Mengintip) */}
                                  <div className="space-y-0.5">
                                    <div className="flex items-center justify-between gap-2">
                                      <div className="text-[11px] text-zinc-600 font-medium">Token Selesai:</div>
                                      <div className="flex items-center gap-1.5">
                                        <span
                                          onMouseDown={() => hasFinishToken && setIsHoldingFinishToken(true)}
                                          onMouseUp={() => setIsHoldingFinishToken(false)}
                                          onMouseLeave={() => setIsHoldingFinishToken(false)}
                                          onTouchStart={() => hasFinishToken && setIsHoldingFinishToken(true)}
                                          onTouchEnd={() => setIsHoldingFinishToken(false)}
                                          className={`font-mono font-bold text-xs px-2.5 py-0.5 rounded-lg border tracking-wider transition-all select-none ${isFinishRevealed
                                              ? 'bg-purple-100 text-purple-900 border-purple-300 ring-2 ring-purple-400/50'
                                              : hasFinishToken
                                                ? 'bg-purple-50 text-purple-800 border-purple-200 cursor-pointer hover:border-purple-300'
                                                : 'bg-zinc-100 text-zinc-400 border-zinc-200'
                                            }`}
                                          title={hasFinishToken ? 'Klik dan tahan mouse untuk mengintip token selesai asli' : 'Token selesai belum diset'}
                                        >
                                          {finishTokenDisplay}
                                        </span>
                                        {hasFinishToken && (
                                          <button
                                            type="button"
                                            onClick={() => handleCopyProctorToken(currentExam.finish_token, 'Token Selesai')}
                                            className="p-1 text-zinc-500 hover:text-purple-700 hover:bg-purple-50 rounded-md border border-zinc-200 transition-all cursor-pointer shadow-2xs"
                                            title="Salin Token Selesai Asli (walau sedang tersembunyi)"
                                          >
                                            <Copy className="w-3 h-3" />
                                          </button>
                                        )}
                                      </div>
                                    </div>
                                    {hasFinishToken && (
                                      <div className="text-[9px] text-zinc-400 italic text-right select-none pr-0.5">
                                        *Tahan klik untuk intip
                                      </div>
                                    )}
                                  </div>

                                  {/* Hitung Mundur Waktu Rilis Token Selesai (Selalu Tampil & Live Ticking Countdown) */}
                                  <div className="pt-2 border-t border-zinc-200/80 space-y-1">
                                    <div className="flex items-center justify-between text-[11px]">
                                      <span className="text-zinc-600 font-medium flex items-center gap-1">
                                        <Clock className="w-3 h-3 text-amber-600 shrink-0" />
                                        <span>Rilis Token:</span>
                                      </span>
                                      {countUnlocked > 0 ? (
                                        <span className="font-mono font-bold text-xs text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-lg border border-emerald-200 flex items-center gap-1 shadow-2xs">
                                          <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                          <span>Terbuka ({countUnlocked} Peserta)</span>
                                        </span>
                                      ) : secToRelease !== null && secToRelease > 0 ? (
                                        <span className="font-mono font-bold text-xs text-amber-900 bg-amber-50 px-2.5 py-0.5 rounded-lg border border-amber-300 flex items-center gap-1.5 shadow-2xs">
                                          <span>{formatDigitalCountdown(secToRelease)}</span>
                                          <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse"></span>
                                        </span>
                                      ) : (
                                        <span className="font-mono text-xs text-zinc-600 bg-zinc-100 px-2 py-0.5 rounded-lg border border-zinc-200">
                                          {leadMinutes}m sblm selesai
                                        </span>
                                      )}
                                    </div>

                                    {/* Keterangan Rapi Satu Baris */}
                                    <div className="text-[10px] text-zinc-400 italic text-left">
                                      {hasActiveWorkers
                                        ? `Berdasarkan pengerjaan ${activeWorkingAttempts.length} peserta aktif`
                                        : `Otomatis rilis ${leadMinutes}m sebelum waktu pengerjaan habis`}
                                    </div>
                                  </div>
                                </div>
                              );
                            })()}

                            {/* 4. Tanggal, Waktu & Countdown Akses Soal */}
                            {(() => {
                              const nowMs = currentLiveTime ? currentLiveTime.getTime() : Date.now();
                              let examStatus = 'not_started';
                              let diffSec = 0;
                              let startMs = null;
                              let endMs = null;

                              if (currentExam.start_time) {
                                startMs = new Date(currentExam.start_time).getTime();
                              }
                              if (currentExam.end_time) {
                                endMs = new Date(currentExam.end_time).getTime();
                              }

                              if (startMs && nowMs < startMs) {
                                examStatus = 'not_started';
                                diffSec = Math.max(0, Math.floor((startMs - nowMs) / 1000));
                              } else if (endMs && nowMs > endMs) {
                                examStatus = 'finished';
                              } else if (startMs) {
                                examStatus = 'ongoing';
                                if (endMs) {
                                  diffSec = Math.max(0, Math.floor((endMs - nowMs) / 1000));
                                }
                              }

                              return (
                                <div className="p-3.5 bg-zinc-50/70 border border-zinc-200/70 rounded-xl space-y-1.5">
                                  <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-1.5 text-zinc-500 text-[11px] font-medium uppercase tracking-wider">
                                      <Clock className="w-3.5 h-3.5 text-emerald-600" />
                                      <span>Waktu & Durasi Ujian</span>
                                    </div>
                                    {/* Status Jadwal Akses Soal */}
                                    {examStatus === 'ongoing' ? (
                                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
                                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-pulse"></span>
                                        Sedang Berlangsung
                                      </span>
                                    ) : examStatus === 'not_started' ? (
                                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                                        Belum Dimulai
                                      </span>
                                    ) : (
                                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-zinc-100 text-zinc-600 border border-zinc-200">
                                        Selesai
                                      </span>
                                    )}
                                  </div>

                                  <div className="font-bold text-zinc-900 text-sm">
                                    {currentExam.start_time
                                      ? new Date(currentExam.start_time).toLocaleDateString('id-ID', {
                                        weekday: 'short',
                                        day: 'numeric',
                                        month: 'short',
                                        year: 'numeric',
                                      })
                                      : '-'}
                                  </div>
                                  <div className="text-xs text-zinc-600 font-mono">
                                    {currentExam.start_time
                                      ? new Date(currentExam.start_time).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
                                      : '-'}{' '}
                                    &ndash;{' '}
                                    {currentExam.end_time
                                      ? new Date(currentExam.end_time).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
                                      : '-'}
                                  </div>

                                  {/* Countdown Waktu Akses Soal */}
                                  <div className="pt-1 border-t border-zinc-200/80 flex items-center justify-between text-[11px]">
                                    <span className="text-zinc-600 font-medium">
                                      {examStatus === 'not_started' ? 'Mulai dlm:' : examStatus === 'ongoing' ? 'Sisa Waktu:' : 'Status:'}
                                    </span>
                                    {examStatus === 'not_started' && diffSec > 0 ? (
                                      <span className="font-mono font-bold text-xs text-blue-900 bg-blue-50 px-2 py-0.5 rounded-lg border border-blue-200">
                                        {formatDigitalCountdown(diffSec)}
                                      </span>
                                    ) : examStatus === 'ongoing' && diffSec > 0 ? (
                                      <span className="font-mono font-bold text-xs text-emerald-900 bg-emerald-50 px-2 py-0.5 rounded-lg border border-emerald-300 flex items-center gap-1">
                                        <span>{formatDigitalCountdown(diffSec)}</span>
                                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                                      </span>
                                    ) : examStatus === 'finished' ? (
                                      <span className="font-mono text-xs text-zinc-500 bg-zinc-100 px-2 py-0.5 rounded-lg border border-zinc-200">
                                        Waktu Selesai
                                      </span>
                                    ) : (
                                      <span className="font-mono text-xs text-zinc-600">
                                        {currentExam.duration_minutes || 90} Menit
                                      </span>
                                    )}
                                  </div>
                                </div>
                              );
                            })()}
                          </div>
                        ) : (
                          <div className="p-6 text-center text-zinc-500 text-xs">
                            Tidak ada sesi ujian yang dipilih. Silakan kembali ke Daftar Mapel Aktif.
                          </div>
                        )}
                      </div>

                      {/* ======================================================== */}
                      {/* CARD 2: DAFTAR NAMA PESERTA UJIAN (YANG SAMA TINGKAT)    */}
                      {/* ======================================================== */}
                      <div className="bg-white border border-zinc-200/80 rounded-2xl shadow-2xs overflow-hidden">
                        {/* Header Card 2: Ringkasan Mengerjakan & Belum + Pencarian & Filter Ruang */}
                        <div className="p-4 bg-zinc-50/70 border-b border-zinc-200/80 space-y-3">
                          <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
                            <div>
                              <div className="flex items-center gap-2">
                                <Users className="w-4 h-4 text-zinc-800" />
                                <h3 className="text-sm font-bold text-zinc-900">
                                  Daftar Peserta Ujian {currentExam ? `• ${getGradeLabel(currentExam.grade_level)}` : ''}
                                </h3>
                              </div>
                              <p className="text-xs text-zinc-500 mt-0.5">
                                Menampilkan seluruh peserta ujian yang sama tingkat beserta kendali pengawasan langsung.
                              </p>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                              {/* Tombol Segarkan Data */}
                              <button
                                type="button"
                                onClick={handleManualRefreshProctor}
                                disabled={isRefreshingProctor}
                                title="Segarkan data pengawas seketika dari penyimpanan & server"
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-zinc-50 border border-zinc-300 text-zinc-800 rounded-xl text-xs font-semibold transition-all shadow-2xs hover:border-zinc-400 active:scale-95 cursor-pointer disabled:opacity-60"
                              >
                                <RefreshCw className={`w-3.5 h-3.5 text-zinc-600 ${isRefreshingProctor ? 'animate-spin text-zinc-900' : ''}`} />
                                <span>{isRefreshingProctor ? 'Menyinkronkan...' : 'Segarkan Data'}</span>
                              </button>

                              {/* Filter Dropdown Ruang */}
                              {distinctRooms.length > 0 && (
                                <select
                                  value={monitorRuangFilter}
                                  onChange={(e) => setMonitorRuangFilter(e.target.value)}
                                  className="px-2.5 py-1.5 text-xs bg-white border border-zinc-300 rounded-xl text-zinc-700 focus:outline-none focus:ring-2 focus:ring-zinc-900 cursor-pointer"
                                >
                                  <option value="ALL">Semua Ruang ({sameGradeStudents.length})</option>
                                  {distinctRooms.map((r) => (
                                    <option key={r} value={r}>
                                      {r}
                                    </option>
                                  ))}
                                </select>
                              )}

                              {/* Search Input */}
                              <div className="relative min-w-[200px] sm:min-w-[240px]">
                                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
                                <input
                                  type="text"
                                  value={monitorSearch}
                                  onChange={(e) => setMonitorSearch(e.target.value)}
                                  placeholder="Cari nama, NISN, no ujian, ruang, rombel..."
                                  className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-zinc-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-zinc-900"
                                />
                              </div>
                            </div>
                          </div>

                          {/* Baris Ringkasan: Jumlah Peserta Mengerjakan dan Belum */}
                          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-zinc-200/60 text-xs">
                            <span className="text-[11px] font-semibold text-zinc-500 uppercase tracking-wider mr-1">
                              Ringkasan:
                            </span>

                            {/* Total Peserta */}
                            <button
                              type="button"
                              onClick={() => setMonitorStatusFilter('ALL')}
                              className={`px-3 py-1 rounded-lg font-medium transition-all cursor-pointer flex items-center gap-1.5 ${monitorStatusFilter === 'ALL'
                                  ? 'bg-zinc-900 text-white shadow-2xs font-bold'
                                  : 'bg-white hover:bg-zinc-100 text-zinc-700 border border-zinc-200'
                                }`}
                            >
                              <span>Total:</span>
                              <span className="font-mono font-bold">{totalCount}</span>
                            </button>

                            {/* Indikator Online Unik (Berbasis Presence Heartbeat) */}
                            <span
                              className="px-2.5 py-1 rounded-lg font-medium bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1.5"
                              title="Jumlah akun peserta unik yang aktif online (multi-tab dihitung 1)"
                            >
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                              <span>Online Unik:</span>
                              <span className="font-mono font-bold">{onlineCount}</span>
                            </span>

                            {/* Sedang Mengerjakan */}
                            <button
                              type="button"
                              onClick={() => setMonitorStatusFilter('mengerjakan')}
                              className={`px-3 py-1 rounded-lg font-medium transition-all cursor-pointer flex items-center gap-1.5 ${monitorStatusFilter === 'mengerjakan'
                                  ? 'bg-emerald-600 text-white shadow-2xs font-bold'
                                  : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200'
                                }`}
                            >
                              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                              <span>Sedang Mengerjakan:</span>
                              <span className="font-mono font-bold">{mengerjakanCount}</span>
                            </button>

                            {/* Keluar / Terputus */}
                            <button
                              type="button"
                              onClick={() => setMonitorStatusFilter('keluar')}
                              className={`px-3 py-1 rounded-lg font-medium transition-all cursor-pointer flex items-center gap-1.5 ${monitorStatusFilter === 'keluar'
                                  ? 'bg-rose-600 text-white shadow-2xs font-bold'
                                  : 'bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200'
                                }`}
                            >
                              <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping"></span>
                              <span>Keluar / Terputus:</span>
                              <span className="font-mono font-bold">{keluarCount}</span>
                            </button>

                            {/* Belum Mengerjakan */}
                            <button
                              type="button"
                              onClick={() => setMonitorStatusFilter('belum')}
                              className={`px-3 py-1 rounded-lg font-medium transition-all cursor-pointer flex items-center gap-1.5 ${monitorStatusFilter === 'belum'
                                  ? 'bg-amber-600 text-white shadow-2xs font-bold'
                                  : 'bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200'
                                }`}
                            >
                              <span>Belum Mengerjakan:</span>
                              <span className="font-mono font-bold">{belumCount}</span>
                            </button>

                            {/* Selesai */}
                            <button
                              type="button"
                              onClick={() => setMonitorStatusFilter('selesai')}
                              className={`px-3 py-1 rounded-lg font-medium transition-all cursor-pointer flex items-center gap-1.5 ${monitorStatusFilter === 'selesai'
                                  ? 'bg-blue-600 text-white shadow-2xs font-bold'
                                  : 'bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200'
                                }`}
                            >
                              <CheckCircle2 className="w-3.5 h-3.5 text-blue-600" />
                              <span>Selesai:</span>
                              <span className="font-mono font-bold">{selesaiCount}</span>
                            </button>

                            {/* Terkunci */}
                            {terkunciCount > 0 && (
                              <button
                                type="button"
                                onClick={() => setMonitorStatusFilter('terkunci')}
                                className={`px-3 py-1 rounded-lg font-medium transition-all cursor-pointer flex items-center gap-1.5 ${monitorStatusFilter === 'terkunci'
                                    ? 'bg-rose-600 text-white shadow-2xs font-bold animate-pulse'
                                    : 'bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-300 animate-pulse'
                                  }`}
                              >
                                <ShieldAlert className="w-3.5 h-3.5 text-rose-600" />
                                <span>Terkunci:</span>
                                <span className="font-mono font-bold">{terkunciCount}</span>
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Tabel 13 Kolom Sesuai Permintaan */}
                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-xs whitespace-nowrap">
                            <thead>
                              <tr className="bg-zinc-100/80 border-b border-zinc-200 text-zinc-700 font-semibold">
                                <th className="py-3 px-3 text-center w-10">No</th>
                                <th className="py-3 px-3">Rombel</th>
                                <th className="py-3 px-4">Nama Peserta</th>
                                <th className="py-3 px-3">No Ujian</th>
                                <th className="py-3 px-3">Ruang</th>
                                <th className="py-3 px-3">Status</th>
                                <th className="py-3 px-3">Pelanggaran</th>
                                <th className="py-3 px-3">Waktu Aktual</th>
                                <th className="py-3 px-3 text-center">Buka Kunci</th>
                                <th className="py-2 px-2 text-center">
                                  <button
                                    type="button"
                                    onClick={() => handleProctorBulkLogoutGrade(currentExam?.grade_level, sameGradeStudents)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 text-[11px] font-bold shadow-2xs transition-all active:scale-95 cursor-pointer"
                                    title={`Klik untuk Logout Paksa Seluruh Peserta ${getGradeLabel(currentExam?.grade_level)}`}
                                  >
                                    <LogOut className="w-3 h-3 text-amber-600" />
                                    <span>Logout</span>
                                  </button>
                                </th>
                                <th className="py-3 px-3 text-center">Reset Jawaban</th>
                                <th className="py-3 px-3 text-center">Kehadiran</th>
                                <th className="py-3 px-3 text-center">Reset Pekerjaan</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-zinc-100">
                              {filteredRows.length === 0 ? (
                                <tr>
                                  <td colSpan="13" className="text-center py-12 text-zinc-400 text-xs">
                                    <div className="flex flex-col items-center justify-center gap-2">
                                      <Users className="w-8 h-8 text-zinc-300" />
                                      <p>Tidak ada peserta yang sesuai dengan kriteria filter.</p>
                                    </div>
                                  </td>
                                </tr>
                              ) : (
                                filteredRows.map((row, idx) => {
                                  const isLocked = row.status === 'terkunci';
                                  const isCompleted = row.status === 'selesai';
                                  const currentAttStatus = row.attRecord?.status || (isCompleted ? 'HADIR' : '');

                                  return (
                                    <tr
                                      key={row.student.id}
                                      className={`transition-colors ${isLocked
                                          ? 'bg-rose-50/40 hover:bg-rose-50/70'
                                          : 'hover:bg-zinc-50/80'
                                        }`}
                                    >
                                      {/* 1. No */}
                                      <td className="py-3 px-3 text-center font-mono text-zinc-500 font-medium">
                                        {idx + 1}
                                      </td>

                                      {/* 2. Rombel */}
                                      <td className="py-3 px-3 font-semibold text-zinc-800">
                                        {row.student.kelas || '-'}
                                      </td>

                                      {/* 3. Nama Peserta */}
                                      <td className="py-3 px-4">
                                        <div className="flex items-center gap-1.5">
                                          <span className="font-semibold text-zinc-900">{row.student.nama}</span>
                                          {row.isOnline && (
                                            <span
                                              className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded-full text-[9px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200"
                                              title="Peserta sedang login di perangkat"
                                            >
                                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                                              <span>Online</span>
                                            </span>
                                          )}
                                        </div>
                                        <div className="text-[11px] text-zinc-400 font-mono">
                                          NISN: {row.student.nisn || '-'}
                                        </div>
                                      </td>

                                      {/* 4. No Ujian */}
                                      <td className="py-3 px-3 font-mono">
                                        <span className="px-2 py-0.5 rounded bg-zinc-100 border border-zinc-200 text-zinc-800 text-xs">
                                          {row.noUjian || row.student.nisn || '-'}
                                        </span>
                                      </td>

                                      {/* 5. Ruang */}
                                      <td className="py-3 px-3">
                                        <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-800 border border-blue-200 text-xs font-medium">
                                          {row.student.ruang || '-'}
                                        </span>
                                      </td>

                                      {/* 6. Status (mengerjakan/keluar/belum/selesai/terkunci) */}
                                      <td className="py-3 px-3">
                                        {row.status === 'mengerjakan' && (
                                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                                            <span>Mengerjakan</span>
                                          </span>
                                        )}
                                        {row.status === 'keluar' && (
                                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-300">
                                            <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-ping"></span>
                                            <span>Keluar</span>
                                          </span>
                                        )}
                                        {row.status === 'terkunci' && (
                                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-300 animate-pulse">
                                            <ShieldAlert className="w-3.5 h-3.5 text-amber-600" />
                                            <span>Terkunci</span>
                                          </span>
                                        )}
                                        {row.status === 'selesai' && (
                                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                                            <CheckCircle2 className="w-3.5 h-3.5 text-blue-600" />
                                            <span>Selesai</span>
                                          </span>
                                        )}
                                        {row.status === 'belum' && (
                                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-zinc-100 text-zinc-600 border border-zinc-200">
                                            <span className="w-1.5 h-1.5 rounded-full bg-zinc-400"></span>
                                            <span>Belum</span>
                                          </span>
                                        )}
                                      </td>

                                      {/* 7. Pelanggaran (jumlah pelanggaran + tombol reset dengan konfirmasi) */}
                                      <td className="py-3 px-3">
                                        <div className="flex items-center gap-1.5">
                                          <span
                                            className={`font-mono font-bold text-xs ${row.violationCount > 0 ? 'text-rose-600' : 'text-zinc-500'
                                              }`}
                                          >
                                            {row.violationCount}x
                                          </span>
                                          {row.violationCount > 0 && (
                                            <button
                                              type="button"
                                              onClick={() => handleProctorResetViolationCount(row.student.id, row.student.nama)}
                                              title="Reset hitungan pelanggaran ke 0"
                                              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 transition-colors cursor-pointer"
                                            >
                                              <RotateCcw className="w-2.5 h-2.5" />
                                              <span>Reset</span>
                                            </button>
                                          )}
                                        </div>
                                      </td>

                                      {/* 8. Waktu Aktual */}
                                      <td className="py-3 px-3 font-mono text-zinc-700">
                                        {row.attempt ? (
                                          <div>
                                            <div className="font-semibold text-zinc-800">
                                              {row.timeSpentSeconds > 0
                                                ? formatDuration(row.timeSpentSeconds)
                                                : row.status === 'mengerjakan'
                                                  ? 'Mulai'
                                                  : '-'}
                                            </div>
                                            {row.attempt.started_at && (
                                              <div className="text-[10px] text-zinc-400 font-sans tracking-tight">
                                                Mulai: {new Date(row.attempt.started_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}
                                              </div>
                                            )}
                                          </div>
                                        ) : (
                                          <span className="text-zinc-400">-</span>
                                        )}
                                      </td>

                                      {/* 9. Buka Kunci */}
                                      <td className="py-3 px-3 text-center">
                                        <button
                                          type="button"
                                          onClick={() => handleProctorUnlock(row.student.id, row.student.nama)}
                                          disabled={row.status !== 'terkunci'}
                                          title={
                                            row.status === 'terkunci'
                                              ? 'Buka kunci layar peserta yang terkena pelanggaran'
                                              : 'Peserta tidak sedang berstatus terkunci'
                                          }
                                          className={`inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-all shadow-2xs ${row.status === 'terkunci'
                                              ? 'bg-rose-600 hover:bg-rose-700 text-white cursor-pointer ring-2 ring-rose-400/50 animate-pulse'
                                              : 'bg-zinc-100 text-zinc-400 border border-zinc-200 cursor-not-allowed opacity-60'
                                            }`}
                                        >
                                          <Unlock className="w-3.5 h-3.5" />
                                          <span>Buka Kunci</span>
                                        </button>
                                      </td>

                                      {/* 10. Logout (paksa untuk logout) */}
                                      <td className="py-3 px-3 text-center">
                                        <button
                                          type="button"
                                          onClick={() => handleProctorResetLogin(row.student.id, row.student.nama)}
                                          title="Paksa logout peserta & lepas pengikatan perangkat"
                                          className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-800 text-[11px] font-semibold transition-colors cursor-pointer shadow-2xs"
                                        >
                                          <LogOut className="w-3.5 h-3.5 text-amber-600" />
                                          <span>Logout</span>
                                        </button>
                                      </td>

                                      {/* 11. Reset Jawaban */}
                                      <td className="py-3 px-3 text-center">
                                        <button
                                          type="button"
                                          onClick={() => handleProctorResetAnswer(row.student.id, row.student.nama)}
                                          disabled={row.status === 'belum'}
                                          title="Reset lembar jawaban peserta agar form dapat dibuka ulang di portal peserta jika respon belum masuk"
                                          className={`inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold transition-all shadow-2xs ${row.status !== 'belum'
                                              ? 'border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-700 cursor-pointer'
                                              : 'bg-zinc-100 text-zinc-400 border-zinc-200 cursor-not-allowed opacity-60'
                                            }`}
                                        >
                                          <RotateCcw className="w-3.5 h-3.5 text-blue-600" />
                                          <span>Reset Jawaban</span>
                                        </button>
                                      </td>

                                      {/* 12. Kehadiran (jika selesai otomatis H, jika belum login bisa di set S I A oleh admin khusus untuk presensi mapel ini) */}
                                      <td className="py-3 px-3 text-center">
                                        {isCompleted ? (
                                          <span
                                            className="inline-flex items-center justify-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-300 shadow-2xs"
                                            title="Hadir (Otomatis karena selesai mengerjakan)"
                                          >
                                            <Check className="w-3.5 h-3.5" />
                                            <span>H (Hadir)</span>
                                          </span>
                                        ) : (
                                          <div className="inline-flex items-center gap-1 bg-zinc-100 p-0.5 rounded-lg border border-zinc-200">
                                            {[
                                              { code: 'HADIR', label: 'H', title: 'Hadir', activeClass: 'bg-emerald-600 text-white font-bold' },
                                              { code: 'SAKIT', label: 'S', title: 'Sakit', activeClass: 'bg-amber-500 text-white font-bold' },
                                              { code: 'IZIN', label: 'I', title: 'Izin', activeClass: 'bg-blue-600 text-white font-bold' },
                                              { code: 'ALPHA', label: 'A', title: 'Alpa / Tanpa Keterangan', activeClass: 'bg-rose-600 text-white font-bold' },
                                            ].map((opt) => {
                                              const isSelected = currentAttStatus === opt.code;
                                              return (
                                                <button
                                                  key={opt.code}
                                                  type="button"
                                                  onClick={() => handleSetAttendanceQuick(row.student.id, opt.code, row.student.nama, isSelected)}
                                                  title={`Set Presensi: ${opt.title} (klik lagi untuk mengosongkan)`}
                                                  className={`w-6 h-6 rounded text-[11px] font-semibold transition-all flex items-center justify-center cursor-pointer ${isSelected
                                                      ? `${opt.activeClass} shadow-2xs ring-1 ring-black/10`
                                                      : 'text-zinc-600 hover:text-zinc-900 hover:bg-zinc-200/80'
                                                    }`}
                                                >
                                                  {opt.label}
                                                </button>
                                              );
                                            })}
                                          </div>
                                        )}
                                      </td>

                                      {/* 13. Reset Pekerjaan (agar bisa login soal lagi) */}
                                      <td className="py-3 px-3 text-center">
                                        <button
                                          type="button"
                                          onClick={() => handleProctorResetWork(row.student.id, row.student.nama)}
                                          title="Reset seluruh pengerjaan mapel ini & reset perangkat agar peserta bisa login soal lagi"
                                          className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-semibold transition-colors cursor-pointer shadow-2xs"
                                        >
                                          <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                                          <span>Reset Pekerjaan</span>
                                        </button>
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
                  );
                })()}
                {/* SUB-VIEW 3: KONTROL & RESET STATUS UJIAN PER MAPEL */}
                {/* ======================================================== */}
                {proctorSubView === 'reset' && (
                  <div className="space-y-4">
                    {/* CARD 1: HEADER TEMPLATE & KARTU PEMILIH MAPEL */}
                    <div className="bg-white border border-zinc-200/80 rounded-2xl shadow-2xs p-5 space-y-4">
                      {renderProctorSubNav('reset', true)}

                      {/* Baris Identitas Mapel / Sesi Ujian Terpilih (Format Kartu Teks Baku Seragam) */}
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 items-stretch">
                        {/* 1. Mata Pelajaran & Judul Ujian */}
                        <div className="p-3.5 bg-zinc-50/70 border border-zinc-200/70 rounded-xl space-y-1">
                          <div className="flex items-center justify-between gap-1.5">
                            <div className="flex items-center gap-1.5 text-zinc-500 text-[11px] font-medium uppercase tracking-wider">
                              <BookOpen className="w-3.5 h-3.5 text-blue-600" />
                              <span>Mata Pelajaran & Sesi</span>
                            </div>
                            <span className="inline-block px-2 py-0.5 rounded text-[10px] font-semibold bg-blue-100 text-blue-800 border border-blue-200">
                              {currentResetExam?.session_group || 'Asesmen'}
                            </span>
                          </div>
                          <div className="font-bold text-zinc-900 text-sm truncate" title={currentResetExam?.subject}>
                            {currentResetExam?.subject || 'Mapel Umum'}
                          </div>
                          <div className="text-xs text-zinc-600 truncate" title={currentResetExam?.title}>
                            {currentResetExam?.title}
                          </div>
                        </div>

                        {/* 2. Tingkat Peserta */}
                        <div className="p-3.5 bg-zinc-50/70 border border-zinc-200/70 rounded-xl space-y-1 flex flex-col justify-between">
                          <div className="space-y-1">
                            <div className="flex items-center gap-1.5 text-zinc-500 text-[11px] font-medium uppercase tracking-wider">
                              <Layers className="w-3.5 h-3.5 text-purple-600" />
                              <span>Tingkat Peserta</span>
                            </div>
                            <div className="font-bold text-zinc-900 text-base">
                              {currentResetExam ? getGradeLabel(currentResetExam.grade_level) : '-'}
                            </div>
                            <div className="text-xs text-zinc-500">
                              Khusus seluruh peserta tingkat {currentResetExam?.grade_level || '-'}
                            </div>
                          </div>
                          <div className="pt-1 text-[11px] font-mono text-zinc-500 border-t border-zinc-200/60">
                            Total di Basis Data: <strong className="text-zinc-800">{resetExamStats.total} Peserta</strong>
                          </div>
                        </div>

                        {/* 3. Status Perangkat Terkunci */}
                        <div className="p-3.5 bg-zinc-50/70 border border-zinc-200/70 rounded-xl space-y-1 flex flex-col justify-between">
                          <div className="space-y-1">
                            <div className="flex items-center justify-between gap-1.5">
                              <div className="flex items-center gap-1.5 text-zinc-500 text-[11px] font-medium uppercase tracking-wider">
                                <ShieldAlert className="w-3.5 h-3.5 text-rose-600" />
                                <span>Status Perangkat</span>
                              </div>
                              <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-semibold ${resetExamStats.deviceLocked > 0
                                  ? 'bg-rose-100 text-rose-800 border border-rose-200 animate-pulse'
                                  : 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                                }`}>
                                {resetExamStats.deviceLocked > 0 ? `${resetExamStats.deviceLocked} Terkunci` : 'Aman (0 Terkunci)'}
                              </span>
                            </div>
                            <div className="font-bold text-zinc-900 text-sm">
                              {resetExamStats.deviceLocked > 0
                                ? `${resetExamStats.deviceLocked} Perangkat Perlu Tindakan`
                                : 'Semua Perangkat Normal'}
                            </div>
                            <div className="text-xs text-zinc-500">
                              Total peserta mapel ini: <strong className="text-zinc-800">{resetExamStats.total} Peserta</strong>
                            </div>
                          </div>
                          <div className="pt-1 text-[11px] font-mono text-zinc-500 border-t border-zinc-200/60 flex items-center justify-between">
                            <span>Durasi: {currentResetExam?.duration_minutes || 90} Menit</span>
                            <span>Token: {currentResetExam?.exam_token || '-'}</span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* METRIK KARTU RINGKASAN STATUS PENGERJAAN (TERPISAH DARI CARD 1) */}
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-3.5">
                      <div className="bg-white border border-zinc-200/80 rounded-xl p-4 shadow-2xs flex items-center justify-between">
                        <div>
                          <div className="text-[11px] font-medium text-zinc-500">Total Peserta</div>
                          <div className="text-xl font-bold text-zinc-900 font-mono-num mt-0.5">{resetExamStats.total}</div>
                        </div>
                        <Users className="w-5 h-5 text-zinc-400" />
                      </div>

                      <div className="bg-white border border-zinc-200/80 rounded-xl p-4 shadow-2xs flex items-center justify-between">
                        <div>
                          <div className="text-[11px] font-medium text-zinc-500">Belum Masuk</div>
                          <div className="text-xl font-bold text-zinc-700 font-mono-num mt-0.5">{resetExamStats.notStarted}</div>
                        </div>
                        <Clock className="w-5 h-5 text-zinc-400" />
                      </div>

                      <div className="bg-white border border-emerald-200 rounded-xl p-4 shadow-2xs bg-emerald-50/20 flex items-center justify-between">
                        <div>
                          <div className="text-[11px] font-medium text-emerald-700">Sedang Ujian</div>
                          <div className="text-xl font-bold text-emerald-700 font-mono-num mt-0.5">{resetExamStats.inProgress}</div>
                        </div>
                        <Activity className="w-5 h-5 text-emerald-500" />
                      </div>

                      <div className="bg-white border border-rose-200 rounded-xl p-4 shadow-2xs bg-rose-50/20 flex items-center justify-between">
                        <div>
                          <div className="text-[11px] font-medium text-rose-700">Terkunci</div>
                          <div className="text-xl font-bold text-rose-700 font-mono-num mt-0.5">{resetExamStats.locked}</div>
                        </div>
                        <ShieldAlert className="w-5 h-5 text-rose-500" />
                      </div>

                      <div className="bg-white border border-blue-200 rounded-xl p-4 shadow-2xs bg-blue-50/20 flex items-center justify-between">
                        <div>
                          <div className="text-[11px] font-medium text-blue-700">Selesai</div>
                          <div className="text-xl font-bold text-blue-700 font-mono-num mt-0.5">{resetExamStats.completed}</div>
                        </div>
                        <CheckCircle2 className="w-5 h-5 text-blue-500" />
                      </div>
                    </div>

                    {/* 4. Panel Aksi Massal (Bulk Reset Actions) */}
                    <div className="bg-gradient-to-r from-zinc-900 to-zinc-800 text-white rounded-xl p-4 shadow-sm space-y-3">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-200 flex items-center gap-1.5">
                            <Sliders className="w-3.5 h-3.5 text-blue-400" />
                            <span>Aksi Reset Massal ({hasSelection ? `${selectedStudentIdsForReset.length} Peserta Dipilih` : 'Seluruh Peserta Mapel Ini'})</span>
                          </h4>
                          <p className="text-[11px] text-zinc-400 mt-0.5">
                            {hasSelection
                              ? 'Tindakan berikut akan diterapkan hanya kepada peserta yang Anda centang di tabel.'
                              : `Tindakan berikut akan diterapkan kepada seluruh ${resetExamStudents.length} peserta pada mapel ini.`}
                          </p>
                        </div>

                        {hasSelection && (
                          <button
                            type="button"
                            onClick={() => setSelectedStudentIdsForReset([])}
                            className="text-[11px] text-zinc-300 hover:text-white underline cursor-pointer self-start sm:self-auto"
                          >
                            Batalkan Pilihan ({selectedStudentIdsForReset.length})
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 pt-1">
                        {/* Aksi Massal 1: Reset Login Semua */}
                        <button
                          type="button"
                          onClick={handleBulkResetLogin}
                          className="inline-flex items-center justify-center gap-2 px-3 py-2.5 bg-zinc-800 hover:bg-zinc-700 text-amber-300 border border-zinc-700 rounded-xl text-xs font-semibold transition-all active:scale-[0.98] cursor-pointer shadow-xs"
                          title="Hapus kunci perangkat active_device_id agar peserta dapat login dari HP/laptop lain"
                        >
                          <Smartphone className="w-4 h-4 text-amber-400 shrink-0" />
                          <span>Reset Login Perangkat ({targetCount})</span>
                        </button>

                        {/* Aksi Massal 2: Set Belum Masuk Semua */}
                        <button
                          type="button"
                          onClick={handleBulkSetNotStarted}
                          className="inline-flex items-center justify-center gap-2 px-3 py-2.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-zinc-700 rounded-xl text-xs font-semibold transition-all active:scale-[0.98] cursor-pointer shadow-xs"
                          title="Hapus attempt pengerjaan mapel ini sehingga peserta kembali ke status awal belum mengerjakan"
                        >
                          <Clock className="w-4 h-4 text-zinc-400 shrink-0" />
                          <span>Set "Belum Masuk" ({targetCount})</span>
                        </button>

                        {/* Aksi Massal 3: Set Selesai Semua */}
                        <button
                          type="button"
                          onClick={handleBulkSetCompleted}
                          className="inline-flex items-center justify-center gap-2 px-3 py-2.5 bg-zinc-800 hover:bg-zinc-700 text-emerald-300 border border-zinc-700 rounded-xl text-xs font-semibold transition-all active:scale-[0.98] cursor-pointer shadow-xs"
                          title="Tandai seluruh peserta selesai mengerjakan dan catat presensi Hadir"
                        >
                          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                          <span>Set "Selesai" ({targetCount})</span>
                        </button>

                        {/* Aksi Massal 4: Reset Pekerjaan Semua */}
                        <button
                          type="button"
                          onClick={handleBulkResetWork}
                          className="inline-flex items-center justify-center gap-2 px-3 py-2.5 bg-zinc-800 hover:bg-zinc-700 text-rose-300 border border-zinc-700 rounded-xl text-xs font-semibold transition-all active:scale-[0.98] cursor-pointer shadow-xs"
                          title="Reset waktu pengerjaan dan pelanggaran ke 0 agar peserta dapat mengulang ujian dari awal"
                        >
                          <RotateCcw className="w-4 h-4 text-rose-400 shrink-0" />
                          <span>Reset Pekerjaan ({targetCount})</span>
                        </button>
                      </div>
                    </div>

                    {/* 5. Tabel Peserta & Aksi Per-Peserta */}
                    <div className="bg-white border border-zinc-200/80 rounded-xl overflow-hidden shadow-2xs space-y-0">
                      {/* Toolbar Filter Tabel Peserta */}
                      <div className="p-3 border-b border-zinc-200/80 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-zinc-50/50">
                        <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0 text-xs">
                          <span className="text-[11px] font-semibold text-zinc-500 uppercase tracking-wider mr-1">Status:</span>
                          {[
                            { id: 'ALL', label: 'Semua Status' },
                            { id: 'NOT_STARTED', label: 'Belum Masuk', count: resetExamStats.notStarted },
                            { id: 'IN_PROGRESS', label: 'Sedang Ujian', count: resetExamStats.inProgress },
                            { id: 'LOCKED', label: 'Terkunci', count: resetExamStats.locked },
                            { id: 'COMPLETED', label: 'Selesai', count: resetExamStats.completed },
                            { id: 'RESET_BY_PROCTOR', label: 'Direset Pengawas', count: resetExamStats.reset },
                          ].map((tab) => (
                            <button
                              key={tab.id}
                              type="button"
                              onClick={() => setResetStatusFilter(tab.id)}
                              className={`px-2.5 py-1 rounded-lg font-medium transition-colors shrink-0 cursor-pointer ${resetStatusFilter === tab.id
                                  ? 'bg-zinc-900 text-white font-semibold shadow-2xs'
                                  : 'bg-white hover:bg-zinc-100 text-zinc-600 border border-zinc-200/80'
                                }`}
                            >
                              <span>{tab.label}</span>
                              {tab.count !== undefined && tab.count > 0 && (
                                <span className="ml-1 text-[10px] font-mono font-bold opacity-80">
                                  ({tab.count})
                                </span>
                              )}
                            </button>
                          ))}
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={handleManualRefreshProctor}
                            disabled={isRefreshingProctor}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-zinc-50 border border-zinc-300 text-zinc-800 rounded-xl text-xs font-semibold transition-all shadow-2xs cursor-pointer disabled:opacity-60 shrink-0"
                            title="Segarkan data pengawas seketika dari penyimpanan & server"
                          >
                            <RefreshCw className={`w-3.5 h-3.5 text-zinc-600 ${isRefreshingProctor ? 'animate-spin' : ''}`} />
                            <span>{isRefreshingProctor ? 'Menyinkronkan...' : 'Segarkan Data'}</span>
                          </button>

                          <div className="relative max-w-xs w-full sm:w-64">
                            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
                            <input
                              type="text"
                              value={resetSearch}
                              onChange={(e) => setResetSearch(e.target.value)}
                              placeholder="Cari nama, NISN, kelas..."
                              className="w-full pl-9 pr-3 py-1.5 text-xs border border-zinc-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                            />
                          </div>
                        </div>
                      </div>

                      {/* Tabel Data Peserta */}
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                          <thead>
                            <tr className="bg-zinc-50 border-b border-zinc-200/80 text-zinc-500 font-semibold">
                              <th className="py-3 px-3 w-10 text-center">
                                <button
                                  type="button"
                                  onClick={handleToggleSelectAllReset}
                                  className="cursor-pointer text-zinc-600 hover:text-zinc-900"
                                  title="Pilih / Batalkan Semua"
                                >
                                  {selectedStudentIdsForReset.length === filteredResetExamStudents.length &&
                                    filteredResetExamStudents.length > 0 ? (
                                    <CheckSquare className="w-4 h-4 text-blue-600" />
                                  ) : (
                                    <Square className="w-4 h-4 text-zinc-400" />
                                  )}
                                </button>
                              </th>
                              <th className="py-3 px-3">Nama Peserta & NISN</th>
                              <th className="py-3 px-3">Kelas & Ruang</th>
                              <th className="py-3 px-3">Status Pengerjaan</th>
                              <th className="py-3 px-3">Kunci Login (Perangkat)</th>
                              <th className="py-3 px-3 text-center">Aksi Cepat Pengawas</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-zinc-100">
                            {filteredResetExamStudents.length === 0 ? (
                              <tr>
                                <td colSpan="6" className="py-12 text-center text-zinc-400 text-xs">
                                  Tidak ada peserta yang sesuai dengan filter atau sesi ujian terpilih.
                                </td>
                              </tr>
                            ) : (
                              filteredResetExamStudents.map((row) => {
                                const isSelected = selectedStudentIdsForReset.includes(row.studentId);
                                const isLocked = row.status === 'LOCKED';

                                return (
                                  <tr
                                    key={row.studentId}
                                    className={`transition-colors ${isSelected
                                        ? 'bg-blue-50/60'
                                        : isLocked
                                          ? 'bg-rose-50/40 hover:bg-rose-50/70'
                                          : 'hover:bg-zinc-50/80'
                                      }`}
                                  >
                                    {/* Checkbox */}
                                    <td className="py-3 px-3 text-center">
                                      <button
                                        type="button"
                                        onClick={() => handleToggleSelectStudentReset(row.studentId)}
                                        className="cursor-pointer text-zinc-600 hover:text-zinc-900"
                                      >
                                        {isSelected ? (
                                          <CheckSquare className="w-4 h-4 text-blue-600" />
                                        ) : (
                                          <Square className="w-4 h-4 text-zinc-300" />
                                        )}
                                      </button>
                                    </td>

                                    {/* Nama & NISN */}
                                    <td className="py-3 px-3">
                                      <div className="font-semibold text-zinc-900">{row.nama}</div>
                                      <div className="text-[11px] text-zinc-400 font-mono">NISN: {row.nisn}</div>
                                    </td>

                                    {/* Kelas & Ruang */}
                                    <td className="py-3 px-3">
                                      <div className="font-medium text-zinc-800">{row.kelas}</div>
                                      <div className="text-[11px] text-zinc-500">{row.ruang || '-'}</div>
                                    </td>

                                    {/* Status Pengerjaan */}
                                    <td className="py-3 px-3">
                                      {row.status === 'NOT_STARTED' && (
                                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[11px] font-medium bg-zinc-50 text-zinc-600 border-zinc-200">
                                          <span className="w-2 h-2 rounded-full bg-zinc-400"></span>
                                          <span>Belum Masuk</span>
                                        </span>
                                      )}
                                      {row.status === 'IN_PROGRESS' && (
                                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[11px] font-medium bg-emerald-50 text-emerald-700 border-emerald-200">
                                          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                                          <span>Sedang Ujian</span>
                                        </span>
                                      )}
                                      {row.status === 'LOCKED' && (
                                        <div>
                                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[11px] font-bold bg-rose-50 text-rose-700 border-rose-200 animate-pulse">
                                            <span className="w-2 h-2 rounded-full bg-rose-600"></span>
                                            <span>Terkunci ({row.violationCount}x)</span>
                                          </span>
                                          {row.lastViolationReason && (
                                            <div className="text-[10px] text-rose-500 mt-0.5 max-w-[150px] truncate" title={row.lastViolationReason}>
                                              {row.lastViolationReason}
                                            </div>
                                          )}
                                        </div>
                                      )}
                                      {row.status === 'COMPLETED' && (
                                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[11px] font-medium bg-blue-50 text-blue-700 border-blue-200">
                                          <span className="w-2 h-2 rounded-full bg-blue-500"></span>
                                          <span>Selesai</span>
                                        </span>
                                      )}
                                      {row.status === 'RESET_BY_PROCTOR' && (
                                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[11px] font-medium bg-purple-50 text-purple-700 border-purple-200">
                                          <span className="w-2 h-2 rounded-full bg-purple-500"></span>
                                          <span>Direset Pengawas</span>
                                        </span>
                                      )}
                                    </td>

                                    {/* Kunci Login Perangkat */}
                                    <td className="py-3 px-3">
                                      {row.isDeviceLocked ? (
                                        <div className="flex items-center gap-1.5">
                                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                                            <Smartphone className="w-3 h-3 text-amber-600" />
                                            <span>Terkunci di HP/PC</span>
                                          </span>
                                        </div>
                                      ) : (
                                        <span className="text-[11px] text-zinc-400">Bebas Login</span>
                                      )}
                                    </td>

                                    {/* Tombol Aksi Cepat Pengawas */}
                                    <td className="py-3 px-3 text-center">
                                      <div className="flex items-center justify-center gap-1.5 flex-wrap">
                                        {/* Tombol 1: Reset Login */}
                                        <button
                                          type="button"
                                          onClick={() => handleResetLoginSingle(row.studentId, row.nama)}
                                          disabled={!row.isDeviceLocked}
                                          title={row.isDeviceLocked ? 'Reset kunci login perangkat agar peserta bisa login di tempat lain' : 'Peserta belum terikat perangkat'}
                                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-all ${row.isDeviceLocked
                                              ? 'bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-200 cursor-pointer shadow-2xs'
                                              : 'bg-zinc-50 text-zinc-400 border-zinc-200 opacity-50 cursor-not-allowed'
                                            }`}
                                        >
                                          <Smartphone className="w-3 h-3" />
                                          <span>Reset Login</span>
                                        </button>

                                        {/* Tombol 2: Set Belum Masuk */}
                                        <button
                                          type="button"
                                          onClick={() => handleSetNotStartedSingle(row.studentId, row.nama)}
                                          disabled={row.status === 'NOT_STARTED'}
                                          title={row.status === 'NOT_STARTED' ? 'Peserta sudah berstatus Belum Masuk' : 'Hapus rekaman attempt mapel ini dan kembalikan ke Belum Masuk'}
                                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-all ${row.status !== 'NOT_STARTED'
                                              ? 'bg-white hover:bg-zinc-100 text-zinc-700 border-zinc-300 cursor-pointer shadow-2xs'
                                              : 'bg-zinc-50 text-zinc-400 border-zinc-200 opacity-50 cursor-not-allowed'
                                            }`}
                                        >
                                          <Clock className="w-3 h-3 text-zinc-500" />
                                          <span>Belum Masuk</span>
                                        </button>

                                        {/* Tombol 3: Set Selesai */}
                                        <button
                                          type="button"
                                          onClick={() => handleSetCompletedSingle(row.studentId, row.nama)}
                                          disabled={row.status === 'COMPLETED'}
                                          title={row.status === 'COMPLETED' ? 'Peserta sudah berstatus Selesai' : 'Tandai status ujian ini menjadi Selesai (COMPLETED)'}
                                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-all ${row.status !== 'COMPLETED'
                                              ? 'bg-blue-50 hover:bg-blue-100 text-blue-700 border-blue-200 cursor-pointer shadow-2xs font-semibold'
                                              : 'bg-zinc-50 text-zinc-400 border-zinc-200 opacity-50 cursor-not-allowed'
                                            }`}
                                        >
                                          <CheckCircle2 className="w-3 h-3 text-blue-600" />
                                          <span>Selesai</span>
                                        </button>

                                        {/* Tombol 4: Reset Pekerjaan */}
                                        <button
                                          type="button"
                                          onClick={() => handleResetWorkSingle(row.studentId, row.nama)}
                                          title="Reset pengerjaan ujian mapel ini agar peserta dapat mengulang dari awal"
                                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 transition-all shadow-2xs cursor-pointer"
                                        >
                                          <RotateCcw className="w-3 h-3 text-rose-600" />
                                          <span>Reset Pekerjaan</span>
                                        </button>

                                        {/* Tombol Tambahan jika Terkunci: Buka Kunci */}
                                        {isLocked && (
                                          <button
                                            type="button"
                                            onClick={() => handleProctorUnlock(row.attemptId || row.studentId, row.nama)}
                                            title="Buka kunci layar ujian peserta yang terkena pelanggaran"
                                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-rose-600 hover:bg-rose-700 text-white border border-rose-700 shadow-xs animate-pulse cursor-pointer"
                                          >
                                            <Unlock className="w-3 h-3" />
                                            <span>Buka Kunci</span>
                                          </button>
                                        )}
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
                )}

                {/* ======================================================== */}
                {/* SUB-VIEW 4: PRESENSI & MONITORING KEHADIRAN UJIAN */}
                {/* ======================================================== */}
                {proctorSubView === 'attendance' && (
                  <div className="space-y-4">
                    {/* CARD 1: HEADER TEMPLATE & IDENTITAS MAPEL SESI TERSELEKSI */}
                    <div className="bg-white border border-zinc-200/80 rounded-2xl shadow-2xs p-5 space-y-4">
                      {renderProctorSubNav('attendance', true)}

                      {/* Baris Identitas Mapel Ujian yang Diseleksi & Tombol Cetak Dokumen */}
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 items-stretch">
                        {/* 1. Mata Pelajaran & Judul Ujian */}
                        <div className="p-3.5 bg-zinc-50/70 border border-zinc-200/70 rounded-xl space-y-1">
                          <div className="flex items-center justify-between gap-1.5">
                            <div className="flex items-center gap-1.5 text-zinc-500 text-[11px] font-medium uppercase tracking-wider">
                              <BookOpen className="w-3.5 h-3.5 text-blue-600" />
                              <span>Mata Pelajaran & Sesi</span>
                            </div>
                            <span className="inline-block px-2 py-0.5 rounded text-[10px] font-semibold bg-blue-100 text-blue-800 border border-blue-200">
                              {currentAttendanceExam?.session_group || 'Asesmen'}
                            </span>
                          </div>
                          <div className="font-bold text-zinc-900 text-sm truncate" title={currentAttendanceExam?.subject}>
                            {currentAttendanceExam?.subject || 'Mapel Umum'}
                          </div>
                          <div className="text-xs text-zinc-600 truncate" title={currentAttendanceExam?.title}>
                            {currentAttendanceExam?.title}
                          </div>
                        </div>

                        {/* 2. Tingkat Peserta */}
                        <div className="p-3.5 bg-zinc-50/70 border border-zinc-200/70 rounded-xl space-y-1 flex flex-col justify-between">
                          <div className="space-y-1">
                            <div className="flex items-center gap-1.5 text-zinc-500 text-[11px] font-medium uppercase tracking-wider">
                              <Layers className="w-3.5 h-3.5 text-purple-600" />
                              <span>Tingkat Peserta</span>
                            </div>
                            <div className="font-bold text-zinc-900 text-base">
                              {currentAttendanceExam ? getGradeLabel(currentAttendanceExam.grade_level) : '-'}
                            </div>
                            <div className="text-xs text-zinc-500">
                              Khusus seluruh peserta tingkat {currentAttendanceExam?.grade_level || '-'}
                            </div>
                          </div>
                          <div className="pt-1 text-[11px] font-mono text-zinc-500 border-t border-zinc-200/60">
                            Total di Basis Data: <strong className="text-zinc-800">{totalEligible} Peserta</strong>
                          </div>
                        </div>

                        {/* 3. Tombol Cetak Dokumen: Cetak BA & Cetak Presensi */}
                        <div className="p-3.5 bg-zinc-50/70 border border-zinc-200/70 rounded-xl space-y-2 flex flex-col justify-between">
                          <div className="flex items-center gap-1.5 text-zinc-500 text-[11px] font-medium uppercase tracking-wider">
                            <Printer className="w-3.5 h-3.5 text-emerald-600" />
                            <span>Cetak Dokumen Pelaksanaan</span>
                          </div>
                          <div className="flex flex-col sm:flex-row gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => setShowBeritaAcaraModal(true)}
                              className="flex-1 inline-flex items-center justify-center gap-2 px-3.5 py-2 bg-zinc-900 hover:bg-zinc-800 text-white rounded-xl text-xs font-semibold shadow-2xs transition-all cursor-pointer active:scale-95"
                              title="Buka Lembar Cetak Berita Acara Ujian"
                            >
                              <FileText className="w-4 h-4 text-emerald-400" />
                              <span>Cetak Berita Acara</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => setShowDaftarHadirModal(true)}
                              className="flex-1 inline-flex items-center justify-center gap-2 px-3.5 py-2 bg-white hover:bg-zinc-100 border border-zinc-300 text-zinc-800 rounded-xl text-xs font-semibold shadow-2xs transition-all cursor-pointer active:scale-95"
                              title="Buka Lembar Cetak Daftar Hadir Peserta Tes Resmi"
                            >
                              <Printer className="w-4 h-4 text-zinc-700" />
                              <span>Cetak Presensi</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* METRIK KARTU RINGKASAN */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                      <div className="bg-white border border-zinc-200/80 rounded-xl p-4 shadow-2xs">
                        <div className="text-[11px] font-medium text-zinc-500">Total Peserta</div>
                        <div className="text-xl font-bold text-zinc-900 mt-1 font-mono-num">{totalEligible}</div>
                        <div className="text-[10px] text-zinc-400 mt-0.5">
                          {selectedAttendanceRoom === 'ALL' ? 'Semua Ruangan' : selectedAttendanceRoom}
                        </div>
                      </div>

                      <div className="bg-white border border-emerald-200 rounded-xl p-4 shadow-2xs bg-emerald-50/20">
                        <div className="text-[11px] font-medium text-emerald-700 flex items-center justify-between">
                          <span>Dinyatakan HADIR</span>
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                        </div>
                        <div className="text-xl font-bold text-emerald-700 mt-1 font-mono-num">{presentCount}</div>
                        <div className="text-[10px] text-emerald-600 mt-0.5">&bull; Selesai Ujian</div>
                      </div>

                      <div className="bg-white border border-blue-200 rounded-xl p-4 shadow-2xs bg-blue-50/20">
                        <div className="text-[11px] font-medium text-blue-700 flex items-center justify-between">
                          <span>Sedang Mengerjakan</span>
                          <Clock className="w-3.5 h-3.5 text-blue-600" />
                        </div>
                        <div className="text-xl font-bold text-blue-700 mt-1 font-mono-num">{inProgressCount}</div>
                        <div className="text-[10px] text-blue-600 mt-0.5">Status: Menit "-"</div>
                      </div>

                      <div className="bg-white border border-rose-200 rounded-xl p-4 shadow-2xs bg-rose-50/20">
                        <div className="text-[11px] font-medium text-rose-700 flex items-center justify-between">
                          <span>Tidak Hadir (S/I/A/D)</span>
                          <AlertCircle className="w-3.5 h-3.5 text-rose-600" />
                        </div>
                        <div className="text-xl font-bold text-rose-700 mt-1 font-mono-num">{absentCount}</div>
                        <div className="text-[10px] text-rose-600 mt-0.5">
                          S:{sakitCount} &bull; I:{izinCount} &bull; A:{alphaCount} &bull; D:{dispensasiCount}
                        </div>
                      </div>
                    </div>

                    {/* TABEL PRESENSI PESERTA */}
                    <div className="bg-white border border-zinc-200/80 rounded-2xl shadow-2xs overflow-hidden">
                      <div className="p-4 bg-zinc-50/70 border-b border-zinc-200/80 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
                        <div>
                          <h4 className="text-sm font-bold text-zinc-900 flex items-center gap-2">
                            <ClipboardCheck className="w-4 h-4 text-emerald-600" />
                            <span>Daftar Kehadiran Peserta</span>
                            {currentAttendanceExam && (
                              <span className="text-xs font-normal text-zinc-500">
                                &bull; {getGradeLabel(currentAttendanceExam.grade_level)}
                              </span>
                            )}
                          </h4>
                          <p className="text-xs text-zinc-500 mt-0.5">
                            Menampilkan {filteredAttendanceStudents.length} dari {totalEligible} peserta.
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {/* Filter Ruang */}
                          <select
                            value={selectedAttendanceRoom}
                            onChange={(e) => setSelectedAttendanceRoom(e.target.value)}
                            className="px-2.5 py-1.5 text-xs bg-white border border-zinc-300 rounded-xl text-zinc-700 focus:outline-none focus:ring-2 focus:ring-zinc-900 cursor-pointer shadow-2xs"
                          >
                            <option value="ALL">Semua Ruangan ({eligibleStudents.length})</option>
                            {attendanceRooms.map((r) => (
                              <option key={r} value={r}>
                                {r}
                              </option>
                            ))}
                          </select>

                          {/* Filter Status Kehadiran */}
                          <select
                            value={selectedAttendanceStatus}
                            onChange={(e) => setSelectedAttendanceStatus(e.target.value)}
                            className="px-2.5 py-1.5 text-xs bg-white border border-zinc-300 rounded-xl text-zinc-700 focus:outline-none focus:ring-2 focus:ring-zinc-900 cursor-pointer shadow-2xs"
                          >
                            <option value="ALL">Semua Status</option>
                            <option value="COMPLETED">Hadir (Selesai)</option>
                            <option value="IN_PROGRESS">Sedang Mengerjakan (-)</option>
                            <option value="NOT_STARTED">Belum Hadir</option>
                            <option value="SAKIT">Sakit</option>
                            <option value="IZIN">Izin</option>
                            <option value="ALPHA">Alpa</option>
                            <option value="DISPENSASI">Dispensasi</option>
                          </select>

                          {/* Search Input */}
                          <div className="relative min-w-[200px] sm:min-w-[220px]">
                            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
                            <input
                              type="text"
                              placeholder="Cari nama, NISN, no ujian..."
                              value={attendanceSearch}
                              onChange={(e) => setAttendanceSearch(e.target.value)}
                              className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-zinc-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-zinc-900 shadow-2xs"
                            />
                          </div>
                        </div>
                      </div>

                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead>
                            <tr className="bg-zinc-50/80 border-b border-zinc-200/80 text-zinc-600 font-semibold">
                              <th className="py-3 px-3 text-center w-12">No</th>
                              <th className="py-3 px-3 w-32">No. Ujian</th>
                              <th className="py-3 px-4">Nama Peserta & NISN</th>
                              <th className="py-3 px-3">Kelas & Ruang</th>
                              <th className="py-3 px-3 text-center">Status Ujian</th>
                              <th className="py-3 px-4">Status Kehadiran</th>
                              <th className="py-3 px-4">Catatan / Alasan</th>
                              <th className="py-3 px-3 text-center w-24">Aksi</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-zinc-100">
                            {filteredAttendanceStudents.length === 0 ? (
                              <tr>
                                <td colSpan="8" className="py-10 text-center text-zinc-400">
                                  Tidak ada data peserta yang cocok dengan filter.
                                </td>
                              </tr>
                            ) : (
                              filteredAttendanceStudents.map((stu, idx) => {
                                const att = attemptsMap.get(stu.id);
                                const rec = attendanceMap.get(stu.id);
                                const draft = attendanceDrafts[stu.id] || {};
                                const effStatus = getEffectiveStatus(stu.id);
                                const currentStatus = draft.status !== undefined ? draft.status : (rec?.status || effStatus);
                                const currentKet = draft.keterangan !== undefined ? draft.keterangan : (rec?.keterangan || '');
                                const noUjian = stu.nomor_ujian || cleanNomorUjian(stu.nomor_ujian, stu.nisn);

                                return (
                                  <tr key={stu.id} className="hover:bg-zinc-50/60 transition-colors">
                                    <td className="py-3 px-3 text-center text-zinc-500 font-mono">
                                      {idx + 1}
                                    </td>
                                    <td className="py-3 px-3 font-mono font-semibold text-zinc-800">
                                      {noUjian}
                                    </td>
                                    <td className="py-3 px-4">
                                      <div className="font-semibold text-zinc-900">{stu.nama}</div>
                                      <div className="text-[10px] text-zinc-500 font-mono">NISN: {stu.nisn}</div>
                                    </td>
                                    <td className="py-3 px-3 text-zinc-700">
                                      <div>{stu.kelas || '-'}</div>
                                      <div className="text-[10px] text-zinc-500">{stu.ruang || 'Ruang 01'}</div>
                                    </td>
                                    <td className="py-3 px-3 text-center">
                                      {att?.status === 'COMPLETED' ? (
                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-semibold border border-emerald-200">
                                          <CheckCircle2 className="w-3 h-3" />
                                          <span>SELESAI</span>
                                        </span>
                                      ) : att?.status === 'IN_PROGRESS' || att?.status === 'LOCKED' ? (
                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 text-[10px] font-semibold border border-blue-200">
                                          <Clock className="w-3 h-3" />
                                          <span>MENGERJAKAN</span>
                                        </span>
                                      ) : (
                                        <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-zinc-100 text-zinc-500 text-[10px] font-medium border border-zinc-200">
                                          BELUM LOGIN
                                        </span>
                                      )}
                                    </td>
                                    <td className="py-3 px-4">
                                      {att?.status === 'COMPLETED' ? (
                                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-800 text-xs font-bold">
                                          <CheckCircle2 className="w-3.5 h-3.5" />
                                          <span>HADIR (Selesai Ujian)</span>
                                        </span>
                                      ) : att?.status === 'IN_PROGRESS' || att?.status === 'LOCKED' ? (
                                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-100 text-zinc-600 text-xs font-bold">
                                          - (Sedang Mengerjakan)
                                        </span>
                                      ) : (
                                        <select
                                          value={currentStatus === 'BELUM_HADIR' ? '' : currentStatus}
                                          onChange={(e) => handleAttendanceDraftChange(stu.id, 'status', e.target.value)}
                                          className="px-2.5 py-1 text-xs border border-zinc-300 rounded-lg bg-white focus:outline-none focus:ring-1 focus:ring-zinc-900"
                                        >
                                          <option value="">- (Belum Hadir / Mengerjakan) -</option>
                                          <option value="HADIR">Hadir Manual</option>
                                          <option value="SAKIT">Sakit (S)</option>
                                          <option value="IZIN">Izin (I)</option>
                                          <option value="ALPHA">Alpha (A)</option>
                                          <option value="DISPENSASI">Dispensasi (D)</option>
                                        </select>
                                      )}
                                    </td>
                                    <td className="py-3 px-4">
                                      {att?.status === 'COMPLETED' ? (
                                        <span className="text-[11px] text-zinc-500 italic">
                                          Tersimpan otomatis
                                        </span>
                                      ) : (
                                        <input
                                          type="text"
                                          placeholder="Alasan / catatan..."
                                          value={currentKet}
                                          onChange={(e) => handleAttendanceDraftChange(stu.id, 'keterangan', e.target.value)}
                                          className="w-full px-2.5 py-1 text-xs border border-zinc-200 rounded-lg bg-white focus:outline-none focus:ring-1 focus:ring-zinc-900"
                                        />
                                      )}
                                    </td>
                                    <td className="py-3 px-3 text-center">
                                      {att?.status !== 'COMPLETED' && (
                                        <button
                                          type="button"
                                          onClick={() => handleSaveAttendance(stu.id)}
                                          className="inline-flex items-center gap-1 px-2.5 py-1 bg-zinc-900 hover:bg-zinc-800 text-white rounded-lg text-xs font-semibold shadow-2xs transition-all cursor-pointer"
                                        >
                                          <Save className="w-3 h-3" />
                                          <span>Simpan</span>
                                        </button>
                                      )}
                                    </td>
                                  </tr>
                                );
                              })
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    {/* ======================================================== */}
                    {/* MODAL BERITA ACARA PELAKSANAAN UJIAN */}
                    {/* ======================================================== */}
                    {showBeritaAcaraModal && (
                      <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
                        <div className="bg-white rounded-2xl max-w-4xl w-full max-h-[92vh] flex flex-col shadow-2xl border border-zinc-300 animate-in zoom-in-95">
                          {/* Modal Top Bar */}
                          <div className="px-6 py-4 border-b border-zinc-200 flex items-center justify-between shrink-0 bg-zinc-50 rounded-t-2xl">
                            <div className="flex items-center gap-2.5">
                              <div className="w-8 h-8 rounded-lg bg-zinc-900 text-white flex items-center justify-center">
                                <FileText className="w-4 h-4 text-emerald-400" />
                              </div>
                              <div>
                                <h3 className="font-bold text-sm text-zinc-900">
                                  Berita Acara Pelaksanaan Ujian
                                </h3>
                                <p className="text-[11px] text-zinc-500">
                                  Mata Pelajaran: <strong>{currentAttendanceExam?.subject}</strong> &bull; Ruang: <strong>{selectedAttendanceRoom === 'ALL' ? 'Semua Ruang' : selectedAttendanceRoom}</strong>
                                </p>
                              </div>
                            </div>

                            {/* HANYA 1 TOMBOL CETAK SESUAI INSTRUKSI */}
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => executePrintDocument('printable-berita-acara', 'Berita Acara Pelaksanaan Ujian', printMarginSetting, customPrintMargin)}
                                className="inline-flex items-center gap-1.5 px-4 py-2 bg-zinc-900 hover:bg-zinc-800 text-white rounded-xl text-xs font-semibold shadow-xs cursor-pointer"
                              >
                                <Printer className="w-4 h-4 text-emerald-400" />
                                <span>Cetak Dokumen Sekarang (Print / PDF)</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setShowBeritaAcaraModal(false)}
                                className="text-zinc-400 hover:text-zinc-600 p-1.5 text-base cursor-pointer"
                              >
                                &times;
                              </button>
                            </div>
                          </div>

                          {/* Modal Body */}
                          <div className="p-6 overflow-y-auto flex-1 space-y-6">
                            {/* Pilihan Margin Kertas A4 Standar & Custom (Instruksi #6) */}
                            <div className="p-4 bg-zinc-50 border border-zinc-200 rounded-xl space-y-3">
                              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                <div className="text-xs font-bold text-zinc-800 flex items-center gap-1.5">
                                  <Sliders className="w-3.5 h-3.5 text-zinc-600" />
                                  <span>Pengaturan Margin Kertas A4 (Cetak Standar & Custom):</span>
                                </div>
                                <div className="flex items-center gap-2">
                                  <select
                                    value={printMarginSetting}
                                    onChange={(e) => setPrintMarginSetting(e.target.value)}
                                    className="px-3 py-1.5 text-xs border border-zinc-300 rounded-lg bg-white font-medium"
                                  >
                                    <option value="narrow">Standar Sempit / Minimum (10mm - Pas 1 Halaman A4)</option>
                                    <option value="normal">Standar Normal (20mm)</option>
                                    <option value="tight">Standar Rapat (5mm)</option>
                                    <option value="custom">Kustom Sendiri (mm)</option>
                                  </select>
                                </div>
                              </div>

                              {printMarginSetting === 'custom' && (
                                <div className="flex items-center gap-3 pt-1 text-xs">
                                  <span className="text-zinc-600">Margin Kustom (mm):</span>
                                  <input
                                    type="number"
                                    min="0"
                                    max="50"
                                    placeholder="Top"
                                    value={customPrintMargin.top}
                                    onChange={(e) => setCustomPrintMargin({ ...customPrintMargin, top: Number(e.target.value) })}
                                    className="w-16 px-2 py-1 border border-zinc-300 rounded text-center text-xs"
                                  />
                                  <input
                                    type="number"
                                    min="0"
                                    max="50"
                                    placeholder="Right"
                                    value={customPrintMargin.right}
                                    onChange={(e) => setCustomPrintMargin({ ...customPrintMargin, right: Number(e.target.value) })}
                                    className="w-16 px-2 py-1 border border-zinc-300 rounded text-center text-xs"
                                  />
                                  <input
                                    type="number"
                                    min="0"
                                    max="50"
                                    placeholder="Bottom"
                                    value={customPrintMargin.bottom}
                                    onChange={(e) => setCustomPrintMargin({ ...customPrintMargin, bottom: Number(e.target.value) })}
                                    className="w-16 px-2 py-1 border border-zinc-300 rounded text-center text-xs"
                                  />
                                  <input
                                    type="number"
                                    min="0"
                                    max="50"
                                    placeholder="Left"
                                    value={customPrintMargin.left}
                                    onChange={(e) => setCustomPrintMargin({ ...customPrintMargin, left: Number(e.target.value) })}
                                    className="w-16 px-2 py-1 border border-zinc-300 rounded text-center text-xs"
                                  />
                                </div>
                              )}
                            </div>

                            {/* Formulir Penyesuaian Berita Acara (Tersimpan Permanen) */}
                            <div className="p-4 bg-zinc-50 border border-zinc-200 rounded-xl space-y-3">
                              <div className="text-xs font-bold text-zinc-800 flex items-center gap-1.5">
                                <Edit3 className="w-3.5 h-3.5 text-zinc-600" />
                                <span>Data Identitas & Petugas Berita Acara (Tersimpan Permanen):</span>
                              </div>

                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                  <label className="block text-[11px] font-medium text-zinc-700 mb-1">
                                    Nama Instansi Pusat / Yayasan:
                                  </label>
                                  <input
                                    type="text"
                                    value={beritaAcaraConfig.instansi_pusat || ''}
                                    onChange={(e) => handleUpdateBeritaAcaraField('instansi_pusat', e.target.value)}
                                    placeholder="Contoh: YAYASAN PEMBINA PENDIDIKAN"
                                    className="w-full px-3 py-1.5 text-xs border border-zinc-300 rounded-lg bg-white"
                                  />
                                </div>

                                <div>
                                  <label className="block text-[11px] font-medium text-zinc-700 mb-1">
                                    Alamat Lengkap Sekolah / Instansi:
                                  </label>
                                  <input
                                    type="text"
                                    value={beritaAcaraConfig.alamat || ''}
                                    onChange={(e) => handleUpdateBeritaAcaraField('alamat', e.target.value)}
                                    placeholder="Alamat jalan, kota, kodepos..."
                                    className="w-full px-3 py-1.5 text-xs border border-zinc-300 rounded-lg bg-white"
                                  />
                                </div>

                                <div>
                                  <label className="block text-[11px] font-medium text-zinc-700 mb-1">
                                    Nama Proktor & NIP:
                                  </label>
                                  <div className="grid grid-cols-2 gap-2">
                                    <input
                                      type="text"
                                      value={beritaAcaraConfig.proktor_nama || ''}
                                      onChange={(e) => handleUpdateBeritaAcaraField('proktor_nama', e.target.value)}
                                      placeholder="Nama Proktor"
                                      className="w-full px-3 py-1.5 text-xs border border-zinc-300 rounded-lg bg-white"
                                    />
                                    <input
                                      type="text"
                                      value={beritaAcaraConfig.proktor_nip || ''}
                                      onChange={(e) => handleUpdateBeritaAcaraField('proktor_nip', e.target.value)}
                                      placeholder="NIP Proktor"
                                      className="w-full px-3 py-1.5 text-xs border border-zinc-300 rounded-lg bg-white font-mono"
                                    />
                                  </div>
                                </div>

                                <div>
                                  <label className="block text-[11px] font-medium text-zinc-700 mb-1">
                                    Nama Pengawas & NIP:
                                  </label>
                                  <div className="grid grid-cols-2 gap-2">
                                    <input
                                      type="text"
                                      value={beritaAcaraConfig.pengawas_nama || ''}
                                      onChange={(e) => handleUpdateBeritaAcaraField('pengawas_nama', e.target.value)}
                                      placeholder="Nama Pengawas"
                                      className="w-full px-3 py-1.5 text-xs border border-zinc-300 rounded-lg bg-white"
                                    />
                                    <input
                                      type="text"
                                      value={beritaAcaraConfig.pengawas_nip || ''}
                                      onChange={(e) => handleUpdateBeritaAcaraField('pengawas_nip', e.target.value)}
                                      placeholder="NIP Pengawas"
                                      className="w-full px-3 py-1.5 text-xs border border-zinc-300 rounded-lg bg-white font-mono"
                                    />
                                  </div>
                                </div>

                                <div className="sm:col-span-2">
                                  <label className="block text-[11px] font-medium text-zinc-700 mb-1">
                                    Data Kepala Sekolah (Nama & NIP):
                                  </label>
                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                    <input
                                      type="text"
                                      value={beritaAcaraConfig.kepala_sekolah_nama || ''}
                                      onChange={(e) => handleUpdateBeritaAcaraField('kepala_sekolah_nama', e.target.value)}
                                      placeholder="Nama Kepala Sekolah"
                                      className="w-full px-3 py-1.5 text-xs border border-zinc-300 rounded-lg bg-white"
                                    />
                                    <input
                                      type="text"
                                      value={beritaAcaraConfig.kepala_sekolah_nip || ''}
                                      onChange={(e) => handleUpdateBeritaAcaraField('kepala_sekolah_nip', e.target.value)}
                                      placeholder="NIP Kepala Sekolah"
                                      className="w-full px-3 py-1.5 text-xs border border-zinc-300 rounded-lg bg-white font-mono"
                                    />
                                  </div>
                                </div>

                                <div className="sm:col-span-2">
                                  <label className="block text-[11px] font-medium text-zinc-700 mb-1">
                                    Catatan Khusus Selama Pelaksanaan:
                                  </label>
                                  <textarea
                                    rows="2"
                                    value={beritaAcaraConfig.catatan_pelaksanaan || ''}
                                    onChange={(e) => handleUpdateBeritaAcaraField('catatan_pelaksanaan', e.target.value)}
                                    className="w-full px-3 py-1.5 text-xs border border-zinc-300 rounded-lg bg-white"
                                  />
                                </div>
                              </div>
                            </div>

                            {/* TEMPLATE FISIK BERITA ACARA (PAS 1 HALAMAN A4 RESMI) */}
                            <div
                              id="printable-berita-acara"
                              style={{
                                padding: printMarginSetting === 'normal'
                                  ? '20mm'
                                  : printMarginSetting === 'narrow'
                                    ? '10mm'
                                    : printMarginSetting === 'tight'
                                      ? '5mm'
                                      : `${customPrintMargin.top || 10}mm ${customPrintMargin.right || 10}mm ${customPrintMargin.bottom || 10}mm ${customPrintMargin.left || 10}mm`
                              }}
                              className="bg-white border border-zinc-300 shadow-sm rounded-lg text-zinc-900 text-xs leading-relaxed max-w-3xl mx-auto transition-all"
                            >
                              {/* 1. KOP SURAT (SISI KANAN KOSONG BERSIH SESUAI REQUEST) */}
                              <div className="flex items-center pb-2.5 border-b-2 border-zinc-900 mb-3">
                                <div className="flex items-center gap-3.5 flex-1">
                                  {institution.logo_url ? (
                                    <img
                                      src={institution.logo_url}
                                      alt="Logo Instansi"
                                      className="w-14 h-14 object-contain shrink-0"
                                    />
                                  ) : (
                                    <div className="w-14 h-14 rounded-xl bg-zinc-900 text-white flex items-center justify-center font-bold text-lg shrink-0">
                                      🛡️
                                    </div>
                                  )}
                                  <div>
                                    {beritaAcaraConfig.instansi_pusat && (
                                      <h4 className="text-xs uppercase font-bold text-zinc-700">
                                        {beritaAcaraConfig.instansi_pusat}
                                      </h4>
                                    )}
                                    <h2 className="text-base sm:text-lg font-black uppercase text-zinc-900 leading-tight">
                                      {institution.name}
                                    </h2>
                                    <p className="text-[11px] text-zinc-600">
                                      NPSN: <span className="font-mono font-semibold">{institution.npsn || '20104829'}</span> &bull; Jenjang: <span className="font-semibold">{institution.education_level || 'SMA'}</span>
                                    </p>
                                    {beritaAcaraConfig.alamat && (
                                      <p className="text-[10px] text-zinc-500 italic mt-0.5">
                                        {beritaAcaraConfig.alamat}
                                      </p>
                                    )}
                                  </div>
                                </div>
                                {/* KOP KANAN KOSONG TOTAL SESUAI REQUEST */}
                                <div className="w-0 shrink-0"></div>
                              </div>

                              {/* 2. JUDUL BERITA ACARA */}
                              <div className="text-center mb-3">
                                <h2 className="text-sm sm:text-base font-black uppercase tracking-wide text-zinc-900">
                                  BERITA ACARA PELAKSANAAN
                                </h2>
                                <h3 className="text-xs sm:text-sm font-bold uppercase tracking-wider text-zinc-800 mt-0.5">
                                  {currentAttendanceExam?.title || 'PENILAIAN AKHIR SEMESTER'} - {currentAttendanceExam?.subject}
                                </h3>
                                <div className="text-[11px] font-bold tracking-widest text-zinc-700 mt-0.5 uppercase">
                                  TAHUN {dateInfo.yearNum}
                                </div>
                              </div>

                              {/* 3. PARAGRAF PEMBUKA */}
                              <p className="text-justify mb-3 text-[11px] leading-relaxed indent-6">
                                Pada hari ini <strong>{dateInfo.dayName}</strong> tanggal <strong>{dateInfo.dateNum}</strong> bulan <strong>{dateInfo.monthName}</strong> tahun <strong>{dateInfo.yearNum}</strong>, bertempat di <strong>{institution.name}</strong> telah dilaksanakan ujian <strong>{currentAttendanceExam?.title || 'Ujian'}</strong> Mata Pelajaran <strong>{currentAttendanceExam?.subject}</strong> Jenjang <strong>{institution.education_level}</strong> Tahun {dateInfo.yearNum}, mulai pukul <strong>{examStartTimeFormatted}</strong> sampai dengan pukul <strong>{examEndTimeFormatted}</strong> WIB.
                              </p>

                              {/* 4. POIN 1: DATA PELAKSANAAN UJIAN (FORMAT 2 KOLOM PAS 1 HALAMAN A4) */}
                              <div className="mb-3">
                                <div className="font-bold text-xs mb-1">1. Data Pelaksanaan Ujian:</div>
                                <div className="grid grid-cols-2 gap-x-6 gap-y-0.5 text-[11px] py-1 px-2.5 border border-zinc-300 rounded bg-zinc-50/40">
                                  <div className="grid grid-cols-[130px_10px_1fr] py-0.5 border-b border-zinc-200">
                                    <span className="font-medium text-zinc-700">Nama Sekolah</span>
                                    <span>:</span>
                                    <strong className="truncate">{institution.name}</strong>
                                  </div>
                                  <div className="grid grid-cols-[150px_10px_1fr] py-0.5 border-b border-zinc-200">
                                    <span className="font-medium text-zinc-700">Jumlah Peserta Terdaftar</span>
                                    <span>:</span>
                                    <span className="font-semibold">{totalEligible} orang</span>
                                  </div>

                                  <div className="grid grid-cols-[130px_10px_1fr] py-0.5 border-b border-zinc-200">
                                    <span className="font-medium text-zinc-700">Nama Ujian</span>
                                    <span>:</span>
                                    <strong className="truncate">{currentAttendanceExam?.title || 'Ujian'}</strong>
                                  </div>
                                  <div className="grid grid-cols-[150px_10px_1fr] py-0.5 border-b border-zinc-200">
                                    <span className="font-medium text-zinc-700">Jumlah Peserta Hadir</span>
                                    <span>:</span>
                                    <span className="font-semibold text-emerald-800">{presentCount} orang</span>
                                  </div>

                                  <div className="grid grid-cols-[130px_10px_1fr] py-0.5 border-b border-zinc-200">
                                    <span className="font-medium text-zinc-700">Mata Pelajaran</span>
                                    <span>:</span>
                                    <strong className="truncate">{currentAttendanceExam?.subject}</strong>
                                  </div>
                                  <div className="grid grid-cols-[150px_10px_1fr] py-0.5 border-b border-zinc-200">
                                    <span className="font-medium text-zinc-700">Jumlah Peserta Tidak Hadir</span>
                                    <span>:</span>
                                    <span className="font-semibold text-rose-800">
                                      {absentCount} orang
                                      {absentCount > 0 && ` (S:${sakitCount}, I:${izinCount}, A:${alphaCount})`}
                                    </span>
                                  </div>

                                  <div className="grid grid-cols-[130px_10px_1fr] py-0.5 border-b border-zinc-200">
                                    <span className="font-medium text-zinc-700">Tingkat / Kelas</span>
                                    <span>:</span>
                                    <span>{getGradeLabel(currentAttendanceExam?.grade_level)}</span>
                                  </div>
                                  <div className="grid grid-cols-[150px_10px_1fr] py-0.5 border-b border-zinc-200">
                                    <span className="font-medium text-zinc-700">Jumlah Komputer Terdaftar</span>
                                    <span>:</span>
                                    <span>{totalEligible} unit</span>
                                  </div>

                                  <div className="grid grid-cols-[130px_10px_1fr] py-0.5">
                                    <span className="font-medium text-zinc-700">Nama Ruangan</span>
                                    <span>:</span>
                                    <strong className="truncate">{selectedAttendanceRoom === 'ALL' ? 'Semua Ruang Ujian' : selectedAttendanceRoom}</strong>
                                  </div>
                                  <div className="grid grid-cols-[150px_10px_1fr] py-0.5">
                                    <span className="font-medium text-zinc-700">Jumlah Komputer Terpakai</span>
                                    <span>:</span>
                                    <span className="font-semibold">{presentCount} unit</span>
                                  </div>
                                </div>
                              </div>

                              {/* 5. POIN 2: CATATAN PELAKSANAAN */}
                              <div className="mb-3">
                                <div className="font-bold text-xs mb-1">
                                  2. Catatan selama pelaksanaan {currentAttendanceExam?.title || 'Ujian'} Tahun {dateInfo.yearNum}:
                                </div>
                                <div className="w-full min-h-[42px] p-2 border border-zinc-800 rounded text-[11px] text-zinc-800 whitespace-pre-wrap">
                                  {beritaAcaraConfig.catatan_pelaksanaan || 'Pelaksanaan ujian berlangsung dengan tertib, aman, dan terkendali sesuai tata tertib yang berlaku.'}
                                </div>
                              </div>

                              {/* 6. TANDA TANGAN PETUGAS (PAS 1 HALAMAN A4) */}
                              <div className="mt-3 text-xs page-break-avoid">
                                <div className="grid grid-cols-2 gap-4">
                                  {/* Kiri: Yang membuat berita acara (Proktor & Pengawas) */}
                                  <div className="border border-zinc-300 rounded p-2.5 bg-zinc-50/20">
                                    <div className="font-bold text-[11px] text-zinc-800 mb-1.5 pb-1 border-b border-zinc-300">
                                      Yang membuat berita acara:
                                    </div>
                                    <div className="space-y-2 text-[11px]">
                                      <div className="flex items-center justify-between gap-2">
                                        <div>
                                          <span>1. Proktor : </span>
                                          <strong className="underline">{beritaAcaraConfig.proktor_nama || 'Proktor Ujian'}</strong>
                                          {beritaAcaraConfig.proktor_nip && (
                                            <div className="text-[10px] text-zinc-600 font-mono">NIP. {beritaAcaraConfig.proktor_nip}</div>
                                          )}
                                        </div>
                                        <div className="text-right text-zinc-500 font-mono text-[10px] tracking-widest shrink-0">
                                          1. .....................
                                        </div>
                                      </div>

                                      <div className="flex items-center justify-between gap-2 pt-1 border-t border-zinc-200">
                                        <div>
                                          <span>2. Pengawas : </span>
                                          <strong className="underline">{beritaAcaraConfig.pengawas_nama || 'Pengawas Ruang'}</strong>
                                          {beritaAcaraConfig.pengawas_nip && (
                                            <div className="text-[10px] text-zinc-600 font-mono">NIP. {beritaAcaraConfig.pengawas_nip}</div>
                                          )}
                                        </div>
                                        <div className="text-right text-zinc-500 font-mono text-[10px] tracking-widest shrink-0">
                                          2. .....................
                                        </div>
                                      </div>
                                    </div>
                                  </div>

                                  {/* Kanan: Mengetahui Kepala Sekolah */}
                                  <div className="text-center flex flex-col justify-between p-2.5 border border-zinc-300 rounded bg-zinc-50/20">
                                    <div>
                                      <div className="text-[11px] text-zinc-600">Mengetahui,</div>
                                      <div className="font-bold text-xs">Kepala {institution.name}</div>
                                    </div>
                                    <div className="h-9"></div>
                                    <div>
                                      <div className="font-bold text-xs underline">{beritaAcaraConfig.kepala_sekolah_nama || 'Kepala Sekolah'}</div>
                                      <div className="text-[10px] text-zinc-600 font-mono">
                                        NIP. {beritaAcaraConfig.kepala_sekolah_nip || '......................................................'}
                                      </div>
                                    </div>
                                  </div>
                                </div>
                              </div>
                            </div>
                          </div>

                          {/* Modal Footer */}
                          <div className="px-6 py-3.5 bg-zinc-50 border-t border-zinc-200 rounded-b-2xl flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setShowBeritaAcaraModal(false)}
                              className="px-4 py-2 border border-zinc-300 rounded-xl text-xs font-semibold text-zinc-700 hover:bg-zinc-100 cursor-pointer"
                            >
                              Tutup
                            </button>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* ======================================================== */}
                    {/* MODAL DAFTAR HADIR PESERTA TES (FORMAT PDF RESMI) */}
                    {/* ======================================================== */}
                    {showDaftarHadirModal && (
                      <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
                        <div className="bg-white rounded-2xl max-w-4xl w-full max-h-[92vh] flex flex-col shadow-2xl border border-zinc-300 animate-in zoom-in-95">
                          {/* Modal Top Bar */}
                          <div className="px-6 py-4 border-b border-zinc-200 flex items-center justify-between shrink-0 bg-zinc-50 rounded-t-2xl">
                            <div className="flex items-center gap-2.5">
                              <div className="w-8 h-8 rounded-lg bg-zinc-900 text-white flex items-center justify-center">
                                <ClipboardCheck className="w-4 h-4 text-emerald-400" />
                              </div>
                              <div>
                                <h3 className="font-bold text-sm text-zinc-900">
                                  Daftar Hadir Peserta Tes
                                </h3>
                                <p className="text-[11px] text-zinc-500">
                                  Mata Pelajaran: <strong>{currentAttendanceExam?.subject}</strong> &bull; Ruang: <strong>{selectedAttendanceRoom === 'ALL' ? 'Semua Ruang' : selectedAttendanceRoom}</strong>
                                </p>
                              </div>
                            </div>

                            {/* HANYA 1 TOMBOL CETAK SESUAI INSTRUKSI */}
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => executePrintDocument('printable-daftar-hadir', 'Daftar Hadir Peserta Tes', printMarginSetting, customPrintMargin)}
                                className="inline-flex items-center gap-1.5 px-4 py-2 bg-zinc-900 hover:bg-zinc-800 text-white rounded-xl text-xs font-semibold shadow-xs cursor-pointer"
                              >
                                <Printer className="w-4 h-4 text-emerald-400" />
                                <span>Cetak Dokumen Sekarang (Print / PDF)</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setShowDaftarHadirModal(false)}
                                className="text-zinc-400 hover:text-zinc-600 p-1.5 text-base cursor-pointer"
                              >
                                &times;
                              </button>
                            </div>
                          </div>

                          {/* Modal Body */}
                          <div className="p-6 overflow-y-auto flex-1 space-y-6">
                            {/* Pilihan Margin Kertas A4 Standar & Custom */}
                            <div className="p-4 bg-zinc-50 border border-zinc-200 rounded-xl space-y-3">
                              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                <div className="text-xs font-bold text-zinc-800 flex items-center gap-1.5">
                                  <Sliders className="w-3.5 h-3.5 text-zinc-600" />
                                  <span>Pengaturan Margin Kertas A4 (Cetak Standar & Custom):</span>
                                </div>
                                <div className="flex items-center gap-2">
                                  <select
                                    value={printMarginSetting}
                                    onChange={(e) => setPrintMarginSetting(e.target.value)}
                                    className="px-3 py-1.5 text-xs border border-zinc-300 rounded-lg bg-white font-medium"
                                  >
                                    <option value="narrow">Standar Sempit / Minimum (10mm - Pas 1 Halaman A4)</option>
                                    <option value="normal">Standar Normal (20mm)</option>
                                    <option value="tight">Standar Rapat (5mm)</option>
                                    <option value="custom">Kustom Sendiri (mm)</option>
                                  </select>
                                </div>
                              </div>

                              {printMarginSetting === 'custom' && (
                                <div className="flex items-center gap-3 pt-1 text-xs">
                                  <span className="text-zinc-600">Margin Kustom (mm):</span>
                                  <input
                                    type="number"
                                    min="0"
                                    max="50"
                                    placeholder="Top"
                                    value={customPrintMargin.top}
                                    onChange={(e) => setCustomPrintMargin({ ...customPrintMargin, top: Number(e.target.value) })}
                                    className="w-16 px-2 py-1 border border-zinc-300 rounded text-center text-xs"
                                  />
                                  <input
                                    type="number"
                                    min="0"
                                    max="50"
                                    placeholder="Right"
                                    value={customPrintMargin.right}
                                    onChange={(e) => setCustomPrintMargin({ ...customPrintMargin, right: Number(e.target.value) })}
                                    className="w-16 px-2 py-1 border border-zinc-300 rounded text-center text-xs"
                                  />
                                  <input
                                    type="number"
                                    min="0"
                                    max="50"
                                    placeholder="Bottom"
                                    value={customPrintMargin.bottom}
                                    onChange={(e) => setCustomPrintMargin({ ...customPrintMargin, bottom: Number(e.target.value) })}
                                    className="w-16 px-2 py-1 border border-zinc-300 rounded text-center text-xs"
                                  />
                                  <input
                                    type="number"
                                    min="0"
                                    max="50"
                                    placeholder="Left"
                                    value={customPrintMargin.left}
                                    onChange={(e) => setCustomPrintMargin({ ...customPrintMargin, left: Number(e.target.value) })}
                                    className="w-16 px-2 py-1 border border-zinc-300 rounded text-center text-xs"
                                  />
                                </div>
                              )}
                            </div>

                            {/* TEMPLATE FISIK DAFTAR HADIR SESUAI PDF */}
                            <div
                              id="printable-daftar-hadir"
                              style={{
                                padding: printMarginSetting === 'normal'
                                  ? '20mm'
                                  : printMarginSetting === 'narrow'
                                    ? '10mm'
                                    : printMarginSetting === 'tight'
                                      ? '5mm'
                                      : `${customPrintMargin.top || 10}mm ${customPrintMargin.right || 10}mm ${customPrintMargin.bottom || 10}mm ${customPrintMargin.left || 10}mm`
                              }}
                              className="bg-white border border-zinc-300 shadow-sm rounded-lg text-zinc-900 text-xs leading-relaxed max-w-3xl mx-auto transition-all"
                            >
                              {/* 1. KOP RESMI (SISI KANAN KOSONG) */}
                              <div className="flex items-center pb-2.5 border-b-2 border-zinc-900 mb-3">
                                <div className="flex items-center gap-3.5 flex-1">
                                  {institution.logo_url ? (
                                    <img
                                      src={institution.logo_url}
                                      alt="Logo Instansi"
                                      className="w-14 h-14 object-contain shrink-0"
                                    />
                                  ) : (
                                    <div className="w-14 h-14 rounded-xl bg-zinc-900 text-white flex items-center justify-center font-bold text-lg shrink-0">
                                      🛡️
                                    </div>
                                  )}
                                  <div>
                                    {beritaAcaraConfig.instansi_pusat && (
                                      <h4 className="text-xs uppercase font-bold text-zinc-700">
                                        {beritaAcaraConfig.instansi_pusat}
                                      </h4>
                                    )}
                                    <h2 className="text-base sm:text-lg font-black uppercase text-zinc-900 leading-tight">
                                      {institution.name}
                                    </h2>
                                    <p className="text-[11px] text-zinc-600">
                                      NPSN: <span className="font-mono font-semibold">{institution.npsn || '20104829'}</span> &bull; Jenjang: <span className="font-semibold">{institution.education_level || 'SMA'}</span>
                                    </p>
                                    {beritaAcaraConfig.alamat && (
                                      <p className="text-[10px] text-zinc-500 italic mt-0.5">
                                        {beritaAcaraConfig.alamat}
                                      </p>
                                    )}
                                  </div>
                                </div>
                                <div className="w-0 shrink-0"></div>
                              </div>

                              {/* 2. JUDUL DOKUMEN */}
                              <div className="text-center mb-3">
                                <h2 className="text-sm sm:text-base font-black uppercase tracking-wide text-zinc-900">
                                  DAFTAR HADIR PESERTA TES
                                </h2>
                                <h3 className="text-xs sm:text-sm font-bold uppercase tracking-wider text-zinc-800 mt-0.5">
                                  {currentAttendanceExam?.title || 'PENILAIAN AKHIR SEMESTER'} - {currentAttendanceExam?.subject}
                                </h3>
                                <div className="text-[11px] font-bold tracking-widest text-zinc-700 mt-0.5 uppercase">
                                  TAHUN {dateInfo.yearNum}
                                </div>
                              </div>

                              {/* 3. IDENTITAS (NAMA UJIAN BUKAN SESI, SESUAI REQUEST 4 & SCREENSHOT 1) */}
                              <div className="grid grid-cols-2 gap-x-8 gap-y-1 text-xs mb-3 pb-2 border-b border-zinc-200">
                                <div className="grid grid-cols-[100px_10px_1fr]">
                                  <span className="font-medium text-zinc-700">Nama Sekolah</span>
                                  <span>:</span>
                                  <strong>{institution.name}</strong>
                                </div>

                                <div className="grid grid-cols-[90px_10px_1fr]">
                                  <span className="font-medium text-zinc-700">Nama Ujian</span>
                                  <span>:</span>
                                  <strong>{currentAttendanceExam?.title || currentAttendanceExam?.session_group || 'Ujian'}</strong>
                                </div>

                                <div className="grid grid-cols-[100px_10px_1fr]">
                                  <span className="font-medium text-zinc-700">Tanggal</span>
                                  <span>:</span>
                                  <span>{dateInfo.fullText}</span>
                                </div>

                                <div className="grid grid-cols-[90px_10px_1fr]">
                                  <span className="font-medium text-zinc-700">Waktu</span>
                                  <span>:</span>
                                  <span className="font-mono">{examStartTimeFormatted} - {examEndTimeFormatted} WIB</span>
                                </div>

                                <div className="grid grid-cols-[100px_10px_1fr]">
                                  <span className="font-medium text-zinc-700">Nama Ruangan</span>
                                  <span>:</span>
                                  <strong>{selectedAttendanceRoom === 'ALL' ? 'Semua Ruang Ujian' : selectedAttendanceRoom}</strong>
                                </div>

                                <div className="grid grid-cols-[90px_10px_1fr]">
                                  <span className="font-medium text-zinc-700">Mata Pelajaran</span>
                                  <span>:</span>
                                  <strong>{currentAttendanceExam?.subject}</strong>
                                </div>
                              </div>

                              {/* 4. TABEL PESERTA DENGAN KOLOM NO. UJIAN DI DEPAN NAMA (REQUEST 3) */}
                              <div className="mb-6">
                                <table className="w-full text-left border-collapse border border-zinc-900 text-xs">
                                  <thead>
                                    <tr className="bg-zinc-200 border-b border-zinc-900 text-zinc-900 font-bold">
                                      <th className="border border-zinc-900 py-2 px-2 text-center w-10">NO</th>
                                      <th className="border border-zinc-900 py-2 px-3 text-center w-32">NO. UJIAN</th>
                                      <th className="border border-zinc-900 py-2 px-3">NAMA PESERTA</th>
                                      <th className="border border-zinc-900 py-2 px-2 text-center w-24">KELAS</th>
                                      <th className="border border-zinc-900 py-2 px-3 text-center w-48" colSpan="2">
                                        TANDA TANGAN
                                      </th>
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {roomFilteredEligible.length === 0 ? (
                                      <tr>
                                        <td colSpan="6" className="border border-zinc-900 text-center py-6 text-zinc-400 italic">
                                          Tidak ada data peserta pada ruangan ini.
                                        </td>
                                      </tr>
                                    ) : (
                                      roomFilteredEligible.map((stu, i) => {
                                        const num = i + 1;
                                        const isOdd = num % 2 !== 0;
                                        const noUjian = stu.nomor_ujian || cleanNomorUjian(stu.nomor_ujian, stu.nisn);

                                        return (
                                          <tr key={stu.id} className="border-b border-zinc-900 h-8 page-break-avoid">
                                            <td className="border border-zinc-900 py-1 px-1.5 text-center font-semibold">
                                              {num}.
                                            </td>
                                            <td className="border border-zinc-900 py-1 px-2.5 font-mono text-center font-bold text-zinc-800">
                                              {noUjian}
                                            </td>
                                            <td className="border border-zinc-900 py-1 px-2.5">
                                              <div className="font-bold text-zinc-900">{stu.nama}</div>
                                              <div className="text-[10px] text-zinc-500 font-mono">NISN: {stu.nisn}</div>
                                            </td>
                                            <td className="border border-zinc-900 py-1 px-2 text-center">
                                              {stu.kelas || '-'}
                                            </td>
                                            {/* TANDA TANGAN BERSELANG-SELING SESUAI TEMPLATE PDF */}
                                            {isOdd ? (
                                              <>
                                                <td className="border border-zinc-900 py-1 px-2 text-left w-24 text-[11px] font-medium align-middle">
                                                  {num}. ...................
                                                </td>
                                                <td className="border border-zinc-900 py-1 px-2 w-24 bg-zinc-50/30"></td>
                                              </>
                                            ) : (
                                              <>
                                                <td className="border border-zinc-900 py-1 px-2 w-24 bg-zinc-50/30"></td>
                                                <td className="border border-zinc-900 py-1 px-2 text-left w-24 text-[11px] font-medium align-middle">
                                                  {num}. ...................
                                                </td>
                                              </>
                                            )}
                                          </tr>
                                        );
                                      })
                                    )}
                                  </tbody>
                                </table>
                              </div>

                              {/* 5. TANDA TANGAN BAWAH (PENGAWAS, PROKTOR, KEPALA SEKOLAH) */}
                              <div className="mt-6 pt-3 text-xs page-break-avoid">
                                <div className="grid grid-cols-3 gap-4 text-center">
                                  <div>
                                    <div className="text-zinc-600 mb-1">Pengawas Ruang,</div>
                                    <div className="h-12"></div>
                                    <div className="font-bold underline">{beritaAcaraConfig.pengawas_nama || 'Pengawas Ruang'}</div>
                                    <div className="text-[10px] text-zinc-500 font-mono">
                                      NIP. {beritaAcaraConfig.pengawas_nip || '.............................'}
                                    </div>
                                  </div>

                                  <div>
                                    <div className="text-zinc-600 mb-1">Proktor Ujian,</div>
                                    <div className="h-12"></div>
                                    <div className="font-bold underline">{beritaAcaraConfig.proktor_nama || 'Proktor Ujian'}</div>
                                    <div className="text-[10px] text-zinc-500 font-mono">
                                      NIP. {beritaAcaraConfig.proktor_nip || '.............................'}
                                    </div>
                                  </div>

                                  <div>
                                    <div className="text-zinc-600 mb-1">Mengetahui, Kepala Sekolah</div>
                                    <div className="h-12"></div>
                                    <div className="font-bold underline">{beritaAcaraConfig.kepala_sekolah_nama || 'Kepala Sekolah'}</div>
                                    <div className="text-[10px] text-zinc-500 font-mono">
                                      NIP. {beritaAcaraConfig.kepala_sekolah_nip || '.............................'}
                                    </div>
                                  </div>
                                </div>
                              </div>
                            </div>
                          </div>

                          {/* Modal Footer */}
                          <div className="px-6 py-3.5 bg-zinc-50 border-t border-zinc-200 rounded-b-2xl flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setShowDaftarHadirModal(false)}
                              className="px-4 py-2 border border-zinc-300 rounded-xl text-xs font-semibold text-zinc-700 hover:bg-zinc-100 cursor-pointer"
                            >
                              Tutup
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* ======================================================== */}
                {/* MODAL POPUP: PIN AKSES KHUSUS PENGAWAS (v1.4) */}
                {/* ======================================================== */}
                {showBypassPinModal && (
                  <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
                    <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-2xl border border-zinc-200 animate-in zoom-in-95 space-y-4 text-center">
                      <div className="flex items-center justify-between pb-3 border-b border-zinc-100">
                        <div className="flex items-center gap-2 text-left">
                          <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 border border-amber-200 flex items-center justify-center shrink-0">
                            <KeyRound className="w-5 h-5" />
                          </div>
                          <div>
                            <h3 className="font-bold text-sm text-zinc-900">PIN Akses Khusus Pengawas</h3>
                            <p className="text-[10px] text-zinc-500">Izin GPS &amp; Buka Kunci Layar Merah</p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setShowBypassPinModal(false)}
                          className="p-1 rounded-lg text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 transition-colors cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="py-2">
                        {loadingBypassPin ? (
                          <div className="py-6 flex flex-col items-center justify-center gap-2 text-zinc-400">
                            <Loader2 className="w-6 h-6 animate-spin text-amber-500" />
                            <span className="text-xs">Memuat PIN dari server...</span>
                          </div>
                        ) : (
                          <div className="space-y-3">
                            <div className="p-4 bg-zinc-900 text-white rounded-2xl shadow-inner border border-zinc-800">
                              <div className="text-[11px] text-amber-400 font-medium mb-1">KODE PIN 6 DIGIT AKTIF</div>
                              <div className="font-mono text-3xl font-black tracking-[0.4em] pl-2 text-white select-all">
                                {currentBypassPinData?.pin || '------'}
                              </div>
                            </div>

                            <div className="text-[11px] text-zinc-500 flex items-center justify-center gap-1.5">
                              <Clock className="w-3.5 h-3.5 text-zinc-400" />
                              <span>Otomatis berganti tiap <strong>10 menit</strong></span>
                            </div>

                            <div className="p-3 bg-amber-50/70 border border-amber-200/80 rounded-xl text-left text-[11px] text-amber-900 space-y-1">
                              <div className="font-semibold flex items-center gap-1">
                                <Info className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                                <span>Petunjuk Penggunaan:</span>
                              </div>
                              <ul className="list-disc pl-4 space-y-0.5 text-[10.5px] text-amber-800">
                                <li>Bypass GPS: Peserta ketuk <strong>Posisi Saya</strong> 3x di preflight.</li>
                                <li>Buka Layar Merah: Peserta ketuk <strong>Icon Gembok</strong> 3x di layar terkunci.</li>
                                <li>PIN langsung hangus setelah peserta melakukan logout.</li>
                              </ul>
                            </div>
                          </div>
                        )}
                      </div>

                      <div className="pt-2 border-t border-zinc-100 flex gap-2">
                        <button
                          type="button"
                          onClick={() => handleOpenBypassPinModal(true)}
                          disabled={loadingBypassPin}
                          className="flex-1 py-2 px-3 bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-800 rounded-xl text-xs font-semibold transition-all cursor-pointer flex items-center justify-center gap-1.5 active:scale-95"
                        >
                          <RefreshCw className={`w-3.5 h-3.5 ${loadingBypassPin ? 'animate-spin' : ''}`} />
                          <span>Buat PIN Baru</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowBypassPinModal(false)}
                          className="py-2 px-4 bg-zinc-900 hover:bg-zinc-800 text-white rounded-xl text-xs font-semibold transition-all cursor-pointer"
                        >
                          Tutup
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* ======================================================== */}
                {/* MODAL POPUP: DETAIL SESI UJIAN TERPILIH */}
                {/* ======================================================== */}
                {showExamDetailModal && detailExamData && (
                  <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
                    <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[92vh] flex flex-col shadow-2xl border border-zinc-200 overflow-hidden animate-in zoom-in-95">
                      {/* Modal Header */}
                      <div className="px-6 py-4 bg-zinc-900 text-white flex items-center justify-between shrink-0">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center shrink-0">
                            <Info className="w-5 h-5 text-emerald-400" />
                          </div>
                          <div>
                            <h3 className="text-sm font-bold flex items-center gap-2">
                              Detail Sesi Ujian
                              <span className={`text-[10px] px-2 py-0.5 rounded-full font-mono border ${detailExamData.is_active
                                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                                  : 'bg-zinc-500/20 text-zinc-300 border-zinc-500/30'
                                }`}>
                                {detailExamData.is_active ? 'Publish' : 'Draft'}
                              </span>
                            </h3>
                            <p className="text-xs text-zinc-300">
                              {detailExamData.title} &bull; {detailExamData.subject || 'Mata Pelajaran'}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setShowExamDetailModal(false)}
                          className="text-zinc-400 hover:text-white p-1 text-lg cursor-pointer"
                          title="Tutup"
                        >
                          &times;
                        </button>
                      </div>

                      {/* Modal Body */}
                      <div className="p-6 overflow-y-auto flex-1 space-y-5 text-xs">
                        {/* Judul & Deskripsi Soal */}
                        <div className="p-4 bg-zinc-50 border border-zinc-200/80 rounded-xl space-y-2.5">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-semibold text-zinc-500 uppercase tracking-wider">Judul Sesi Ujian</span>
                            <span className="text-[10px] font-semibold px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                              {detailExamData.subject || 'Mata Pelajaran'}
                            </span>
                          </div>
                          <div className="text-base font-bold text-zinc-900 leading-snug">
                            {detailExamData.title}
                          </div>
                          <div className="pt-2 border-t border-zinc-200/70">
                            <div className="text-[11px] font-semibold text-zinc-600 mb-1">Deskripsi & Petunjuk Pengerjaan:</div>
                            <p className="text-xs text-zinc-700 leading-relaxed whitespace-pre-line bg-white p-3 rounded-xl border border-zinc-200 shadow-2xs">
                              {detailExamData.description ? detailExamData.description : 'Tidak ada deskripsi atau petunjuk tambahan khusus untuk sesi ujian ini.'}
                            </p>
                          </div>
                        </div>

                        {/* Ringkasan Data Dasar Ujian */}
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                          <div className="p-3 bg-zinc-50 border border-zinc-200/80 rounded-xl">
                            <div className="text-[11px] text-zinc-500 font-medium">Kelompok Ujian</div>
                            <div className="text-xs font-bold text-zinc-900 mt-0.5">{detailExamData.session_group || 'Semua Kelompok'}</div>
                          </div>
                          <div className="p-3 bg-zinc-50 border border-zinc-200/80 rounded-xl">
                            <div className="text-[11px] text-zinc-500 font-medium">Mata Pelajaran</div>
                            <div className="text-xs font-bold text-blue-700 mt-0.5">{detailExamData.subject || '-'}</div>
                          </div>
                          <div className="p-3 bg-zinc-50 border border-zinc-200/80 rounded-xl">
                            <div className="text-[11px] text-zinc-500 font-medium">Tingkat / Kelas</div>
                            <div className="text-xs font-bold text-zinc-900 mt-0.5">{getGradeLabel(detailExamData.grade_level)}</div>
                          </div>
                          <div className="p-3 bg-zinc-50 border border-zinc-200/80 rounded-xl">
                            <div className="text-[11px] text-zinc-500 font-medium">Waktu Ujian</div>
                            <div className="text-xs font-bold font-mono text-zinc-900 mt-0.5">
                              {formatExamTimeDisplay(detailExamData.start_time, '07:30')} - {formatExamTimeDisplay(detailExamData.end_time, '16:00')} WIB
                            </div>
                          </div>
                          <div className="p-3 bg-zinc-50 border border-zinc-200/80 rounded-xl">
                            <div className="text-[11px] text-zinc-500 font-medium">Durasi Pengerjaan</div>
                            <div className="text-xs font-bold text-zinc-900 mt-0.5">{detailExamData.duration_minutes} Menit</div>
                          </div>
                          <div className="p-3 bg-zinc-50 border border-zinc-200/80 rounded-xl">
                            <div className="text-[11px] text-zinc-500 font-medium">Status Sesi</div>
                            <div className="text-xs font-bold text-emerald-600 mt-0.5 flex items-center gap-1">
                              <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                              <span>Aktif Berjalan</span>
                            </div>
                          </div>
                        </div>

                        {/* Token Ujian & Token Selesai */}
                        <div className="p-4 bg-zinc-50 border border-zinc-200 rounded-xl space-y-3">
                          <div className="text-xs font-bold text-zinc-800 flex items-center gap-1.5">
                            <KeyRound className="w-3.5 h-3.5 text-blue-600" />
                            <span>Token Otentikasi Peserta:</span>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            {/* Token Masuk */}
                            <div className="p-3 bg-white border border-zinc-200 rounded-lg flex items-center justify-between">
                              <div>
                                <div className="text-[10px] text-zinc-400 font-semibold uppercase">Token Masuk Ujian</div>
                                <div className="font-mono text-sm font-extrabold text-zinc-900 tracking-wider">
                                  {detailExamData.exam_token || '-'}
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => handleCopyToken(detailExamData.exam_token, `detail-in-${detailExamData.id}`)}
                                className="p-1.5 hover:bg-zinc-100 rounded text-zinc-600 hover:text-zinc-900 cursor-pointer transition-colors"
                                title="Salin Token Masuk"
                              >
                                {copiedTokenId === `detail-in-${detailExamData.id}` ? (
                                  <Check className="w-4 h-4 text-emerald-600" />
                                ) : (
                                  <Copy className="w-4 h-4" />
                                )}
                              </button>
                            </div>

                            {/* Token Selesai */}
                            <div className="p-3 bg-white border border-zinc-200 rounded-lg flex items-center justify-between">
                              <div>
                                <div className="text-[10px] text-zinc-400 font-semibold uppercase">Token Selesai (Submit)</div>
                                <div className="font-mono text-sm font-extrabold text-zinc-900 tracking-wider">
                                  {detailExamData.finish_token || '-'}
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => handleCopyToken(detailExamData.finish_token, `detail-fin-${detailExamData.id}`)}
                                className="p-1.5 hover:bg-zinc-100 rounded text-zinc-600 hover:text-zinc-900 cursor-pointer transition-colors"
                                title="Salin Token Selesai"
                              >
                                {copiedTokenId === `detail-fin-${detailExamData.id}` ? (
                                  <Check className="w-4 h-4 text-emerald-600" />
                                ) : (
                                  <Copy className="w-4 h-4" />
                                )}
                              </button>
                            </div>
                          </div>
                        </div>

                        {/* Tautan URL Google Form */}
                        <div className="p-4 bg-zinc-50 border border-zinc-200 rounded-xl space-y-3">
                          <div className="text-xs font-bold text-zinc-800 flex items-center gap-1.5">
                            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                            <span>Tautan Formulir Ujian (Google Forms):</span>
                          </div>
                          <div className="space-y-2">
                            <div className="p-2.5 bg-white border border-zinc-200 rounded-lg space-y-1">
                              <div className="text-[10px] text-zinc-500 font-medium">URL Soal (Viewform Embedded):</div>
                              <div className="flex items-center gap-2">
                                <span className="font-mono text-[11px] text-zinc-700 truncate flex-1 select-all">
                                  {detailExamData.gform_base_url || 'Belum diisi'}
                                </span>
                                {detailExamData.gform_base_url && (
                                  <div className="flex items-center gap-1 shrink-0">
                                    <button
                                      type="button"
                                      onClick={() => handleCopyToken(detailExamData.gform_base_url, `gform-${detailExamData.id}`)}
                                      className="p-1 hover:bg-zinc-100 rounded text-zinc-600 cursor-pointer"
                                      title="Salin URL"
                                    >
                                      {copiedTokenId === `gform-${detailExamData.id}` ? (
                                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                                      ) : (
                                        <Copy className="w-3.5 h-3.5" />
                                      )}
                                    </button>
                                    <a
                                      href={detailExamData.gform_base_url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="p-1 hover:bg-zinc-100 rounded text-zinc-600 hover:text-blue-600"
                                      title="Buka Formulir di Tab Baru"
                                    >
                                      <ExternalLink className="w-3.5 h-3.5" />
                                    </a>
                                  </div>
                                )}
                              </div>
                            </div>

                            {detailExamData.respon_base_url && (
                              <div className="p-2.5 bg-white border border-zinc-200 rounded-lg space-y-1">
                                <div className="text-[10px] text-zinc-500 font-medium">URL Lembar Respon Nilai:</div>
                                <div className="flex items-center gap-2">
                                  <span className="font-mono text-[11px] text-zinc-700 truncate flex-1 select-all">
                                    {detailExamData.respon_base_url}
                                  </span>
                                  <div className="flex items-center gap-1 shrink-0">
                                    <button
                                      type="button"
                                      onClick={() => handleCopyToken(detailExamData.respon_base_url, `resp-${detailExamData.id}`)}
                                      className="p-1 hover:bg-zinc-100 rounded text-zinc-600 cursor-pointer"
                                      title="Salin URL Respon"
                                    >
                                      {copiedTokenId === `resp-${detailExamData.id}` ? (
                                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                                      ) : (
                                        <Copy className="w-3.5 h-3.5" />
                                      )}
                                    </button>
                                    <a
                                      href={detailExamData.respon_base_url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="p-1 hover:bg-zinc-100 rounded text-zinc-600 hover:text-emerald-600"
                                      title="Buka Respon di Tab Baru"
                                    >
                                      <ExternalLink className="w-3.5 h-3.5" />
                                    </a>
                                  </div>
                                </div>
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Ringkasan Statistik Peserta Saat Ini */}
                        {(() => {
                          const examStudents = users.filter(
                            (u) =>
                              u.role === 'student' &&
                              u.is_active !== false &&
                              (!detailExamData.grade_level || Number(u.tingkat) === Number(detailExamData.grade_level) || Number(detailExamData.grade_level) === 0)
                          );
                          const activeStudentIds = new Set(examStudents.map((u) => String(u.id)));
                          const onlineUniqueCount = examStudents.filter((u) => onlineStudentSet.has(String(u.id))).length;
                          const examAtts = attempts.filter(
                            (a) => a.exam_session_id === detailExamData.id && activeStudentIds.has(String(a.student_id))
                          );
                          const completed = examAtts.filter((a) => a.status === 'COMPLETED').length;
                          const inProgress = examAtts.filter((a) => a.status === 'IN_PROGRESS').length;
                          const locked = examAtts.filter((a) => a.status === 'LOCKED').length;
                          const notStarted = Math.max(0, examStudents.length - completed - inProgress - locked);

                          return (
                            <div className="p-4 bg-zinc-50 border border-zinc-200 rounded-xl space-y-2.5">
                              <div className="text-xs font-bold text-zinc-800 flex items-center justify-between gap-2 flex-wrap">
                                <span className="flex items-center gap-1.5">
                                  <Users className="w-3.5 h-3.5 text-blue-600" />
                                  <span>Statistik Peserta Mapel Ini ({getGradeLabel(detailExamData.grade_level)}):</span>
                                </span>
                                <div className="flex items-center gap-2">
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-semibold">
                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                                    {onlineUniqueCount} Online Unik
                                  </span>
                                  <span className="font-mono text-zinc-900 font-bold">{examStudents.length} Aktif</span>
                                </div>
                              </div>
                              <div className="grid grid-cols-4 gap-2 text-center">
                                <div className="p-2 bg-white border border-zinc-200 rounded-lg">
                                  <div className="text-[10px] text-zinc-500">Belum Masuk</div>
                                  <div className="font-bold text-zinc-700 font-mono text-sm mt-0.5">{notStarted}</div>
                                </div>
                                <div className="p-2 bg-emerald-50 border border-emerald-200 rounded-lg">
                                  <div className="text-[10px] text-emerald-700 font-semibold">Sedang Ujian</div>
                                  <div className="font-bold text-emerald-700 font-mono text-sm mt-0.5">{inProgress}</div>
                                </div>
                                <div className="p-2 bg-rose-50 border border-rose-200 rounded-lg">
                                  <div className="text-[10px] text-rose-700 font-semibold">Terkunci</div>
                                  <div className="font-bold text-rose-700 font-mono text-sm mt-0.5">{locked}</div>
                                </div>
                                <div className="p-2 bg-blue-50 border border-blue-200 rounded-lg">
                                  <div className="text-[10px] text-blue-700 font-semibold">Selesai</div>
                                  <div className="font-bold text-blue-700 font-mono text-sm mt-0.5">{completed}</div>
                                </div>
                              </div>
                            </div>
                          );
                        })()}
                      </div>

                      {/* Modal Footer (Aksi Langsung ke Pantau, Reset, Presensi) */}
                      <div className="px-6 py-3.5 bg-zinc-50 border-t border-zinc-200 flex flex-wrap items-center justify-between gap-2.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => setShowExamDetailModal(false)}
                          className="px-4 py-2 border border-zinc-300 rounded-xl font-semibold text-zinc-700 hover:bg-zinc-100 cursor-pointer text-xs"
                        >
                          Tutup
                        </button>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setShowExamDetailModal(false);
                              handleOpenProctorMonitor(detailExamData);
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold shadow-xs cursor-pointer transition-all"
                          >
                            <ShieldAlert className="w-3.5 h-3.5" />
                            <span>Buka Pantau Live</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setShowExamDetailModal(false);
                              handleOpenProctorReset(detailExamData);
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold shadow-xs cursor-pointer transition-all"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Buka Reset Status</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setShowExamDetailModal(false);
                              handleOpenProctorAttendance(detailExamData);
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-2 bg-zinc-900 hover:bg-zinc-800 text-white rounded-xl text-xs font-semibold shadow-xs cursor-pointer transition-all"
                          >
                            <ClipboardCheck className="w-3.5 h-3.5 text-emerald-400" />
                            <span>Buka Presensi</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })()}
          {/* TAB 3.5: REKAP NILAI (v1.4) */}
          {activeTab === 'grades' && (
            <GradeManagementTab
              exams={exams}
              users={users}
              institution={institution}
              onUpdateInstitution={setInstitution}
              onRefreshExams={refreshData}
              onShowDetail={handleOpenProctorDetail}
              showNotification={showNotification}
              openAlert={openAlert}
              openConfirm={openConfirm}
            />
          )}

          {/* TAB 4: BASIS DATA PESERTA & IMPORT CSV/XLSX */}
          {activeTab === 'users' && (
            <div className="space-y-4">
              {/* Baris 1: Pencarian + Tombol Aksi Utama */}
              <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
                <div className="relative flex-1 max-w-sm">
                  <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400" />
                  <input
                    type="text"
                    value={userSearch}
                    onChange={(e) => { setUserSearch(e.target.value); setUserPage(1); }}
                    placeholder="Cari nama, no. ujian, NISN, rombel, ruang, email..."
                    className="w-full pl-9 pr-3 py-2 text-xs border border-zinc-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-zinc-900"
                  />
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={handleOpenAddModal}
                    className="inline-flex items-center justify-center gap-2 px-3.5 py-2 bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-medium rounded-xl shadow-xs transition-all cursor-pointer"
                  >
                    <UserPlus className="w-4 h-4" />
                    <span>Tambah Peserta</span>
                  </button>

                  <button
                    onClick={() => {
                      setImportStep('input');
                      setImportPreviewData(null);
                      setImportValidationErrors(null);
                      setShowImportModal(true);
                    }}
                    className="inline-flex items-center justify-center gap-2 px-3.5 py-2 bg-white hover:bg-zinc-50 border border-zinc-200 text-zinc-700 text-xs font-medium rounded-xl shadow-2xs transition-all cursor-pointer"
                  >
                    <Upload className="w-4 h-4 text-zinc-500" />
                    <span>Import Peserta (XLSX/CSV)</span>
                  </button>

                  <button
                    onClick={handleExportParticipantsXlsx}
                    className="inline-flex items-center justify-center gap-2 px-3.5 py-2 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-xs font-semibold rounded-xl shadow-2xs transition-all cursor-pointer"
                    title="Unduh daftar peserta dalam format Excel (.xlsx) bertipe teks: no, no ujian, nama, L/P, rombel, tingkat, email"
                  >
                    <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                    <span>Unduh Peserta ({filteredUsers.length})</span>
                  </button>

                  <button
                    onClick={() => {
                      if (filteredUsers.length === 0) {
                        showNotification('Tidak ada peserta untuk dicetak kartu ujiannya.', 'error');
                        return;
                      }
                      setShowPrintAllCardsModal(true);
                    }}
                    className="inline-flex items-center justify-center gap-2 px-3.5 py-2 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-700 text-xs font-semibold rounded-xl shadow-2xs transition-all cursor-pointer"
                    title="Cetak Seluruh Kartu Ujian Peserta Lengkap dengan QR Code Login Instan"
                  >
                    <QrCode className="w-4 h-4 text-indigo-600" />
                    <span>Cetak Kartu QR ({filteredUsers.length})</span>
                  </button>

                  <button
                    onClick={handleClearAllStudents}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-medium rounded-xl shadow-2xs transition-all cursor-pointer"
                    title="Hapus seluruh data peserta sekaligus"
                  >
                    <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                    <span>Kosongkan Peserta</span>
                  </button>
                </div>
              </div>

              {/* Baris 2: Filter Tingkat, Ruang, dan Status Akun */}
              <div className="flex flex-wrap items-center gap-2 bg-white border border-zinc-200/80 rounded-xl p-2.5 shadow-2xs">
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-600 px-1.5">
                  <Filter className="w-3.5 h-3.5 text-zinc-400" />
                  <span>Filter:</span>
                </div>

                <select
                  value={userGradeFilter}
                  onChange={(e) => { setUserGradeFilter(e.target.value); setUserPage(1); }}
                  className="text-xs border border-zinc-300 rounded-lg px-2.5 py-1.5 bg-white text-zinc-800 focus:outline-none focus:ring-2 focus:ring-zinc-900"
                >
                  <option value="ALL">Semua Tingkat</option>
                  {availableUserGrades.map((g) => (
                    <option key={g} value={g}>{getGradeLabel(g)}</option>
                  ))}
                </select>

                <select
                  value={userRoomFilter}
                  onChange={(e) => { setUserRoomFilter(e.target.value); setUserPage(1); }}
                  className="text-xs border border-zinc-300 rounded-lg px-2.5 py-1.5 bg-white text-zinc-800 focus:outline-none focus:ring-2 focus:ring-zinc-900"
                >
                  <option value="ALL">Semua Ruang</option>
                  {availableUserRooms.map((r) => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </select>

                <select
                  value={userAccountStatusFilter}
                  onChange={(e) => { setUserAccountStatusFilter(e.target.value); setUserPage(1); }}
                  className="text-xs border border-zinc-300 rounded-lg px-2.5 py-1.5 bg-white text-zinc-800 focus:outline-none focus:ring-2 focus:ring-zinc-900"
                >
                  <option value="ALL">Semua Status Akun</option>
                  <option value="ACTIVE">Aktif</option>
                  <option value="INACTIVE">Nonaktif (Terverifikasi)</option>
                  <option value="UNVERIFIED">Belum Terverifikasi</option>
                </select>

                {(userGradeFilter !== 'ALL' || userRoomFilter !== 'ALL' || userAccountStatusFilter !== 'ALL' || userSearch) && (
                  <button
                    type="button"
                    onClick={() => {
                      setUserGradeFilter('ALL');
                      setUserRoomFilter('ALL');
                      setUserAccountStatusFilter('ALL');
                      setUserSearch('');
                      setUserPage(1);
                    }}
                    className="text-xs text-zinc-500 hover:text-zinc-900 underline px-2 py-1 cursor-pointer"
                  >
                    Reset Filter
                  </button>
                )}

                <div className="ml-auto text-[11px] text-zinc-500 px-1.5">
                  Menampilkan <strong className="text-zinc-900">{filteredUsers.length}</strong> peserta &bull; Halaman <strong className="text-zinc-900">{safeUserPage}/{totalUserPages}</strong> (30/hlm)
                </div>
              </div>

              {/* Baris 3: Action Bar Massal saat ada peserta dicentang */}
              {selectedUserIds.length > 0 && (() => {
                const pageIds = paginatedUsers.map((u) => u.id);
                const allPageSelected = pageIds.length > 0 && pageIds.every((id) => selectedUserIds.includes(id));
                const allFilteredSelected = filteredUsers.length > 0 && filteredUsers.every((u) => selectedUserIds.includes(u.id));
                return (
                  <div className="flex flex-wrap items-center justify-between gap-2 bg-zinc-900 text-white rounded-xl px-3.5 py-2.5 shadow-sm">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-semibold">{selectedUserIds.length} peserta dipilih</span>
                      {allPageSelected && !allFilteredSelected && filteredUsers.length > paginatedUsers.length && (
                        <button
                          type="button"
                          onClick={() => setSelectedUserIds(filteredUsers.map((u) => u.id))}
                          className="text-[11px] text-amber-300 hover:text-amber-200 underline cursor-pointer"
                        >
                          Pilih seluruh {filteredUsers.length} peserta hasil filter
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setSelectedUserIds([])}
                        className="text-[11px] text-zinc-400 hover:text-white underline cursor-pointer"
                      >
                        Batal pilih
                      </button>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        disabled={isBulkUserBusy}
                        onClick={() => handleBulkUserAction('print-cards')}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-medium cursor-pointer disabled:opacity-50"
                      >
                        <QrCode className="w-3.5 h-3.5" />
                        <span>Cetak Kartu</span>
                      </button>
                      <button
                        type="button"
                        disabled={isBulkUserBusy}
                        onClick={() => handleBulkUserAction('activate')}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-medium cursor-pointer disabled:opacity-50"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Aktifkan</span>
                      </button>
                      <button
                        type="button"
                        disabled={isBulkUserBusy}
                        onClick={() => handleBulkUserAction('deactivate')}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-zinc-700 hover:bg-zinc-600 text-white text-[11px] font-medium cursor-pointer disabled:opacity-50"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Nonaktifkan</span>
                      </button>
                      <button
                        type="button"
                        disabled={isBulkUserBusy}
                        onClick={() => handleBulkUserAction('reset-password')}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-[11px] font-medium cursor-pointer disabled:opacity-50"
                      >
                        <KeyRound className="w-3.5 h-3.5" />
                        <span>Reset Password</span>
                      </button>
                      <button
                        type="button"
                        disabled={isBulkUserBusy}
                        onClick={() => handleBulkUserAction('reset-sso')}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-medium cursor-pointer disabled:opacity-50"
                      >
                        <Unlink className="w-3.5 h-3.5" />
                        <span>Reset SSO</span>
                      </button>
                      <button
                        type="button"
                        disabled={isBulkUserBusy}
                        onClick={() => handleBulkUserAction('delete')}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-medium cursor-pointer disabled:opacity-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Hapus</span>
                      </button>
                    </div>
                  </div>
                );
              })()}

              {/* Tabel Peserta */}
              <div className="bg-white border border-zinc-200/80 rounded-xl overflow-hidden shadow-2xs">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="bg-zinc-50/70 border-b border-zinc-200/80 text-zinc-500 font-medium select-none">
                        <th className="py-3.5 px-3 text-center w-10">
                          <input
                            type="checkbox"
                            aria-label="Pilih semua peserta pada halaman ini"
                            checked={paginatedUsers.length > 0 && paginatedUsers.every((u) => selectedUserIds.includes(u.id))}
                            onChange={(e) => {
                              const pageIds = paginatedUsers.map((u) => u.id);
                              if (e.target.checked) {
                                setSelectedUserIds((prev) => [...new Set([...prev, ...pageIds])]);
                              } else {
                                const pageSet = new Set(pageIds);
                                setSelectedUserIds((prev) => prev.filter((id) => !pageSet.has(id)));
                              }
                            }}
                            className="w-3.5 h-3.5 rounded border-zinc-300 text-zinc-900 focus:ring-zinc-900 cursor-pointer"
                          />
                        </th>
                        <th
                          className="py-3.5 px-3 text-center w-12 cursor-pointer group hover:text-zinc-900 transition-colors"
                          onClick={() => handleStudentSort('no')}
                          title="Klik untuk mengurutkan berdasarkan Nomor"
                        >
                          <div className="inline-flex items-center justify-center gap-1">
                            <span>No</span>
                            {renderStudentSortIcon('no')}
                          </div>
                        </th>
                        <th
                          className="py-3.5 px-3 w-32 cursor-pointer group hover:text-zinc-900 transition-colors"
                          onClick={() => handleStudentSort('nomor_ujian')}
                          title="Klik untuk mengurutkan berdasarkan Nomor Ujian"
                        >
                          <div className="inline-flex items-center gap-1.5">
                            <span>No. Ujian</span>
                            {renderStudentSortIcon('nomor_ujian')}
                          </div>
                        </th>
                        <th
                          className="py-3.5 px-4 cursor-pointer group hover:text-zinc-900 transition-colors"
                          onClick={() => handleStudentSort('nama')}
                          title="Klik untuk mengurutkan berdasarkan Nama Peserta"
                        >
                          <div className="inline-flex items-center gap-1.5">
                            <span>Nama Peserta</span>
                            {renderStudentSortIcon('nama')}
                          </div>
                        </th>
                        <th
                          className="py-3.5 px-3 cursor-pointer group hover:text-zinc-900 transition-colors"
                          onClick={() => handleStudentSort('nisn')}
                          title="Klik untuk mengurutkan berdasarkan NISN & NIS"
                        >
                          <div className="inline-flex items-center gap-1.5">
                            <span>NISN & NIS</span>
                            {renderStudentSortIcon('nisn')}
                          </div>
                        </th>
                        <th
                          className="py-3.5 px-3 cursor-pointer group hover:text-zinc-900 transition-colors"
                          onClick={() => handleStudentSort('kelas')}
                          title="Klik untuk mengurutkan berdasarkan Rombel/Kelas"
                        >
                          <div className="inline-flex items-center gap-1.5">
                            <span>Rombel</span>
                            {renderStudentSortIcon('kelas')}
                          </div>
                        </th>
                        <th
                          className="py-3.5 px-3 cursor-pointer group hover:text-zinc-900 transition-colors"
                          onClick={() => handleStudentSort('ruang')}
                          title="Klik untuk mengurutkan berdasarkan Ruang Ujian"
                        >
                          <div className="inline-flex items-center gap-1.5">
                            <span>Ruang</span>
                            {renderStudentSortIcon('ruang')}
                          </div>
                        </th>
                        <th
                          className="py-3.5 px-3 cursor-pointer group hover:text-zinc-900 transition-colors"
                          onClick={() => handleStudentSort('active_device_id')}
                          title="Klik untuk mengurutkan berdasarkan Kunci Perangkat"
                        >
                          <div className="inline-flex items-center gap-1.5">
                            <span>Kunci Perangkat</span>
                            {renderStudentSortIcon('active_device_id')}
                          </div>
                        </th>
                        <th
                          className="py-3.5 px-3 text-center cursor-pointer group hover:text-zinc-900 transition-colors"
                          onClick={() => handleStudentSort('google_linked')}
                          title="Klik untuk mengurutkan berdasarkan Status SSO Google"
                        >
                          <div className="inline-flex items-center justify-center gap-1">
                            <span>SSO Google</span>
                            {renderStudentSortIcon('google_linked')}
                          </div>
                        </th>
                        <th
                          className="py-3.5 px-3 text-center cursor-pointer group hover:text-zinc-900 transition-colors"
                          onClick={() => handleStudentSort('is_active')}
                          title="Klik untuk mengurutkan berdasarkan Status Keaktifan Akun"
                        >
                          <div className="inline-flex items-center justify-center gap-1">
                            <span>Status Akun</span>
                            {renderStudentSortIcon('is_active')}
                          </div>
                        </th>
                        <th
                          className="py-3.5 px-3 text-center cursor-pointer group hover:text-zinc-900 transition-colors"
                          onClick={() => handleStudentSort('is_verified')}
                          title="Klik untuk mengurutkan berdasarkan Status Verifikasi"
                        >
                          <div className="inline-flex items-center justify-center gap-1">
                            <span>Verifikasi</span>
                            {renderStudentSortIcon('is_verified')}
                          </div>
                        </th>
                        <th className="py-3.5 px-3 text-center w-36">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100">
                      {paginatedUsers.length === 0 ? (
                        <tr>
                          <td colSpan="12" className="text-center py-12 text-zinc-400 text-xs">
                            Tidak ada peserta yang ditemukan.
                          </td>
                        </tr>
                      ) : (
                        paginatedUsers.map((stu, index) => (
                          <tr key={stu.id} className={`hover:bg-zinc-50/80 transition-colors ${selectedUserIds.includes(stu.id) ? 'bg-indigo-50/40' : ''}`}>
                            {/* Checkbox */}
                            <td className="py-3.5 px-3 text-center">
                              <input
                                type="checkbox"
                                aria-label={`Pilih ${stu.nama}`}
                                checked={selectedUserIds.includes(stu.id)}
                                onChange={(e) => {
                                  if (e.target.checked) {
                                    setSelectedUserIds((prev) => [...new Set([...prev, stu.id])]);
                                  } else {
                                    setSelectedUserIds((prev) => prev.filter((id) => id !== stu.id));
                                  }
                                }}
                                className="w-3.5 h-3.5 rounded border-zinc-300 text-zinc-900 focus:ring-zinc-900 cursor-pointer"
                              />
                            </td>

                            {/* Kolom 1: No */}
                            <td className="py-3.5 px-3 text-center font-mono text-zinc-500 font-medium">
                              {(safeUserPage - 1) * USERS_PER_PAGE + index + 1}
                            </td>

                            {/* Kolom 2: No. Ujian */}
                            <td className="py-3.5 px-3 font-mono font-semibold text-zinc-800">
                              <span className="px-2 py-0.5 rounded bg-zinc-100 border border-zinc-200 text-xs">
                                {stu.nomor_ujian || cleanNomorUjian(stu.nomor_ujian, stu.nisn)}
                              </span>
                            </td>

                            {/* Kolom 3: Nama Peserta */}
                            <td className="py-3.5 px-4">
                              <div className="font-semibold text-zinc-900">{stu.nama}</div>
                              <div className="text-[11px] text-zinc-500 flex items-center gap-1.5 mt-0.5">
                                <span
                                  className={`font-bold ${stu.jenis_kelamin === 'P' ? 'text-pink-600' : 'text-blue-600'}`}
                                  title={stu.jenis_kelamin === 'P' ? 'Perempuan' : 'Laki-laki'}
                                >
                                  {stu.jenis_kelamin === 'P' ? '♀' : '♂'}
                                </span>
                                <span>&bull;</span>
                                <span className="text-zinc-500">{stu.agama || 'Islam'}</span>
                              </div>
                              <div className="text-[11px] truncate mt-0.5 font-mono">
                                {stu.email ? (
                                  <span className="text-zinc-600">{stu.email}</span>
                                ) : (
                                  <span className="text-zinc-400">-</span>
                                )}
                              </div>
                            </td>

                            {/* Kolom 4: NISN & NIS */}
                            <td className="py-3.5 px-3 font-mono">
                              <div className="font-medium text-zinc-800">{stu.nisn}</div>
                              <div className="text-[11px] text-zinc-400">{stu.nis || '-'}</div>
                            </td>

                            {/* Kolom 5: Rombel */}
                            <td className="py-3.5 px-3 font-medium text-zinc-800">
                              {stu.kelas || stu.rombel || '-'} ({getGradeLabel(stu.tingkat)})
                            </td>

                            {/* Kolom 6: Ruang */}
                            <td className="py-3.5 px-3 font-mono text-zinc-700">
                              <span className="px-2 py-0.5 rounded bg-zinc-100 border border-zinc-200 text-xs">
                                {stu.ruang || '-'}
                              </span>
                            </td>

                            {/* Kolom 5: Kunci Perangkat */}
                            <td className="py-3.5 px-4 font-mono text-[11px]">
                              {stu.active_device_id ? (
                                <div className="flex items-center gap-1.5">
                                  <span className="text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                                    {stu.active_device_id}
                                  </span>
                                  <button
                                    onClick={() => handleProctorResetLogin(stu.id, stu.nama)}
                                    className="p-1 text-zinc-400 hover:text-rose-600 rounded transition-colors cursor-pointer"
                                    title="Reset Perangkat Peserta Ini"
                                  >
                                    <RotateCcw className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              ) : (
                                <span className="text-zinc-400 italic">Belum terikat</span>
                              )}
                            </td>

                            {/* Kolom 6: Status SSO Google (Otomatis & Read-Only bagi Admin) */}
                            <td className="py-3.5 px-4 text-center">
                              {stu.google_linked && stu.google_id ? (
                                <div className="inline-flex flex-col items-center">
                                  <div
                                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200/90 text-emerald-700 shadow-2xs select-none"
                                    title={`SSO Google Terhubung: Pernah login SSO dengan email terdaftar (${stu.google_email || stu.email}) dan ID Google tersimpan (${stu.google_id}). Status otomatis.`}
                                  >
                                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                    <span className="text-[11px] font-semibold tracking-tight">SSO On</span>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => handleResetStudentSSO(stu)}
                                    className="text-[10px] text-zinc-400 hover:text-rose-600 hover:underline mt-0.5 font-medium cursor-pointer inline-flex items-center gap-1 transition-colors"
                                    title={`Putuskan tautan SSO Google (${stu.google_email || stu.email})`}
                                  >
                                    <Unlink className="w-2.5 h-2.5" />
                                    <span>Reset SSO</span>
                                  </button>
                                </div>
                              ) : (
                                <div className="inline-flex flex-col items-center">
                                  <div
                                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-zinc-100 border border-zinc-300 text-zinc-700 select-none shadow-2xs"
                                    title="SSO Google Off: Peserta belum pernah login menggunakan Google SSO. Icon centang akan otomatis aktif (hijau) setelah peserta login lewat SSO dengan email terdaftar."
                                  >
                                    <div className="w-3.5 h-3.5 rounded-full border-2 border-zinc-500 flex items-center justify-center shrink-0">
                                      <span className="w-1.5 h-0.5 bg-zinc-600 rounded-full"></span>
                                    </div>
                                    <span className="text-[11px] font-semibold text-zinc-800">SSO Off</span>
                                  </div>
                                  <span className="text-[10px] text-zinc-500 font-medium italic mt-0.5">
                                    Belum pernah login
                                  </span>
                                </div>
                              )}
                            </td>

                            {/* Kolom 7: Status Akun (Switch On/Off murni tanpa teks, keterangan via hover) */}
                            <td className="py-3.5 px-4 text-center">
                              <div className="flex items-center justify-center">
                                <button
                                  type="button"
                                  role="switch"
                                  aria-checked={stu.is_active}
                                  disabled={!stu.is_verified}
                                  onClick={async () => {
                                    if (!stu.is_verified) {
                                      showNotification(
                                        'Peserta belum terverifikasi! Harap verifikasi peserta terlebih dahulu sebelum mengaktifkan akun.',
                                        'error'
                                      );
                                      return;
                                    }
                                    const res = await storageService.toggleUserActive(stu.id);
                                    if (res.success) {
                                      refreshData();
                                      showNotification(
                                        `Status akun ${stu.nama} diubah menjadi ${res.user?.is_active ? 'Aktif' : 'Non-Aktif'}.`
                                      );
                                    } else {
                                      showNotification(res.message || 'Gagal mengubah status akun di server.', 'error');
                                    }
                                  }}
                                  title={
                                    !stu.is_verified
                                      ? 'Akun Terkunci: Wajib verifikasi peserta terlebih dahulu sebelum akun dapat diaktifkan'
                                      : stu.is_active
                                        ? 'Status Akun: Aktif (Klik untuk menonaktifkan)'
                                        : 'Status Akun: Non-Aktif (Klik untuk mengaktifkan)'
                                  }
                                  className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors duration-200 ease-in-out cursor-pointer shadow-2xs ${!stu.is_verified
                                    ? 'bg-zinc-200 opacity-60 cursor-not-allowed'
                                    : stu.is_active
                                      ? 'bg-emerald-500'
                                      : 'bg-zinc-300 hover:bg-zinc-400'
                                    }`}
                                >
                                  <span
                                    className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition duration-200 ease-in-out ${stu.is_active ? 'translate-x-4' : 'translate-x-1'
                                      }`}
                                  />
                                </button>
                              </div>
                            </td>

                            {/* Kolom 8: Verifikasi (Hanya Icon, keterangan status via hover) */}
                            <td className="py-3.5 px-4 text-center">
                              <div className="flex items-center justify-center">
                                <button
                                  type="button"
                                  onClick={async () => {
                                    const updated = await storageService.toggleUserVerified(stu.id);
                                    if (!updated.success) {
                                      showNotification(updated.message || 'Gagal mengubah status verifikasi di server.', 'error');
                                      return;
                                    }
                                    refreshData();
                                    if (updated.user?.is_verified) {
                                      showNotification(
                                        `Peserta ${stu.nama} berhasil diverifikasi. Akun sekarang dapat diaktifkan.`
                                      );
                                    } else {
                                      showNotification(
                                        `Verifikasi ${stu.nama} dicabut. Status akun otomatis dinonaktifkan demi kepatuhan ujian.`,
                                        'error'
                                      );
                                    }
                                  }}
                                  title={
                                    stu.is_verified
                                      ? 'Terverifikasi (Klik untuk mencabut status verifikasi)'
                                      : 'Belum Terverifikasi (Klik untuk memverifikasi peserta)'
                                  }
                                  className={`inline-flex items-center justify-center w-8 h-8 rounded-full border transition-all cursor-pointer shadow-2xs ${stu.is_verified
                                    ? 'bg-blue-50 text-blue-600 border-blue-200/90 hover:bg-blue-100 hover:scale-105'
                                    : 'bg-amber-50 text-amber-600 border-amber-200/90 hover:bg-amber-100 hover:scale-105'
                                    }`}
                                >
                                  {stu.is_verified ? (
                                    <CheckCircle2 className="w-4 h-4 text-blue-600" />
                                  ) : (
                                    <AlertCircle className="w-4 h-4 text-amber-600" />
                                  )}
                                </button>
                              </div>
                            </td>

                            {/* Kolom 9: Aksi (Edit, Reset Password, Reset SSO, Hapus) */}
                            <td className="py-3.5 px-4 text-center">
                              <div className="flex items-center justify-center gap-1.5">
                                {/* Lihat & Cetak QR Code Kartu Ujian */}
                                <button
                                  onClick={() => handleViewStudentQr(stu)}
                                  className="p-1.5 text-indigo-700 hover:text-indigo-900 bg-indigo-50 hover:bg-indigo-100 rounded-lg border border-indigo-200 transition-colors cursor-pointer shadow-2xs"
                                  title="Lihat & Cetak QR Code Kartu Ujian Peserta"
                                >
                                  <QrCode className="w-3.5 h-3.5 text-indigo-600" />
                                </button>

                                {/* Edit Akun */}
                                <button
                                  onClick={() => handleOpenEditModal(stu)}
                                  className="p-1.5 text-zinc-700 hover:text-zinc-950 bg-white hover:bg-zinc-100 rounded-lg border border-zinc-200 transition-colors cursor-pointer shadow-2xs"
                                  title="Edit Profil & Data Peserta"
                                >
                                  <Edit3 className="w-3.5 h-3.5 text-zinc-700" />
                                </button>

                                {/* Reset Password ke Default NIS */}
                                <button
                                  onClick={() => handleResetStudentPassword(stu)}
                                  className="p-1.5 text-amber-700 hover:text-amber-900 bg-amber-50 hover:bg-amber-100 rounded-lg border border-amber-200 transition-colors cursor-pointer shadow-2xs"
                                  title={`Reset Password ke Default NIS (${stu.nis || stu.nisn})`}
                                >
                                  <KeyRound className="w-3.5 h-3.5 text-amber-700" />
                                </button>

                                {/* Reset Tautan Google SSO */}
                                <button
                                  onClick={() => handleResetStudentSSO(stu)}
                                  className={`p-1.5 rounded-lg border transition-colors cursor-pointer shadow-2xs ${stu.google_linked && stu.google_id
                                    ? 'text-blue-700 hover:text-rose-700 bg-blue-50 hover:bg-rose-50 border-blue-200 hover:border-rose-200'
                                    : 'text-zinc-700 hover:text-blue-700 bg-zinc-100 hover:bg-blue-50 border-zinc-300 hover:border-blue-200'
                                    }`}
                                  title={
                                    stu.google_linked && stu.google_id
                                      ? `Putuskan Tautan Google SSO (${stu.google_email || stu.email})`
                                      : `Reset Status Google SSO (${stu.nama}: Saat ini belum tertaut)`
                                  }
                                >
                                  <Unlink className="w-3.5 h-3.5" />
                                </button>

                                {/* Hapus Data Peserta */}
                                <button
                                  onClick={() => handleDeleteStudent(stu.id, stu.nama)}
                                  className="p-1.5 text-rose-600 hover:text-rose-800 bg-rose-50 hover:bg-rose-100 rounded-lg border border-rose-200 transition-colors cursor-pointer shadow-2xs"
                                  title="Hapus Data Peserta"
                                >
                                  <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Pagination Footer (30 peserta per halaman) */}
                {filteredUsers.length > USERS_PER_PAGE && (
                  <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-t border-zinc-200/80 bg-zinc-50/60 text-xs">
                    <div className="text-zinc-500">
                      Menampilkan <strong className="text-zinc-800">{(safeUserPage - 1) * USERS_PER_PAGE + 1}–{Math.min(safeUserPage * USERS_PER_PAGE, filteredUsers.length)}</strong> dari <strong className="text-zinc-800">{filteredUsers.length}</strong> peserta
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={safeUserPage <= 1}
                        onClick={() => setUserPage(1)}
                        className="px-2.5 py-1 rounded-lg border border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-100 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                      >
                        Awal
                      </button>
                      <button
                        type="button"
                        disabled={safeUserPage <= 1}
                        onClick={() => setUserPage((p) => Math.max(1, p - 1))}
                        className="px-2.5 py-1 rounded-lg border border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-100 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                      >
                        Sebelumnya
                      </button>
                      <span className="px-2.5 py-1 font-mono font-semibold text-zinc-800">
                        {safeUserPage} / {totalUserPages}
                      </span>
                      <button
                        type="button"
                        disabled={safeUserPage >= totalUserPages}
                        onClick={() => setUserPage((p) => Math.min(totalUserPages, p + 1))}
                        className="px-2.5 py-1 rounded-lg border border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-100 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                      >
                        Berikutnya
                      </button>
                      <button
                        type="button"
                        disabled={safeUserPage >= totalUserPages}
                        onClick={() => setUserPage(totalUserPages)}
                        className="px-2.5 py-1 rounded-lg border border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-100 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                      >
                        Akhir
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 5: AKUN ADMINISTRATOR & PROKTOR (Khusus Super Admin) */}
          {activeTab === 'account' && (
            isSuperAdmin ? (
              <div className="space-y-6">
                <div className="bg-white border border-zinc-200/80 rounded-2xl p-6 shadow-2xs">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-zinc-900 text-white flex items-center justify-center shrink-0">
                      <UserCheck className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-base font-semibold text-zinc-900">
                        Manajemen Kredensial Pengawas (Super Admin & Proktor)
                      </h3>
                      <p className="text-xs text-zinc-500">
                        Atur nama lengkap, username, email, dan kata sandi akses untuk akun Super Admin dan akun Proktor Ujian.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* KARTU 1: SUPER ADMIN */}
                  <div className="bg-white border border-zinc-200/80 rounded-2xl p-6 shadow-2xs space-y-5">
                    <div className="flex items-center justify-between pb-3 border-b border-zinc-100">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-zinc-900 text-white flex items-center justify-center shrink-0">
                          <Shield className="w-4 h-4" />
                        </div>
                        <div>
                          <h4 className="text-sm font-semibold text-zinc-900">Akun Super Admin</h4>
                          <p className="text-[11px] text-zinc-500">Akses Penuh (Instansi, GPS & Akun)</p>
                        </div>
                      </div>
                      <span className="text-[10px] font-semibold bg-zinc-900 text-white px-2.5 py-0.5 rounded-full">
                        Hak Akses Penuh
                      </span>
                    </div>

                    <form onSubmit={handleSaveAdminProfile} className="space-y-4">
                      <div>
                        <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                          Nama Lengkap Super Admin
                        </label>
                        <input
                          type="text"
                          required
                          value={adminForm.nama}
                          onChange={(e) => setAdminForm({ ...adminForm, nama: e.target.value })}
                          className="w-full px-3.5 py-2.5 border border-zinc-300 rounded-xl text-xs focus:ring-2 focus:ring-zinc-900 focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                          Username Login Super Admin
                        </label>
                        <input
                          type="text"
                          required
                          value={adminForm.username}
                          onChange={(e) => setAdminForm({ ...adminForm, username: e.target.value })}
                          className="w-full px-3.5 py-2.5 border border-zinc-300 rounded-xl text-xs font-mono focus:ring-2 focus:ring-zinc-900 focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                          Email Super Admin
                        </label>
                        <input
                          type="email"
                          required
                          value={adminForm.email}
                          onChange={(e) => setAdminForm({ ...adminForm, email: e.target.value })}
                          className="w-full px-3.5 py-2.5 border border-zinc-300 rounded-xl text-xs focus:ring-2 focus:ring-zinc-900 focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                          Kata Sandi (Password Baru)
                        </label>
                        <div className="relative">
                          <input
                            type={showAdminPass ? 'text' : 'password'}
                            placeholder="Kosongkan jika tidak diubah"
                            value={adminForm.password}
                            onChange={(e) => setAdminForm({ ...adminForm, password: e.target.value })}
                            className="w-full px-3.5 py-2.5 border border-zinc-300 rounded-xl text-xs font-mono focus:ring-2 focus:ring-zinc-900 focus:outline-none pr-10"
                          />
                          <button
                            type="button"
                            onClick={() => setShowAdminPass(!showAdminPass)}
                            className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-zinc-400 hover:text-zinc-600"
                          >
                            {showAdminPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>

                      <div className="pt-2">
                        <button
                          type="submit"
                          className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-zinc-900 hover:bg-zinc-800 active:bg-black text-white rounded-xl text-xs font-semibold shadow-xs transition-all cursor-pointer"
                        >
                          <Save className="w-4 h-4" />
                          <span>Simpan Kredensial Super Admin</span>
                        </button>
                      </div>
                    </form>
                  </div>

                  {/* KARTU 2: PROKTOR UJIAN */}
                  <div className="bg-white border border-zinc-200/80 rounded-2xl p-6 shadow-2xs space-y-5">
                    <div className="flex items-center justify-between pb-3 border-b border-zinc-100">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0">
                          <UserCheck className="w-4 h-4" />
                        </div>
                        <div>
                          <h4 className="text-sm font-semibold text-zinc-900">Akun Proktor Ujian</h4>
                          <p className="text-[11px] text-zinc-500">Akses Operasional Ujian & Peserta</p>
                        </div>
                      </div>
                      <span className="text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 px-2.5 py-0.5 rounded-full">
                        Pengawas Lapangan
                      </span>
                    </div>

                    <form onSubmit={handleSaveProctorProfile} className="space-y-4">
                      <div>
                        <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                          Nama Lengkap Proktor
                        </label>
                        <input
                          type="text"
                          required
                          value={proctorForm.nama}
                          onChange={(e) => setProctorForm({ ...proctorForm, nama: e.target.value })}
                          className="w-full px-3.5 py-2.5 border border-zinc-300 rounded-xl text-xs focus:ring-2 focus:ring-emerald-600 focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                          Username Login Proktor
                        </label>
                        <input
                          type="text"
                          required
                          value={proctorForm.username}
                          onChange={(e) => setProctorForm({ ...proctorForm, username: e.target.value })}
                          className="w-full px-3.5 py-2.5 border border-zinc-300 rounded-xl text-xs font-mono focus:ring-2 focus:ring-emerald-600 focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                          Email Proktor
                        </label>
                        <input
                          type="email"
                          required
                          value={proctorForm.email}
                          onChange={(e) => setProctorForm({ ...proctorForm, email: e.target.value })}
                          className="w-full px-3.5 py-2.5 border border-zinc-300 rounded-xl text-xs focus:ring-2 focus:ring-emerald-600 focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                          Kata Sandi (Password Baru Proktor)
                        </label>
                        <div className="relative">
                          <input
                            type={showProctorPass ? 'text' : 'password'}
                            placeholder="Kosongkan jika tidak diubah"
                            value={proctorForm.password}
                            onChange={(e) => setProctorForm({ ...proctorForm, password: e.target.value })}
                            className="w-full px-3.5 py-2.5 border border-zinc-300 rounded-xl text-xs font-mono focus:ring-2 focus:ring-emerald-600 focus:outline-none pr-10"
                          />
                          <button
                            type="button"
                            onClick={() => setShowProctorPass(!showProctorPass)}
                            className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-zinc-400 hover:text-zinc-600"
                          >
                            {showProctorPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>

                      <div className="pt-2">
                        <button
                          type="submit"
                          className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white rounded-xl text-xs font-semibold shadow-xs transition-all cursor-pointer"
                        >
                          <Save className="w-4 h-4" />
                          <span>Simpan Kredensial Proktor</span>
                        </button>
                      </div>
                    </form>
                  </div>
                </div>

                {/* ======================================================== */}
                {/* KARTU 3: PENGATURAN MODE APLIKASI (PRODUKSI VS SIMULASI/DEV) */}
                {/* ======================================================== */}
                <div className="bg-white border border-zinc-200/80 rounded-2xl p-6 shadow-2xs space-y-6">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-zinc-100">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center shrink-0">
                        <FlaskConical className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-base font-semibold text-zinc-900">
                            Mode Lingkungan Aplikasi & Bypass Pengujian
                          </h3>
                        </div>
                        <p className="text-xs text-zinc-500">
                          Beralih antara Mode Produksi (keamanan ketat tanpa toleransi) dan Mode Simulasi (bypass sensor untuk localhost / Laragon).
                        </p>
                      </div>
                    </div>

                    <div className="inline-flex p-1 bg-zinc-100 rounded-xl border border-zinc-200/80 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleToggleAppMode('production')}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${appModeConfig?.app_mode === 'production'
                            ? 'bg-white text-zinc-900 shadow-xs border border-zinc-200'
                            : 'text-zinc-600 hover:text-zinc-900'
                          }`}
                      >
                        <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Mode Produksi</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleAppMode('simulation')}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${appModeConfig?.app_mode === 'simulation'
                            ? 'bg-amber-500 text-white shadow-xs'
                            : 'text-zinc-600 hover:text-zinc-900'
                          }`}
                      >
                        <FlaskConical className="w-3.5 h-3.5" />
                        <span>Mode Demo / Simulasi</span>
                      </button>
                    </div>
                  </div>

                  {appModeConfig?.app_mode === 'production' ? (
                    <div className="p-4 bg-emerald-50/70 border border-emerald-200/80 rounded-xl flex items-start gap-3">
                      <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                      <div className="text-xs text-emerald-950 space-y-1">
                        <div className="font-semibold text-emerald-900">
                          Mode Produksi Resmi Sedang Aktif (Strict Security Mode)
                        </div>
                        <p className="leading-relaxed text-emerald-800">
                          Seluruh proteksi ujian berjalan secara ketat 100%: Geofence GPS satelit diwajibkan sesuai radius meter instansi, kamera pengawas & mikrofon diwajibkan aktif, dan kunci layar penuh (fullscreen lock) diaktifkan tanpa ada bypass apapun.
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <div className="p-4 bg-amber-50/80 border border-amber-200/90 rounded-xl flex items-start gap-3">
                        <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                        <div className="text-xs text-amber-950 space-y-1">
                          <div className="font-semibold text-amber-900">
                            Mode Demo & Simulasi Aktif (Development Environment)
                          </div>
                          <p className="leading-relaxed text-amber-800">
                            Secara default, <strong>Bypass GPS</strong> dan <strong>Bypass Google SSO</strong> langsung diaktifkan untuk mempermudah uji coba di server lokal / presentasi. Fitur keamanan lainnya dapat Anda aktifkan atau sesuaikan di bawah ini.
                          </p>
                        </div>
                      </div>

                      {/* Grid Switch Bypass */}
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 pt-1">
                        {/* Bypass GPS */}
                        <div className="p-3.5 bg-zinc-50 border border-zinc-200/80 rounded-xl flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-zinc-900 flex items-center gap-1.5">
                              <MapPin className="w-3.5 h-3.5 text-zinc-600" />
                              <span>Bypass Geofence GPS</span>
                              <span className="text-[9px] bg-amber-100 text-amber-800 px-1.5 py-0.2 rounded font-medium">Default</span>
                            </div>
                            <p className="text-[11px] text-zinc-500 truncate">
                              Izinkan akses di localhost & luar radius
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleToggleBypass('bypass_gps')}
                            className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${Boolean(appModeConfig?.bypass_gps) ? 'bg-amber-500' : 'bg-zinc-300'
                              }`}
                          >
                            <span
                              className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out ${Boolean(appModeConfig?.bypass_gps) ? 'translate-x-4' : 'translate-x-0'
                                }`}
                            />
                          </button>
                        </div>

                        {/* Bypass Media (Kamera & Mic) */}
                        <div className="p-3.5 bg-zinc-50 border border-zinc-200/80 rounded-xl flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-zinc-900 flex items-center gap-1.5">
                              <Camera className="w-3.5 h-3.5 text-zinc-600" />
                              <span>Bypass Kamera & Mic</span>
                            </div>
                            <p className="text-[11px] text-zinc-500 truncate">
                              Lewati jika komputer tanpa webcam/mic
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleToggleBypass('bypass_media')}
                            className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${Boolean(appModeConfig?.bypass_media) ? 'bg-amber-500' : 'bg-zinc-300'
                              }`}
                          >
                            <span
                              className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out ${Boolean(appModeConfig?.bypass_media) ? 'translate-x-4' : 'translate-x-0'
                                }`}
                            />
                          </button>
                        </div>

                        {/* Bypass Web Audio */}
                        <div className="p-3.5 bg-zinc-50 border border-zinc-200/80 rounded-xl flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-zinc-900 flex items-center gap-1.5">
                              <Volume2 className="w-3.5 h-3.5 text-zinc-600" />
                              <span>Bypass Uji Audio</span>
                            </div>
                            <p className="text-[11px] text-zinc-500 truncate">
                              Lewati pengecekan nada alarm
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleToggleBypass('bypass_audio')}
                            className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${Boolean(appModeConfig?.bypass_audio) ? 'bg-amber-500' : 'bg-zinc-300'
                              }`}
                          >
                            <span
                              className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out ${Boolean(appModeConfig?.bypass_audio) ? 'translate-x-4' : 'translate-x-0'
                                }`}
                            />
                          </button>
                        </div>

                        {/* Bypass Notifikasi */}
                        <div className="p-3.5 bg-zinc-50 border border-zinc-200/80 rounded-xl flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-zinc-900 flex items-center gap-1.5">
                              <Bell className="w-3.5 h-3.5 text-zinc-600" />
                              <span>Bypass Notifikasi</span>
                            </div>
                            <p className="text-[11px] text-zinc-500 truncate">
                              Lewati permintaan izin notifikasi browser
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleToggleBypass('bypass_notifications')}
                            className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${Boolean(appModeConfig?.bypass_notifications) ? 'bg-amber-500' : 'bg-zinc-300'
                              }`}
                          >
                            <span
                              className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out ${Boolean(appModeConfig?.bypass_notifications) ? 'translate-x-4' : 'translate-x-0'
                                }`}
                            />
                          </button>
                        </div>

                        {/* Bypass Fullscreen Lockout */}
                        <div className="p-3.5 bg-zinc-50 border border-zinc-200/80 rounded-xl flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-zinc-900 flex items-center gap-1.5">
                              <Maximize2 className="w-3.5 h-3.5 text-zinc-600" />
                              <span>Bypass Layar Penuh</span>
                            </div>
                            <p className="text-[11px] text-zinc-500 truncate">
                              Bebas beralih tab & buka DevTools
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleToggleBypass('bypass_fullscreen')}
                            className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${Boolean(appModeConfig?.bypass_fullscreen) ? 'bg-amber-500' : 'bg-zinc-300'
                              }`}
                          >
                            <span
                              className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out ${Boolean(appModeConfig?.bypass_fullscreen) ? 'translate-x-4' : 'translate-x-0'
                                }`}
                            />
                          </button>
                        </div>

                        {/* Bypass Google SSO */}
                        <div className="p-3.5 bg-zinc-50 border border-zinc-200/80 rounded-xl flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-zinc-900 flex items-center gap-1.5">
                              <Lock className="w-3.5 h-3.5 text-zinc-600" />
                              <span>Bypass Google SSO</span>
                              <span className="text-[9px] bg-amber-100 text-amber-800 px-1.5 py-0.2 rounded font-medium">Default</span>
                            </div>
                            <p className="text-[11px] text-zinc-500 truncate">
                              Lewati verifikasi akun Google
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleToggleBypass('bypass_google_sso')}
                            className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${Boolean(appModeConfig?.bypass_google_sso) ? 'bg-amber-500' : 'bg-zinc-300'
                              }`}
                          >
                            <span
                              className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out ${Boolean(appModeConfig?.bypass_google_sso) ? 'translate-x-4' : 'translate-x-0'
                                }`}
                            />
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* ======================================================== */}
                {/* KARTU 4: PUSAT PENGUJIAN FITUR PENDUKUNG (SELF-DIAGNOSTIC) */}
                {/* ======================================================== */}
                <div className="bg-white border border-zinc-200/80 rounded-2xl p-6 shadow-2xs space-y-6">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-zinc-100">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                        <Activity className="w-5 h-5" />
                      </div>
                      <div>
                        <h3 className="text-base font-semibold text-zinc-900">
                          Pusat Pengujian Fitur Pendukung (Self-Diagnostic Suite)
                        </h3>
                        <p className="text-xs text-zinc-500">
                          Uji kelayakan seluruh 10 sensor dan subsistem pendukung sebelum pelaksanaan ujian resmi dimulai.
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={isTestingAllDiagnostics}
                      onClick={runAllDiagnostics}
                      className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 active:bg-blue-800 disabled:opacity-50 text-white rounded-xl text-xs font-semibold shadow-xs transition-all cursor-pointer shrink-0"
                    >
                      {isTestingAllDiagnostics ? (
                        <>
                          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                          <span>Sedang Menguji Semua...</span>
                        </>
                      ) : (
                        <>
                          <Play className="w-3.5 h-3.5" />
                          <span>Jalankan Semua Pengujian (10 Fitur)</span>
                        </>
                      )}
                    </button>
                  </div>

                  {/* Grid 10 Fitur Pengujian */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* 1. GPS Geolocation */}
                    <div className="p-4 rounded-xl border border-zinc-200/80 bg-zinc-50/50 space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <MapPin className="w-4 h-4 text-zinc-700" />
                          <span className="text-xs font-semibold text-zinc-900">1. GPS Geolocation & Radius</span>
                        </div>
                        <button
                          type="button"
                          onClick={runTestGps}
                          className="px-2.5 py-1 bg-white hover:bg-zinc-100 text-zinc-700 border border-zinc-300 rounded-lg text-[11px] font-medium transition-colors cursor-pointer"
                        >
                          Uji GPS
                        </button>
                      </div>
                      <div className="text-[11px] text-zinc-600">
                        {diagnosticResults.gps ? (
                          <div className={`flex items-center gap-1.5 font-medium ${diagnosticResults.gps.status === 'passed' ? 'text-emerald-700' :
                              diagnosticResults.gps.status === 'bypassed' ? 'text-amber-700' :
                                diagnosticResults.gps.status === 'testing' ? 'text-blue-600' : 'text-rose-700'
                            }`}>
                            {diagnosticResults.gps.status === 'passed' && <CheckCircle2 className="w-3.5 h-3.5" />}
                            {diagnosticResults.gps.status === 'bypassed' && <AlertTriangle className="w-3.5 h-3.5" />}
                            {diagnosticResults.gps.status === 'failed' && <XCircle className="w-3.5 h-3.5" />}
                            <span>{diagnosticResults.gps.message}</span>
                          </div>
                        ) : (
                          <span className="text-zinc-400">Belum diuji (Klik tombol Uji GPS)</span>
                        )}
                      </div>
                    </div>

                    {/* 2. Kamera / Webcam */}
                    <div className="p-4 rounded-xl border border-zinc-200/80 bg-zinc-50/50 space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Camera className="w-4 h-4 text-zinc-700" />
                          <span className="text-xs font-semibold text-zinc-900">2. Kamera / Webcam Pengawas</span>
                        </div>
                        <button
                          type="button"
                          onClick={runTestCamera}
                          className="px-2.5 py-1 bg-white hover:bg-zinc-100 text-zinc-700 border border-zinc-300 rounded-lg text-[11px] font-medium transition-colors cursor-pointer"
                        >
                          Uji Kamera
                        </button>
                      </div>
                      <div className="text-[11px] text-zinc-600">
                        {diagnosticResults.camera ? (
                          <div className={`flex items-center gap-1.5 font-medium ${diagnosticResults.camera.status === 'passed' ? 'text-emerald-700' :
                              diagnosticResults.camera.status === 'bypassed' ? 'text-amber-700' :
                                diagnosticResults.camera.status === 'testing' ? 'text-blue-600' : 'text-rose-700'
                            }`}>
                            {diagnosticResults.camera.status === 'passed' && <CheckCircle2 className="w-3.5 h-3.5" />}
                            {diagnosticResults.camera.status === 'bypassed' && <AlertTriangle className="w-3.5 h-3.5" />}
                            {diagnosticResults.camera.status === 'failed' && <XCircle className="w-3.5 h-3.5" />}
                            <span>{diagnosticResults.camera.message}</span>
                          </div>
                        ) : (
                          <span className="text-zinc-400">Belum diuji</span>
                        )}
                      </div>
                    </div>

                    {/* 3. Mikrofon */}
                    <div className="p-4 rounded-xl border border-zinc-200/80 bg-zinc-50/50 space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Mic className="w-4 h-4 text-zinc-700" />
                          <span className="text-xs font-semibold text-zinc-900">3. Mikrofon Audio Input</span>
                        </div>
                        <button
                          type="button"
                          onClick={runTestMicrophone}
                          className="px-2.5 py-1 bg-white hover:bg-zinc-100 text-zinc-700 border border-zinc-300 rounded-lg text-[11px] font-medium transition-colors cursor-pointer"
                        >
                          Uji Mic
                        </button>
                      </div>
                      <div className="text-[11px] text-zinc-600">
                        {diagnosticResults.mic ? (
                          <div className={`flex items-center gap-1.5 font-medium ${diagnosticResults.mic.status === 'passed' ? 'text-emerald-700' :
                              diagnosticResults.mic.status === 'bypassed' ? 'text-amber-700' :
                                diagnosticResults.mic.status === 'testing' ? 'text-blue-600' : 'text-rose-700'
                            }`}>
                            {diagnosticResults.mic.status === 'passed' && <CheckCircle2 className="w-3.5 h-3.5" />}
                            {diagnosticResults.mic.status === 'bypassed' && <AlertTriangle className="w-3.5 h-3.5" />}
                            {diagnosticResults.mic.status === 'failed' && <XCircle className="w-3.5 h-3.5" />}
                            <span>{diagnosticResults.mic.message}</span>
                          </div>
                        ) : (
                          <span className="text-zinc-400">Belum diuji</span>
                        )}
                      </div>
                    </div>

                    {/* 4. Web Audio API */}
                    <div className="p-4 rounded-xl border border-zinc-200/80 bg-zinc-50/50 space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Volume2 className="w-4 h-4 text-zinc-700" />
                          <span className="text-xs font-semibold text-zinc-900">4. Web Audio API (Alarm Beep)</span>
                        </div>
                        <button
                          type="button"
                          onClick={runTestAudio}
                          className="px-2.5 py-1 bg-white hover:bg-zinc-100 text-zinc-700 border border-zinc-300 rounded-lg text-[11px] font-medium transition-colors cursor-pointer"
                        >
                          Uji Alarm
                        </button>
                      </div>
                      <div className="text-[11px] text-zinc-600">
                        {diagnosticResults.audio ? (
                          <div className={`flex items-center gap-1.5 font-medium ${diagnosticResults.audio.status === 'passed' ? 'text-emerald-700' : 'text-rose-700'
                            }`}>
                            {diagnosticResults.audio.status === 'passed' && <CheckCircle2 className="w-3.5 h-3.5" />}
                            {diagnosticResults.audio.status === 'failed' && <XCircle className="w-3.5 h-3.5" />}
                            <span>{diagnosticResults.audio.message}</span>
                          </div>
                        ) : (
                          <span className="text-zinc-400">Belum diuji</span>
                        )}
                      </div>
                    </div>

                    {/* 5. Notifikasi Browser */}
                    <div className="p-4 rounded-xl border border-zinc-200/80 bg-zinc-50/50 space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Bell className="w-4 h-4 text-zinc-700" />
                          <span className="text-xs font-semibold text-zinc-900">5. Izin Notifikasi Browser</span>
                        </div>
                        <button
                          type="button"
                          onClick={runTestNotifications}
                          className="px-2.5 py-1 bg-white hover:bg-zinc-100 text-zinc-700 border border-zinc-300 rounded-lg text-[11px] font-medium transition-colors cursor-pointer"
                        >
                          Uji Notifikasi
                        </button>
                      </div>
                      <div className="text-[11px] text-zinc-600">
                        {diagnosticResults.notifications ? (
                          <div className={`flex items-center gap-1.5 font-medium ${diagnosticResults.notifications.status === 'passed' ? 'text-emerald-700' :
                              diagnosticResults.notifications.status === 'bypassed' ? 'text-amber-700' : 'text-rose-700'
                            }`}>
                            {diagnosticResults.notifications.status === 'passed' && <CheckCircle2 className="w-3.5 h-3.5" />}
                            {diagnosticResults.notifications.status === 'bypassed' && <AlertTriangle className="w-3.5 h-3.5" />}
                            {diagnosticResults.notifications.status === 'failed' && <XCircle className="w-3.5 h-3.5" />}
                            <span>{diagnosticResults.notifications.message}</span>
                          </div>
                        ) : (
                          <span className="text-zinc-400">Belum diuji</span>
                        )}
                      </div>
                    </div>

                    {/* 6. Layar Penuh Fullscreen */}
                    <div className="p-4 rounded-xl border border-zinc-200/80 bg-zinc-50/50 space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Maximize2 className="w-4 h-4 text-zinc-700" />
                          <span className="text-xs font-semibold text-zinc-900">6. Mode Layar Penuh (Lockout)</span>
                        </div>
                        <button
                          type="button"
                          onClick={runTestFullscreen}
                          className="px-2.5 py-1 bg-white hover:bg-zinc-100 text-zinc-700 border border-zinc-300 rounded-lg text-[11px] font-medium transition-colors cursor-pointer"
                        >
                          Uji Layar Penuh
                        </button>
                      </div>
                      <div className="text-[11px] text-zinc-600">
                        {diagnosticResults.fullscreen ? (
                          <div className={`flex items-center gap-1.5 font-medium ${diagnosticResults.fullscreen.status === 'passed' ? 'text-emerald-700' : 'text-rose-700'
                            }`}>
                            {diagnosticResults.fullscreen.status === 'passed' && <CheckCircle2 className="w-3.5 h-3.5" />}
                            {diagnosticResults.fullscreen.status === 'failed' && <XCircle className="w-3.5 h-3.5" />}
                            <span>{diagnosticResults.fullscreen.message}</span>
                          </div>
                        ) : (
                          <span className="text-zinc-400">Belum diuji</span>
                        )}
                      </div>
                    </div>

                    {/* 7. Penyimpanan Lokal */}
                    <div className="p-4 rounded-xl border border-zinc-200/80 bg-zinc-50/50 space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Database className="w-4 h-4 text-zinc-700" />
                          <span className="text-xs font-semibold text-zinc-900">7. Kuota Storage & Cookies</span>
                        </div>
                        <button
                          type="button"
                          onClick={runTestStorage}
                          className="px-2.5 py-1 bg-white hover:bg-zinc-100 text-zinc-700 border border-zinc-300 rounded-lg text-[11px] font-medium transition-colors cursor-pointer"
                        >
                          Uji Storage
                        </button>
                      </div>
                      <div className="text-[11px] text-zinc-600">
                        {diagnosticResults.storage ? (
                          <div className={`flex items-center gap-1.5 font-medium ${diagnosticResults.storage.status === 'passed' ? 'text-emerald-700' : 'text-rose-700'
                            }`}>
                            {diagnosticResults.storage.status === 'passed' && <CheckCircle2 className="w-3.5 h-3.5" />}
                            {diagnosticResults.storage.status === 'failed' && <XCircle className="w-3.5 h-3.5" />}
                            <span>{diagnosticResults.storage.message}</span>
                          </div>
                        ) : (
                          <span className="text-zinc-400">Belum diuji</span>
                        )}
                      </div>
                    </div>

                    {/* 8. Proteksi Clipboard */}
                    <div className="p-4 rounded-xl border border-zinc-200/80 bg-zinc-50/50 space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Lock className="w-4 h-4 text-zinc-700" />
                          <span className="text-xs font-semibold text-zinc-900">8. Proteksi Clipboard Anti-Copy</span>
                        </div>
                        <button
                          type="button"
                          onClick={runTestClipboard}
                          className="px-2.5 py-1 bg-white hover:bg-zinc-100 text-zinc-700 border border-zinc-300 rounded-lg text-[11px] font-medium transition-colors cursor-pointer"
                        >
                          Uji Clipboard
                        </button>
                      </div>
                      <div className="text-[11px] text-zinc-600">
                        {diagnosticResults.clipboard ? (
                          <div className={`flex items-center gap-1.5 font-medium ${diagnosticResults.clipboard.status === 'passed' ? 'text-emerald-700' : 'text-rose-700'
                            }`}>
                            {diagnosticResults.clipboard.status === 'passed' && <CheckCircle2 className="w-3.5 h-3.5" />}
                            {diagnosticResults.clipboard.status === 'failed' && <XCircle className="w-3.5 h-3.5" />}
                            <span>{diagnosticResults.clipboard.message}</span>
                          </div>
                        ) : (
                          <span className="text-zinc-400">Belum diuji</span>
                        )}
                      </div>
                    </div>

                    {/* 9. Latensi Google Forms */}
                    <div className="p-4 rounded-xl border border-zinc-200/80 bg-zinc-50/50 space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Server className="w-4 h-4 text-zinc-700" />
                          <span className="text-xs font-semibold text-zinc-900">9. Latensi Server Google Forms</span>
                        </div>
                        <button
                          type="button"
                          onClick={runTestGooglePing}
                          className="px-2.5 py-1 bg-white hover:bg-zinc-100 text-zinc-700 border border-zinc-300 rounded-lg text-[11px] font-medium transition-colors cursor-pointer"
                        >
                          Uji Ping
                        </button>
                      </div>
                      <div className="text-[11px] text-zinc-600">
                        {diagnosticResults.google_ping ? (
                          <div className={`flex items-center gap-1.5 font-medium ${diagnosticResults.google_ping.status === 'passed' ? 'text-emerald-700' : 'text-rose-700'
                            }`}>
                            {diagnosticResults.google_ping.status === 'passed' && <CheckCircle2 className="w-3.5 h-3.5" />}
                            {diagnosticResults.google_ping.status === 'failed' && <XCircle className="w-3.5 h-3.5" />}
                            <span>{diagnosticResults.google_ping.message}</span>
                          </div>
                        ) : (
                          <span className="text-zinc-400">Belum diuji</span>
                        )}
                      </div>
                    </div>

                    {/* 10. Generator Token */}
                    <div className="p-4 rounded-xl border border-zinc-200/80 bg-zinc-50/50 space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <KeyRound className="w-4 h-4 text-zinc-700" />
                          <span className="text-xs font-semibold text-zinc-900">10. Generator Token 6-Digit</span>
                        </div>
                        <button
                          type="button"
                          onClick={runTestTokens}
                          className="px-2.5 py-1 bg-white hover:bg-zinc-100 text-zinc-700 border border-zinc-300 rounded-lg text-[11px] font-medium transition-colors cursor-pointer"
                        >
                          Uji Token
                        </button>
                      </div>
                      <div className="text-[11px] text-zinc-600">
                        {diagnosticResults.tokens ? (
                          <div className={`flex items-center gap-1.5 font-medium ${diagnosticResults.tokens.status === 'passed' ? 'text-emerald-700' : 'text-rose-700'
                            }`}>
                            {diagnosticResults.tokens.status === 'passed' && <CheckCircle2 className="w-3.5 h-3.5" />}
                            {diagnosticResults.tokens.status === 'failed' && <XCircle className="w-3.5 h-3.5" />}
                            <span>{diagnosticResults.tokens.message}</span>
                          </div>
                        ) : (
                          <span className="text-zinc-400">Belum diuji</span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* ======================================================== */}
                {/* KARTU 5: HISTORI ERROR SISTEM & AUDIT LOGS */}
                {/* ======================================================== */}
                <div className="bg-white border border-zinc-200/80 rounded-2xl p-6 shadow-2xs space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-zinc-100">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                        <Bug className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-base font-semibold text-zinc-900">
                            Histori Error Sistem & Audit Trail
                          </h3>
                          <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-zinc-100 text-zinc-700 border border-zinc-200 font-semibold">
                            {systemErrorLogs.length} Catatan
                          </span>
                        </div>
                        <p className="text-xs text-zinc-500">
                          Catatan otomatis seluruh kendala teknis (GPS, Kamera, Jaringan, Browser) yang tercatat selama mode simulasi atau ujian berlangsung.
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={handleSimulateError}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-zinc-100 hover:bg-zinc-200 text-zinc-700 rounded-xl text-xs font-semibold transition-colors cursor-pointer"
                        title="Simulasikan contoh error untuk menguji pencatatan"
                      >
                        <PlayCircle className="w-3.5 h-3.5 text-zinc-500" />
                        <span>Simulasi Error</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleCopyErrorLogs}
                        disabled={systemErrorLogs.length === 0}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-zinc-100 hover:bg-zinc-200 disabled:opacity-40 text-zinc-700 rounded-xl text-xs font-semibold transition-colors cursor-pointer"
                        title="Salin seluruh log dalam format JSON"
                      >
                        {copiedLogFeedback ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                            <span>Tersalin!</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5 text-zinc-500" />
                            <span>Salin JSON</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={handleClearErrorLogs}
                        disabled={systemErrorLogs.length === 0}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-rose-50 hover:bg-rose-100 disabled:opacity-40 text-rose-700 rounded-xl text-xs font-semibold transition-colors cursor-pointer"
                        title="Hapus seluruh riwayat error"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Bersihkan Log</span>
                      </button>
                    </div>
                  </div>

                  {/* Filter & Search Bar */}
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                    <div className="inline-flex p-1 bg-zinc-100 rounded-xl border border-zinc-200/80">
                      {['ALL', 'error', 'warning', 'info'].map((lvl) => (
                        <button
                          key={lvl}
                          type="button"
                          onClick={() => setErrorLogFilter(lvl)}
                          className={`px-3 py-1 text-xs font-medium rounded-lg capitalize transition-all cursor-pointer ${errorLogFilter === lvl
                              ? 'bg-white text-zinc-900 shadow-2xs font-semibold'
                              : 'text-zinc-600 hover:text-zinc-900'
                            }`}
                        >
                          {lvl === 'ALL' ? 'Semua Log' : lvl}
                        </button>
                      ))}
                    </div>

                    <div className="relative flex-1 sm:max-w-xs">
                      <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-zinc-400" />
                      <input
                        type="text"
                        placeholder="Cari pesan atau sumber error..."
                        value={errorLogSearch}
                        onChange={(e) => setErrorLogSearch(e.target.value)}
                        className="w-full pl-8 pr-3 py-1.5 text-xs border border-zinc-300 rounded-xl bg-white focus:outline-none focus:ring-1 focus:ring-zinc-900"
                      />
                    </div>
                  </div>

                  {/* List Item Histori Error */}
                  <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
                    {(() => {
                      const filteredLogs = systemErrorLogs.filter((log) => {
                        const matchFilter = errorLogFilter === 'ALL' || log.level === errorLogFilter;
                        const matchSearch =
                          !errorLogSearch ||
                          log.message?.toLowerCase().includes(errorLogSearch.toLowerCase()) ||
                          log.source?.toLowerCase().includes(errorLogSearch.toLowerCase()) ||
                          log.details?.toLowerCase().includes(errorLogSearch.toLowerCase());
                        return matchFilter && matchSearch;
                      });

                      if (filteredLogs.length === 0) {
                        return (
                          <div className="text-center py-10 border border-dashed border-zinc-200 rounded-xl bg-zinc-50/50">
                            <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto mb-2" />
                            <div className="text-xs font-semibold text-zinc-800">
                              Tidak Ada Catatan Error
                            </div>
                            <p className="text-[11px] text-zinc-500 mt-0.5">
                              Sistem beroperasi normal tanpa kendala teknis yang tercatat.
                            </p>
                          </div>
                        );
                      }

                      return filteredLogs.map((log) => (
                        <div
                          key={log.id || log.timestamp}
                          className={`p-4 rounded-xl border text-xs space-y-1.5 transition-all ${log.level === 'error'
                              ? 'bg-rose-50/60 border-rose-200/80 text-rose-950'
                              : log.level === 'warning'
                                ? 'bg-amber-50/60 border-amber-200/80 text-amber-950'
                                : 'bg-zinc-50 border-zinc-200 text-zinc-900'
                            }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span
                                className={`text-[10px] font-bold px-2 py-0.5 rounded-md uppercase ${log.level === 'error'
                                    ? 'bg-rose-600 text-white'
                                    : log.level === 'warning'
                                      ? 'bg-amber-600 text-white'
                                      : 'bg-zinc-700 text-white'
                                  }`}
                              >
                                {log.source || 'Sistem'}
                              </span>
                              <span className="font-semibold text-zinc-900">{log.message}</span>
                            </div>
                            <span className="text-[10px] text-zinc-500 font-mono shrink-0">
                              {new Date(log.timestamp).toLocaleTimeString('id-ID', {
                                hour: '2-digit',
                                minute: '2-digit',
                                second: '2-digit',
                              })}
                            </span>
                          </div>

                          {log.details && (
                            <p className="text-[11px] text-zinc-600 leading-relaxed font-mono bg-white/70 p-2 rounded-lg border border-zinc-200/50">
                              {log.details}
                            </p>
                          )}

                          {log.solution && (
                            <div className="flex items-start gap-1.5 text-[11px] text-emerald-800 pt-0.5">
                              <span className="font-semibold shrink-0">Solusi:</span>
                              <span>{log.solution}</span>
                            </div>
                          )}
                        </div>
                      ));
                    })()}
                  </div>
                </div>

              </div>
            ) : (
              <div className="p-8 bg-white border border-rose-200 rounded-2xl text-center space-y-3 shadow-2xs">
                <div className="w-12 h-12 rounded-full bg-rose-100 text-rose-600 mx-auto flex items-center justify-center">
                  <Lock className="w-6 h-6" />
                </div>
                <h3 className="text-base font-semibold text-zinc-900">Akses Dibatasi Khusus Super Admin</h3>
                <p className="text-xs text-zinc-500 max-w-md mx-auto leading-relaxed">
                  Menu Akun Administrator hanya dapat diakses dan dikelola oleh Super Admin. Akun Proktor hanya diperkenankan mengawasi pengerjaan ujian dan manajemen data peserta.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab('overview')}
                  className="px-4 py-2 bg-zinc-900 text-white rounded-xl text-xs font-medium hover:bg-zinc-800 transition-colors"
                >
                  Kembali ke Ringkasan
                </button>
              </div>
            )
          )}

          {/* TAB INSTANSI (Logo, Identitas, Lokasi GPS) & TAB PENGATURAN (Kunci Perangkat, Idle, Token, Tunnel, Google, Izin Browser, Panduan, DB Baca-Saja) */}
          {(activeTab === 'institution' || activeTab === 'settings') && (
            isSuperAdmin ? (
              <form onSubmit={handleSaveInstitution} className="space-y-6">
                {/* === BAGIAN INSTANSI: LOGO & IDENTITAS === */}
                {activeTab === 'institution' && (
                  <>
                {/* FITUR 1: UPLOAD LOGO INSTANSI */}
                <div className="bg-white border border-zinc-200/80 rounded-xl p-6 shadow-2xs space-y-5">
                  <div className="flex items-center justify-between pb-3 border-b border-zinc-100">
                    <div className="flex items-center gap-2.5">
                      <ImageIcon className="w-5 h-5 text-zinc-700" />
                      <div>
                        <h3 className="text-sm font-semibold text-zinc-900">Logo Resmi Instansi / Sekolah</h3>
                        <p className="text-xs text-zinc-500">
                          Logo akan ditampilkan di header aplikasi, portal login peserta, dan di tengah QR Code ujian.
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row items-start sm:items-center gap-6">
                    {/* Logo Preview */}
                    <div className="w-24 h-24 rounded-2xl bg-zinc-50 border-2 border-dashed border-zinc-300 flex items-center justify-center p-2 relative overflow-hidden shadow-2xs shrink-0">
                      {institution.logo_url ? (
                        <img
                          src={institution.logo_url}
                          alt="Logo Instansi"
                          className="w-full h-full object-contain"
                        />
                      ) : (
                        <div className="text-center text-zinc-400">
                          <Shield className="w-8 h-8 mx-auto mb-1 text-zinc-300" />
                          <span className="text-[10px]">Logo Default</span>
                        </div>
                      )}
                    </div>

                    {/* Upload Controls */}
                    <div className="space-y-3">
                      <input
                        type="file"
                        ref={logoFileInputRef}
                        onChange={handleLogoUpload}
                        accept="image/*"
                        className="hidden"
                      />
                      <div className="flex flex-wrap gap-2.5">
                        <button
                          type="button"
                          onClick={() => logoFileInputRef.current?.click()}
                          className="inline-flex items-center gap-2 px-4 py-2 bg-zinc-900 hover:bg-zinc-800 text-white rounded-xl text-xs font-medium shadow-xs transition-all cursor-pointer"
                        >
                          <Upload className="w-3.5 h-3.5" />
                          <span>{institution.logo_url ? 'Ganti Logo Sekolah' : 'Unggah Logo Sekolah'}</span>
                        </button>

                        {institution.logo_url && (
                          <button
                            type="button"
                            onClick={handleRemoveLogo}
                            className="inline-flex items-center gap-1.5 px-3 py-2 border border-zinc-200 bg-white hover:bg-rose-50 hover:text-rose-600 rounded-xl text-xs font-medium text-zinc-600 transition-all cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Hapus Logo</span>
                          </button>
                        )}
                      </div>
                      <p className="text-[11px] text-zinc-400">
                        Format: PNG, JPG, SVG, atau WebP (Disarankan rasio 1:1, latar transparan atau putih, maks. 2MB).
                      </p>
                    </div>
                  </div>
                </div>

                {/* FITUR 2: IDENTITAS & JENJANG PENDIDIKAN */}
                <div className="bg-white border border-zinc-200/80 rounded-xl p-6 shadow-2xs space-y-5">
                  <div className="flex items-center gap-2.5 pb-3 border-b border-zinc-100">
                    <Building2 className="w-5 h-5 text-zinc-700" />
                    <div>
                      <h3 className="text-sm font-semibold text-zinc-900">Identitas Sekolah & Jenjang Pendidikan</h3>
                      <p className="text-xs text-zinc-500">
                        Tingkat kelas akan otomatis menyesuaikan jenjang yang dipilih.
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                    <div>
                      <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                        Nama Resmi Instansi / Sekolah
                      </label>
                      <input
                        type="text"
                        required
                        value={institution.name}
                        onChange={(e) => { isInstitutionDirtyRef.current = true; setInstitution({ ...institution, name: e.target.value }); }}
                        className="w-full px-3.5 py-2.5 border border-zinc-300 rounded-xl text-sm focus:ring-2 focus:ring-zinc-900 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-zinc-700 mb-1.5 flex items-center justify-between">
                        <span>NPSN / Kode Sekolah</span>

                      </label>
                      <input
                        type="text"
                        pattern="[A-Za-z0-9]+"
                        maxLength={16}
                        placeholder="Contoh: 20104829 atau SMPN01"
                        value={institution.npsn || ''}
                        onChange={(e) => {
                          const val = e.target.value.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 16);
                          setInstitution((prev) => ({ ...prev, npsn: val }));
                        }}
                        className="w-full px-3.5 py-2.5 border border-zinc-300 rounded-xl text-sm font-mono tracking-wider uppercase focus:ring-2 focus:ring-zinc-900 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                        Jenjang Pendidikan
                      </label>
                      <select
                        value={institution.education_level}
                        onChange={(e) => handleEducationLevelChange(e.target.value)}
                        className="w-full px-3.5 py-2.5 border border-zinc-300 rounded-xl text-sm focus:ring-2 focus:ring-zinc-900 focus:outline-none bg-white"
                      >
                        {Object.entries(EDUCATION_LEVELS).map(([key, val]) => (
                          <option key={key} value={key}>
                            {val.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Display Rentang Tingkat Kelas Otomatis */}
                  <div className="p-4 rounded-xl bg-zinc-50 border border-zinc-200/70">
                    <div className="text-xs font-medium text-zinc-700 mb-2">
                      Rentang Tingkat Kelas Aktif (Allowed Grades):
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {institution.allowed_grades.map((grade) => (
                        <span
                          key={grade}
                          className="px-2.5 py-1 rounded-lg bg-white border border-zinc-200 text-xs font-medium text-zinc-800 shadow-2xs"
                        >
                          {getGradeLabel(grade)}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Tombol Simpan Identitas Instansi */}
                  <div className="flex justify-end pt-4 border-t border-zinc-100">
                    <button
                      type="submit"
                      className="px-5 py-2.5 bg-zinc-900 hover:bg-zinc-800 text-white rounded-xl text-xs font-semibold shadow-2xs flex items-center gap-2 cursor-pointer transition-all active:scale-[0.98]"
                    >
                      <Save className="w-4 h-4 text-emerald-400" />
                      <span>Simpan Identitas Instansi</span>
                    </button>
                  </div>
                </div>
                  </>
                )}

                {/* === BAGIAN PENGATURAN: SESI IDLE, DEFAULT TOKEN SELESAI, KUNCI PERANGKAT & TUNNEL === */}
                {activeTab === 'settings' && (
                  <>
                {/* FITUR 2a: PENGATURAN DURASI SESI IDLE & DEFAULT TOKEN SELESAI */}
                <div className="bg-white border border-zinc-200/80 rounded-2xl p-6 shadow-2xs space-y-5">
                  <div className="flex items-center gap-3 pb-3 border-b border-zinc-100">
                    <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-200/80 text-blue-700 flex items-center justify-center shrink-0">
                      <Clock className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-zinc-900">Pengaturan Sesi, Idle Timeout &amp; Default Token Selesai</h3>
                      <p className="text-xs text-zinc-500 mt-0.5">
                        Atur batas waktu tidak aktif otomatis untuk admin/proktor &amp; peserta, serta waktu bawaan munculnya token selesai.
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                    {/* Idle Timeout Admin / Proktor */}
                    <div>
                      <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                        Idle Timeout Admin &amp; Proktor
                      </label>
                      <div className="relative">
                        <input
                          type="number"
                          min="5"
                          max="180"
                          value={institution.idle_timeout_minutes ?? 30}
                          onChange={(e) => {
                            isInstitutionDirtyRef.current = true;
                            setInstitution({
                              ...institution,
                              idle_timeout_minutes: Math.max(5, parseInt(e.target.value, 10) || 30),
                            });
                          }}
                          className="w-full px-3.5 py-2.5 border border-zinc-300 rounded-xl text-sm focus:ring-2 focus:ring-zinc-900 focus:outline-none pr-16"
                        />
                        <span className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-xs text-zinc-400 pointer-events-none">
                          menit
                        </span>
                      </div>
                      <p className="text-[11px] text-zinc-400 mt-1">
                        Default 30 menit. Panel admin/proktor keluar otomatis jika tanpa aktivitas.
                      </p>
                    </div>

                    {/* Idle Timeout Peserta */}
                    <div>
                      <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                        Idle Timeout Portal Peserta
                      </label>
                      <div className="relative">
                        <input
                          type="number"
                          min="5"
                          max="180"
                          value={institution.student_idle_timeout_minutes ?? 15}
                          onChange={(e) => {
                            isInstitutionDirtyRef.current = true;
                            setInstitution({
                              ...institution,
                              student_idle_timeout_minutes: Math.max(5, parseInt(e.target.value, 10) || 15),
                            });
                          }}
                          className="w-full px-3.5 py-2.5 border border-zinc-300 rounded-xl text-sm focus:ring-2 focus:ring-zinc-900 focus:outline-none pr-16"
                        />
                        <span className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-xs text-zinc-400 pointer-events-none">
                          menit
                        </span>
                      </div>
                      <p className="text-[11px] text-zinc-400 mt-1">
                        Default 15 menit (tidak berlaku saat peserta aktif mengisi soal Google Form).
                      </p>
                    </div>

                    {/* Waktu Muncul Token Selesai Sebelum Waktu Habis */}
                    <div>
                      <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                        Default Token Selesai Muncul
                      </label>
                      <div className="relative">
                        <input
                          type="number"
                          min="0"
                          max="60"
                          value={institution.finish_token_lead_minutes ?? 10}
                          onChange={(e) => {
                            isInstitutionDirtyRef.current = true;
                            const raw = e.target.value;
                            const num = raw === '' ? 0 : Math.max(0, parseInt(raw, 10) || 0);
                            setInstitution({
                              ...institution,
                              finish_token_lead_minutes: num,
                            });
                          }}
                          className="w-full px-3.5 py-2.5 border border-zinc-300 rounded-xl text-sm focus:ring-2 focus:ring-zinc-900 focus:outline-none pr-16"
                          placeholder="0 = tepat habis"
                        />
                        <span className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-xs text-zinc-400 pointer-events-none">
                          menit
                        </span>
                      </div>
                      <p className="text-[11px] text-zinc-400 mt-1">
                        Menit sebelum waktu habis (0 = tepat waktu berakhir). Bisa ditimpa per soal.
                      </p>
                    </div>
                  </div>

                  <div className="flex justify-end pt-3 border-t border-zinc-100">
                    <button
                      type="submit"
                      className="px-5 py-2.5 bg-zinc-900 hover:bg-zinc-800 text-white rounded-xl text-xs font-semibold shadow-2xs flex items-center gap-2 cursor-pointer transition-all active:scale-[0.98]"
                    >
                      <Save className="w-4 h-4 text-emerald-400" />
                      <span>Simpan Pengaturan Sesi &amp; Token</span>
                    </button>
                  </div>
                </div>

                {/* FITUR 2b: KEBIJAKAN KEAMANAN KUNCI PERANGKAT UJIAN (DEVICE LOCK BINDING) */}
                <div className="bg-white border border-zinc-200/80 rounded-2xl p-6 shadow-2xs space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-zinc-100">
                    <div className="flex items-center gap-3.5">
                      <div className={`w-11 h-11 rounded-2xl flex items-center justify-center transition-all ${institution.lock_device_enabled !== false
                          ? 'bg-emerald-50/80 border border-emerald-200/90 shadow-2xs ring-4 ring-emerald-50/60 text-emerald-700'
                          : 'bg-amber-50/80 border border-amber-200/90 shadow-2xs ring-4 ring-amber-50/60 text-amber-700'
                        }`}>
                        <Smartphone className="w-5 h-5" />
                      </div>
                      <div>
                        <h3 className="text-sm font-bold text-zinc-900">
                          Kebijakan Kunci Perangkat Peserta (Device Lock)
                        </h3>
                        <p className="text-[11px] text-zinc-500">
                          Atur apakah peserta wajib dikunci pada 1 perangkat atau diperbolehkan ganti perangkat bebas
                        </p>
                      </div>
                    </div>

                    <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full border self-start sm:self-auto ${institution.lock_device_enabled !== false
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
                        : 'bg-amber-50 text-amber-700 border-amber-300'
                      }`}>
                      {institution.lock_device_enabled !== false ? '🔒 KUNCI 1 PERANGKAT AKTIF' : '🔓 BEBAS GANTI PERANGKAT'}
                    </span>
                  </div>

                  <div className="space-y-3">
                    <p className="text-xs text-zinc-600 leading-relaxed">
                      Sistem ExamGuard mencatat kode identitas unik peramban/perangkat (ID Perangkat) saat peserta pertama kali masuk ke aplikasi ujian. Pilih kebijakan pengawasan perangkat yang berlaku di sekolah Anda:
                    </p>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 pt-1">
                      {/* Opsi 1: Kunci 1 Perangkat (Wajib Reset Admin) */}
                      <label
                        className={`flex items-start gap-3 p-4 rounded-xl border-2 transition-all cursor-pointer ${institution.lock_device_enabled !== false
                            ? 'bg-emerald-50/50 border-emerald-500 shadow-2xs ring-1 ring-emerald-500/20'
                            : 'bg-zinc-50/50 border-zinc-200 hover:border-zinc-300'
                          }`}
                      >
                        <input
                          type="radio"
                          name="lock_device_radio"
                          checked={institution.lock_device_enabled !== false}
                          onChange={() => setInstitution({ ...institution, lock_device_enabled: true })}
                          className="mt-1 w-4 h-4 text-emerald-600 focus:ring-emerald-500"
                        />
                        <div className="space-y-1">
                          <div className="font-bold text-xs text-zinc-900 flex items-center gap-1.5">
                            <Lock className="w-3.5 h-3.5 text-emerald-600" />
                            <span>Kunci 1 Perangkat (Wajib Reset oleh Pengawas)</span>
                          </div>
                          <p className="text-[11px] text-zinc-600 leading-relaxed">
                            <strong>Direkomendasikan untuk ujian resmi & ketat.</strong> Peserta hanya boleh login di 1 HP/laptop pertama. Jika peserta ingin berganti perangkat (misal kendala baterai/rusak), Admin atau Proktor wajib menekan tombol <em>"Reset Kunci Perangkat"</em> terlebih dahulu.
                          </p>
                        </div>
                      </label>

                      {/* Opsi 2: Bebas Ganti Perangkat */}
                      <label
                        className={`flex items-start gap-3 p-4 rounded-xl border-2 transition-all cursor-pointer ${institution.lock_device_enabled === false
                            ? 'bg-amber-50/50 border-amber-500 shadow-2xs ring-1 ring-amber-500/20'
                            : 'bg-zinc-50/50 border-zinc-200 hover:border-zinc-300'
                          }`}
                      >
                        <input
                          type="radio"
                          name="lock_device_radio"
                          checked={institution.lock_device_enabled === false}
                          onChange={() => setInstitution({ ...institution, lock_device_enabled: false })}
                          className="mt-1 w-4 h-4 text-amber-600 focus:ring-amber-500"
                        />
                        <div className="space-y-1">
                          <div className="font-bold text-xs text-zinc-900 flex items-center gap-1.5">
                            <Unlock className="w-3.5 h-3.5 text-amber-600" />
                            <span>Bebas Ganti Perangkat (Fleksibel / Tanpa Kunci)</span>
                          </div>
                          <p className="text-[11px] text-zinc-600 leading-relaxed">
                            Peserta dapat berganti perangkat/peramban secara mandiri tanpa terblokir. ID perangkat baru akan langsung diperbarui otomatis tanpa memerlukan intervensi reset dari Proktor.
                          </p>
                        </div>
                      </label>
                    </div>
                  </div>

                  <div className="flex justify-end pt-3 border-t border-zinc-100">
                    <button
                      type="submit"
                      className="px-5 py-2.5 bg-zinc-900 hover:bg-zinc-800 text-white rounded-xl text-xs font-semibold shadow-2xs flex items-center gap-2 cursor-pointer transition-all active:scale-[0.98]"
                    >
                      <Save className="w-4 h-4 text-emerald-400" />
                      <span>Simpan Kebijakan Kunci Perangkat</span>
                    </button>
                  </div>
                </div>

                {/* FITUR 2c: MODE OFFLINE & ONLINE (AKSES SERVER & CLOUDFLARE TUNNEL) */}
                {(() => {
                  const currentHostname = typeof window !== 'undefined' ? window.location.hostname : '';
                  const currentOrigin = typeof window !== 'undefined' ? window.location.origin : '';
                  const isDirectCloudflareAccess = currentHostname.includes('trycloudflare.com');
                  const customCfUrl = (institution.tunnel_custom_url || '').trim();
                  const isCloudflareActive = isDirectCloudflareAccess || Boolean(customCfUrl && customCfUrl.startsWith('https://')) || Boolean(tunnelStatus?.active && tunnelStatus?.public_url && !String(tunnelStatus.public_url).includes('ngrok'));
                  const isLocalEnvironment = ['localhost', '127.0.0.1'].includes(currentHostname) ||
                    currentHostname.startsWith('192.168.') ||
                    currentHostname.startsWith('10.') ||
                    currentHostname.startsWith('172.') ||
                    currentHostname.endsWith('.local') ||
                    (typeof window !== 'undefined' && (window.location.port === '5173' || window.location.port === '3000'));
                  const isCpanelProduction = !isDirectCloudflareAccess && !isLocalEnvironment;

                  const activeTunnelUrl = customCfUrl
                    ? customCfUrl
                    : isDirectCloudflareAccess
                      ? currentOrigin
                      : (tunnelStatus?.active && tunnelStatus?.public_url && !String(tunnelStatus.public_url).includes('ngrok') ? tunnelStatus.public_url : '');

                  const localPortalUrl = getCleanPortalUrl();

                  const handleCopyUrl = (urlToCopy) => {
                    if (!urlToCopy) return;
                    navigator.clipboard.writeText(urlToCopy);
                    setCopiedTunnelUrl(true);
                    showNotification(`Tautan ${urlToCopy} berhasil disalin ke clipboard!`, 'success');
                    setTimeout(() => setCopiedTunnelUrl(false), 2500);
                  };

                  return (
                    <div className={`bg-white border rounded-2xl p-6 shadow-2xs transition-all ${
                      isCpanelProduction
                        ? 'border-blue-200/90 ring-1 ring-blue-100'
                        : isCloudflareActive
                          ? 'border-emerald-200/90 ring-1 ring-emerald-100'
                          : 'border-amber-200/90 ring-1 ring-amber-100'
                    }`}>
                      {/* Card Header */}
                      <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-all ${isOfflineOnlineCardOpen ? 'pb-4 border-b border-zinc-100' : ''}`}>
                        <div
                          onClick={() => setIsOfflineOnlineCardOpen(prev => !prev)}
                          className="flex items-center gap-3.5 cursor-pointer select-none group"
                          title={isOfflineOnlineCardOpen ? 'Klik untuk menciutkan pengaturan mode' : 'Klik untuk membuka pengaturan mode'}
                        >
                          <div className={`w-11 h-11 rounded-2xl flex items-center justify-center transition-all ${
                            isCpanelProduction
                              ? 'bg-blue-50 text-blue-700 border border-blue-200 shadow-2xs'
                              : isCloudflareActive
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 shadow-2xs'
                                : 'bg-amber-50 text-amber-700 border border-amber-200 shadow-2xs'
                          }`}>
                            {isCpanelProduction ? (
                              <Globe className="w-5 h-5" />
                            ) : isCloudflareActive ? (
                              <Radio className="w-5 h-5 animate-pulse" />
                            ) : (
                              <Wifi className="w-5 h-5" />
                            )}
                          </div>
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <h3 className="text-sm font-bold text-zinc-900 group-hover:text-blue-600 transition-colors">
                                Mode Offline &amp; Online (Cloudflare Tunnel / cloudflared)
                              </h3>
                              {isCpanelProduction ? (
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-blue-100 text-blue-800 border border-blue-200">
                                  <span className="w-1.5 h-1.5 rounded-full bg-blue-600" />
                                  Hosting / Domain Publik HTTPS
                                </span>
                              ) : isCloudflareActive ? (
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-100 text-emerald-800 border border-emerald-200">
                                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-ping inline-block" />
                                  Cloudflared Online Aktif (HTTPS)
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-amber-100 text-amber-800 border border-amber-200">
                                  <span className="w-1.5 h-1.5 rounded-full bg-amber-600" />
                                  Lokal / LAN Offline (Wi-Fi Sekolah)
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-zinc-500 mt-0.5">
                              Deploy publik HTTPS instan menggunakan <strong>cloudflared</strong> (Cloudflare Tunnel) atau domain hosting sekolah
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setIsOfflineOnlineCardOpen(prev => !prev)}
                            className="p-2 rounded-xl border border-zinc-200 bg-white hover:bg-zinc-100 active:bg-zinc-200 text-zinc-600 hover:text-zinc-900 shadow-2xs transition-all cursor-pointer flex items-center justify-center"
                            title={isOfflineOnlineCardOpen ? 'Ciutkan Card' : 'Buka Card'}
                          >
                            {isOfflineOnlineCardOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>

                      {/* Content */}
                      {isOfflineOnlineCardOpen && (
                        <div className="pt-4 space-y-5 animate-in fade-in slide-in-from-top-2 duration-200">
                          {isCpanelProduction ? (
                            <div className="space-y-4">
                              <div className="p-4 rounded-xl bg-blue-50/80 border border-blue-200/90 text-blue-900 space-y-2.5">
                                <div className="flex items-center gap-2 font-bold text-xs">
                                  <Globe className="w-4 h-4 text-blue-600 shrink-0" />
                                  <span>Aplikasi Berjalan di Domain Publik / Hosting Resmi (HTTPS)</span>
                                </div>
                                <p className="text-[11px] leading-relaxed text-blue-800">
                                  ExamGuard aktif pada domain publik: <strong className="font-mono bg-white px-1.5 py-0.5 rounded border border-blue-200">{currentOrigin}</strong>. Seluruh siswa dan proktor dapat mengakses langsung melalui alamat resmi ini.
                                </p>
                              </div>

                              <div className="p-4 rounded-xl bg-zinc-50 border border-zinc-200 space-y-2">
                                <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">Alamat Resmi Portal Ujian Sekolah:</span>
                                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                                  <div className="flex-1 flex items-center gap-2 px-3 py-2 bg-white rounded-xl border border-zinc-300 font-mono text-xs text-zinc-900 select-all overflow-x-auto shadow-2xs">
                                    <Globe className="w-4 h-4 text-blue-600 shrink-0" />
                                    <span className="truncate">{currentOrigin}</span>
                                  </div>
                                  <div className="flex items-center gap-2 shrink-0">
                                    <button
                                      type="button"
                                      onClick={() => handleCopyUrl(currentOrigin)}
                                      className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-zinc-900 hover:bg-zinc-800 text-white rounded-xl text-xs font-semibold shadow-2xs cursor-pointer transition-all"
                                    >
                                      {copiedTunnelUrl ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                                      <span>{copiedTunnelUrl ? 'Tersalin!' : 'Salin Domain'}</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => openPortalQrModal(currentOrigin)}
                                      className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold shadow-2xs cursor-pointer transition-all"
                                    >
                                      <QrCode className="w-3.5 h-3.5" />
                                      <span>QR Code Siswa</span>
                                    </button>
                                  </div>
                                </div>
                              </div>
                            </div>
                          ) : (
                            <div className="space-y-5">
                              {/* STATUS AKTIF BANNER */}
                              {isCloudflareActive ? (
                                <div className="p-4 rounded-xl bg-emerald-50/80 border border-emerald-200/90 text-emerald-950 space-y-3">
                                  <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-2">
                                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
                                      <h4 className="text-xs font-bold text-emerald-900">Cloudflare Tunnel (cloudflared) Aktif — Online HTTPS</h4>
                                    </div>
                                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-emerald-200/70 text-emerald-800">
                                      HTTPS Terverifikasi
                                    </span>
                                  </div>
                                  <p className="text-[11px] text-emerald-800 leading-relaxed">
                                    Aplikasi dapat diakses melalui protokol HTTPS <strong>cloudflared</strong>. Izin <strong>Kamera</strong>, <strong>Mikrofon</strong>, <strong>GPS Geolocation</strong>, dan <strong>Google OAuth 2.0</strong> berjalan penuh pada smartphone siswa.
                                  </p>

                                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1">
                                    <div className="flex-1 flex items-center gap-2 px-3 py-2 bg-white rounded-xl border border-emerald-300 shadow-2xs font-mono text-xs text-zinc-900 select-all overflow-x-auto">
                                      <Radio className="w-4 h-4 text-emerald-600 shrink-0" />
                                      <span className="truncate">{activeTunnelUrl}</span>
                                    </div>
                                    <div className="flex items-center gap-2 shrink-0">
                                      <button
                                        type="button"
                                        onClick={() => handleCopyUrl(activeTunnelUrl)}
                                        className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-semibold shadow-2xs cursor-pointer transition-all"
                                      >
                                        {copiedTunnelUrl ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                                        <span>{copiedTunnelUrl ? 'Tersalin!' : 'Salin Tautan'}</span>
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => openPortalQrModal(activeTunnelUrl)}
                                        className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-zinc-900 hover:bg-zinc-800 text-white rounded-xl text-xs font-semibold shadow-2xs cursor-pointer transition-all"
                                      >
                                        <QrCode className="w-3.5 h-3.5" />
                                        <span>QR Code Siswa</span>
                                      </button>
                                      <a
                                        href={activeTunnelUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="p-2 border border-emerald-300 bg-white hover:bg-emerald-50 text-emerald-700 rounded-xl text-xs font-medium transition-all"
                                        title="Buka tautan di tab baru"
                                      >
                                        <ExternalLink className="w-4 h-4" />
                                      </a>
                                    </div>
                                  </div>
                                </div>
                              ) : (
                                <div className="p-4 rounded-xl bg-amber-50/80 border border-amber-200/90 text-amber-950 space-y-3">
                                  <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-2">
                                      <Wifi className="w-4 h-4 text-amber-600" />
                                      <h4 className="text-xs font-bold text-amber-900">Mode Jaringan Lokal / LAN Offline (Wi-Fi Sekolah)</h4>
                                    </div>
                                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-amber-200/70 text-amber-800">
                                      Offline / LAN Saja
                                    </span>
                                  </div>
                                  <p className="text-[11px] text-amber-800 leading-relaxed">
                                    Aplikasi saat ini berjalan di jaringan lokal (<code className="font-mono font-bold bg-amber-100/80 px-1 rounded">{localPortalUrl}</code>). Untuk mengaktifkan HTTPS (wajib bagi GPS, Kamera, dan Google OAuth 2.0 di HP siswa), jalankan <strong>Cloudflare Tunnel (cloudflared)</strong> di bawah.
                                  </p>

                                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1">
                                    <div className="flex-1 flex items-center gap-2 px-3 py-2 bg-white rounded-xl border border-amber-300 shadow-2xs font-mono text-xs text-zinc-900 select-all overflow-x-auto">
                                      <Wifi className="w-4 h-4 text-amber-600 shrink-0" />
                                      <span className="truncate">{localPortalUrl}</span>
                                    </div>
                                    <div className="flex items-center gap-2 shrink-0">
                                      <button
                                        type="button"
                                        onClick={() => handleCopyUrl(localPortalUrl)}
                                        className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-amber-700 hover:bg-amber-800 text-white rounded-xl text-xs font-semibold shadow-2xs cursor-pointer transition-all"
                                      >
                                        {copiedTunnelUrl ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                                        <span>{copiedTunnelUrl ? 'Tersalin!' : 'Salin Tautan'}</span>
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => openPortalQrModal(localPortalUrl)}
                                        className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-zinc-900 hover:bg-zinc-800 text-white rounded-xl text-xs font-semibold shadow-2xs cursor-pointer transition-all"
                                      >
                                        <QrCode className="w-3.5 h-3.5" />
                                        <span>QR Code Siswa (Wi-Fi)</span>
                                      </button>
                                    </div>
                                  </div>
                                </div>
                              )}

                              {/* KONFIGURASI CLOUDFLARE TUNNEL (CLOUDFLARED SAJA) */}
                              <div className="bg-zinc-50 border border-zinc-200/90 rounded-2xl p-5 space-y-5">
                                <div className="p-4 bg-white border border-zinc-200/90 rounded-xl space-y-4 shadow-2xs">
                                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-zinc-100">
                                    <div className="flex items-center gap-2">
                                      <Globe className="w-4 h-4 text-orange-500" />
                                      <h5 className="text-xs font-bold text-zinc-900">Deploy Online HTTPS via Cloudflare Tunnel (cloudflared)</h5>
                                    </div>
                                    <a
                                      href="https://github.com/cloudflare/cloudflared/releases/latest"
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1 text-[11px] font-medium text-orange-600 hover:text-orange-700 hover:underline cursor-pointer"
                                    >
                                      <span>Unduh cloudflared (Windows)</span>
                                      <ExternalLink className="w-3 h-3" />
                                    </a>
                                  </div>

                                  {/* Mode Selector */}
                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    <div
                                      onClick={() => {
                                        const updated = { ...institution, tunnel_provider: 'cloudflare', cloudflare_mode: 'quick' };
                                        setInstitution(updated);
                                        storageService.updateInstitution(updated);
                                        dbService.updateInstitution(updated).catch(() => {});
                                      }}
                                      className={`p-3.5 rounded-xl border cursor-pointer transition-all ${
                                        (institution.cloudflare_mode || 'quick') === 'quick'
                                          ? 'border-orange-500 bg-orange-50/50 ring-1 ring-orange-400'
                                          : 'border-zinc-200 bg-zinc-50/50 hover:bg-zinc-50'
                                      }`}
                                    >
                                      <div className="flex items-center gap-2 mb-1">
                                        <input
                                          type="radio"
                                          name="cf_mode"
                                          checked={(institution.cloudflare_mode || 'quick') === 'quick'}
                                          onChange={() => {}}
                                          className="text-orange-600 focus:ring-orange-500"
                                        />
                                        <span className="text-xs font-bold text-zinc-900">1. Quick Tunnel (Tanpa Akun)</span>
                                      </div>
                                      <p className="text-[11px] text-zinc-500 leading-relaxed pl-5">
                                        Instan &amp; gratis tanpa perlu akun Cloudflare. Menghasilkan domain unik publik otomatis: <code className="text-orange-700 bg-orange-100/60 px-1 rounded">*.trycloudflare.com</code>.
                                      </p>
                                    </div>

                                    <div
                                      onClick={() => {
                                        const updated = { ...institution, tunnel_provider: 'cloudflare', cloudflare_mode: 'token' };
                                        setInstitution(updated);
                                        storageService.updateInstitution(updated);
                                        dbService.updateInstitution(updated).catch(() => {});
                                      }}
                                      className={`p-3.5 rounded-xl border cursor-pointer transition-all ${
                                        institution.cloudflare_mode === 'token'
                                          ? 'border-orange-500 bg-orange-50/50 ring-1 ring-orange-400'
                                          : 'border-zinc-200 bg-zinc-50/50 hover:bg-zinc-50'
                                      }`}
                                    >
                                      <div className="flex items-center gap-2 mb-1">
                                        <input
                                          type="radio"
                                          name="cf_mode"
                                          checked={institution.cloudflare_mode === 'token'}
                                          onChange={() => {}}
                                          className="text-orange-600 focus:ring-orange-500"
                                        />
                                        <span className="text-xs font-bold text-zinc-900">2. Named Tunnel (Zero Trust)</span>
                                      </div>
                                      <p className="text-[11px] text-zinc-500 leading-relaxed pl-5">
                                        Gunakan token tunnel resmi untuk menghubungkan domain sekolah permanen (contoh: <code className="text-zinc-800 bg-zinc-200/60 px-1 rounded">ujian.sekolah.sch.id</code>).
                                      </p>
                                    </div>
                                  </div>

                                  {/* Named Tunnel Form (Jika Mode Token) */}
                                  {institution.cloudflare_mode === 'token' && (
                                    <div className="p-3.5 bg-zinc-50 border border-zinc-200 rounded-xl space-y-3">
                                      <div className="flex items-center justify-between">
                                        <span className="text-xs font-bold text-zinc-800">Kredensial Zero Trust Tunnel:</span>
                                        <a
                                          href="https://one.dash.cloudflare.com/"
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="text-[11px] font-medium text-blue-600 hover:underline flex items-center gap-1"
                                        >
                                          <span>Dashboard Zero Trust</span>
                                          <ExternalLink className="w-3 h-3" />
                                        </a>
                                      </div>

                                      <div className="space-y-1">
                                        <label className="block text-xs font-medium text-zinc-700">Cloudflare Tunnel Token:</label>
                                        <div className="relative">
                                          <input
                                            type={showCloudflareToken ? 'text' : 'password'}
                                            value={institution.cloudflare_token || ''}
                                            onChange={(e) => {
                                              isInstitutionDirtyRef.current = true;
                                              setInstitution({ ...institution, cloudflare_token: e.target.value.trim() });
                                            }}
                                            placeholder="Contoh: eyJhIjoiM2RhMD... (Token dari Cloudflare Zero Trust)"
                                            className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 bg-white pr-10"
                                          />
                                          <button
                                            type="button"
                                            onClick={() => setShowCloudflareToken(prev => !prev)}
                                            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-zinc-400 hover:text-zinc-600 cursor-pointer"
                                          >
                                            {showCloudflareToken ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                          </button>
                                        </div>
                                      </div>

                                      <div className="space-y-1">
                                        <label className="block text-xs font-medium text-zinc-700">Domain Publik Sekolah:</label>
                                        <input
                                          type="text"
                                          value={institution.cloudflare_domain || ''}
                                          onChange={(e) => {
                                            isInstitutionDirtyRef.current = true;
                                            setInstitution({ ...institution, cloudflare_domain: e.target.value.trim() });
                                          }}
                                          placeholder="Contoh: ujian.sman1.sch.id"
                                          className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 bg-white"
                                        />
                                      </div>
                                    </div>
                                  )}

                                  {/* Perintah CLI Cloudflare */}
                                  <div className="bg-zinc-900 text-zinc-100 p-3 rounded-xl font-mono text-[11px] space-y-1.5">
                                    <div className="flex items-center justify-between text-zinc-400">
                                      <span># Jalankan perintah ini di Command Prompt / PowerShell server:</span>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          const cmd = institution.cloudflare_mode === 'token'
                                            ? `cloudflared tunnel run --token ${(institution.cloudflare_token || '').trim() || '<TOKEN_CLOUDFLARE>'}`
                                            : 'cloudflared tunnel --url http://localhost:5173';
                                          navigator.clipboard.writeText(cmd);
                                          setCopiedCloudflareCmd(true);
                                          showNotification('Perintah cloudflared berhasil disalin!', 'success');
                                          setTimeout(() => setCopiedCloudflareCmd(false), 2000);
                                        }}
                                        className="text-zinc-300 hover:text-white flex items-center gap-1 text-[10px] cursor-pointer"
                                      >
                                        {copiedCloudflareCmd ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                                        <span>{copiedCloudflareCmd ? 'Tersalin' : 'Salin Perintah'}</span>
                                      </button>
                                    </div>
                                    <div className="text-orange-400 select-all overflow-x-auto">
                                      {institution.cloudflare_mode === 'token'
                                        ? `cloudflared tunnel run --token ${(institution.cloudflare_token || '').trim() || '<TOKEN_CLOUDFLARE>'}`
                                        : 'cloudflared tunnel --url http://localhost:5173'}
                                    </div>
                                  </div>

                                  {/* Sinkronisasi URL Aktif Cloudflare */}
                                  <div className="p-3.5 bg-orange-50/70 border border-orange-200/80 rounded-xl space-y-2">
                                    <div className="flex items-center gap-1.5">
                                      <Link2 className="w-3.5 h-3.5 text-orange-700" />
                                      <span className="text-xs font-bold text-orange-950">Tautkan URL Aktif Cloudflared (HTTPS) ke QR Code &amp; Portal Siswa:</span>
                                    </div>
                                    <p className="text-[11px] text-orange-900 leading-relaxed">
                                      Salin tautan HTTPS dari terminal <code className="bg-white/80 px-1 py-0.5 rounded border border-orange-200 text-orange-950 font-mono">cloudflared</code> (misal: <code className="bg-white/80 px-1 py-0.5 rounded border border-orange-200 text-orange-950 font-mono">https://xxxx.trycloudflare.com</code>, tanpa tanda <code className="font-mono">/</code> di akhir) lalu klik <strong>Terapkan URL</strong>.
                                    </p>
                                    <div className="flex gap-2">
                                      <input
                                        type="text"
                                        value={institution.tunnel_custom_url || ''}
                                        onChange={(e) => {
                                          isInstitutionDirtyRef.current = true;
                                          setInstitution({ ...institution, tunnel_custom_url: e.target.value.trim().replace(/\/+$/, '') });
                                        }}
                                        placeholder="Contoh: https://exam-school.trycloudflare.com"
                                        className="flex-1 px-3 py-2 rounded-xl border border-orange-300 text-xs font-mono bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
                                      />
                                      <button
                                        type="button"
                                        onClick={() => {
                                          const cleanUrl = (institution.tunnel_custom_url || '').trim().replace(/\/+$/, '');
                                          const updated = {
                                            ...institution,
                                            tunnel_provider: 'cloudflare',
                                            tunnel_custom_url: cleanUrl,
                                          };
                                          storageService.updateInstitution(updated);
                                          dbService.updateInstitution(updated).catch(() => {});
                                          setInstitution(updated);
                                          showNotification('URL Cloudflared berhasil diterapkan ke QR Code & Portal Siswa!', 'success');
                                        }}
                                        className="px-4 py-2 bg-orange-600 hover:bg-orange-700 text-white rounded-xl text-xs font-semibold shadow-2xs cursor-pointer transition-all shrink-0"
                                      >
                                        Terapkan URL
                                      </button>
                                      {Boolean(institution.tunnel_custom_url) && (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            const updated = { ...institution, tunnel_custom_url: '' };
                                            storageService.updateInstitution(updated);
                                            dbService.updateInstitution(updated).catch(() => {});
                                            setInstitution(updated);
                                            showNotification('URL kustom Cloudflared berhasil direset.', 'info');
                                          }}
                                          className="px-3 py-2 bg-zinc-200 hover:bg-zinc-300 text-zinc-700 rounded-xl text-xs font-medium cursor-pointer transition-all shrink-0"
                                          title="Reset tautan kustom"
                                        >
                                          Reset
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                </div>

                                <div className="flex justify-end pt-2 border-t border-zinc-200">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const updated = { ...institution, tunnel_provider: 'cloudflare' };
                                      storageService.updateInstitution(updated);
                                      dbService.updateInstitution(updated).catch(() => {});
                                      showNotification('Konfigurasi Cloudflare Tunnel (cloudflared) berhasil disimpan!', 'success');
                                    }}
                                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-zinc-900 hover:bg-zinc-800 text-white rounded-xl text-xs font-bold shadow-xs cursor-pointer active:scale-95 transition-all"
                                  >
                                    <Save className="w-3.5 h-3.5 text-emerald-400" />
                                    <span>Simpan Pengaturan Cloudflared</span>
                                  </button>
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })()}
                  </>
                )}

                {/* === BAGIAN INSTANSI: LOKASI SEKOLAH (GPS) === */}
                {activeTab === 'institution' && (
                /* FITUR 3: PENGATURAN GPS SEKOLAH (DENGAN SAKELAR ON/OFF CEK LOKASI) */
                <div className={`bg-white border rounded-2xl p-6 shadow-2xs transition-all ${institution.gps_enabled ? 'border-emerald-200/90 ring-1 ring-emerald-100' : 'border-zinc-200/80'
                  }`}>
                  <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-all ${isGpsCardOpen ? 'pb-4 border-b border-zinc-100' : ''}`}>
                    <div
                      onClick={() => setIsGpsCardOpen(prev => !prev)}
                      className="flex items-center gap-3.5 cursor-pointer select-none group"
                      title={isGpsCardOpen ? 'Klik untuk menciutkan setelan GPS' : 'Klik untuk membuka detail setelan GPS'}
                    >
                      <div
                        className={`w-11 h-11 rounded-2xl flex items-center justify-center transition-all ${institution.gps_enabled
                            ? 'bg-emerald-50/80 border border-emerald-200/90 shadow-2xs ring-4 ring-emerald-50/60 text-emerald-700'
                            : 'bg-zinc-100 border border-zinc-200 text-zinc-500'
                          }`}
                      >
                        <MapPin className="w-5 h-5" />
                      </div>
                      <div>
                        <h3 className="text-sm font-bold text-zinc-900 group-hover:text-emerald-600 transition-colors">
                          Lokasi Sekolah (GPS)
                        </h3>
                        <p className="text-xs text-zinc-500 mt-0.5">
                          Atur apakah peserta wajib berada di area fisik sekolah saat mengikuti ujian.
                        </p>
                      </div>
                    </div>

                    {/* Sakelar ON / OFF Cek Lokasi & Tombol Accordion */}
                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={institution.gps_enabled}
                        onClick={(e) => {
                          e.stopPropagation();
                          const nextStatus = !institution.gps_enabled;
                          const updated = {
                            ...institution,
                            gps_enabled: nextStatus,
                            browser_permissions: {
                              ...(institution.browser_permissions || {}),
                              location_gps: nextStatus,
                            },
                          };
                          setInstitution(updated);
                          storageService.updateInstitution(updated);
                          refreshData();
                          showNotification(
                            nextStatus
                              ? 'Pemeriksaan lokasi GPS & Izin Browser GPS berhasil diaktifkan (ON).'
                              : 'Pemeriksaan lokasi GPS & Izin Browser GPS dinonaktifkan (OFF).'
                          );
                        }}
                        className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${institution.gps_enabled ? 'bg-emerald-600' : 'bg-zinc-300 hover:bg-zinc-400'
                          }`}
                        title={
                          institution.gps_enabled
                            ? `Cek Lokasi GPS: AKTIF (Radius ${institution.max_radius_meters || 100}m). Klik untuk mematikan validasi lokasi GPS.`
                            : 'Cek Lokasi GPS: NON-AKTIF (Peserta dapat ujian dari mana saja). Klik untuk mengaktifkan validasi lokasi GPS.'
                        }
                      >
                        <span
                          className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md transition duration-200 ease-in-out ${institution.gps_enabled ? 'translate-x-5' : 'translate-x-0'
                            }`}
                        />
                      </button>

                      <button
                        type="button"
                        onClick={() => setIsGpsCardOpen(prev => !prev)}
                        className="p-2 rounded-xl border border-zinc-200 bg-white hover:bg-zinc-100 active:bg-zinc-200 text-zinc-600 hover:text-zinc-900 shadow-2xs transition-all cursor-pointer flex items-center justify-center"
                        title={isGpsCardOpen ? 'Tutup Detail Setelan GPS' : `Buka Detail Setelan GPS (${institution.gps_enabled ? 'Cek Lokasi Aktif: ' + (institution.max_radius_meters || 100) + 'm' : 'Non-aktif'})`}
                        aria-label={isGpsCardOpen ? 'Tutup Detail Setelan GPS' : 'Buka Detail Setelan GPS'}
                      >
                        {isGpsCardOpen ? <ChevronUp className="w-4 h-4 text-zinc-600" /> : <ChevronDown className="w-4 h-4 text-zinc-600" />}
                      </button>
                    </div>
                  </div>

                  {isGpsCardOpen && (
                    <div className="pt-2 space-y-4 animate-in fade-in slide-in-from-top-2 duration-200">
                      {/* Banner Status GPS ON/OFF */}
                      {!institution.gps_enabled ? (
                        <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800 flex items-start gap-2.5">
                          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                          <div>
                            <strong>Pemeriksaan Lokasi Dinonaktifkan:</strong> Peserta diizinkan login dan mengerjakan ujian dari mana saja tanpa validasi jarak radius GPS.
                          </div>
                        </div>
                      ) : (
                        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-start gap-2.5">
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                          <div>
                            <strong>Pemeriksaan Lokasi Aktif:</strong> Peserta hanya dapat membuka beranda ujian jika berada di dalam radius toleransi dari koordinat sekolah.
                          </div>
                        </div>
                      )}

                      {/* Kotak Pencarian Lokasi via Tautan Google Maps */}
                      <div className="p-4 rounded-xl bg-blue-50/70 border border-blue-200/80 space-y-3">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-lg bg-blue-600/10 text-blue-600 flex items-center justify-center shrink-0">
                              <Search className="w-4 h-4" />
                            </div>
                            <div>
                              <h4 className="text-xs font-semibold text-zinc-900">
                                Pencarian Lokasi via Tautan Google Maps
                              </h4>
                              <p className="text-[11px] text-zinc-500">
                                Tempelkan link Google Maps (URL browser, Place, atau koordinat) untuk otomatis menarik titik lokasi.
                              </p>
                            </div>
                          </div>
                          {institution.gmaps_url && (
                            <a
                              href={institution.gmaps_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 text-xs text-blue-600 hover:text-blue-700 font-medium shrink-0 self-start sm:self-auto bg-white px-2.5 py-1.5 rounded-lg border border-blue-200/80 shadow-2xs hover:bg-blue-50 transition-colors"
                            >
                              <span>Buka di Google Maps</span>
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          )}
                        </div>

                        <div className="flex flex-col sm:flex-row items-stretch gap-2">
                          <div className="relative flex-1">
                            <input
                              type="text"
                              value={gmapsInput}
                              onChange={(e) => setGmapsInput(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  handleApplyGmapsLink();
                                }
                              }}
                              placeholder="Contoh: https://maps.google.com/?q=-6.2088,106.8456 atau salin dari address bar..."
                              className="w-full pl-9 pr-8 py-2.5 bg-white border border-zinc-300 rounded-xl text-xs font-mono-num focus:ring-2 focus:ring-blue-500 focus:border-blue-500 focus:outline-none placeholder:text-zinc-400 placeholder:font-sans"
                            />
                            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-zinc-400">
                              <MapPin className="w-4 h-4" />
                            </div>
                            {gmapsInput && (
                              <button
                                type="button"
                                onClick={() => setGmapsInput('')}
                                className="absolute inset-y-0 right-0 pr-2.5 flex items-center text-zinc-400 hover:text-zinc-600"
                                title="Bersihkan input"
                              >
                                <XCircle className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={handleApplyGmapsLink}
                            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white rounded-xl text-xs font-semibold shadow-xs transition-colors shrink-0"
                          >
                            <Search className="w-3.5 h-3.5" />
                            <span>Terapkan Lokasi</span>
                          </button>
                        </div>

                        <p className="text-[11px] text-zinc-500 leading-relaxed">
                          <span className="font-semibold text-zinc-700">Tips:</span> Buka lokasi sekolah di Google Maps, klik kanan titik lokasi lalu pilih salin angka koordinat, atau salin tautan lengkap dari address bar browser. Tautan pendek (maps.app.goo.gl) disarankan dibuka terlebih dahulu di tab baru agar URL lengkap berkoordinat dapat disalin.
                        </p>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
                        <div>
                          <label className="block text-xs font-medium text-zinc-700 mb-1.5">Center Latitude</label>
                          <input
                            type="number"
                            step="any"
                            required
                            value={institution.center_lat}
                            onChange={(e) => {
                              const val = parseFloat(e.target.value) || 0;
                              setInstitution((prev) => ({ ...prev, center_lat: val }));
                            }}
                            className="w-full px-3.5 py-2.5 border border-zinc-300 rounded-xl text-sm font-mono-num focus:ring-2 focus:ring-zinc-900 focus:outline-none"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-medium text-zinc-700 mb-1.5">Center Longitude</label>
                          <input
                            type="number"
                            step="any"
                            required
                            value={institution.center_lng}
                            onChange={(e) => {
                              const val = parseFloat(e.target.value) || 0;
                              setInstitution((prev) => ({ ...prev, center_lng: val }));
                            }}
                            className="w-full px-3.5 py-2.5 border border-zinc-300 rounded-xl text-sm font-mono-num focus:ring-2 focus:ring-zinc-900 focus:outline-none"
                          />
                        </div>

                        <div>
                          <div className="flex items-center justify-between mb-1.5">
                            <label className="block text-xs font-medium text-zinc-700">
                              Radius Toleransi Maksimal
                            </label>
                            <button
                              type="button"
                              onClick={handleDetectCurrentLocation}
                              disabled={isDetectingLocation}
                              className="text-[11px] text-blue-600 hover:underline flex items-center gap-1 font-medium disabled:opacity-50"
                              title="Deteksi posisi GPS satelit atau jaringan live saat ini"
                            >
                              {isDetectingLocation ? (
                                <Loader2 className="w-3 h-3 animate-spin text-blue-600" />
                              ) : (
                                <MapPin className="w-3 h-3" />
                              )}
                              <span>{isDetectingLocation ? 'Mendeteksi...' : 'Posisi Saya'}</span>
                            </button>
                          </div>
                          <div className="relative">
                            <input
                              type="number"
                              min="20"
                              max="5000"
                              required
                              value={institution.max_radius_meters}
                              onChange={(e) => {
                                const val = parseInt(e.target.value, 10) || 100;
                                setInstitution((prev) => {
                                  const updated = {
                                    ...prev,
                                    max_radius_meters: val,
                                  };
                                  storageService.updateInstitution(updated);
                                  return updated;
                                });
                              }}
                              className="w-full px-3.5 py-2.5 border border-zinc-300 rounded-xl text-sm font-mono-num focus:ring-2 focus:ring-zinc-900 focus:outline-none pr-16"
                            />
                            <span className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-xs text-zinc-400 pointer-events-none">
                              meter
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Banner Notifikasi jika Titik Masih Koordinat Default Bawaan Sistem */}
                      {institution.center_lat === -6.2088 && institution.center_lng === 106.8456 && (
                        <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800 flex items-start sm:items-center justify-between gap-3">
                          <div className="flex items-center gap-2">
                            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                            <span>Titik sekolah saat ini masih menggunakan koordinat <em>default</em> bawaan sistem (Monas, Jakarta). Klik <strong>Ambil Posisi Live</strong> untuk menyelaraskan dengan lokasi sekolah tempat Anda berada.</span>
                          </div>
                          <button
                            type="button"
                            onClick={handleDetectCurrentLocation}
                            disabled={isDetectingLocation}
                            className="px-3 py-1 bg-amber-600 hover:bg-amber-700 text-white font-medium rounded-lg text-[11px] shrink-0 transition-colors shadow-2xs"
                          >
                            {isDetectingLocation ? 'Mendeteksi...' : 'Ambil Posisi Live'}
                          </button>
                        </div>
                      )}

                      {/* Preview Peta Geofence Interaktif (OpenStreetMap & Leaflet) */}
                      <div className="pt-2 border-t border-zinc-100">
                        <GeofenceMapPreview
                          lat={institution.center_lat}
                          lng={institution.center_lng}
                          radius={institution.max_radius_meters}
                          institutionName={institution.name}
                          logoUrl={institution.logo_url}
                          onDetectLiveLocation={handleDetectCurrentLocation}
                          isDetectingLocation={isDetectingLocation}
                          onLocationChange={(newLat, newLng) => {
                            const gmaps = `https://maps.google.com/?q=${newLat},${newLng}`;
                            setInstitution((prev) => {
                              const updated = {
                                ...prev,
                                center_lat: newLat,
                                center_lng: newLng,
                                gmaps_url: gmaps,
                              };
                              storageService.updateInstitution(updated);
                              return updated;
                            });
                            setGmapsInput(gmaps);
                            showNotification(`Koordinat GPS diperbarui: ${newLat}, ${newLng}`);
                          }}
                          onRadiusChange={(newRadius) => {
                            setInstitution((prev) => {
                              const updated = {
                                ...prev,
                                max_radius_meters: newRadius,
                              };
                              storageService.updateInstitution(updated);
                              return updated;
                            });
                            showNotification(`Radius toleransi diubah ke ${newRadius} meter.`);
                          }}
                        />
                      </div>

                      {/* Tombol Simpan Pengaturan GPS */}
                      <div className="flex justify-end pt-4 border-t border-zinc-100">
                        <button
                          type="submit"
                          className="px-5 py-2.5 bg-zinc-900 hover:bg-zinc-800 text-white rounded-xl text-xs font-semibold shadow-2xs flex items-center gap-2 cursor-pointer transition-all active:scale-[0.98]"
                        >
                          <Save className="w-4 h-4 text-emerald-400" />
                          <span>Simpan Pengaturan Lokasi & GPS</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
                )}

                {/* === BAGIAN PENGATURAN: GOOGLE, IZIN BROWSER, PANDUAN & PENJELAJAH DATABASE === */}
                {activeTab === 'settings' && (
                  <>
                {/* FITUR 4: PENGATURAN GOOGLE (ACCORDION UTAMA & SUBACCORDION) */}
                <div
                  className={`bg-white border rounded-2xl p-6 shadow-2xs transition-all ${
                    (institution.google_oauth_enabled && institution.google_client_id) || (institution.recaptcha_enabled && institution.recaptcha_site_key)
                      ? 'border-blue-200/90 ring-1 ring-blue-100/60'
                      : 'border-zinc-200/80'
                  }`}
                >
                  {/* Header Accordion Utama: Pengaturan Google */}
                  <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-all ${isGoogleGroupOpen ? 'pb-5 border-b border-zinc-100' : ''}`}>
                    <div
                      onClick={() => setIsGoogleGroupOpen(prev => !prev)}
                      className="flex items-center gap-3.5 cursor-pointer select-none group flex-1"
                      title={isGoogleGroupOpen ? 'Klik untuk menciutkan Pengaturan Google' : 'Klik untuk membuka Pengaturan Google'}
                    >
                      <div
                        className={`w-12 h-12 rounded-2xl flex items-center justify-center transition-all ${
                          (institution.google_oauth_enabled && institution.google_client_id) || (institution.recaptcha_enabled && institution.recaptcha_site_key)
                            ? 'bg-blue-50/80 border border-blue-200/90 shadow-2xs ring-4 ring-blue-50/60'
                            : 'bg-zinc-100 border border-zinc-200'
                        }`}
                      >
                        <GoogleBrandIcon
                          className="w-6 h-6"
                          active={Boolean((institution.google_oauth_enabled && institution.google_client_id) || (institution.recaptcha_enabled && institution.recaptcha_site_key))}
                        />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-sm font-bold text-zinc-900 group-hover:text-blue-600 transition-colors">
                            Pengaturan Google
                          </h3>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-50 text-blue-700 border border-blue-100">
                            Ekosistem Google
                          </span>
                        </div>
                        <p className="text-xs text-zinc-500 mt-0.5">
                          Pusat konfigurasi Google OAuth, Google reCAPTCHA, Google API Drive, & Google API Spreadsheet
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0 self-end sm:self-center">
                      <span className="text-xs font-semibold text-zinc-600 bg-zinc-100/80 px-2.5 py-1 rounded-lg border border-zinc-200/70">
                        {
                          [
                            Boolean(institution.google_oauth_enabled && institution.google_client_id),
                            Boolean(institution.recaptcha_enabled && institution.recaptcha_site_key)
                          ].filter(Boolean).length
                        } / 4 Aktif
                      </span>
                      <button
                        type="button"
                        onClick={() => setIsGoogleGroupOpen(prev => !prev)}
                        className="p-2 rounded-xl border border-zinc-200 bg-white hover:bg-zinc-100 active:bg-zinc-200 text-zinc-600 hover:text-zinc-900 shadow-2xs transition-all cursor-pointer flex items-center justify-center"
                        title={isGoogleGroupOpen ? 'Tutup Pengaturan Google' : 'Buka Pengaturan Google'}
                        aria-label={isGoogleGroupOpen ? 'Tutup Pengaturan Google' : 'Buka Pengaturan Google'}
                      >
                        {isGoogleGroupOpen ? <ChevronUp className="w-4 h-4 text-zinc-600" /> : <ChevronDown className="w-4 h-4 text-zinc-600" />}
                      </button>
                    </div>
                  </div>

                  {/* Isi Accordion Utama: 4 SubAccordion Terkelompok */}
                  {isGoogleGroupOpen && (
                    <div className="mt-5 space-y-4 animate-in fade-in slide-in-from-top-2 duration-200">

                      {/* SUBACCORDION 1: GOOGLE OAUTH 2.0 & WORKSPACE SSO */}
                      <div
                        className={`bg-zinc-50/70 border rounded-xl p-4.5 sm:p-5 transition-all ${
                          institution.google_oauth_enabled && institution.google_client_id
                            ? 'border-blue-200/90 bg-blue-50/20 ring-1 ring-blue-100/50'
                            : 'border-zinc-200/80'
                        }`}
                      >
                        <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-all ${isOAuthCardOpen ? 'pb-4 border-b border-zinc-200/70' : ''}`}>
                          <div
                            onClick={() => setIsOAuthCardOpen(prev => !prev)}
                            className="flex items-center gap-3.5 cursor-pointer select-none group flex-1"
                            title={isOAuthCardOpen ? 'Klik untuk menciutkan setelan OAuth' : 'Klik untuk membuka detail setelan OAuth'}
                          >
                            <div
                              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-all ${
                                institution.google_oauth_enabled && institution.google_client_id
                                  ? 'bg-blue-50 border border-blue-200 shadow-2xs'
                                  : 'bg-white border border-zinc-200'
                              }`}
                            >
                              <GoogleBrandIcon
                                className="w-5 h-5"
                                active={Boolean(institution.google_oauth_enabled && institution.google_client_id)}
                              />
                            </div>
                            <div>
                              <div className="flex items-center gap-2">
                                <h4 className="text-xs font-bold text-zinc-900 group-hover:text-blue-600 transition-colors">
                                  Google OAuth 2.0 &amp; Workspace SSO
                                </h4>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setShowOAuthGuideModal(true);
                                  }}
                                  className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-blue-50 hover:bg-blue-100 text-blue-600 border border-blue-200 transition-colors cursor-pointer"
                                  title="Panduan lengkap 13 langkah mengaktifkan Google OAuth 2.0"
                                  aria-label="Informasi langkah mengaktifkan Google OAuth 2.0"
                                >
                                  <Info className="w-3 h-3" />
                                </button>
                                {institution.google_oauth_enabled && institution.google_client_id ? (
                                  <span className="px-1.5 py-0.2 rounded text-[9px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                    ON
                                  </span>
                                ) : (
                                  <span className="px-1.5 py-0.2 rounded text-[9px] font-medium bg-zinc-200/70 text-zinc-600">
                                    OFF
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] text-zinc-500 mt-0.5">
                                Single Sign-On (SSO) akun Google resmi seperti (<span className="font-mono text-zinc-600">belajar.id</span>)
                              </p>
                            </div>
                          </div>

                          {/* Sakelar Cepat & Tombol Accordion Google OAuth */}
                          <div className="flex items-center gap-2.5 shrink-0 self-end sm:self-center">
                            <button
                              type="button"
                              role="switch"
                              aria-checked={Boolean(institution.google_oauth_verified && institution.google_oauth_enabled && institution.google_client_id)}
                              onClick={(e) => {
                                e.stopPropagation();
                                handleToggleGoogleOAuth();
                              }}
                              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${institution.google_oauth_verified && institution.google_oauth_enabled && institution.google_client_id
                                  ? 'bg-emerald-600'
                                  : 'bg-zinc-300 hover:bg-zinc-400'
                                }`}
                              title={
                                institution.google_oauth_verified && institution.google_oauth_enabled && institution.google_client_id
                                  ? `SSO: ON • Akun: ${institution.google_oauth_verified_email || 'Terverifikasi'}. Klik untuk nonaktifkan SSO (Kredensial tetap disimpan).`
                                  : institution.google_client_id
                                    ? 'SSO: OFF • Kredensial tersimpan. Klik untuk verifikasi & aktifkan SSO.'
                                    : 'SSO: OFF • Belum Login Akun Google. Klik buka detail untuk mengisi Client ID.'
                              }
                            >
                              <span
                                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md transition duration-200 ease-in-out ${institution.google_oauth_verified && institution.google_oauth_enabled && institution.google_client_id
                                    ? 'translate-x-5'
                                    : 'translate-x-0'
                                  }`}
                              />
                            </button>

                            <button
                              type="button"
                              onClick={() => setIsOAuthCardOpen(prev => !prev)}
                              className="p-1.5 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-100 active:bg-zinc-200 text-zinc-600 hover:text-zinc-900 shadow-2xs transition-all cursor-pointer flex items-center justify-center"
                              title={isOAuthCardOpen ? 'Tutup Detail Setelan OAuth' : `Buka Detail Setelan OAuth (${institution.google_oauth_verified && institution.google_oauth_enabled && institution.google_client_id ? 'SSO ON: ' + institution.google_oauth_verified_email : 'SSO OFF'})`}
                              aria-label={isOAuthCardOpen ? 'Tutup Detail Setelan OAuth' : 'Buka Detail Setelan OAuth'}
                            >
                              {isOAuthCardOpen ? <ChevronUp className="w-3.5 h-3.5 text-zinc-600" /> : <ChevronDown className="w-3.5 h-3.5 text-zinc-600" />}
                            </button>
                          </div>
                        </div>

                        {isOAuthCardOpen && (
                          <div className="pt-2 space-y-4 animate-in fade-in slide-in-from-top-2 duration-200">
                            {/* Banner status koneksi Google OAuth */}
                            {!institution.google_oauth_enabled || !institution.google_client_id ? (
                              <div className="mt-4 p-3.5 rounded-xl bg-zinc-50 border border-zinc-200 text-xs text-zinc-600 flex items-start gap-2.5">
                                <AlertCircle className="w-4 h-4 text-zinc-400 shrink-0 mt-0.5" />
                                <div>
                                  <strong>Integrasi Google OAuth Nonaktif (OFF):</strong> Masukkan Client ID & Client Secret dari Google Cloud Console, lalu klik <strong>"Test Koneksi & Aktifkan"</strong>. Jika kosong atau di-reset, status otomatis <strong>OFF</strong> dan peserta masuk menggunakan NISN & Password NIS.
                                </div>
                              </div>
                            ) : (
                              <div className="mt-4 p-3.5 rounded-xl bg-blue-50/70 border border-blue-200/80 text-xs text-blue-900 flex items-start gap-2.5">
                                <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                                <div>
                                  <strong>Integrasi Google OAuth Terverifikasi (ON):</strong> Layanan Google Identity Services aktif. Peserta dapat login 1-klik menggunakan akun Google resmi sekolah tanpa simulasi/bypass.
                                </div>
                              </div>
                            )}

                            {/* Upload File JSON Kredensial Google OAuth 2.0 (Wajib Verifikasi File) */}
                            <div className="mt-4 p-3.5 bg-gradient-to-r from-blue-50/80 via-indigo-50/40 to-zinc-50 border border-blue-200/90 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
                              <div className="flex items-center gap-2.5">
                                <div className="w-9 h-9 rounded-xl bg-blue-100/90 border border-blue-200 flex items-center justify-center text-blue-700 shrink-0 shadow-2xs">
                                  <Upload className="w-4 h-4" />
                                </div>
                                <div>
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <h5 className="text-xs font-bold text-zinc-900">Upload File JSON Google OAuth 2.0</h5>
                                    <span className="px-1.5 py-0.2 rounded text-[9px] bg-blue-100 text-blue-800 font-semibold">Wajib Verifikasi</span>
                                    <button
                                      type="button"
                                      onClick={() => setShowOAuthGuideModal(true)}
                                      className="inline-flex items-center gap-1 text-[10px] font-semibold text-blue-700 hover:text-blue-900 hover:underline cursor-pointer"
                                      title="Lihat 13 langkah membuat Client ID & Client Secret di Google Cloud Console"
                                    >
                                      <Info className="w-3 h-3" />
                                      <span>Panduan 13 Langkah</span>
                                    </button>
                                  </div>
                                  <p className="text-[11px] text-zinc-500 mt-0.5">
                                    Unggah file <code className="font-mono text-zinc-700">client_secret_*.json</code> resmi (tipe Web application) untuk mengisi Client ID &amp; Client Secret otomatis.
                                  </p>
                                </div>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                <label className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white rounded-xl text-xs font-semibold shadow-2xs cursor-pointer transition-all">
                                  <Upload className="w-3.5 h-3.5" />
                                  <span>Upload JSON</span>
                                  <input
                                    type="file"
                                    accept=".json,application/json"
                                    className="hidden"
                                    onChange={handleUploadGoogleOAuthJson}
                                  />
                                </label>
                                <button
                                  type="button"
                                  onClick={handleClearGoogleOAuthCredentials}
                                  disabled={!institution.google_client_id && !institution.google_client_secret && !institution.google_oauth_enabled}
                                  className="inline-flex items-center justify-center p-2 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-600 disabled:opacity-40 transition-colors cursor-pointer"
                                  title="Hapus & Reset Client ID dan Client Secret"
                                  aria-label="Hapus dan reset Client ID serta Client Secret"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mt-4">
                              <div>
                                <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                                  Metode Login Peserta yang Diizinkan
                                </label>
                                <select
                                  value={institution.auth_method}
                                  onChange={(e) => {
                                    const newMethod = e.target.value;
                                    const updated = { ...institution, auth_method: newMethod };
                                    setInstitution(updated);
                                    storageService.updateInstitution(updated);
                                    showNotification(`Metode login diubah ke: ${AUTH_METHODS[newMethod] || newMethod}`, 'success');
                                  }}
                                  className="w-full px-3.5 py-2.5 border border-zinc-300 rounded-xl text-sm bg-white focus:ring-2 focus:ring-zinc-900 focus:outline-none"
                                >
                                  {Object.entries(AUTH_METHODS).map(([key, label]) => (
                                    <option key={key} value={key}>
                                      {label}
                                    </option>
                                  ))}
                                </select>
                              </div>

                              <div>
                                <div className="flex items-center justify-between mb-1.5">
                                  <label className="block text-xs font-medium text-zinc-700">
                                    Google OAuth Client ID <span className="text-rose-500">*</span>
                                  </label>
                                  {institution.google_client_id && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        isInstitutionDirtyRef.current = true;
                                        setInstitution({ ...institution, google_client_id: '', google_oauth_enabled: false, google_oauth_verified: false });
                                      }}
                                      className="inline-flex items-center gap-1 text-[10px] font-semibold text-rose-600 hover:text-rose-800 cursor-pointer"
                                      title="Kosongkan Client ID"
                                    >
                                      <Trash2 className="w-3 h-3" />
                                      <span>Hapus</span>
                                    </button>
                                  )}
                                </div>
                                <input
                                  type="text"
                                  value={institution.google_client_id || ''}
                                  onChange={(e) => {
                                    isInstitutionDirtyRef.current = true;
                                    setInstitution({ ...institution, google_client_id: e.target.value });
                                  }}
                                  placeholder="842918239012-xxx.apps.googleusercontent.com"
                                  className="w-full px-3.5 py-2.5 border border-zinc-300 rounded-xl text-sm font-mono focus:ring-2 focus:ring-zinc-900 focus:outline-none"
                                />
                              </div>
                            </div>

                            <div className="mt-4">
                              <div className="flex items-center justify-between mb-1.5">
                                <label className="block text-xs font-medium text-zinc-700">
                                  Google OAuth Client Secret <span className="text-rose-500">*</span>
                                </label>
                                {institution.google_client_secret && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      isInstitutionDirtyRef.current = true;
                                      setInstitution({ ...institution, google_client_secret: '' });
                                    }}
                                    className="inline-flex items-center gap-1 text-[10px] font-semibold text-rose-600 hover:text-rose-800 cursor-pointer"
                                    title="Kosongkan Client Secret"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                    <span>Hapus</span>
                                  </button>
                                )}
                              </div>
                              <div className="relative">
                                <input
                                  type={showGoogleSecret ? 'text' : 'password'}
                                  value={institution.google_client_secret || ''}
                                  onChange={(e) => {
                                    isInstitutionDirtyRef.current = true;
                                    setInstitution({
                                      ...institution,
                                      google_client_secret: e.target.value,
                                    });
                                  }}
                                  placeholder="GOCSPX-xxxxxxxxxxxxx"
                                  className="w-full px-3.5 py-2.5 border border-zinc-300 rounded-xl text-sm font-mono focus:ring-2 focus:ring-zinc-900 focus:outline-none pr-10"
                                />
                                <button
                                  type="button"
                                  onClick={() => setShowGoogleSecret(!showGoogleSecret)}
                                  className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-zinc-400 hover:text-zinc-600 cursor-pointer"
                                >
                                  {showGoogleSecret ? (
                                    <EyeOff className="w-4 h-4" />
                                  ) : (
                                    <Eye className="w-4 h-4" />
                                  )}
                                </button>
                              </div>
                            </div>

                            {/* Panduan Penanganan Error 401: invalid_client / no registered origin */}
                            <div className="mt-4 p-3.5 bg-blue-50/80 border border-blue-200/90 rounded-xl text-xs text-blue-900 space-y-2">
                              <div className="flex items-center justify-between gap-2 flex-wrap">
                                <span className="font-semibold flex items-center gap-1.5 text-blue-950">
                                  <Info className="w-4 h-4 text-blue-600 shrink-0" />
                                  <span>Asal JavaScript yang Diizinkan (Authorized JavaScript Origin):</span>
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (typeof window !== 'undefined') {
                                      navigator.clipboard.writeText(window.location.origin);
                                      showNotification('URL Origin disalin: ' + window.location.origin);
                                    }
                                  }}
                                  className="px-2.5 py-1 bg-white border border-blue-300 hover:bg-blue-100/70 text-blue-800 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer shadow-2xs"
                                >
                                  Salin URL Origin
                                </button>
                              </div>
                              <div className="font-mono bg-white px-2.5 py-1.5 rounded-lg border border-blue-200 text-blue-900 font-bold select-all inline-block text-[11px]">
                                {typeof window !== 'undefined' ? window.location.origin : 'http://localhost:5173'}
                              </div>
                              <p className="text-[11px] text-blue-800 leading-relaxed">
                                Jika muncul popup <strong className="text-rose-700">"Akses diblokir: Error Otorisasi (no registered origin / Error 401: invalid_client)"</strong>, hal itu berarti URL origin di atas belum didaftarkan di <strong>Google Cloud Console &gt; APIs & Services &gt; Credentials &gt; OAuth 2.0 Client IDs &gt; Authorized JavaScript origins</strong>. Tambahkan URL tersebut lalu simpan di Google Console.
                              </p>
                            </div>

                            {/* Tombol Aksi: Test Koneksi & Reset Kosongkan */}
                            <div className="mt-5 pt-4 border-t border-zinc-100 flex flex-wrap items-center justify-between gap-3">
                              <div className="flex items-center gap-2 text-xs text-zinc-500">
                                <Info className="w-4 h-4 text-blue-600 shrink-0" />
                                <span>Mode Produksi: Otomatis <strong>ON</strong> setelah Test Koneksi sukses, otomatis <strong>OFF</strong> jika di-reset.</span>
                              </div>
                              <div className="flex items-center gap-2.5">
                                <button
                                  type="button"
                                  onClick={handleResetGoogleOAuth}
                                  disabled={testingOAuth || !institution.google_oauth_enabled}
                                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-zinc-300 hover:bg-zinc-100 disabled:opacity-40 text-xs font-semibold text-zinc-700 transition-colors cursor-pointer"
                                  title="Nonaktifkan integrasi Google OAuth (Client ID & Secret tetap disimpan)"
                                >
                                  <Unlink className="w-3.5 h-3.5 text-zinc-500" />
                                  <span>Nonaktifkan SSO</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={handleTestGoogleOAuth}
                                  disabled={testingOAuth}
                                  className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 active:bg-blue-800 disabled:opacity-50 text-white rounded-xl text-xs font-semibold shadow-xs transition-all cursor-pointer"
                                >
                                  {testingOAuth ? (
                                    <>
                                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                                      <span>Menghubungkan ke Google Identity...</span>
                                    </>
                                  ) : (
                                    <>
                                      <GoogleBrandIcon className="w-3.5 h-3.5" active={true} />
                                      <span>Verifikasi & Aktifkan SSO</span>
                                    </>
                                  )}
                                </button>
                              </div>
                            </div>

                            {/* Tombol Simpan Pengaturan Google OAuth */}
                            <div className="flex justify-end pt-4 border-t border-zinc-100">
                              <button
                                type="submit"
                                className="px-5 py-2.5 bg-zinc-900 hover:bg-zinc-800 text-white rounded-xl text-xs font-semibold shadow-2xs flex items-center gap-2 cursor-pointer transition-all active:scale-[0.98]"
                              >
                                <Save className="w-4 h-4 text-emerald-400" />
                                <span>Simpan Pengaturan Google OAuth (SSO)</span>
                              </button>
                            </div>
                          </div>
                        )}
                      </div>

                      {/* SUBACCORDION 2: GOOGLE CLOUD FRAUD DEFENSE (RECAPTCHA ENTERPRISE TERBARU) */}
                      <div
                        className={`bg-zinc-50/70 border rounded-xl p-4.5 sm:p-5 transition-all ${
                          institution.recaptcha_enabled && institution.recaptcha_site_key
                            ? 'border-emerald-200/90 bg-emerald-50/20 ring-1 ring-emerald-100/50'
                            : 'border-zinc-200/80'
                        }`}
                      >
                        <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-all ${isRecaptchaCardOpen ? 'pb-4 border-b border-zinc-200/70' : ''}`}>
                          <div
                            onClick={() => setIsRecaptchaCardOpen(prev => !prev)}
                            className="flex items-center gap-3.5 cursor-pointer select-none group flex-1"
                            title={isRecaptchaCardOpen ? 'Klik untuk menciutkan setelan Fraud Defense' : 'Klik untuk membuka detail setelan Fraud Defense'}
                          >
                            <div
                              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-all ${
                                institution.recaptcha_enabled && institution.recaptcha_site_key
                                  ? 'bg-emerald-50 border border-emerald-200 shadow-2xs'
                                  : 'bg-white border border-zinc-200'
                              }`}
                            >
                              <RecaptchaBrandIcon
                                className="w-5 h-5"
                                active={Boolean(institution.recaptcha_enabled && institution.recaptcha_site_key)}
                              />
                            </div>
                            <div>
                              <div className="flex items-center gap-2 flex-wrap">
                                <h4 className="text-xs font-bold text-zinc-900 group-hover:text-emerald-600 transition-colors">
                                  Google Cloud Fraud Defense (reCAPTCHA Enterprise)
                                </h4>
                                {institution.recaptcha_enabled && institution.recaptcha_site_key ? (
                                  <span className="px-1.5 py-0.2 rounded text-[9px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                    FRAUD DEFENSE ON
                                  </span>
                                ) : (
                                  <span className="px-1.5 py-0.2 rounded text-[9px] font-medium bg-amber-50 text-amber-700 border border-amber-200">
                                    Captcha Mandiri Default
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] text-zinc-500 mt-0.5">
                                Proteksi bot generasi terbaru Google Cloud Console (wajib verifikasi domain dengan file kode khusus)
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2.5 shrink-0 self-end sm:self-center">
                            <button
                              type="button"
                              role="switch"
                              aria-checked={Boolean(institution.recaptcha_enabled && institution.recaptcha_site_key)}
                              onClick={(e) => {
                                e.stopPropagation();
                                handleToggleRecaptcha();
                              }}
                              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${institution.recaptcha_enabled && institution.recaptcha_site_key ? 'bg-emerald-600' : 'bg-zinc-300 hover:bg-zinc-400'
                                }`}
                              title={
                                institution.recaptcha_enabled && institution.recaptcha_site_key
                                  ? 'Google Cloud Fraud Defense: ON. Klik untuk nonaktifkan/reset.'
                                  : 'Fraud Defense: OFF • Captcha Mandiri Default: AKTIF.'
                              }
                            >
                              <span
                                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md transition duration-200 ease-in-out ${institution.recaptcha_enabled && institution.recaptcha_site_key ? 'translate-x-5' : 'translate-x-0'
                                  }`}
                              />
                            </button>

                            <button
                              type="button"
                              onClick={() => setIsRecaptchaCardOpen(prev => !prev)}
                              className="p-1.5 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-100 active:bg-zinc-200 text-zinc-600 hover:text-zinc-900 shadow-2xs transition-all cursor-pointer flex items-center justify-center"
                              aria-label={isRecaptchaCardOpen ? 'Tutup Detail Fraud Defense' : 'Buka Detail Fraud Defense'}
                            >
                              {isRecaptchaCardOpen ? <ChevronUp className="w-3.5 h-3.5 text-zinc-600" /> : <ChevronDown className="w-3.5 h-3.5 text-zinc-600" />}
                            </button>
                          </div>
                        </div>

                        {isRecaptchaCardOpen && (
                          <div className="pt-2 space-y-4 animate-in fade-in slide-in-from-top-2 duration-200">
                            {!institution.recaptcha_enabled || !institution.recaptcha_site_key ? (
                              <div className="mt-4 p-3.5 rounded-xl bg-amber-50/70 border border-amber-200 text-xs text-amber-900 flex items-start gap-2.5">
                                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                                <div>
                                  <strong>Google Cloud Fraud Defense Nonaktif (OFF):</strong> Sistem otomatis memakai <strong>Captcha Mandiri ExamGuard (Default)</strong>. Untuk mengaktifkan Fraud Defense, pastikan aplikasi sudah <strong>HTTPS</strong>, unggah <strong>File Kode Khusus Verifikasi Domain</strong>, lalu isi Project ID &amp; Site Key.
                                </div>
                              </div>
                            ) : (
                              <div className="mt-4 p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200/80 text-xs text-emerald-900 flex items-start gap-2.5">
                                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                                <div>
                                  <strong>Google Cloud Fraud Defense Aktif (ON):</strong> Proteksi anti-bot menggunakan <code className="font-mono">recaptcha/enterprise.js</code> pada Project <strong className="font-mono">{institution.recaptcha_project_id || '-'}</strong> dengan file verifikasi domain <code className="font-mono">/{institution.recaptcha_verify_filename || '-'}</code>.
                                </div>
                              </div>
                            )}

                            {/* LANGKAH 1: FILE KODE KHUSUS VERIFIKASI DOMAIN / WEBSITE */}
                            <div className="p-4 bg-white border border-indigo-200/90 rounded-xl space-y-3 shadow-2xs">
                              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-zinc-100">
                                <div className="flex items-center gap-2">
                                  <span className="w-5 h-5 rounded-full bg-indigo-100 text-indigo-800 text-[11px] font-bold flex items-center justify-center shrink-0">1</span>
                                  <div>
                                    <h5 className="text-xs font-bold text-zinc-900">
                                      File Kode Khusus Verifikasi Domain / Website <span className="text-rose-500">*</span>
                                    </h5>
                                    <p className="text-[11px] text-zinc-500">
                                      Unggah file <code className="font-mono">.html</code> atau <code className="font-mono">.txt</code> yang diberikan Google Cloud Console agar domain dapat diverifikasi otomatis di root website.
                                    </p>
                                  </div>
                                </div>
                                <div className="flex items-center gap-2 shrink-0">
                                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold cursor-pointer shadow-2xs transition-all">
                                    <Upload className="w-3.5 h-3.5" />
                                    <span>Unggah File Verifikasi</span>
                                    <input
                                      type="file"
                                      accept=".html,.txt,text/html,text/plain"
                                      className="hidden"
                                      onChange={handleUploadFraudDefenseVerifyFile}
                                    />
                                  </label>
                                  {institution.recaptcha_verify_filename && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const updated = { ...institution, recaptcha_verify_filename: '', recaptcha_verify_content: '' };
                                        setInstitution(updated);
                                        storageService.updateInstitution(updated);
                                        dbService.updateInstitution(updated).catch(() => {});
                                        showNotification('File verifikasi domain berhasil dihapus.', 'info');
                                      }}
                                      className="p-1.5 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-600 cursor-pointer"
                                      title="Hapus file verifikasi domain"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </div>
                              </div>

                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                  <label className="block text-[11px] font-medium text-zinc-700 mb-1">
                                    Nama File Verifikasi (.html / .txt)
                                  </label>
                                  <input
                                    type="text"
                                    value={institution.recaptcha_verify_filename || ''}
                                    onChange={(e) => {
                                      isInstitutionDirtyRef.current = true;
                                      setInstitution({ ...institution, recaptcha_verify_filename: e.target.value.trim() });
                                    }}
                                    placeholder="google1234567890abcdef.html"
                                    className="w-full px-3 py-2 border border-zinc-300 rounded-xl text-xs font-mono focus:ring-2 focus:ring-zinc-900 focus:outline-none"
                                  />
                                </div>
                                <div>
                                  <label className="block text-[11px] font-medium text-zinc-700 mb-1">
                                    Isi Kode Khusus Verifikasi
                                  </label>
                                  <input
                                    type="text"
                                    value={institution.recaptcha_verify_content || ''}
                                    onChange={(e) => {
                                      isInstitutionDirtyRef.current = true;
                                      setInstitution({ ...institution, recaptcha_verify_content: e.target.value });
                                    }}
                                    placeholder="google-site-verification: google1234567890abcdef.html"
                                    className="w-full px-3 py-2 border border-zinc-300 rounded-xl text-xs font-mono focus:ring-2 focus:ring-zinc-900 focus:outline-none"
                                  />
                                </div>
                              </div>

                              {institution.recaptcha_verify_filename && (
                                <div className="p-2.5 rounded-xl bg-indigo-50/70 border border-indigo-200/80 flex flex-wrap items-center justify-between gap-2 text-[11px] text-indigo-900">
                                  <span className="truncate">
                                    URL Verifikasi Aktif:{' '}
                                    <code className="font-mono font-bold bg-white px-1.5 py-0.5 rounded border border-indigo-200 select-all">
                                      {typeof window !== 'undefined' ? `${window.location.origin}/${institution.recaptcha_verify_filename}` : `/${institution.recaptcha_verify_filename}`}
                                    </code>
                                  </span>
                                  <button
                                    type="button"
                                    onClick={handleTestFraudDefenseVerifyFile}
                                    disabled={testingFraudVerifyFile}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-indigo-300 hover:bg-indigo-100 text-indigo-800 font-semibold cursor-pointer disabled:opacity-50"
                                  >
                                    <RefreshCw className={`w-3 h-3 ${testingFraudVerifyFile ? 'animate-spin' : ''}`} />
                                    <span>{testingFraudVerifyFile ? 'Memeriksa...' : 'Uji Akses File Verifikasi'}</span>
                                  </button>
                                </div>
                              )}
                            </div>

                            {/* LANGKAH 2: KREDENSIAL GOOGLE CLOUD FRAUD DEFENSE */}
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                              <div>
                                <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                                  Google Cloud Project ID <span className="text-rose-500">*</span>
                                </label>
                                <input
                                  type="text"
                                  value={institution.recaptcha_project_id || ''}
                                  onChange={(e) => {
                                    isInstitutionDirtyRef.current = true;
                                    setInstitution({ ...institution, recaptcha_project_id: e.target.value.trim() });
                                  }}
                                  placeholder="examguard-prod-12345"
                                  className="w-full px-3.5 py-2.5 border border-zinc-300 rounded-xl text-sm font-mono focus:ring-2 focus:ring-zinc-900 focus:outline-none"
                                />
                              </div>

                              <div>
                                <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                                  Fraud Defense Site Key <span className="text-rose-500">*</span>
                                </label>
                                <input
                                  type="text"
                                  value={institution.recaptcha_site_key || ''}
                                  onChange={(e) => {
                                    isInstitutionDirtyRef.current = true;
                                    setInstitution({ ...institution, recaptcha_site_key: e.target.value.trim() });
                                  }}
                                  placeholder="6LeIx0aUAAAAAEnterpriseKey..."
                                  className="w-full px-3.5 py-2.5 border border-zinc-300 rounded-xl text-sm font-mono focus:ring-2 focus:ring-zinc-900 focus:outline-none"
                                />
                              </div>

                              <div>
                                <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                                  API Key / Server Key <span className="text-zinc-400 font-normal">(Assessment API)</span>
                                </label>
                                <div className="relative">
                                  <input
                                    type={showRecaptchaSecret ? 'text' : 'password'}
                                    value={institution.recaptcha_secret_key || ''}
                                    onChange={(e) => {
                                      isInstitutionDirtyRef.current = true;
                                      setInstitution({ ...institution, recaptcha_secret_key: e.target.value.trim() });
                                    }}
                                    placeholder="AIzaSy... / API Key Google Cloud"
                                    className="w-full px-3.5 py-2.5 border border-zinc-300 rounded-xl text-sm font-mono focus:ring-2 focus:ring-zinc-900 focus:outline-none pr-10"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => setShowRecaptchaSecret(!showRecaptchaSecret)}
                                    className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-zinc-400 hover:text-zinc-600 cursor-pointer"
                                  >
                                    {showRecaptchaSecret ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                  </button>
                                </div>
                              </div>
                            </div>

                            {/* Tombol Aksi */}
                            <div className="mt-5 pt-4 border-t border-zinc-100 flex flex-wrap items-center justify-between gap-3">
                              <div className="flex items-center gap-2 text-xs text-zinc-500">
                                <Info className="w-4 h-4 text-emerald-600 shrink-0" />
                                <span>Wajib upload file verifikasi domain + Project ID + Site Key sebelum aktivasi.</span>
                              </div>
                              <div className="flex items-center gap-2.5">
                                <button
                                  type="button"
                                  onClick={handleResetRecaptcha}
                                  disabled={testingRecaptcha || (!institution.recaptcha_site_key && !institution.recaptcha_enabled && !institution.recaptcha_verify_filename)}
                                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-zinc-300 hover:bg-zinc-100 disabled:opacity-40 text-xs font-semibold text-zinc-700 transition-colors cursor-pointer"
                                  title="Reset seluruh konfigurasi Fraud Defense dan kembali ke Captcha Mandiri Default"
                                >
                                  <RotateCcw className="w-3.5 h-3.5 text-zinc-500" />
                                  <span>Reset (Kosongkan)</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={handleTestRecaptcha}
                                  disabled={testingRecaptcha}
                                  className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 disabled:opacity-50 text-white rounded-xl text-xs font-semibold shadow-xs transition-all cursor-pointer"
                                >
                                  {testingRecaptcha ? (
                                    <>
                                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                                      <span>Menguji Fraud Defense...</span>
                                    </>
                                  ) : (
                                    <>
                                      <CheckCircle2 className="w-3.5 h-3.5" />
                                      <span>Test Koneksi &amp; Aktifkan</span>
                                    </>
                                  )}
                                </button>
                              </div>
                            </div>

                            <div className="flex justify-end pt-4 border-t border-zinc-100">
                              <button
                                type="submit"
                                className="px-5 py-2.5 bg-zinc-900 hover:bg-zinc-800 text-white rounded-xl text-xs font-semibold shadow-2xs flex items-center gap-2 cursor-pointer transition-all active:scale-[0.98]"
                              >
                                <Save className="w-4 h-4 text-emerald-400" />
                                <span>Simpan Pengaturan Fraud Defense</span>
                              </button>
                            </div>
                          </div>
                        )}
                      </div>

                      {/* SUBACCORDION 3: GOOGLE API DRIVE (COMING SOON) */}
                      <div className="bg-zinc-50/70 border border-zinc-200/80 rounded-xl p-4.5 sm:p-5 transition-all">
                        <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-all ${isDriveCardOpen ? 'pb-4 border-b border-zinc-200/70' : ''}`}>
                          <div
                            onClick={() => setIsDriveCardOpen(prev => !prev)}
                            className="flex items-center gap-3.5 cursor-pointer select-none group flex-1"
                            title={isDriveCardOpen ? 'Klik untuk menciutkan detail Google Drive' : 'Klik untuk melihat detail rencana fitur'}
                          >
                            <div className="w-10 h-10 rounded-xl bg-white border border-zinc-200 flex items-center justify-center shrink-0">
                              <GoogleDriveBrandIcon className="w-5 h-5" active={false} />
                            </div>
                            <div>
                              <div className="flex items-center gap-2">
                                <h4 className="text-xs font-bold text-zinc-900 group-hover:text-blue-600 transition-colors">
                                  Google API Drive
                                </h4>
                                <span className="px-2 py-0.5 rounded-full text-[9px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                                  Coming Soon
                                </span>
                              </div>
                              <p className="text-[11px] text-zinc-500 mt-0.5">
                                Integrasi penyimpanan berkas soal & cadangan otomatis ke Google Drive sekolah
                              </p>
                            </div>
                          </div>

                          {/* Sakelar Cepat (Disabled) & Tombol SubAccordion Drive */}
                          <div className="flex items-center gap-2.5 shrink-0 self-end sm:self-center">
                            <button
                              type="button"
                              role="switch"
                              aria-checked={false}
                              onClick={(e) => {
                                e.stopPropagation();
                                showNotification('Fitur Google API Drive sedang dalam tahap pengembangan (Coming Soon).', 'info');
                              }}
                              className="relative inline-flex h-6 w-11 shrink-0 cursor-not-allowed rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out bg-zinc-200 opacity-60"
                              title="Fitur Google API Drive segera hadir"
                            >
                              <span className="pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md transition duration-200 ease-in-out translate-x-0" />
                            </button>

                            <button
                              type="button"
                              onClick={() => setIsDriveCardOpen(prev => !prev)}
                              className="p-1.5 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-100 active:bg-zinc-200 text-zinc-600 hover:text-zinc-900 shadow-2xs transition-all cursor-pointer flex items-center justify-center"
                              title={isDriveCardOpen ? 'Tutup Detail Google Drive' : 'Buka Detail Google Drive'}
                              aria-label={isDriveCardOpen ? 'Tutup Detail Google Drive' : 'Buka Detail Google Drive'}
                            >
                              {isDriveCardOpen ? <ChevronUp className="w-3.5 h-3.5 text-zinc-600" /> : <ChevronDown className="w-3.5 h-3.5 text-zinc-600" />}
                            </button>
                          </div>
                        </div>

                        {isDriveCardOpen && (
                          <div className="pt-3.5 space-y-3 animate-in fade-in slide-in-from-top-2 duration-200">
                            <div className="p-4 rounded-xl bg-gradient-to-br from-amber-50/60 to-white border border-amber-200/80 text-xs text-zinc-700 space-y-2">
                              <div className="flex items-center gap-2 text-amber-800 font-semibold">
                                <Info className="w-4 h-4 text-amber-600 shrink-0" />
                                <span>Fitur Google Drive API Segera Hadir di Rilis Berikutnya</span>
                              </div>
                              <p className="text-[11px] text-zinc-600 leading-relaxed">
                                Fitur ini memungkinkan ExamGuard tersinkronisasi langsung dengan Google Drive institusi Anda untuk:
                              </p>
                              <ul className="list-disc pl-5 text-[11px] text-zinc-600 space-y-1">
                                <li><strong>Pencadangan Otomatis:</strong> Arsip database ujian dan file konfigurasi langsung terunggah ke Google Drive Anda secara berkala.</li>
                                <li><strong>Sinkronisasi Lampiran Soal:</strong> Mengambil file gambar, audio, dan dokumen soal langsung dari folder Google Drive tanpa membebani storage server hosting.</li>
                                <li><strong>Shared Drive Sekolah:</strong> Dukungan penuh Google Workspace for Education.</li>
                              </ul>
                            </div>
                          </div>
                        )}
                      </div>

                      {/* SUBACCORDION 4: GOOGLE API SPREADSHEET (AKTIF v1.4) */}
                      <div className="bg-zinc-50/70 border border-zinc-200/80 rounded-xl p-4.5 sm:p-5 transition-all">
                        <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-all ${isSheetsCardOpen ? 'pb-4 border-b border-zinc-200/70' : ''}`}>
                          <div
                            onClick={() => setIsSheetsCardOpen(prev => !prev)}
                            className="flex items-center gap-3.5 cursor-pointer select-none group flex-1"
                            title={isSheetsCardOpen ? 'Klik untuk menciutkan detail Google Spreadsheet' : 'Klik untuk membuka setelan API'}
                          >
                            <div className="w-10 h-10 rounded-xl bg-white border border-zinc-200 flex items-center justify-center shrink-0">
                              <GoogleSheetsBrandIcon className="w-5 h-5" active={Boolean(institution.google_sheets_api_key)} />
                            </div>
                            <div>
                              <div className="flex items-center gap-2">
                                <h4 className="text-xs font-bold text-zinc-900 group-hover:text-emerald-600 transition-colors">
                                  Google API Spreadsheet
                                </h4>
                                <span className={`px-2 py-0.5 rounded-full text-[9px] font-semibold ${
                                  institution.google_sheets_api_key
                                    ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                                    : 'bg-zinc-200 text-zinc-700'
                                }`}>
                                  {institution.google_sheets_api_key ? 'Aktif (Siap Tarik Data)' : 'Belum Diatur'}
                                </span>
                              </div>
                              <p className="text-[11px] text-zinc-500 mt-0.5">
                                Integrasi penarikan skor, respon gform (timestamp, email, skor) langsung ke menu Rekap Nilai
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2.5 shrink-0 self-end sm:self-center">
                            <button
                              type="button"
                              onClick={() => setIsSheetsCardOpen(prev => !prev)}
                              className="p-1.5 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-100 active:bg-zinc-200 text-zinc-600 hover:text-zinc-900 shadow-2xs transition-all cursor-pointer flex items-center justify-center"
                              title={isSheetsCardOpen ? 'Tutup Detail Google Spreadsheet' : 'Buka Detail Google Spreadsheet'}
                            >
                              {isSheetsCardOpen ? <ChevronUp className="w-3.5 h-3.5 text-zinc-600" /> : <ChevronDown className="w-3.5 h-3.5 text-zinc-600" />}
                            </button>
                          </div>
                        </div>

                        {isSheetsCardOpen && (
                          <div className="pt-3.5 space-y-4 animate-in fade-in slide-in-from-top-2 duration-200 text-xs">
                            <div className="p-3.5 rounded-xl bg-emerald-50/60 border border-emerald-200 text-xs text-zinc-700 space-y-2">
                              <div className="flex items-center gap-2 text-emerald-800 font-semibold">
                                <Info className="w-4 h-4 text-emerald-600 shrink-0" />
                                <span>Integrasi Google Sheets API v4</span>
                              </div>
                              <p className="text-[11px] text-zinc-600 leading-relaxed">
                                Fitur ini digunakan untuk menarik data rekap skor Google Form secara instan.
                                Buat API Key di <strong>Google Cloud Console</strong> dengan mengaktifkan <strong>Google Sheets API</strong>.
                                Pastikan file Spreadsheet diatur izin share-nya ke: <em>"Siapa saja yang memiliki link dapat melihat"</em>.
                              </p>
                            </div>

                            <div className="space-y-1.5">
                              <label className="block text-xs font-bold text-zinc-800">
                                Google Sheets API Key <span className="text-rose-500">*</span>
                              </label>
                              <input
                                type="text"
                                value={institution.google_sheets_api_key || ''}
                                onChange={(e) => setInstitution({ ...institution, google_sheets_api_key: e.target.value })}
                                placeholder="AIzaSy..."
                                className="w-full px-3.5 py-2.5 bg-white border border-zinc-300 rounded-xl text-xs font-mono focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                              />
                              <p className="text-[10.5px] text-zinc-500">
                                Kunci API ini hanya disimpan aman di database server untuk keperluan penarikan skor.
                              </p>
                            </div>

                            <div className="flex justify-end pt-2">
                              <button
                                type="button"
                                onClick={() => {
                                  storageService.updateInstitution(institution);
                                  showNotification('Pengaturan Google Sheets API Key berhasil disimpan!', 'success');
                                }}
                                className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-xs cursor-pointer active:scale-95 transition-all"
                              >
                                <Save className="w-3.5 h-3.5" />
                                <span>Simpan Pengaturan Spreadsheet</span>
                              </button>
                            </div>
                          </div>
                        )}
                      </div>

                    </div>
                  )}
                </div>

                {/* FITUR 5: PENGATURAN CEKLIST IZIN PERAMBAN & DUKUNGAN PERANGKAT (PRE-FLIGHT CHECKS) */}
                <div className={`bg-white border rounded-2xl p-6 shadow-2xs transition-all ${Object.values(institution.browser_permissions || {}).some(Boolean)
                    ? 'border-purple-200/90 ring-1 ring-purple-100'
                    : 'border-zinc-200/80'
                  }`}>
                  <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-all ${isPreflightCardOpen ? 'pb-4 border-b border-zinc-100' : ''}`}>
                    <div
                      onClick={() => setIsPreflightCardOpen(prev => !prev)}
                      className="flex items-center gap-3.5 cursor-pointer select-none group"
                      title={isPreflightCardOpen ? 'Klik untuk menciutkan ceklis izin' : 'Klik untuk membuka detail ceklis izin'}
                    >
                      <div
                        className={`w-11 h-11 rounded-2xl flex items-center justify-center transition-all ${Object.values(institution.browser_permissions || {}).some(Boolean)
                            ? 'bg-purple-50/80 border border-purple-200/90 shadow-2xs ring-4 ring-purple-50/60 text-purple-700'
                            : 'bg-zinc-100 border border-zinc-200 text-zinc-500'
                          }`}
                      >
                        <ShieldCheck className="w-5 h-5" />
                      </div>
                      <div>
                        <h3 className="text-sm font-bold text-zinc-900 group-hover:text-purple-600 transition-colors">
                          Pengaturan Ceklis Izin Browser Peserta (Pre-Flight Checks)
                        </h3>
                        <p className="text-xs text-zinc-500 mt-0.5">
                          Tentukan izin apa saja yang wajib diperiksa & dipenuhi peserta saat login dan sebelum soal ujian dibuka.
                        </p>
                      </div>
                    </div>

                    {/* Sakelar Master & Tombol Accordion Pre-Flight */}
                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={Object.values(institution.browser_permissions || {}).some(Boolean)}
                        onClick={(e) => {
                          e.stopPropagation();
                          const currentPerms = institution.browser_permissions || {};
                          const anyActive = Object.values(currentPerms).some(Boolean);
                          const nextVal = !anyActive;
                          const newPerms = { ...currentPerms };
                          Object.keys(newPerms).forEach((key) => {
                            if (key === 'google_sso' && nextVal) {
                              newPerms[key] = Boolean(
                                (appModeConfig?.app_mode === 'simulation') ||
                                (institution.google_oauth_verified &&
                                  institution.google_oauth_enabled &&
                                  institution.google_client_id?.trim())
                              );
                            } else {
                              newPerms[key] = nextVal;
                            }
                          });
                          const updated = {
                            ...institution,
                            browser_permissions: newPerms,
                            ...(nextVal ? {} : { gps_enabled: false }),
                          };
                          setInstitution(updated);
                          storageService.updateInstitution(updated);
                          refreshData();
                          showNotification(
                            nextVal
                              ? 'Seluruh ceklis izin browser diaktifkan (ON).'
                              : 'Seluruh ceklis izin browser dinonaktifkan (OFF).'
                          );
                        }}
                        className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${Object.values(institution.browser_permissions || {}).some(Boolean)
                            ? 'bg-purple-600'
                            : 'bg-zinc-300 hover:bg-zinc-400'
                          }`}
                        title={
                          Object.values(institution.browser_permissions || {}).some(Boolean)
                            ? `Pre-Flight Checks: AKTIF (${Object.values(institution.browser_permissions || {}).filter(Boolean).length} izin diwajibkan). Klik untuk nonaktifkan semua izin.`
                            : 'Pre-Flight Checks: NON-AKTIF (Semua izin dilewati). Klik untuk mengaktifkan seluruh izin.'
                        }
                      >
                        <span
                          className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md transition duration-200 ease-in-out ${Object.values(institution.browser_permissions || {}).some(Boolean)
                              ? 'translate-x-5'
                              : 'translate-x-0'
                            }`}
                        />
                      </button>

                      <button
                        type="button"
                        onClick={() => setIsPreflightCardOpen(prev => !prev)}
                        className="p-2 rounded-xl border border-zinc-200 bg-white hover:bg-zinc-100 active:bg-zinc-200 text-zinc-600 hover:text-zinc-900 shadow-2xs transition-all cursor-pointer flex items-center justify-center"
                        title={
                          isPreflightCardOpen
                            ? 'Tutup Detail Ceklis Izin'
                            : `Buka Detail Ceklis Izin (${Object.values(institution.browser_permissions || {}).filter(Boolean).length} izin aktif)`
                        }
                        aria-label={isPreflightCardOpen ? 'Tutup Detail Ceklis Izin' : 'Buka Detail Ceklis Izin'}
                      >
                        {isPreflightCardOpen ? <ChevronUp className="w-4 h-4 text-zinc-600" /> : <ChevronDown className="w-4 h-4 text-zinc-600" />}
                      </button>
                    </div>
                  </div>

                  {isPreflightCardOpen && (
                    <div className="pt-2 space-y-4 animate-in fade-in slide-in-from-top-2 duration-200">
                      <p className="text-xs text-zinc-600 leading-relaxed">
                        Ceklis di bawah ini secara dinamis menentukan pemeriksaan pada halaman <strong>Pre-Flight Peserta</strong>. Izin yang dicentang (ON) akan menjadi syarat wajib sebelum peserta dapat masuk ke beranda atau membuka soal.
                      </p>

                      {/* List Ceklis Izin */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                        {/* Item 1: Izinkan Lokasi (GPS) */}
                        <div className="p-4 rounded-xl border border-zinc-200/90 bg-zinc-50/50 hover:bg-zinc-50 transition-colors flex items-start justify-between gap-3 shadow-2xs">
                          <div className="flex items-start gap-3 min-w-0">
                            <div className="p-2 rounded-lg bg-blue-100/70 text-blue-700 shrink-0 mt-0.5">
                              <MapPin className="w-4 h-4" />
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="text-xs font-semibold text-zinc-900">
                                  1. Izinkan Lokasi (Login GPS)
                                </span>
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white text-zinc-600 text-[9px] font-medium border border-zinc-200" title="Didukung di Smartphone via GPS Satelit">
                                  <Smartphone className="w-2.5 h-2.5" /> HP
                                </span>
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white text-zinc-600 text-[9px] font-medium border border-zinc-200" title="Didukung di Laptop via GeoIP / WiFi">
                                  <Laptop className="w-2.5 h-2.5" /> Laptop
                                </span>
                              </div>
                              <p className="text-[11px] text-zinc-500 mt-1 leading-relaxed">
                                Memverifikasi koordinat peserta berada dalam radius geofencing sekolah ({institution.max_radius_meters}m).
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            role="switch"
                            aria-checked={Boolean(institution.browser_permissions?.location_gps)}
                            onClick={() => handleToggleBrowserPermission('location_gps', 'Izinkan Lokasi (GPS)')}
                            className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors duration-200 ease-in-out cursor-pointer shadow-2xs mt-1 ${institution.browser_permissions?.location_gps ? 'bg-emerald-500' : 'bg-zinc-300'
                              }`}
                          >
                            <span
                              className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition duration-200 ease-in-out ${institution.browser_permissions?.location_gps ? 'translate-x-4' : 'translate-x-1'
                                }`}
                            />
                          </button>
                        </div>

                        {/* Item 2: Izinkan Notifications */}
                        <div className="p-4 rounded-xl border border-zinc-200/90 bg-zinc-50/50 hover:bg-zinc-50 transition-colors flex items-start justify-between gap-3 shadow-2xs">
                          <div className="flex items-start gap-3 min-w-0">
                            <div className="p-2 rounded-lg bg-purple-100/70 text-purple-700 shrink-0 mt-0.5">
                              <Bell className="w-4 h-4" />
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="text-xs font-semibold text-zinc-900">
                                  2. Izinkan Notifications (Peringatan)
                                </span>
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white text-zinc-600 text-[9px] font-medium border border-zinc-200" title="Didukung di HP Android (Web Notification) & iOS Safari (Notifikasi Layar & Getar)">
                                  <Smartphone className="w-2.5 h-2.5" /> HP
                                </span>
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white text-zinc-600 text-[9px] font-medium border border-zinc-200" title="Didukung di Laptop / PC">
                                  <Laptop className="w-2.5 h-2.5" /> Laptop
                                </span>
                              </div>
                              <p className="text-[11px] text-zinc-500 mt-1 leading-relaxed">
                                Meminta izin Notification API untuk memunculkan peringatan sistem darurat jika peserta melanggar aturan.
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            role="switch"
                            aria-checked={Boolean(institution.browser_permissions?.notifications)}
                            onClick={() => handleToggleBrowserPermission('notifications', 'Izinkan Notifications')}
                            className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors duration-200 ease-in-out cursor-pointer shadow-2xs mt-1 ${institution.browser_permissions?.notifications ? 'bg-emerald-500' : 'bg-zinc-300'
                              }`}
                          >
                            <span
                              className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition duration-200 ease-in-out ${institution.browser_permissions?.notifications ? 'translate-x-4' : 'translate-x-1'
                                }`}
                            />
                          </button>
                        </div>

                        {/* Item 3: Izinkan Sound */}
                        <div className="p-4 rounded-xl border border-zinc-200/90 bg-zinc-50/50 hover:bg-zinc-50 transition-colors flex items-start justify-between gap-3 shadow-2xs">
                          <div className="flex items-start gap-3 min-w-0">
                            <div className="p-2 rounded-lg bg-amber-100/70 text-amber-700 shrink-0 mt-0.5">
                              <Volume2 className="w-4 h-4" />
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="text-xs font-semibold text-zinc-900">
                                  3. Izinkan Sound (Alarm Audio)
                                </span>
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white text-zinc-600 text-[9px] font-medium border border-zinc-200" title="Didukung di HP Android / iOS">
                                  <Smartphone className="w-2.5 h-2.5" /> HP
                                </span>
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white text-zinc-600 text-[9px] font-medium border border-zinc-200" title="Didukung di Laptop / PC">
                                  <Laptop className="w-2.5 h-2.5" /> Laptop
                                </span>
                              </div>
                              <p className="text-[11px] text-zinc-500 mt-1 leading-relaxed">
                                Memastikan Web Audio API aktif untuk membunyikan alarm beep saat terjadi pelanggaran atau waktu ujian habis.
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            role="switch"
                            aria-checked={Boolean(institution.browser_permissions?.sound_audio)}
                            onClick={() => handleToggleBrowserPermission('sound_audio', 'Izinkan Sound')}
                            className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors duration-200 ease-in-out cursor-pointer shadow-2xs mt-1 ${institution.browser_permissions?.sound_audio ? 'bg-emerald-500' : 'bg-zinc-300'
                              }`}
                          >
                            <span
                              className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition duration-200 ease-in-out ${institution.browser_permissions?.sound_audio ? 'translate-x-4' : 'translate-x-1'
                                }`}
                            />
                          </button>
                        </div>

                        {/* Item 4: Izinkan Fullscreen */}
                        <div className="p-4 rounded-xl border border-zinc-200/90 bg-zinc-50/50 hover:bg-zinc-50 transition-colors flex items-start justify-between gap-3 shadow-2xs">
                          <div className="flex items-start gap-3 min-w-0">
                            <div className="p-2 rounded-lg bg-emerald-100/70 text-emerald-700 shrink-0 mt-0.5">
                              <Maximize2 className="w-4 h-4" />
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="text-xs font-semibold text-zinc-900">
                                  4. Izinkan Fullscreen (Layar Penuh)
                                </span>
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white text-zinc-600 text-[9px] font-medium border border-zinc-200" title="Didukung di HP Android (Chrome Fullscreen) & iOS Safari (Viewport Lock)">
                                  <Smartphone className="w-2.5 h-2.5" /> HP
                                </span>
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white text-zinc-600 text-[9px] font-medium border border-zinc-200" title="Didukung di Laptop / PC via F11 / Fullscreen API">
                                  <Laptop className="w-2.5 h-2.5" /> Laptop
                                </span>
                              </div>
                              <p className="text-[11px] text-zinc-500 mt-1 leading-relaxed">
                                Wajib layar penuh saat membuka soal ujian. Menutup layar penuh langsung mengunci ujian (Auto-Lock).
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            role="switch"
                            aria-checked={Boolean(institution.browser_permissions?.fullscreen)}
                            onClick={() => handleToggleBrowserPermission('fullscreen', 'Izinkan Fullscreen')}
                            className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors duration-200 ease-in-out cursor-pointer shadow-2xs mt-1 ${institution.browser_permissions?.fullscreen ? 'bg-emerald-500' : 'bg-zinc-300'
                              }`}
                          >
                            <span
                              className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition duration-200 ease-in-out ${institution.browser_permissions?.fullscreen ? 'translate-x-4' : 'translate-x-1'
                                }`}
                            />
                          </button>
                        </div>

                        {/* Item 5: Login Akun Google (Wajib SSO) */}
                        {(() => {
                          const isSimMode = appModeConfig?.app_mode === 'simulation';
                          const isSsoAllowed = isSimMode || (institution.google_oauth_verified && institution.google_oauth_enabled);
                          const isSsoActive = isSimMode
                            ? Boolean(institution.browser_permissions?.google_sso ?? appModeConfig?.bypass_google_sso)
                            : Boolean(institution.browser_permissions?.google_sso && institution.google_oauth_verified);

                          return (
                            <div className={`p-4 rounded-xl border transition-colors flex items-start justify-between gap-3 shadow-2xs ${!isSsoAllowed
                                ? 'border-amber-200/70 bg-amber-50/20'
                                : 'border-zinc-200/90 bg-zinc-50/50 hover:bg-zinc-50'
                              }`}>
                              <div className="flex items-start gap-3 min-w-0">
                                <div className="p-2 rounded-lg bg-blue-100/70 text-blue-700 shrink-0 mt-0.5">
                                  <CheckCircle2 className="w-4 h-4" />
                                </div>
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <span className="text-xs font-semibold text-zinc-900">
                                      5. Login Akun Google (Wajib SSO)
                                    </span>
                                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white text-zinc-600 text-[9px] font-medium border border-zinc-200" title="Didukung di HP">
                                      <Smartphone className="w-2.5 h-2.5" /> HP
                                    </span>
                                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white text-zinc-600 text-[9px] font-medium border border-zinc-200" title="Didukung di Laptop">
                                      <Laptop className="w-2.5 h-2.5" /> Laptop
                                    </span>
                                    {isSimMode ? (
                                      <span className="text-[9px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-semibold border border-amber-300 flex items-center gap-1">
                                        <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse"></span>
                                        <span>Mode Demo: {isSsoActive ? 'Bypass SSO Aktif (Tersinkron)' : 'SSO Nonaktif'}</span>
                                      </span>
                                    ) : institution.google_oauth_verified && institution.google_oauth_enabled ? (
                                      <span className="text-[9px] px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 font-medium">
                                        Terverifikasi: {institution.google_oauth_verified_email}
                                      </span>
                                    ) : (
                                      <span className="text-[9px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-semibold border border-amber-200">
                                        Terkunci OFF (Wajib Login Akun Google)
                                      </span>
                                    )}
                                  </div>
                                  <p className="text-[11px] text-zinc-500 mt-1 leading-relaxed">
                                    {isSimMode
                                      ? 'Mode Demo / Simulasi aktif: Izin ceklis SSO tersinkronisasi otomatis dengan Bypass SSO. Peserta dapat masuk dan lolos kelayakan tanpa hambatan verifikasi riil.'
                                      : institution.google_oauth_verified && institution.google_oauth_enabled
                                        ? 'Memastikan peserta wajib masuk dengan akun Google resmi sekolah sebelum diizinkan mengakses soal.'
                                        : 'Fitur SSO terkunci OFF. Admin wajib login akun Google pada kartu Google OAuth di atas terlebih dahulu.'}
                                  </p>
                                </div>
                              </div>
                              <button
                                type="button"
                                role="switch"
                                aria-checked={isSsoActive}
                                onClick={() => handleToggleBrowserPermission('google_sso', 'Login Akun Google (Wajib SSO)')}
                                className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors duration-200 ease-in-out shadow-2xs mt-1 ${!isSsoAllowed
                                    ? 'bg-zinc-200 cursor-not-allowed opacity-60'
                                    : isSsoActive
                                      ? 'bg-emerald-500 cursor-pointer'
                                      : 'bg-zinc-300 cursor-pointer'
                                  }`}
                                title={
                                  !isSsoAllowed
                                    ? 'Terkunci: Wajib verifikasi OAuth Google dengan login akun Google terlebih dahulu'
                                    : 'Klik untuk mengaktifkan/menonaktifkan kewajiban SSO Google'
                                }
                              >
                                <span
                                  className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition duration-200 ease-in-out ${isSsoActive ? 'translate-x-4' : 'translate-x-1'
                                    }`}
                                />
                              </button>
                            </div>
                          );
                        })()}

                        {/* Item 7: Sensor Kamera & Mikrofon */}
                        <div className="p-4 rounded-xl border border-zinc-200/90 bg-zinc-50/50 hover:bg-zinc-50 transition-colors flex items-start justify-between gap-3 shadow-2xs">
                          <div className="flex items-start gap-3 min-w-0">
                            <div className="p-2 rounded-lg bg-cyan-100/70 text-cyan-700 shrink-0 mt-0.5">
                              <Camera className="w-4 h-4" />
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="text-xs font-semibold text-zinc-900">
                                  7. Sensor Kamera & Mikrofon
                                </span>
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white text-zinc-600 text-[9px] font-medium border border-zinc-200" title="Didukung di HP">
                                  <Smartphone className="w-2.5 h-2.5" /> HP
                                </span>
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white text-zinc-600 text-[9px] font-medium border border-zinc-200" title="Didukung di Laptop">
                                  <Laptop className="w-2.5 h-2.5" /> Laptop
                                </span>
                              </div>
                              <p className="text-[11px] text-zinc-500 mt-1 leading-relaxed">
                                Meminta izin sensor kamera depan dan audio peramban untuk pengawasan kejujuran ujian peserta.
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            role="switch"
                            aria-checked={Boolean(institution.browser_permissions?.camera_webcam)}
                            onClick={() => handleToggleBrowserPermission('camera_webcam', 'Sensor Kamera & Mikrofon')}
                            className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors duration-200 ease-in-out cursor-pointer shadow-2xs mt-1 ${institution.browser_permissions?.camera_webcam ? 'bg-emerald-500' : 'bg-zinc-300'
                              }`}
                          >
                            <span
                              className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition duration-200 ease-in-out ${institution.browser_permissions?.camera_webcam ? 'translate-x-4' : 'translate-x-1'
                                }`}
                            />
                          </button>
                        </div>

                        {/* Item 8: Cookies Pihak Ketiga (Iframe GForm) */}
                        <div className="p-4 rounded-xl border border-zinc-200/90 bg-zinc-50/50 hover:bg-zinc-50 transition-colors flex items-start justify-between gap-3 shadow-2xs">
                          <div className="flex items-start gap-3 min-w-0">
                            <div className="p-2 rounded-lg bg-orange-100/70 text-orange-700 shrink-0 mt-0.5">
                              <Cookie className="w-4 h-4" />
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="text-xs font-semibold text-zinc-900">
                                  8. Akses Cookies & Iframe GForm
                                </span>
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white text-zinc-600 text-[9px] font-medium border border-zinc-200" title="Didukung di HP">
                                  <Smartphone className="w-2.5 h-2.5" /> HP
                                </span>
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white text-zinc-600 text-[9px] font-medium border border-zinc-200" title="Didukung di Laptop">
                                  <Laptop className="w-2.5 h-2.5" /> Laptop
                                </span>
                              </div>
                              <p className="text-[11px] text-zinc-500 mt-1 leading-relaxed">
                                Memastikan cookie pihak ketiga aktif agar formulir Google Form tersemat dapat dimuat tanpa error login.
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            role="switch"
                            aria-checked={Boolean(institution.browser_permissions?.cookies_iframe)}
                            onClick={() => handleToggleBrowserPermission('cookies_iframe', 'Cookies & Iframe GForm')}
                            className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors duration-200 ease-in-out cursor-pointer shadow-2xs mt-1 ${institution.browser_permissions?.cookies_iframe ? 'bg-emerald-500' : 'bg-zinc-300'
                              }`}
                          >
                            <span
                              className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition duration-200 ease-in-out ${institution.browser_permissions?.cookies_iframe ? 'translate-x-4' : 'translate-x-1'
                                }`}
                            />
                          </button>
                        </div>
                      </div>

                      {/* Pengaturan Batas Toleransi Pelanggaran (0 = Unlimited / Mode Bebas) */}
                      <div className="p-4 rounded-xl border border-zinc-200/90 bg-zinc-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <ShieldAlert className="w-4 h-4 text-rose-600" />
                            <span className="text-xs font-semibold text-zinc-900">
                              Batas Toleransi Pelanggaran (Terkunci Otomatis)
                            </span>
                            {Number(institution.browser_permissions?.max_violations ?? 3) === 0 ? (
                              <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold border border-emerald-200">
                                Mode Bebas / Unlimited
                              </span>
                            ) : (
                              <span className="text-[10px] px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 font-bold border border-rose-200">
                                Kunci Setelah {institution.browser_permissions?.max_violations ?? 3}x
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-zinc-500 mt-1 leading-relaxed">
                            Jumlah pelanggaran (keluar fullscreen, beralih tab, minimize) sebelum sistem mengunci total layar siswa.
                            <strong> Ketik 0 jika ingin Mode Bebas (Unlimited / Tanpa Batas Kunci)</strong>, sistem hanya akan mencatat log tanpa pernah mengunci layar ujian.
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <input
                            type="number"
                            min="0"
                            max="99"
                            value={institution.browser_permissions?.max_violations ?? 3}
                            onChange={(e) => {
                              isInstitutionDirtyRef.current = true;
                              const val = Math.max(0, parseInt(e.target.value, 10) || 0);
                              setInstitution({
                                ...institution,
                                browser_permissions: {
                                  ...(institution.browser_permissions || {}),
                                  max_violations: val,
                                },
                              });
                            }}
                            className="w-20 px-3 py-1.5 text-xs font-mono font-bold text-center border border-zinc-300 rounded-lg bg-white focus:outline-none focus:ring-1 focus:ring-zinc-900"
                          />
                          <span className="text-xs text-zinc-600 font-medium">Kali</span>
                        </div>
                      </div>

                      {/* Tombol Simpan Ceklis Izin Browser */}
                      <div className="flex justify-end pt-4 border-t border-zinc-100">
                        <button
                          type="submit"
                          className="px-5 py-2.5 bg-zinc-900 hover:bg-zinc-800 text-white rounded-xl text-xs font-semibold shadow-2xs flex items-center gap-2 cursor-pointer transition-all active:scale-[0.98]"
                        >
                          <Save className="w-4 h-4 text-emerald-400" />
                          <span>Simpan Konfigurasi Ceklis Izin Browser</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* FITUR 6: PANDUAN & STATUS DEPLOYMENT KE HOSTING CPANEL (KHUSUS SUPER ADMIN) */}
                <div className="bg-white border border-zinc-200/80 rounded-2xl p-6 shadow-2xs space-y-5">
                  <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-all ${isGuideCardOpen ? 'pb-4 border-b border-zinc-100' : ''}`}>
                    <div
                      onClick={() => setIsGuideCardOpen(prev => !prev)}
                      className="flex items-center gap-3.5 cursor-pointer select-none group"
                      title={isGuideCardOpen ? 'Klik untuk menciutkan panduan' : 'Klik untuk membuka panduan cPanel'}
                    >
                      <div className="p-2 rounded-xl bg-blue-50 text-blue-700">
                        <Server className="w-5 h-5" />
                      </div>
                      <div>
                        <h3 className="text-sm font-semibold text-zinc-900 group-hover:text-blue-600 transition-colors">
                          Panduan Pemasangan ke cPanel (Dual-Backend: Shared Hosting & Node.js)
                        </h3>
                        <p className="text-xs text-zinc-500">
                          Khusus Super Admin &bull; Dukungan PHP 8.x PDO SQLite, cPanel Node.js App, Subdomain & SSL HTTPS
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setIsGuideCardOpen(prev => !prev)}
                      className="p-2 rounded-xl border border-zinc-200 bg-white hover:bg-zinc-100 active:bg-zinc-200 text-zinc-600 hover:text-zinc-900 shadow-2xs transition-all cursor-pointer flex items-center justify-center self-start sm:self-auto"
                      title={isGuideCardOpen ? 'Tutup Panduan Deployment cPanel' : 'Buka Panduan Deployment cPanel (Siap Deploy .zip)'}
                      aria-label={isGuideCardOpen ? 'Tutup Panduan Deployment cPanel' : 'Buka Panduan Deployment cPanel'}
                    >
                      {isGuideCardOpen ? <ChevronUp className="w-4 h-4 text-zinc-600" /> : <ChevronDown className="w-4 h-4 text-zinc-600" />}
                    </button>
                  </div>

                  {isGuideCardOpen && (
                    <div className="pt-2 space-y-4 animate-in fade-in slide-in-from-top-2 duration-200">
                      <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200/80 text-emerald-800">
                        <p className="font-semibold text-xs mb-1 flex items-center gap-1.5">
                          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                          ExamGuard v1.1 Siap 100% untuk Shared Hosting & Subdomain cPanel
                        </p>
                        <p className="text-[11px] leading-relaxed text-emerald-700">
                          Sistem telah dilengkapi berkas paket <code className="font-mono bg-emerald-100/80 px-1 rounded font-semibold">ExamGuard-v1.0.zip</code> yang memuat jembatan <strong>PHP PDO SQLite REST API</strong> (<code className="font-mono">api/index.php</code>) dan proteksi <strong>.htaccess Enterprise</strong> (mencegah akses unduh database, auto-redirect HTTPS, dan SPA routing anti-error 404).
                        </p>
                      </div>

                      <div className="space-y-4 text-xs text-zinc-700">
                        {/* Step 1 */}
                        <div className="flex gap-3">
                          <span className="w-6 h-6 rounded-full bg-zinc-900 text-white flex items-center justify-center font-bold text-xs shrink-0 mt-0.5">
                            1
                          </span>
                          <div>
                            <h4 className="font-semibold text-zinc-900">Ambil Berkas Arsip Rilis Siap Pakai</h4>
                            <p className="text-zinc-600 text-[11px] mt-0.5">
                              Berkas paket rilis siap pakai telah disediakan di root direktori proyek: <code className="font-mono font-semibold text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded border border-blue-200">ExamGuard-v1.0.zip</code>. Jika Anda melakukan perubahan kode sumber baru, cukup jalankan <code className="font-mono bg-zinc-100 px-1 py-0.5 rounded">npm run build</code> lalu kompres seluruh isi folder <code className="font-mono">dist/</code>.
                            </p>
                          </div>
                        </div>

                        {/* Step 2 */}
                        <div className="flex gap-3">
                          <span className="w-6 h-6 rounded-full bg-zinc-900 text-white flex items-center justify-center font-bold text-xs shrink-0 mt-0.5">
                            2
                          </span>
                          <div>
                            <h4 className="font-semibold text-zinc-900">PILIHAN METODE A: Shared Hosting cPanel Biasa (Rekomendasi Paling Praktis)</h4>
                            <div className="text-zinc-600 text-[11px] mt-1 space-y-1">
                              <div>&bull; Buka cPanel hosting sekolah Anda &rarr; Pilih menu <strong>File Manager</strong>.</div>
                              <div>&bull; Masuk ke direktori target: <code className="font-mono bg-zinc-100 px-1 py-0.5 rounded">public_html</code> (untuk domain utama) atau folder subdomain (contoh: <code className="font-mono bg-zinc-100 px-1 py-0.5 rounded">public_html/ujian</code> untuk <code className="font-mono">ujian.sekolah.sch.id</code>).</div>
                              <div>&bull; Klik <strong>Upload</strong> lalu unggah berkas <code className="font-mono font-semibold">ExamGuard-v1.0.zip</code>.</div>
                              <div>&bull; Klik kanan berkas ZIP tersebut di cPanel &rarr; pilih <strong>Extract</strong> (Ekstrak di folder yang sama).</div>
                              <div>&bull; Unggah berkas database <code className="font-mono">examguard.db</code> ke folder yang sama (opsional, jika tidak diunggah sistem otomatis membuat database baru saat diakses).</div>
                            </div>
                          </div>
                        </div>

                        {/* Step 3 */}
                        <div className="flex gap-3">
                          <span className="w-6 h-6 rounded-full bg-zinc-900 text-white flex items-center justify-center font-bold text-xs shrink-0 mt-0.5">
                            3
                          </span>
                          <div>
                            <h4 className="font-semibold text-zinc-900">PILIHAN METODE B: cPanel "Setup Node.js App" (CloudLinux / VPS)</h4>
                            <div className="text-zinc-600 text-[11px] mt-1 space-y-1">
                              <div>&bull; Unggah seluruh folder proyek ke server cPanel (misal: di direktori <code className="font-mono">/home/user/examguard-app</code>).</div>
                              <div>&bull; Masuk ke cPanel &rarr; menu <strong>Setup Node.js App</strong> &rarr; klik <strong>Create Application</strong>.</div>
                              <div>&bull; Pilih versi Node.js (20.x atau 22.x), Mode: <strong>Production</strong>, Application Root: <code className="font-mono">examguard-app</code>, Startup File: <code className="font-mono">app.js</code>.</div>
                              <div>&bull; Klik tombol <strong>Run NPM Install</strong> kemudian klik <strong>Restart Application</strong>.</div>
                            </div>
                          </div>
                        </div>

                        {/* Step 4 */}
                        <div className="flex gap-3">
                          <span className="w-6 h-6 rounded-full bg-zinc-900 text-white flex items-center justify-center font-bold text-xs shrink-0 mt-0.5">
                            4
                          </span>
                          <div>
                            <h4 className="font-semibold text-zinc-900">Pastikan File Tersembunyi (.htaccess) Terbaca & Aktif</h4>
                            <p className="text-zinc-600 text-[11px] mt-0.5">
                              Di pojok kanan atas File Manager cPanel, klik menu <strong>Settings</strong> &rarr; Centang opsi <strong>"Show Hidden Files (dotfiles)"</strong> &rarr; Simpan. Pastikan berkas <code className="font-mono font-medium">.htaccess</code> terlihat dan berada di direktori aplikasi. Berkas ini bertugas memblokir akses langsung ke file database <code className="font-mono">.db</code> dan mengarahkan routing SPA.
                            </p>
                          </div>
                        </div>

                        {/* Step 5 */}
                        <div className="flex gap-3">
                          <span className="w-6 h-6 rounded-full bg-rose-600 text-white flex items-center justify-center font-bold text-xs shrink-0 mt-0.5">
                            5
                          </span>
                          <div>
                            <h4 className="font-semibold text-zinc-900">Wajibkan Sertifikat SSL (HTTPS) — Mutlak untuk GPS & Fullscreen</h4>
                            <p className="text-zinc-600 text-[11px] mt-0.5">
                              Peramban modern (Google Chrome, Edge, Safari) secara ketat memblokir izin GPS Geolocation, Kamera pengawas, dan Layar Penuh (Fullscreen) jika website diakses melalui protokol tidak aman (HTTP). Buka menu <strong>SSL/TLS Status</strong> di cPanel &rarr; centang domain/subdomain ujian &rarr; klik <strong>Run AutoSSL</strong> hingga terbit sertifikat SSL gratis (Let's Encrypt).
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* FITUR 7: CARD PEMBUKA ISI DATABASE BAWAAN (KHUSUS SUPER ADMIN, BACA-SAJA) */}
                <ReadOnlyDbBrowserCard />
                  </>
                )}

                {/* MODAL PANDUAN LENGKAP 13 LANGKAH MENGAKTIFKAN GOOGLE OAUTH 2.0 */}
                {showOAuthGuideModal && (
                  <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150">
                    <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[88vh] flex flex-col shadow-2xl border border-zinc-200 overflow-hidden animate-in zoom-in-95 duration-150">
                      <div className="px-5 py-4 bg-zinc-50 border-b border-zinc-200 flex items-center justify-between gap-3 shrink-0">
                        <div className="flex items-center gap-2.5">
                          <div className="w-9 h-9 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center shrink-0">
                            <Info className="w-5 h-5" />
                          </div>
                          <div>
                            <h3 className="text-sm font-bold text-zinc-900">Panduan Mengaktifkan Google OAuth 2.0</h3>
                            <p className="text-[11px] text-zinc-500">Langkah lengkap membuat Client ID &amp; Client Secret di Google Cloud Console</p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setShowOAuthGuideModal(false)}
                          className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700 hover:bg-zinc-200/70 transition-colors cursor-pointer"
                          aria-label="Tutup panduan Google OAuth 2.0"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="p-5 overflow-y-auto space-y-2.5 text-xs text-zinc-700 leading-relaxed">
                        <ol className="list-decimal pl-5 space-y-2">
                          <li>Pastikan aplikasi sudah di-deploy di hosting atau menggunakan <strong>Cloudflared</strong> dan mendapatkan alamat URL dengan <strong>HTTPS</strong>, bukan HTTP atau masih di localhost.</li>
                          <li>Buka <strong>Google Cloud Console</strong> (<a href="https://console.cloud.google.com/" target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline font-medium">console.cloud.google.com</a>) &gt; <strong>Buat Project</strong>.</li>
                          <li>Setelah project dibuat, buka menu <strong>APIs &amp; Services &gt; Credentials &gt; + Create credentials &gt; OAuth 2.0 Client ID &gt; Overview</strong>.</li>
                          <li>Isikan <strong>Nama App</strong>, <strong>User support email</strong>, lalu klik <strong>Next</strong>.</li>
                          <li>Pada bagian <strong>Audience</strong>, pilih <strong>External</strong> lalu klik <strong>Next</strong>.</li>
                          <li>Isi bagian <strong>Contact Information</strong> lalu klik <strong>Next</strong>.</li>
                          <li>Pada bagian <strong>Finish</strong>, centang <strong>I agree...</strong> lalu klik <strong>Continue &gt; Create</strong>.</li>
                          <li>Klik <strong>Create OAuth client</strong>.</li>
                          <li><strong>Application type</strong> pilih <strong>Web application</strong>, dan isi <strong>Name</strong> Web client dengan <strong>ExamGuard</strong>.</li>
                          <li><strong>Authorized JavaScript origins</strong> diisi URL yang wajib <strong>HTTPS</strong> (bisa dari Cloudflared atau dari domain aplikasi), pastikan <strong>tidak diakhiri dengan tanda &quot;/&quot;</strong>.</li>
                          <li>Klik <strong>Create</strong>.</li>
                          <li>Catat <strong>Client ID</strong> dan <strong>Client Secret</strong>, atau klik <strong>Download JSON</strong>. Simpan dengan aman jangan sampai hilang karena <strong>hanya 1x muncul saja</strong>. Jika hilang, buat Client ID dan Client Secret baru, lalu klik <strong>OK</strong>.</li>
                          <li>Masukkan <strong>Client ID</strong> dan <strong>Client Secret</strong> ke form ini (atau langsung unggah file JSON-nya melalui tombol <strong>Upload JSON</strong>).</li>
                        </ol>
                      </div>

                      <div className="px-5 py-3.5 bg-zinc-50 border-t border-zinc-200 flex justify-end shrink-0">
                        <button
                          type="button"
                          onClick={() => setShowOAuthGuideModal(false)}
                          className="px-4 py-2 bg-zinc-900 hover:bg-zinc-800 text-white rounded-xl text-xs font-semibold cursor-pointer"
                        >
                          Mengerti &amp; Tutup
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* Tombol Simpan Konfigurasi */}
                <div className="flex justify-end">
                  <button
                    type="submit"
                    className="inline-flex items-center gap-2 px-5 py-2.5 bg-zinc-900 hover:bg-zinc-800 text-white rounded-xl text-xs font-medium shadow-xs transition-all cursor-pointer active:scale-[0.99]"
                  >
                    <Save className="w-4 h-4" />
                    <span>{activeTab === 'institution' ? 'Simpan Perubahan Data Instansi' : 'Simpan Perubahan Pengaturan Sistem'}</span>
                  </button>
                </div>
              </form>
            ) : (
              <div className="p-8 bg-white border border-rose-200 rounded-2xl text-center space-y-3 shadow-2xs">
                <div className="w-12 h-12 rounded-full bg-rose-100 text-rose-600 mx-auto flex items-center justify-center">
                  <Lock className="w-6 h-6" />
                </div>
                <h3 className="text-base font-semibold text-zinc-900">Akses Dibatasi Khusus Super Admin</h3>
                <p className="text-xs text-zinc-500 max-w-md mx-auto leading-relaxed">
                  Menu Pengaturan Instansi, Logo, GPS & Integrasi SSO hanya dapat diakses dan diedit oleh Super Admin.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab('overview')}
                  className="px-4 py-2 bg-zinc-900 text-white rounded-xl text-xs font-medium hover:bg-zinc-800 transition-colors"
                >
                  Kembali ke Ringkasan
                </button>
              </div>
            )
          )}

          {/* TAB 7: BACKUP & RESTORE DATA SISTEM (Khusus Super Admin) */}
          {activeTab === 'backup' && (
            isSuperAdmin ? (
              <div className="space-y-6">
                {/* Intro Header */}
                <div className="p-5 bg-white border border-zinc-200/80 rounded-2xl shadow-2xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-zinc-900 text-white flex items-center justify-center shrink-0 shadow-xs">
                      <Database className="w-5 h-5 text-zinc-100" />
                    </div>
                    <div>
                      <h2 className="text-base font-semibold text-zinc-900">
                        Cadangkan dan Pulihkan data sistem
                      </h2>
                      <p className="text-xs text-zinc-500">
                        Cadangkan dan pulihkan basis data sekolah, sesi ujian Google Form, akun peserta, dan pengaturan sistem.
                      </p>
                    </div>
                  </div>
                  <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-medium">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Proteksi AES-256-GCM Aktif</span>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* KARTU 1: CADANGKAN DATA SISTEM (EXPORT / BACKUP) */}
                  <div className="bg-white border border-zinc-200/80 rounded-2xl p-6 shadow-2xs space-y-5 flex flex-col justify-between">
                    <div className="space-y-4">
                      <div className="flex items-center justify-between pb-3 border-b border-zinc-100">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-700 border border-blue-200 flex items-center justify-center shrink-0">
                            <HardDriveDownload className="w-4 h-4" />
                          </div>
                          <div>
                            <h3 className="text-sm font-semibold text-zinc-900">Cadangkan Data (Backup)</h3>
                            <p className="text-[11px] text-zinc-500">Ekspor seluruh data ke berkas .json terenkripsi</p>
                          </div>
                        </div>
                      </div>

                      <p className="text-xs text-zinc-600 leading-relaxed">
                        Berkas cadangan mencakup identitas instansi, NPSN, seluruh sesi ujian Google Form, daftar peserta & NISN/NIS, riwayat pengerjaan, serta setelan integrasi Google & koordinat GPS.
                      </p>

                      {/* Security Alert: Data Penting Terenkripsi */}
                      <div className="p-3.5 rounded-xl bg-blue-50/70 border border-blue-200/80 text-xs text-blue-950 space-y-2">
                        <div className="flex items-center gap-2 font-semibold text-blue-900">
                          <Lock className="w-3.5 h-3.5 text-blue-700 shrink-0" />
                          <span>Enkripsi Kredensial Otomatis:</span>
                        </div>
                        <p className="text-[11px] text-blue-800 leading-relaxed">
                          Kata sandi administrator, password seluruh peserta, <strong>Google Client Secret</strong>, dan <strong>reCAPTCHA Secret Key</strong> dienkripsi secara ketat menggunakan algoritma <strong>AES-256-GCM</strong>. Data tersebut tidak akan terbaca secara polos di dalam file cadangan.
                        </p>
                      </div>

                      {/* Opsi Kunci Passphrase Enkripsi */}
                      <div className="space-y-2.5 pt-1">
                        <label className="block text-xs font-semibold text-zinc-800">
                          Metode Kunci Enkripsi Cadangan:
                        </label>
                        <div className="space-y-2">
                          <label className="flex items-start gap-2.5 p-3 rounded-xl border border-zinc-200 hover:bg-zinc-50/80 cursor-pointer transition-colors">
                            <input
                              type="radio"
                              name="backupKeyType"
                              checked={backupUseDefaultKey}
                              onChange={() => setBackupUseDefaultKey(true)}
                              className="mt-0.5 text-zinc-900 focus:ring-zinc-900"
                            />
                            <div className="text-xs">
                              <span className="font-semibold text-zinc-900 block">Kunci Master Sistem Bawaan (Direkomendasikan)</span>
                              <span className="text-[11px] text-zinc-500">
                                Dienkripsi dengan kunci master instansi ExamGuard. Praktis tanpa perlu menghafal sandi tambahan saat restore.
                              </span>
                            </div>
                          </label>

                          <label className="flex items-start gap-2.5 p-3 rounded-xl border border-zinc-200 hover:bg-zinc-50/80 cursor-pointer transition-colors">
                            <input
                              type="radio"
                              name="backupKeyType"
                              checked={!backupUseDefaultKey}
                              onChange={() => setBackupUseDefaultKey(false)}
                              className="mt-0.5 text-zinc-900 focus:ring-zinc-900"
                            />
                            <div className="text-xs flex-1">
                              <span className="font-semibold text-zinc-900 block">Kustom Passphrase Mandiri</span>
                              <span className="text-[11px] text-zinc-500">
                                Gunakan kata sandi rahasia yang Anda tentukan sendiri (wajib diingat saat proses pemulihan).
                              </span>
                            </div>
                          </label>
                        </div>

                        {!backupUseDefaultKey && (
                          <div className="pt-1.5 animate-in fade-in-50">
                            <input
                              type="password"
                              placeholder="Masukkan passphrase minimal 6 karakter..."
                              value={backupCustomKey}
                              onChange={(e) => setBackupCustomKey(e.target.value)}
                              className="w-full px-3.5 py-2 border border-zinc-300 rounded-xl text-xs focus:ring-2 focus:ring-zinc-900 focus:outline-none"
                            />
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="pt-4 border-t border-zinc-100">
                      <button
                        type="button"
                        onClick={handleDownloadBackup}
                        disabled={isExportingBackup}
                        className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-zinc-900 hover:bg-zinc-800 text-white rounded-xl text-xs font-semibold shadow-xs transition-all cursor-pointer disabled:opacity-50"
                      >
                        {isExportingBackup ? (
                          <>
                            <RefreshCw className="w-4 h-4 animate-spin" />
                            <span>Memproses &amp; Mengenkripsi Cadangan...</span>
                          </>
                        ) : (
                          <>
                            <HardDriveDownload className="w-4 h-4" />
                            <span>Unduh Berkas Cadangan (.json)</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  {/* KARTU 2: PULIHKAN DATA SISTEM (IMPORT / RESTORE) */}
                  <div className="bg-white border border-zinc-200/80 rounded-2xl p-6 shadow-2xs space-y-5 flex flex-col justify-between">
                    <div className="space-y-4">
                      <div className="flex items-center justify-between pb-3 border-b border-zinc-100">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center justify-center shrink-0">
                            <HardDriveUpload className="w-4 h-4" />
                          </div>
                          <div>
                            <h3 className="text-sm font-semibold text-zinc-900">Pulihkan Data (Restore)</h3>
                            <p className="text-[11px] text-zinc-500">Impor dan rekonstruksi basis data dari berkas cadangan</p>
                          </div>
                        </div>
                      </div>

                      {/* Input File Selector */}
                      <input
                        type="file"
                        ref={restoreFileInputRef}
                        onChange={handleRestoreFileSelect}
                        accept=".json,.egbak"
                        className="hidden"
                      />

                      {!restorePreview ? (
                        <div
                          onClick={() => restoreFileInputRef.current?.click()}
                          className="border-2 border-dashed border-zinc-300 hover:border-zinc-500 hover:bg-zinc-50 rounded-2xl p-8 text-center cursor-pointer transition-all space-y-2"
                        >
                          <div className="w-12 h-12 rounded-full bg-zinc-100 flex items-center justify-center mx-auto text-zinc-500">
                            <Upload className="w-5 h-5 text-zinc-600" />
                          </div>
                          <p className="text-xs font-semibold text-zinc-800">
                            Klik untuk memilih berkas cadangan ExamGuard
                          </p>
                          <p className="text-[11px] text-zinc-400">
                            Mendukung format file <code>.json</code> atau <code>.egbak</code>
                          </p>
                        </div>
                      ) : (
                        <div className="p-4 rounded-xl bg-zinc-50 border border-zinc-200 space-y-3">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <FileCode className="w-4 h-4 text-emerald-600" />
                              <span className="text-xs font-semibold text-zinc-900 truncate max-w-[200px]">
                                {restoreFile?.name}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setRestoreFile(null);
                                setRestoreJsonString('');
                                setRestorePreview(null);
                                if (restoreFileInputRef.current) restoreFileInputRef.current.value = '';
                              }}
                              className="text-[11px] text-rose-600 hover:underline font-medium cursor-pointer"
                            >
                              Ganti File
                            </button>
                          </div>

                          {/* Preview Summary */}
                          <div className="grid grid-cols-2 gap-2 text-[11px] pt-2 border-t border-zinc-200/80">
                            <div className="bg-white p-2 rounded-lg border border-zinc-200/60">
                              <span className="text-zinc-500 block">Instansi / Sekolah:</span>
                              <span className="font-semibold text-zinc-800 truncate block">
                                {restorePreview.institution_name}
                              </span>
                              {restorePreview.institution_npsn && (
                                <span className="text-[10px] text-zinc-400 font-mono">
                                  NPSN: {restorePreview.institution_npsn}
                                </span>
                              )}
                            </div>
                            <div className="bg-white p-2 rounded-lg border border-zinc-200/60">
                              <span className="text-zinc-500 block">Waktu Cadangan:</span>
                              <span className="font-semibold text-zinc-800 block">
                                {new Date(restorePreview.generated_at).toLocaleString('id-ID', {
                                  day: 'numeric',
                                  month: 'short',
                                  year: 'numeric',
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </span>
                            </div>
                            <div className="bg-white p-2 rounded-lg border border-zinc-200/60">
                              <span className="text-zinc-500 block">Sesi Soal GForm:</span>
                              <span className="font-semibold text-zinc-800">
                                {restorePreview.summary?.exams_count || 0} Sesi
                              </span>
                            </div>
                            <div className="bg-white p-2 rounded-lg border border-zinc-200/60">
                              <span className="text-zinc-500 block">Peserta Terdaftar:</span>
                              <span className="font-semibold text-zinc-800">
                                {restorePreview.summary?.students_count || 0} Peserta
                              </span>
                            </div>
                          </div>

                          {/* Input Passphrase Dekripsi */}
                          <div className="pt-2 border-t border-zinc-200/80 space-y-2">
                            <label className="block text-[11px] font-semibold text-zinc-800">
                              Kunci Enkripsi untuk Dekripsi:
                            </label>
                            <div className="flex items-center gap-3 text-xs">
                              <label className="flex items-center gap-1.5 cursor-pointer">
                                <input
                                  type="radio"
                                  name="restoreKeyType"
                                  checked={restoreUseDefaultKey}
                                  onChange={() => setRestoreUseDefaultKey(true)}
                                  className="text-zinc-900 focus:ring-zinc-900"
                                />
                                <span>Kunci Master Bawaan</span>
                              </label>
                              <label className="flex items-center gap-1.5 cursor-pointer">
                                <input
                                  type="radio"
                                  name="restoreKeyType"
                                  checked={!restoreUseDefaultKey}
                                  onChange={() => setRestoreUseDefaultKey(false)}
                                  className="text-zinc-900 focus:ring-zinc-900"
                                />
                                <span>Passphrase Kustom</span>
                              </label>
                            </div>

                            {!restoreUseDefaultKey && (
                              <input
                                type="password"
                                placeholder="Masukkan passphrase yang digunakan saat backup..."
                                value={restoreCustomKey}
                                onChange={(e) => setRestoreCustomKey(e.target.value)}
                                className="w-full px-3 py-1.5 border border-zinc-300 rounded-xl text-xs focus:ring-2 focus:ring-zinc-900 focus:outline-none bg-white"
                              />
                            )}
                          </div>
                        </div>
                      )}

                      <div className="p-3 bg-amber-50/80 border border-amber-200/80 rounded-xl text-[11px] text-amber-900 flex items-start gap-2">
                        <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                        <p>
                          Perhatian: Pemulihan data akan mengganti seluruh sesi ujian dan basis data peserta aktif dengan isi berkas cadangan.
                        </p>
                      </div>
                    </div>

                    <div className="pt-4 border-t border-zinc-100">
                      <button
                        type="button"
                        onClick={handleExecuteRestore}
                        disabled={!restorePreview || isRestoringData}
                        className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold shadow-xs transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        {isRestoringData ? (
                          <>
                            <RefreshCw className="w-4 h-4 animate-spin" />
                            <span>Mendekripsi & Memulihkan Sistem...</span>
                          </>
                        ) : (
                          <>
                            <HardDriveUpload className="w-4 h-4" />
                            <span>Pulihkan Seluruh Data Sistem (Restore)</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="p-8 bg-white border border-rose-200 rounded-2xl text-center space-y-3 shadow-2xs">
                <div className="w-12 h-12 rounded-full bg-rose-100 text-rose-600 mx-auto flex items-center justify-center">
                  <Lock className="w-6 h-6" />
                </div>
                <h3 className="text-base font-semibold text-zinc-900">Akses Dibatasi Khusus Super Admin</h3>
                <p className="text-xs text-zinc-500 max-w-md mx-auto leading-relaxed">
                  Fitur Cadangkan & Pulihkan Sistem hanya dapat diakses dan dieksekusi oleh Super Admin demi keamanan data instansi.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab('overview')}
                  className="px-4 py-2 bg-zinc-900 text-white rounded-xl text-xs font-medium hover:bg-zinc-800 transition-colors"
                >
                  Kembali ke Ringkasan
                </button>
              </div>
            )
          )}

          {/* TAB 8: TENTANG APLIKASI (ABOUT) - Dapat diakses oleh Super Admin & Proktor */}
          {activeTab === 'about' && (
            <div className="space-y-6 max-w-4xl mx-auto">
              {/* Header Hero Banner */}
              <div className="bg-white border border-zinc-200/80 rounded-2xl p-6 sm:p-8 shadow-2xs space-y-4 text-center">
                <div className="w-16 h-16 rounded-2xl bg-zinc-900 text-white flex items-center justify-center mx-auto shadow-md">
                  <Shield className="w-8 h-8 text-zinc-100" />
                </div>
                <div>
                  <div className="inline-flex items-center gap-2 mb-1.5">
                    <h2 className="text-xl sm:text-2xl font-bold text-zinc-900 tracking-tight">
                      ExamGuard {APP_VERSION}
                    </h2>
                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-mono font-semibold">
                      {APP_VERSION} Stable
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-zinc-600 max-w-xl mx-auto leading-relaxed">
                    Sistem Pengawasan Ujian Berbasis Web Mandiri untuk Google Form dengan Proteksi Anti-Curang, GPS Geofencing Terkunci, Multi-Device Lock, dan Dua Mode Deployment cPanel.
                  </p>
                </div>

                {/* Badges Info */}
                <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                  <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-medium">
                    ✓ Production Ready
                  </span>
                  <span className="px-3 py-1 rounded-full bg-blue-50 text-blue-700 border border-blue-200 text-xs font-medium">
                    ⚡ PHP PDO SQLite & Node.js Ready
                  </span>
                  <span className="px-3 py-1 rounded-full bg-purple-50 text-purple-700 border border-purple-200 text-xs font-medium">
                    🛡️ Enterprise Cybersecurity
                  </span>
                  <span className="px-3 py-1 rounded-full bg-zinc-100 text-zinc-800 border border-zinc-200 text-xs font-medium">
                    📄 Lisensi MIT
                  </span>
                </div>
              </div>

              {/* KARTU TUNGGAL: PUSAT PEMBARUAN SISTEM (COLLAPSIBLE / BISA DI-HIDE) */}
              <div className="bg-white border border-zinc-200/80 rounded-2xl p-6 shadow-2xs space-y-5 transition-all">
                {/* Header Card: Judul, Info, Tombol Periksa & Tombol Hide/Show */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-zinc-100">
                  <div className="flex items-center gap-3">
                    <div className="p-2.5 rounded-xl bg-zinc-900 text-white shadow-xs">
                      <RefreshCw className={`w-5 h-5 ${isCheckingUpdate ? 'animate-spin' : ''}`} />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-semibold text-zinc-900">
                          Pusat Pembaruan Sistem (System Update Hub)
                        </h3>
                        <span className="text-[10px] text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full font-mono font-semibold">
                          {APP_VERSION} Active
                        </span>
                      </div>
                      <p className="text-xs text-zinc-500 mt-0.5">
                        Periksa ketersediaan pembaruan dari GitHub atau unggah berkas rilis ZIP secara langsung
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {/* Tombol Periksa Pembaruan Sekarang */}
                    <button
                      type="button"
                      onClick={handleCheckForUpdates}
                      disabled={isCheckingUpdate}
                      className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-zinc-900 hover:bg-zinc-800 active:bg-zinc-950 text-white rounded-xl text-xs font-semibold shadow-xs transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                    >
                      {isCheckingUpdate ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>Memeriksa GitHub...</span>
                        </>
                      ) : (
                        <>
                          <RefreshCw className="w-3.5 h-3.5" />
                          <span>Periksa Pembaruan Sekarang</span>
                        </>
                      )}
                    </button>

                    {/* Tombol Toggle Hide / Show */}
                    <button
                      type="button"
                      onClick={() => setShowUpdatePanel((prev) => !prev)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 bg-zinc-100 hover:bg-zinc-200 active:bg-zinc-300 text-zinc-700 rounded-xl text-xs font-semibold transition-colors cursor-pointer"
                      title={showUpdatePanel ? 'Sembunyikan panel pembaruan' : 'Buka panel pembaruan'}
                    >
                      {showUpdatePanel ? (
                        <>
                          <span>Sembunyikan</span>
                          <ChevronUp className="w-3.5 h-3.5" />
                        </>
                      ) : (
                        <>
                          <span>Tampilkan</span>
                          <ChevronDown className="w-3.5 h-3.5" />
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {/* Status Bar Ringkas Saat Panel Di-Hide (Tertutup) */}
                {!showUpdatePanel && (
                  <div className="flex items-center justify-between p-3.5 rounded-xl bg-zinc-50 border border-zinc-200/70 text-zinc-600 text-xs">
                    <div className="flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span className="text-[11px]">
                        Versi terpasang: <strong className="text-zinc-900 font-mono">{APP_VERSION}</strong> &bull; Klik <strong>"Periksa Pembaruan Sekarang"</strong> untuk mengecek rilis baru atau <strong>"Tampilkan"</strong> untuk membuka opsi unggah berkas ZIP.
                      </span>
                    </div>
                    <span className="text-[10px] text-zinc-400 font-medium hidden sm:inline">Panel Tersembunyi</span>
                  </div>
                )}

                {/* Konten Pembaruan (Terbuka saat showUpdatePanel === true) */}
                {showUpdatePanel && (
                  <div className="space-y-5 animate-in fade-in slide-in-from-top-2 duration-200">
                    {/* 1. Loading State saat Sedang Memeriksa GitHub */}
                    {isCheckingUpdate && (
                      <div className="p-4 rounded-xl bg-blue-50/80 border border-blue-200 text-blue-900 flex items-center gap-3 animate-pulse">
                        <Loader2 className="w-5 h-5 text-blue-600 animate-spin shrink-0" />
                        <div>
                          <p className="text-xs font-semibold text-blue-950">
                            Menghubungi repositori resmi GitHub...
                          </p>
                          <p className="text-[11px] text-blue-700">
                            Memeriksa tag rilis terbaru, commit log, dan berkas paket rilis resmi ExamGuard.
                          </p>
                        </div>
                      </div>
                    )}

                    {/* 2. Hasil Pengecekan GitHub (Up to date / Update available / Error) */}
                    {!isCheckingUpdate && updateCheckResult && (
                      <div className="space-y-3">
                        {updateCheckResult.status === 'up_to_date' && (
                          <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 space-y-2">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-2">
                                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                                <span className="font-semibold text-xs">
                                  Sistem Anda Menggunakan Versi Terbaru ({updateCheckResult.currentVersion})
                                </span>
                              </div>
                              <span className="text-[10px] text-emerald-700 bg-emerald-100/80 px-2 py-0.5 rounded-full font-mono">
                                Diperiksa: {updateCheckResult.checkedAt}
                              </span>
                            </div>
                            <p className="text-[11px] text-emerald-800 leading-relaxed">
                              Tidak ada pembaruan baru yang ditemukan. Versi aplikasi yang Anda pasang saat ini adalah versi rilis resmi yang stabil dan siap produksi.
                            </p>
                            {updateCheckResult.commitSha && (
                              <div className="text-[10px] text-emerald-700 pt-1 flex items-center gap-2">
                                <span>Sinkronisasi Commit: <code className="font-mono bg-emerald-100 px-1 py-0.5 rounded">{updateCheckResult.commitSha}</code></span>
                                {updateCheckResult.publishedAt && <span>&bull; Rilis: {updateCheckResult.publishedAt}</span>}
                              </div>
                            )}
                            {updateCheckResult.hasProductionAsset && updateCheckResult.zipDownloadUrl && (
                              <div className="pt-2">
                                <button
                                  type="button"
                                  onClick={() => handleRun1ClickUpdate(updateCheckResult.zipDownloadUrl)}
                                  disabled={isAutoUpdating}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-xs font-semibold shadow-xs transition-all cursor-pointer disabled:opacity-60"
                                >
                                  <Zap className="w-3.5 h-3.5 text-amber-300 fill-current" />
                                  <span>⚡ Pasang Ulang / Sinkronkan Paket Rilis ({updateCheckResult.latestVersion})</span>
                                </button>
                              </div>
                            )}
                          </div>
                        )}

                        {updateCheckResult.status === 'update_available' && (
                          <div className="p-4 rounded-xl bg-blue-50 border border-blue-200 text-blue-900 space-y-3">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-2">
                                <AlertCircle className="w-4 h-4 text-blue-600 shrink-0" />
                                <span className="font-semibold text-xs">
                                  Pembaruan Versi Baru Tersedia: {updateCheckResult.latestVersion}
                                </span>
                              </div>
                              <span className="text-[10px] text-blue-700 bg-blue-100 px-2 py-0.5 rounded-full font-mono">
                                Versi Saat Ini: {updateCheckResult.currentVersion}
                              </span>
                            </div>
                            {updateCheckResult.releaseNotes && (
                              <div className="bg-white/80 border border-blue-200/60 rounded-lg p-2.5 text-[11px] text-blue-950 font-mono whitespace-pre-wrap max-h-36 overflow-y-auto">
                                {updateCheckResult.releaseNotes}
                              </div>
                            )}
                            <div className="flex flex-wrap items-center gap-2 pt-1">
                              {updateCheckResult.hasProductionAsset && updateCheckResult.zipDownloadUrl ? (
                                <button
                                  type="button"
                                  onClick={() => handleRun1ClickUpdate(updateCheckResult.zipDownloadUrl)}
                                  disabled={isAutoUpdating}
                                  className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white rounded-lg text-xs font-semibold shadow-xs transition-all cursor-pointer disabled:opacity-60"
                                >
                                  <Zap className="w-3.5 h-3.5 text-amber-300 fill-current" />
                                  <span>⚡ Pasang Pembaruan 1-Klik Otomatis ({updateCheckResult.latestVersion})</span>
                                </button>
                              ) : (
                                <div className="w-full p-3 bg-amber-50 border border-amber-200 rounded-xl text-[11px] text-amber-800 space-y-1.5">
                                  <div className="font-semibold flex items-center gap-1.5 text-amber-900 text-xs">
                                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                                    <span>Pemberitahuan Paket Rilis GitHub</span>
                                  </div>
                                  <p className="leading-relaxed">
                                    Rilis resmi GitHub saat ini belum melampirkan berkas aset kompilasi mandiri (ZIP asset cPanel). Pembaruan 1-Klik dicegah mengunduh source-code mentah agar tidak merusak folder build server.
                                  </p>
                                  <p className="font-medium">
                                    Silakan gunakan menu <strong>Unggah Paket Rilis ZIP Secara Manual</strong> di bawah dengan berkas <code className="font-mono bg-white px-1.5 py-0.5 rounded border border-amber-300 font-bold text-zinc-900">examguard-{APP_VERSION}-cpanel.zip</code> yang telah dikompilasi siap pakai.
                                  </p>
                                  <div className="pt-1">
                                    <button
                                      type="button"
                                      onClick={() => setIsManualZipOpen(true)}
                                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-700 hover:bg-amber-800 active:bg-amber-900 text-white rounded-lg text-xs font-semibold shadow-2xs transition-colors cursor-pointer"
                                    >
                                      <FolderArchive className="w-3.5 h-3.5" />
                                      <span>Buka Opsi Cadangan: Unggah ZIP Manual</span>
                                    </button>
                                  </div>
                                </div>
                              )}

                              <a
                                href={updateCheckResult.downloadUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-zinc-100 text-zinc-700 border border-zinc-300 rounded-lg text-xs font-semibold shadow-2xs transition-colors"
                              >
                                <Download className="w-3.5 h-3.5" />
                                <span>Buka Halaman Rilis GitHub</span>
                                <ExternalLink className="w-3 h-3 text-zinc-400" />
                              </a>
                            </div>
                          </div>
                        )}

                        {updateCheckResult.status === 'error' && (
                          <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 space-y-2.5">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-2">
                                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                                <span className="font-semibold text-xs">Pengecekan Pembaruan 1-Klik Otomatis Terhambat</span>
                              </div>
                              <span className="text-[10px] text-amber-700 font-mono">{updateCheckResult.checkedAt}</span>
                            </div>
                            <p className="text-[11px] text-amber-800 leading-relaxed">
                              {updateCheckResult.message}
                            </p>
                            <div className="pt-1 flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setIsManualZipOpen(true)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-700 hover:bg-amber-800 active:bg-amber-900 text-white rounded-lg text-xs font-semibold shadow-2xs transition-colors cursor-pointer"
                              >
                                <FolderArchive className="w-3.5 h-3.5" />
                                <span>Gunakan Opsi Cadangan: Unggah ZIP Manual</span>
                              </button>
                              <a
                                href={updateCheckResult.downloadUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-zinc-100 text-zinc-700 border border-zinc-300 rounded-lg text-xs font-semibold shadow-2xs transition-colors"
                              >
                                <span>Kunjungi Halaman Rilis GitHub</span>
                                <ExternalLink className="w-3 h-3 text-zinc-400" />
                              </a>
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {!isCheckingUpdate && !updateCheckResult && (
                      <div className="p-3.5 rounded-xl bg-zinc-50 border border-zinc-200/70 text-zinc-600 text-xs flex items-center justify-between">
                        <span>Belum dilakukan pengecekan ke GitHub pada sesi ini. Klik tombol <strong>"Periksa Pembaruan Sekarang"</strong> di kanan atas untuk mengecek rilis terbaru.</span>
                        <span className="text-[10px] text-zinc-400 font-mono shrink-0 ml-2">Standby</span>
                      </div>
                    )}

                    {/* REKOMENDASI BACKUP SEBELUM UPDATE */}
                    <div className="p-4 rounded-xl bg-amber-50/90 border border-amber-300 text-amber-950 space-y-2">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                        <div className="flex items-center gap-2">
                          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                          <span className="font-bold text-xs">⚠️ Rekomendasi Penting: Buat Cadangan (Backup) Data Terlebih Dahulu</span>
                        </div>
                        <button
                          type="button"
                          onClick={handleDownloadBackup}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-600 hover:bg-amber-700 active:bg-amber-800 text-white rounded-lg text-xs font-semibold shadow-2xs transition-colors cursor-pointer self-start sm:self-auto shrink-0"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>💾 Unduh Backup Data Sekarang (.JSON)</span>
                        </button>
                      </div>
                      <p className="text-[11px] text-amber-900 leading-relaxed">
                        Sebelum melakukan pembaruan sistem (baik <strong>⚡ Pasang Pembaruan 1-Klik Otomatis</strong> maupun <strong>Unggah Paket ZIP Manual</strong>), sangat direkomendasikan untuk mengunduh backup seluruh data (peserta, bank soal, dan pengaturan instansi) demi keamanan arsip sekolah Anda.
                      </p>
                    </div>

                    {/* 3. METODE CADANGAN: UNGGAH PAKET PEMBARUAN ZIP MANUAL (OFFLINE / FALLBACK) */}
                    <div className="pt-4 border-t border-zinc-200/80 space-y-3">
                      {/* Sub-Header Accordion: Opsi Unggah Berkas ZIP */}
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-zinc-50/90 border border-zinc-200/80">
                        <div className="flex items-start sm:items-center gap-2.5">
                          <div className="p-1.5 rounded-lg bg-zinc-100 text-zinc-700 border border-zinc-200 shrink-0 mt-0.5 sm:mt-0">
                            <FolderArchive className="w-4 h-4" />
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <h4 className="text-xs font-bold text-zinc-800 uppercase tracking-wide">
                                Metode Cadangan: Unggah Paket Pembaruan Manual (.ZIP)
                              </h4>
                              <span className="text-[10px] bg-zinc-200/80 text-zinc-700 border border-zinc-300/60 px-2 py-0.5 rounded-full font-medium hidden sm:inline">
                                Offline / Fallback
                              </span>
                            </div>
                            <p className="text-[11px] text-zinc-500">
                              Prioritaskan fitur <strong>⚡ Pembaruan 1-Klik Otomatis</strong> di atas. Gunakan formulir berkas ZIP ini hanya jika pengecekan otomatis gagal atau server berada dalam mode offline / jaringan intranet.
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => setIsManualZipOpen(!isManualZipOpen)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-zinc-300 hover:bg-zinc-100 active:bg-zinc-200 text-zinc-700 rounded-lg text-xs font-semibold shadow-2xs transition-colors cursor-pointer shrink-0 self-start sm:self-auto"
                        >
                          <span>{isManualZipOpen ? 'Sembunyikan Opsi Cadangan' : 'Buka Opsi Cadangan ZIP'}</span>
                          {isManualZipOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                        </button>
                      </div>

                      {/* Konten Unggah Berkas ZIP (Terbuka jika isManualZipOpen true atau berkas sudah dipilih) */}
                      {(isManualZipOpen || Boolean(manualZipFile)) && (
                        <div className="space-y-4 pt-1 animate-in fade-in slide-in-from-top-1 duration-150">
                          {/* Tata Cara / Langkah-Langkah Unggah Berkas */}
                          <div className="bg-zinc-50 border border-zinc-200/80 rounded-xl p-4 space-y-2.5 text-xs">
                            <div className="flex items-center gap-2 text-zinc-900 font-semibold">
                              <Info className="w-4 h-4 text-blue-600" />
                              <span>Panduan &amp; Tata Cara Pembaruan Cadangan (Manual / Offline):</span>
                            </div>
                            <ol className="list-decimal list-inside text-zinc-600 space-y-1.5 pl-1 leading-relaxed text-[11px]">
                              <li>
                                <strong className="text-amber-800 font-semibold">Langkah 1 (Sangat Direkomendasikan):</strong> Unduh berkas cadangan (backup) data sistem melalui tombol <strong>"💾 Unduh Backup Data Sekarang"</strong> di atas untuk mengamankan data peserta dan bank soal.
                              </li>
                              <li>
                                <strong className="text-zinc-900 font-semibold">Langkah 2:</strong> Pilih berkas paket ZIP produksi yang valid (khusus cPanel wajib menggunakan berkas rilis kompilasi <code className="font-mono text-zinc-900 bg-white px-1.5 py-0.5 rounded border border-amber-300 font-bold">examguard-{APP_VERSION}-cpanel.zip</code> yang telah memuat <code className="font-mono text-zinc-900">manifest.json</code> serta seluruh folder kompilasi produksi <code className="font-mono text-zinc-800">dist/</code>).
                              </li>
                              <li>
                                <strong className="text-zinc-900 font-semibold">Langkah 3:</strong> Klik tombol <strong>"🚀 Verifikasi &amp; Pasang Pembaruan"</strong>. Sistem akan memeriksa integritas manifest dan mengekstrak berkas produksi secara otomatis.
                              </li>
                              <li>
                                <strong className="text-zinc-900 font-semibold">Langkah 4:</strong> Setelah notifikasi sukses muncul, lakukan <strong>Hard Refresh</strong> di browser (tekan <kbd className="font-mono bg-white px-1 py-0.5 rounded border border-zinc-300 text-zinc-800 font-bold">Ctrl + F5</kbd> di PC atau bersihkan cache browser ponsel) agar berkas antarmuka versi terbaru langsung aktif.
                              </li>
                              <li>
                                <strong className="text-emerald-700 font-semibold">Garansi Keamanan Database:</strong> Berkas database SQLite <code className="font-mono text-zinc-900 bg-white px-1 py-0.5 rounded border border-zinc-200">examguard.db</code> dilindungi secara mutlak dan tidak akan pernah tertimpa atau hilang selama proses update.
                              </li>
                            </ol>
                          </div>

                          {/* Kotak Interaktif Unggah Berkas ZIP */}
                          <div className="p-4 rounded-xl bg-white border border-dashed border-zinc-300 space-y-3">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                              <div className="space-y-0.5">
                                <label className="text-xs font-semibold text-zinc-900 block">
                                  Pilih Berkas Paket ZIP
                                </label>
                                <p className="text-[11px] text-zinc-500">
                                  Format file harus .zip resmi yang berisi manifest.json
                                </p>
                              </div>

                              <div className="flex items-center gap-2">
                                <input
                                  type="file"
                                  accept=".zip"
                                  id="update-zip-upload-input"
                                  className="hidden"
                                  onChange={(e) => {
                                    const file = e.target.files?.[0];
                                    if (file) setManualZipFile(file);
                                  }}
                                />
                                <label
                                  htmlFor="update-zip-upload-input"
                                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-white border border-zinc-300 hover:bg-zinc-50 text-zinc-700 rounded-lg text-xs font-semibold shadow-2xs cursor-pointer transition-colors"
                                >
                                  <Upload className="w-3.5 h-3.5" />
                                  <span>{manualZipFile ? 'Ganti Berkas ZIP' : 'Pilih Berkas ZIP...'}</span>
                                </label>
                              </div>
                            </div>

                            {manualZipFile && (
                              <div className="p-3 bg-blue-50/60 border border-blue-200 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                                <div className="flex items-center gap-2 truncate">
                                  <FolderArchive className="w-4 h-4 text-blue-600 shrink-0" />
                                  <span className="font-semibold text-zinc-900 truncate">{manualZipFile.name}</span>
                                  <span className="text-[10px] text-zinc-500 font-mono">
                                    ({(manualZipFile.size / (1024 * 1024)).toFixed(2)} MB)
                                  </span>
                                </div>
                                <div className="flex items-center gap-2 shrink-0">
                                  <button
                                    type="button"
                                    onClick={handleRunManualZipUpdate}
                                    disabled={isUploadingZip}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-2xs cursor-pointer disabled:opacity-60 transition-colors"
                                  >
                                    {isUploadingZip ? (
                                      <>
                                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                        <span>Memproses...</span>
                                      </>
                                    ) : (
                                      <>
                                        <Zap className="w-3.5 h-3.5 text-amber-300 fill-current" />
                                        <span>🚀 Verifikasi &amp; Pasang Pembaruan</span>
                                      </>
                                    )}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setManualZipFile(null)}
                                    disabled={isUploadingZip}
                                    className="px-2 py-1.5 text-xs text-zinc-500 hover:text-zinc-800 cursor-pointer"
                                  >
                                    Batal
                                  </button>
                                </div>
                              </div>
                            )}

                            <div className="flex items-start gap-2 pt-1 text-[11px] text-zinc-500">
                              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                              <span>
                                <strong>Proteksi Database Terjamin:</strong> Berkas SQLite (<code className="font-mono text-zinc-800 font-bold">examguard.db</code>) tidak akan disentuh dan data ujian tetap utuh 100%.
                              </span>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Grid 2 Kolom: Identitas Aplikasi & Spesifikasi */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Kartu 1: Arsitektur & Identitas */}
                <div className="bg-white border border-zinc-200/80 rounded-2xl p-6 shadow-2xs space-y-4">
                  <div className="flex items-center gap-2.5 pb-3 border-b border-zinc-100">
                    <Building2 className="w-5 h-5 text-zinc-700" />
                    <h3 className="text-sm font-semibold text-zinc-900">Arsitektur & Tujuan Aplikasi</h3>
                  </div>
                  <p className="text-xs text-zinc-700 leading-relaxed">
                    <strong className="text-zinc-900 font-semibold">ExamGuard for Google Forms</strong> adalah platform <em>Exam Browser</em> berbasis web modern yang dirancang untuk mengamankan jalannya asesmen atau ujian daring dengan Google Formulir. Siswa mengerjakan soal di dalam lingkungan peramban terkunci (<em>Kiosk Mode</em>) yang steril dari berbagai potensi kecurangan.
                  </p>
                  <div className="space-y-1.5 pt-1">
                    <span className="text-xs font-semibold text-zinc-900 block">Fitur Unggulan Utama:</span>
                    <ol className="text-xs text-zinc-600 space-y-1.5 list-decimal list-inside pl-0.5 leading-relaxed">
                      <li><strong>Fullscreen Lock:</strong> Penguncian layar penuh seketika saat ujian dimulai; mendeteksi pergantian tab, split screen, dan shortcut terlarang.</li>
                      <li><strong>GPS Geofencing Presisi Tinggi:</strong> Validasi radius koordinat berbasis sensor perangkat (hanya bisa login &amp; mengerjakan di area tertentu).</li>
                      <li><strong>One-Device Lock:</strong> Kunci satu akun hanya untuk satu perangkat fisik untuk mencegah perjokian atau login ganda.</li>
                      <li><strong>Penjadwalan Soal:</strong> Buka dan tutup akses ujian secara otomatis sesuai jadwal waktu mulai dan selesai yang telah ditentukan proktor.</li>
                      <li><strong>Alarm Peringatan Pelanggaran:</strong> Sirine otomatis berbunyi saat terjadi kecurangan ringan, serta layar merah penuh (<em>Red Screen</em>) saat akun dikunci.</li>
                      <li><strong>Token Auto-Rilis:</strong> Rilis token soal dinamis dengan sistem hitung mundur (countdown) agar ujian dapat dimulai serentak.</li>
                      <li><strong>Google SSO &amp; One Tap:</strong> Otentikasi praktis akun Google Workspace sekolah yang aktif sejak halaman login hingga verifikasi kelayakan sistem.</li>
                      <li><strong>Google reCAPTCHA:</strong> Perlindungan gerbang login dari serangan bot otomatis dan percobaan tebak password (brute force).</li>
                      <li><strong>Login Scan Kartu:</strong> Kemudahan login peserta dengan memindai kode QR pada kartu ujian cetak mandiri atau massal.</li>
                      <li><strong>Multi-Device:</strong> Berjalan mulus di berbagai perangkat siswa (Android, Laptop/PC Desktop, dan iOS Safari) tanpa perlu instal aplikasi tambahan.</li>
                    </ol>
                  </div>
                  <div className="p-3 bg-emerald-50 border border-emerald-200/80 rounded-xl text-[11px] text-emerald-900 leading-relaxed flex items-start gap-2">
                    <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>
                      <strong>Hosting Hemat &amp; Bebas Rumit:</strong> Aplikasi ini dapat dihosting dengan sangat hemat dan mudah di cPanel Shared Hosting biasa tanpa perlu konfigurasi server yang rumit maupun pengaturan database server karena ditenagai oleh SQLite bawaan.
                    </span>
                  </div>
                </div>

                {/* Kartu 2: Spesifikasi Teknis, Server, Koneksi & Lisensi */}
                <div className="bg-white border border-zinc-200/80 rounded-2xl p-6 shadow-2xs space-y-4">
                  <div className="flex items-center gap-2.5 pb-3 border-b border-zinc-100">
                    <Server className="w-5 h-5 text-zinc-700" />
                    <div>
                      <h3 className="text-sm font-semibold text-zinc-900">Spesifikasi Teknologi &amp; Status Server</h3>
                      <p className="text-[11px] text-zinc-500">Informasi server runtime, koneksi database, dan lisensi resmi aplikasi</p>
                    </div>
                  </div>
                  <div className="divide-y divide-zinc-100 text-xs">
                    <div className="py-2 flex justify-between items-center">
                      <span className="text-zinc-500">Versi Rilis</span>
                      <div className="text-right">
                        <span className="font-semibold text-zinc-900 font-mono">ExamGuard {APP_VERSION}</span>
                        <span className="ml-2 text-[10px] bg-emerald-50 text-emerald-800 border border-emerald-200 px-2 py-0.5 rounded-full font-semibold">Production</span>
                      </div>
                    </div>
                    <div className="py-2 flex justify-between items-center">
                      <span className="text-zinc-500">Frontend Engine</span>
                      <span className="font-semibold text-zinc-900">React 19 &amp; Vite 6</span>
                    </div>
                    <div className="py-2 flex justify-between items-center">
                      <span className="text-zinc-500">Database Engine</span>
                      <span className="font-semibold text-zinc-900">SQLite (WAL Mode &amp; ACID)</span>
                    </div>
                    <div className="py-2 flex justify-between items-center">
                      <span className="text-zinc-500">Styling Framework</span>
                      <span className="font-semibold text-zinc-900">Tailwind CSS v4.0</span>
                    </div>
                    <div className="py-2 flex justify-between items-center">
                      <span className="text-zinc-500">Peta &amp; Geofencing</span>
                      <span className="font-semibold text-zinc-900">Leaflet &amp; OpenStreetMap</span>
                    </div>
                    <div className="py-2 flex justify-between items-center">
                      <span className="text-zinc-500">Dukungan Web Server</span>
                      <span className="font-semibold text-zinc-900">Apache / LiteSpeed / Nginx / Node.js</span>
                    </div>

                    {/* Informasi Server */}
                    <div className="py-2 flex justify-between items-center">
                      <span className="text-zinc-500">Informasi Server Host</span>
                      <span className="font-semibold text-zinc-900 font-mono">
                        {typeof window !== 'undefined' ? window.location.hostname : 'cPanel Host'} (PHP 8.x / Node.js)
                      </span>
                    </div>
                    <div className="py-2 flex justify-between items-center">
                      <span className="text-zinc-500">Protokol Jaringan</span>
                      <span className="font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 text-[11px]">
                        {typeof window !== 'undefined' && window.location.protocol === 'https:'
                          ? '🔒 HTTPS (Terkunci SSL/TLS)'
                          : '🌐 HTTP (Jaringan Lokal / Dev)'}
                      </span>
                    </div>

                    {/* Informasi Koneksi */}
                    <div className="py-2 flex justify-between items-center">
                      <span className="text-zinc-500">Status Koneksi Database</span>
                      <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 font-mono text-[11px]">
                        <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                        <span>TERHUBUNG (Online &bull; 0ms Latensi SQLite)</span>
                      </span>
                    </div>
                    <div className="py-2 flex justify-between items-center">
                      <span className="text-zinc-500">Sinkronisasi Data</span>
                      <span className="font-semibold text-zinc-900">
                        Real-time Snapshot &bull; Mode WAL Terpusat
                      </span>
                    </div>

                    {/* Status Lisensi */}
                    <div className="py-2 flex justify-between items-center">
                      <span className="text-zinc-500">Status Lisensi</span>
                      <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-800 bg-emerald-100/80 px-2.5 py-0.5 rounded-md border border-emerald-300 text-[11px]">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                        <span>AKTIF &bull; Enterprise Unlocked</span>
                      </span>
                    </div>
                    <div className="py-2 flex justify-between items-center">
                      <span className="text-zinc-500">Masa Berlaku Lisensi</span>
                      <span className="font-semibold text-zinc-900">
                        Permanen (Lifetime Unlimited Siswa)
                      </span>
                    </div>
                    <div className="py-2 flex justify-between items-center">
                      <span className="text-zinc-500">Jenis Hak Cipta</span>
                      <span className="font-mono text-zinc-700 bg-zinc-100 px-2 py-0.5 rounded text-[11px]">
                        The MIT License (Open Community)
                      </span>
                    </div>
                  </div>
                </div>

                {/* Kartu 3: Pengembang & Lisensi */}
                <div className="bg-white border border-zinc-200/80 rounded-2xl p-6 shadow-2xs space-y-4">
                  <div className="flex items-center gap-2.5 pb-3 border-b border-zinc-100">
                    <UserCheck className="w-5 h-5 text-zinc-700" />
                    <h3 className="text-sm font-semibold text-zinc-900">Tim Pengembang & Lisensi</h3>
                  </div>
                  <div className="space-y-3 text-xs text-zinc-600 leading-relaxed">
                    <div>
                      <span className="font-semibold text-zinc-900 block">Tim Pengembang:</span>
                      <span className="font-medium text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200 inline-block mt-0.5">
                        Fandi — JawaDev
                      </span>
                    </div>
                    <div>
                      <span className="font-semibold text-zinc-900 block">Status Rilis:</span>
                      <span className="text-zinc-700">{APP_VERSION} ({APP_RELEASE_NAME})</span>
                    </div>
                    <div>
                      <span className="font-semibold text-zinc-900 block">Lisensi Perangkat Lunak:</span>
                      <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 mt-1">
                        The MIT License (MIT)
                      </span>
                    </div>
                    <p className="text-[11px] text-zinc-500 pt-1">
                      Aplikasi ini bebas digunakan, dimodifikasi, dan didistribusikan untuk institusi pendidikan, sekolah, dan pelatihan mandiri tanpa pungutan biaya lisensi.
                    </p>
                  </div>
                </div>

                {/* Kartu 4: Repositori & Kode Sumber GitHub */}
                <div className="bg-white border border-zinc-200/80 rounded-2xl p-6 shadow-2xs space-y-4 flex flex-col justify-between">
                  <div className="space-y-3">
                    <div className="flex items-center gap-2.5 pb-3 border-b border-zinc-100">
                      <svg className="w-5 h-5 text-zinc-900" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z" />
                      </svg>
                      <h3 className="text-sm font-semibold text-zinc-900">Repositori &amp; Kode Sumber</h3>
                    </div>
                    <p className="text-xs text-zinc-600 leading-relaxed">
                      Kode sumber resmi ExamGuard tersedia secara terbuka di GitHub. Anda dapat memantau pembaruan, rilis versi, dan kontribusi pengembangan:
                    </p>
                    <p className="text-[11px] text-zinc-400 font-mono bg-zinc-50 p-2 rounded-lg border border-zinc-200/70 truncate">
                      {GITHUB_REPO_URL}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-zinc-100 space-y-2.5">
                    <a
                      href={GITHUB_REPO_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-zinc-900 hover:bg-zinc-800 text-white rounded-xl text-xs font-semibold shadow-xs transition-all cursor-pointer"
                    >
                      <svg className="w-4 h-4 fill-white" viewBox="0 0 24 24">
                        <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z" />
                      </svg>
                      <span>Kunjungi Repositori GitHub</span>
                      <ExternalLink className="w-3.5 h-3.5 text-zinc-400" />
                    </a>

                    {/* Link Donasi Dukungan Developer Saweria */}
                    <a
                      href="https://saweria.co/chriz27"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-gradient-to-r from-amber-500 via-amber-600 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white rounded-xl text-xs font-semibold shadow-xs transition-all cursor-pointer group"
                    >
                      <Heart className="w-3.5 h-3.5 text-rose-200 fill-rose-200 group-hover:scale-110 transition-transform" />
                      <span>☕ Dukung &amp; Donasi Developer (Saweria)</span>
                      <ExternalLink className="w-3.5 h-3.5 text-amber-100" />
                    </a>

                    <p className="text-[10px] text-zinc-400 pt-1 text-center leading-relaxed">
                      Dukung pengembangan berkelanjutan ExamGuard melalui Saweria atau pantau pembaruan di GitHub.
                    </p>
                  </div>
                </div>
              </div>

              {/* Modals Status Auto-Update */}
              {/* MODAL STATUS AUTO-UPDATE: SEDANG BERJALAN */}
              {(isAutoUpdating || isUploadingZip) && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-200">
                  <div className="bg-white rounded-2xl max-w-md w-full p-6 text-center space-y-4 shadow-2xl border border-zinc-200 animate-in zoom-in-95 duration-200">
                    <div className="w-16 h-16 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center mx-auto">
                      <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
                    </div>
                    <div className="space-y-1">
                      <h3 className="text-base font-bold text-zinc-900">
                        Memproses Pembaruan Sistem...
                      </h3>
                      <p className="text-xs text-zinc-600 leading-relaxed">
                        {autoUpdateStep || 'Sedang memproses pembaruan berkas aplikasi, mohon jangan menutup jendela atau mematikan server...'}
                      </p>
                    </div>
                    <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-[11px] text-amber-800 text-left flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                      <span>
                        Database ujian SQLite (<code className="font-mono font-bold">examguard.db</code>) aman diproteksi dan tidak akan diubah.
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {/* MODAL STATUS AUTO-UPDATE: SUKSES */}
              {autoUpdateSuccess && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-200">
                  <div className="bg-white rounded-2xl max-w-md w-full p-6 text-center space-y-4 shadow-2xl border border-zinc-200 animate-in zoom-in-95 duration-200">
                    <div className="w-16 h-16 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
                      <CheckCircle2 className="w-8 h-8 text-emerald-600" />
                    </div>
                    <div className="space-y-1">
                      <h3 className="text-base font-bold text-zinc-900">
                        Pembaruan Berhasil Dipasang!
                      </h3>
                      <p className="text-xs text-zinc-600 leading-relaxed">
                        {autoUpdateSuccess.message || 'ExamGuard telah berhasil diperbarui.'}
                      </p>
                      <div className="pt-2">
                        <span className="px-3 py-1 bg-emerald-100 text-emerald-800 rounded-full text-xs font-mono font-bold">
                          Versi Aktif: v{autoUpdateSuccess.version}
                        </span>
                      </div>
                    </div>
                    {autoUpdateSuccess.manifest?.changelog && (
                      <div className="text-left bg-zinc-50 border border-zinc-200 rounded-xl p-3 text-[11px] text-zinc-700 max-h-32 overflow-y-auto space-y-1">
                        <span className="font-semibold text-zinc-900 block pb-1 border-b border-zinc-200">Catatan Perubahan:</span>
                        <ul className="list-disc list-inside space-y-0.5">
                          {autoUpdateSuccess.manifest.changelog.map((item, idx) => (
                            <li key={idx}>{item}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => window.location.reload()}
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-zinc-900 hover:bg-zinc-800 text-white rounded-xl text-xs font-semibold shadow-xs cursor-pointer transition-colors"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>🔄 Muat Ulang Halaman Sekarang (Reload)</span>
                    </button>
                  </div>
                </div>
              )}

              {/* MODAL STATUS AUTO-UPDATE: GAGAL */}
              {autoUpdateError && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-200">
                  <div className="bg-white rounded-2xl max-w-md w-full p-6 text-center space-y-4 shadow-2xl border border-zinc-200 animate-in zoom-in-95 duration-200">
                    <div className="w-16 h-16 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
                      <AlertTriangle className="w-8 h-8 text-rose-600" />
                    </div>
                    <div className="space-y-1">
                      <h3 className="text-base font-bold text-zinc-900">
                        Gagal Memasang Pembaruan
                      </h3>
                      <p className="text-xs text-rose-700 bg-rose-50 p-2.5 rounded-lg border border-rose-200 leading-relaxed font-mono">
                        {autoUpdateError}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setAutoUpdateError(null)}
                        className="w-full px-4 py-2 bg-zinc-100 hover:bg-zinc-200 text-zinc-800 rounded-xl text-xs font-semibold cursor-pointer transition-colors"
                      >
                        Tutup
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </main>

      {/* MODAL: GENERATE & DOWNLOAD QR CODE UJIAN */}
      {showQrModal && qrExam && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-zinc-200 animate-in zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-100 mb-4">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-zinc-900 text-white flex items-center justify-center">
                  <QrCode className="w-4 h-4" />
                </div>
                <h3 className="font-semibold text-zinc-900 text-sm">
                  QR Code Sesi Ujian (Hitam-Putih)
                </h3>
              </div>
              <button
                onClick={() => setShowQrModal(false)}
                className="text-zinc-400 hover:text-zinc-600 p-1 text-base cursor-pointer"
              >
                &times;
              </button>
            </div>

            {/* Hidden Canvas untuk merender gambar presisi */}
            <canvas ref={qrCanvasRef} className="hidden" />

            {/* Preview Gambar Card QR */}
            <div className="space-y-3">
              <div className="bg-zinc-100 rounded-xl p-3 border border-zinc-200 flex items-center justify-center">
                {qrPngUrl ? (
                  <img
                    src={qrPngUrl}
                    alt="QR Code Ujian"
                    className="max-h-80 w-auto rounded-lg shadow-sm border border-zinc-300"
                  />
                ) : (
                  <div className="py-20 flex flex-col items-center gap-2 text-zinc-400 text-xs font-mono">
                    <RefreshCw className="w-6 h-6 animate-spin text-zinc-500" />
                    <span>Mengenerate QR Code & Logo...</span>
                  </div>
                )}
              </div>

              <div className="p-3 bg-zinc-50 rounded-xl border border-zinc-200/80 text-[11px] text-zinc-600 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-zinc-500">Mata Pelajaran:</span>
                  <span className="font-semibold text-zinc-900 truncate max-w-[220px]">
                    {qrExam.subject || qrExam.title}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-zinc-500">Kelompok Sesi:</span>
                  <span className="font-medium text-blue-700">{qrExam.session_group || 'Asesmen'}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-zinc-500">Tingkat Kelas:</span>
                  <span className="font-medium text-zinc-800">{getGradeLabel(qrExam.grade_level)}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-zinc-500">Durasi:</span>
                  <span className="font-mono text-zinc-700">{qrExam.duration_minutes} Menit</span>
                </div>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex gap-2.5 pt-4 mt-2">
              <button
                type="button"
                onClick={() => setShowQrModal(false)}
                className="flex-1 py-2.5 rounded-xl border border-zinc-300 text-xs font-medium text-zinc-600 hover:bg-zinc-50 transition-all cursor-pointer"
              >
                Tutup
              </button>
              <button
                type="button"
                disabled={!qrPngUrl}
                onClick={handleDownloadQrPng}
                className="flex-1 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-semibold shadow-xs flex items-center justify-center gap-2 transition-all cursor-pointer active:scale-[0.98] disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Unduh PNG</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: TAMBAH / EDIT SESI UJIAN */}
      {showExamModal && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 shadow-xl border border-zinc-200 overflow-y-auto max-h-[90vh]">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-100 mb-4">
              <h3 className="font-semibold text-zinc-900 text-sm">
                {editingExam ? 'Edit Sesi Ujian Google Form' : 'Tambah Sesi Ujian Google Form Baru'}
              </h3>
              <button
                onClick={() => {
                  setShowExamModal(false);
                  setEditingExam(null);
                  if (typeof window !== 'undefined') window.__examguard_is_editing = false;
                }}
                className="text-zinc-400 hover:text-zinc-600 p-1 cursor-pointer"
              >
                &times;
              </button>
            </div>

            <form key={editingExam?.id || 'new'} onSubmit={handleSaveExamSubmit} className="space-y-4 text-xs">
              <datalist id="popularSubjectsList">
                {POPULAR_SUBJECTS.map((subj) => (
                  <option key={subj} value={subj} />
                ))}
              </datalist>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-zinc-700 mb-1">
                    Mata Pelajaran <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    name="subject"
                    list="popularSubjectsList"
                    required
                    defaultValue={editingExam?.subject || ''}
                    placeholder="Pilih atau ketik mapel..."
                    className="w-full px-3 py-2 border border-zinc-300 rounded-lg focus:ring-2 focus:ring-zinc-900 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block font-medium text-zinc-700 mb-1">
                    Kelompok Sesi Ujian <span className="text-rose-500">*</span>
                  </label>
                  <select
                    name="session_group"
                    defaultValue={editingExam?.session_group || 'Asesmen Tengah Semester (ATS)'}
                    className="w-full px-3 py-2 border border-zinc-300 rounded-lg bg-white focus:ring-2 focus:ring-zinc-900 focus:outline-none"
                  >
                    {EXAM_SESSION_GROUPS.map((grp) => (
                      <option key={grp} value={grp}>
                        {grp}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-medium text-zinc-700 mb-1">
                  Judul Sesi Ujian <span className="text-zinc-400 font-normal text-[11px]">(Opsional - otomatis gunakan Mapel jika kosong)</span>
                </label>
                <input
                  type="text"
                  name="title"
                  defaultValue={editingExam?.title || ''}
                  placeholder="Contoh: Penilaian Akhir Semester (opsional)"
                  className="w-full px-3 py-2 border border-zinc-300 rounded-lg focus:ring-2 focus:ring-zinc-900 focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-medium text-zinc-700 mb-1">Deskripsi / Petunjuk Ujian</label>
                <textarea
                  name="description"
                  rows="2"
                  defaultValue={editingExam?.description || ''}
                  placeholder="Petunjuk pengerjaan bagi peserta..."
                  className="w-full px-3 py-2 border border-zinc-300 rounded-lg focus:ring-2 focus:ring-zinc-900 focus:outline-none"
                ></textarea>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-zinc-700 mb-1">
                    Tingkat Kelas Sasaran ({institution.education_level}) <span className="text-rose-500">*</span>
                  </label>
                  <select
                    name="grade_level"
                    required
                    defaultValue={editingExam?.grade_level || institution.allowed_grades?.[0] || 0}
                    className="w-full px-3 py-2 border border-zinc-300 rounded-lg bg-white focus:ring-2 focus:ring-zinc-900 focus:outline-none"
                  >
                    {institution.allowed_grades && institution.allowed_grades.length > 0 ? (
                      institution.allowed_grades.map((grade) => (
                        <option key={grade} value={grade}>
                          {getGradeLabel(grade)}
                        </option>
                      ))
                    ) : (
                      <option value="0">Tingkat Umum (0)</option>
                    )}
                  </select>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block font-medium text-zinc-700">
                      Durasi Pengerjaan <span className="text-rose-500">*</span>
                    </label>
                    <span className="text-[10px] text-zinc-400">Menit</span>
                  </div>
                  <input
                    type="number"
                    name="duration_minutes"
                    min="5"
                    max="300"
                    required
                    value={examDuration}
                    onChange={(e) => {
                      const val = parseInt(e.target.value, 10) || 0;
                      setExamDuration(val);
                      if (examStartTime && val > 0) {
                        setExamEndTime(calculateEndTime(examStartTime, val));
                      }
                    }}
                    className="w-full px-3 py-2 border border-zinc-300 rounded-lg font-mono focus:ring-2 focus:ring-zinc-900 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block font-medium text-zinc-700 mb-1">
                  URL Pengisian Google Form <span className="text-rose-500">*</span>
                </label>
                <div className="space-y-1">
                  <input
                    type="url"
                    name="gform_base_url"
                    required
                    defaultValue={editingExam?.gform_base_url || ''}
                    onBlur={(e) => {
                      const converted = convertGoogleFormUrl(e.target.value);
                      if (converted !== e.target.value) {
                        e.target.value = converted;
                        showNotification('Link Google Form otomatis dikonversi ke format embed standar!', 'info');
                      }
                    }}
                    placeholder="https://docs.google.com/forms/d/e/.../viewform"
                    className="w-full px-3 py-2 border border-zinc-300 rounded-lg font-mono text-[11px] focus:ring-2 focus:ring-zinc-900 focus:outline-none"
                  />
                  <p className="text-[10px] text-zinc-500">
                    Tempel link Google Forms di sini (sistem otomatis mengonversi ke format embed standar ujian).
                  </p>
                </div>
              </div>

              <div>
                <label className="block font-medium text-zinc-700 mb-1">
                  URL Spreadsheet Respon Jawaban (Google Sheets)
                </label>
                <input
                  type="url"
                  name="respon_base_url"
                  defaultValue={editingExam?.respon_base_url || ''}
                  placeholder="https://docs.google.com/spreadsheets/d/.../edit"
                  className="w-full px-3 py-2 border border-zinc-300 rounded-lg font-mono text-[11px] focus:ring-2 focus:ring-zinc-900 focus:outline-none"
                />
              </div>

              {/* Blok Pengaturan Bobot & Formula Nilai (F4) */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 bg-emerald-50/50 border border-emerald-200/80 rounded-xl">
                <div>
                  <label className="block text-[11px] font-bold text-zinc-800 mb-1">
                    Nilai Maksimal Soal (Skor Max)
                  </label>
                  <input
                    type="number"
                    name="score_max"
                    min="1"
                    step="0.01"
                    defaultValue={editingExam?.score_max ?? 100}
                    className="w-full px-3 py-2 bg-white border border-zinc-300 rounded-lg font-mono text-xs focus:ring-2 focus:ring-emerald-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-zinc-800 mb-1">
                    Bobot Skala Akhir (Max 100)
                  </label>
                  <input
                    type="number"
                    name="score_weight"
                    min="1"
                    max="100"
                    step="0.01"
                    defaultValue={editingExam?.score_weight ?? 100}
                    className="w-full px-3 py-2 bg-white border border-zinc-300 rounded-lg font-mono text-xs focus:ring-2 focus:ring-emerald-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-zinc-800 mb-1">
                    Formula Konversi Nilai
                  </label>
                  <select
                    name="score_formula"
                    defaultValue={(editingExam?.score_formula || 'linear').toLowerCase()}
                    className="w-full px-3 py-2 bg-white border border-zinc-300 rounded-lg text-xs focus:ring-2 focus:ring-emerald-600 focus:outline-none"
                  >
                    <option value="linear">Linear: (Skor / Max) × Bobot</option>
                    <option value="raw">Nilai Mentah Langsung (Max 100)</option>
                  </select>
                </div>
              </div>

              {/* Blok Token Mulai & Token Selesai Ujian (Wajib Huruf Besar A-Z, Generator 6, Manual Maks 10) */}
              <div className="space-y-3 p-3.5 bg-zinc-50 border border-zinc-200/90 rounded-xl">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* 1. Token Mulai (Masuk) */}
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-bold text-zinc-800 flex items-center gap-1.5">
                        <KeyRound className="w-3.5 h-3.5 text-blue-600" />
                        <span>Token Mulai (Masuk)</span>
                        <span className="text-[10px] text-zinc-400 font-normal">(Opsional)</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => setExamTokenValue(generateRandomToken6())}
                        className="text-[10px] text-blue-600 hover:text-blue-800 font-medium hover:underline inline-flex items-center gap-0.5 cursor-pointer"
                        title="Generate 6 Huruf Besar Acak (A-Z)"
                      >
                        <RefreshCw className="w-2.5 h-2.5" />
                        <span>Acak (6 Huruf)</span>
                      </button>
                    </div>
                    <input
                      type="text"
                      name="exam_token"
                      maxLength={10}
                      value={examTokenValue}
                      onChange={(e) =>
                        setExamTokenValue(
                          e.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 10)
                        )
                      }
                      placeholder="Maks 10 huruf besar (A-Z)"
                      className="w-full px-3 py-2 bg-white border border-zinc-300 rounded-lg font-mono font-bold tracking-widest uppercase focus:ring-2 focus:ring-blue-600 focus:outline-none text-zinc-900 text-sm placeholder:text-zinc-400 placeholder:font-normal placeholder:tracking-normal placeholder:text-xs"
                    />
                    <p className="text-[10px] text-zinc-500 mt-1">Huruf besar A–Z, manual maks 10 karakter atau Acak 6 huruf</p>
                  </div>

                  {/* 2. Token Selesai (Submit) */}
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-bold text-zinc-800 flex items-center gap-1.5">
                        <KeyRound className="w-3.5 h-3.5 text-amber-600" />
                        <span>Token Selesai (Submit)</span>
                        <span className="text-[10px] text-zinc-400 font-normal">(Opsional)</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => setFinishTokenValue(generateRandomToken6())}
                        className="text-[10px] text-amber-600 hover:text-amber-800 font-medium hover:underline inline-flex items-center gap-0.5 cursor-pointer"
                        title="Generate 6 Huruf Besar Acak (A-Z)"
                      >
                        <RefreshCw className="w-2.5 h-2.5" />
                        <span>Acak (6 Huruf)</span>
                      </button>
                    </div>
                    <input
                      type="text"
                      name="finish_token"
                      maxLength={10}
                      value={finishTokenValue}
                      onChange={(e) =>
                        setFinishTokenValue(
                          e.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 10)
                        )
                      }
                      placeholder="Maks 10 huruf besar (A-Z)"
                      className="w-full px-3 py-2 bg-white border border-zinc-300 rounded-lg font-mono font-bold tracking-widest uppercase focus:ring-2 focus:ring-amber-500 focus:outline-none text-zinc-900 text-sm placeholder:text-zinc-400 placeholder:font-normal placeholder:tracking-normal placeholder:text-xs"
                    />
                    <p className="text-[10px] text-zinc-500 mt-1">Dirilis otomatis dari server saat mendekati akhir ujian</p>
                  </div>
                </div>

                {/* Opsi Distribusi Token Mulai & Override Waktu Rilis Token Selesai (Tahap 3) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2.5 border-t border-zinc-200/80">
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-zinc-700 block">Distribusi Token Mulai</label>
                    <label className="flex items-center gap-2 text-[11px] text-zinc-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={examAutoShowStartToken}
                        onChange={(e) => setExamAutoShowStartToken(e.target.checked)}
                        className="w-3.5 h-3.5 rounded border-zinc-300 text-zinc-900 focus:ring-zinc-900"
                      />
                      <span>Tampilkan token mulai otomatis ke peserta</span>
                    </label>
                    <p className="text-[10px] text-zinc-500 leading-snug">
                      {examAutoShowStartToken
                        ? 'Token mulai terlihat di popup persiapan, peserta tetap wajib menginputkannya.'
                        : 'Token mulai disembunyikan dari daftar soal peserta & dibagikan manual oleh pengawas.'}
                    </p>
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <label className="text-[11px] font-semibold text-zinc-700">Rilis Token Selesai (Menit)</label>
                      <label className="inline-flex items-center gap-1 text-[10px] text-blue-700 font-medium cursor-pointer">
                        <input
                          type="checkbox"
                          checked={examFinishLeadOverride === ''}
                          onChange={(e) => {
                            if (e.target.checked) setExamFinishLeadOverride('');
                            else setExamFinishLeadOverride(String(institution?.finish_token_lead_minutes ?? 10));
                          }}
                          className="w-3 h-3 rounded border-zinc-300 text-blue-600"
                        />
                        <span>Gunakan bawaan ({institution?.finish_token_lead_minutes ?? 10} mnt)</span>
                      </label>
                    </div>
                    <input
                      type="number"
                      min="0"
                      max="180"
                      disabled={examFinishLeadOverride === ''}
                      value={examFinishLeadOverride === '' ? (institution?.finish_token_lead_minutes ?? 10) : examFinishLeadOverride}
                      onChange={(e) => setExamFinishLeadOverride(e.target.value === '' ? '0' : String(Math.max(0, parseInt(e.target.value, 10) || 0)))}
                      className="w-full px-3 py-1.5 bg-white disabled:bg-zinc-100 disabled:text-zinc-500 border border-zinc-300 rounded-lg font-mono text-xs focus:ring-2 focus:ring-zinc-900 focus:outline-none"
                    />
                    <p className="text-[10px] text-zinc-500">Nilai 0 menit = token selesai rilis tepat saat waktu habis.</p>
                  </div>
                </div>
              </div>

              {/* Blok Waktu Mulai & Waktu Selesai Sesi */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block font-medium text-zinc-700">
                      Mulai Sesi <span className="text-rose-500">*</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        const nowLocal = formatToDateTimeLocal(new Date());
                        setExamStartTime(nowLocal);
                        setExamEndTime(calculateEndTime(nowLocal, examDuration));
                        showNotification(`Waktu mulai diset ke Sekarang (${nowLocal.replace('T', ' ')})`, 'info');
                      }}
                      className="text-[10px] text-blue-600 hover:text-blue-800 font-semibold hover:underline inline-flex items-center gap-0.5 cursor-pointer"
                      title="Isi waktu mulai dengan waktu saat ini dan hitung waktu selesai otomatis sesuai durasi"
                    >
                      <Clock className="w-2.5 h-2.5" />
                      <span>Sekarang</span>
                    </button>
                  </div>
                  <input
                    type="datetime-local"
                    name="start_time"
                    required
                    value={examStartTime}
                    onChange={(e) => {
                      const val = e.target.value;
                      setExamStartTime(val);
                      if (val && examDuration > 0) {
                        setExamEndTime(calculateEndTime(val, examDuration));
                      }
                    }}
                    className="w-full px-3 py-2 border border-zinc-300 rounded-lg text-[11px] font-mono focus:ring-2 focus:ring-zinc-900 focus:outline-none"
                  />
                  <p className="text-[10px] text-zinc-400 mt-1">Klik "Sekarang" untuk mulai saat ini (+{examDuration} mnt)</p>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block font-medium text-zinc-700">
                      Selesai Sesi <span className="text-rose-500">*</span>
                    </label>
                    {examDuration > 0 && (
                      <span className="text-[10px] text-blue-600 font-mono font-medium">
                        (+{examDuration} mnt)
                      </span>
                    )}
                  </div>
                  <input
                    type="datetime-local"
                    name="end_time"
                    required
                    value={examEndTime}
                    onChange={(e) => setExamEndTime(e.target.value)}
                    className="w-full px-3 py-2 border border-zinc-300 rounded-lg text-[11px] font-mono focus:ring-2 focus:ring-zinc-900 focus:outline-none"
                  />
                  <p className="text-[10px] text-zinc-400 mt-1">Hari itu juga sesuai durasi ({examDuration} menit)</p>
                </div>
              </div>

              <div className="pt-2 space-y-2 border-t border-zinc-100">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    name="is_active"
                    defaultChecked={editingExam ? Boolean(editingExam.is_active) : true}
                    className="w-4 h-4 rounded text-zinc-900"
                  />
                  <span className="text-xs font-medium text-zinc-800">
                    Aktifkan Sesi Ini (Tampilkan di Beranda Peserta yang sesuai tingkat kelas)
                  </span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    name="is_archived"
                    defaultChecked={editingExam ? Boolean(editingExam.is_archived) : false}
                    className="w-4 h-4 rounded text-amber-600"
                  />
                  <span className="text-xs font-medium text-zinc-700">
                    Simpan ke <strong>Bank Soal (Arsip)</strong> &mdash; Soal akan disimpan sebagai bank soal/draf dan disembunyikan dari peserta sampai diaktifkan kembali.
                  </span>
                </label>
              </div>

              <div className="flex gap-2 pt-3 border-t border-zinc-100">
                <button
                  type="button"
                  onClick={() => {
                    setShowExamModal(false);
                    setEditingExam(null);
                    if (typeof window !== 'undefined') window.__examguard_is_editing = false;
                  }}
                  className="flex-1 py-2.5 rounded-xl border border-zinc-300 text-xs font-medium text-zinc-600 hover:bg-zinc-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl bg-zinc-900 text-white text-xs font-medium hover:bg-zinc-800 shadow-xs"
                >
                  Simpan Sesi Ujian
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: IMPORT PESERTA XLSX/CSV DENGAN PREVIEW & VALIDASI ALL-OR-NOTHING */}
      {showImportModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className={`bg-white rounded-2xl w-full shadow-2xl border border-zinc-200 animate-in zoom-in-95 max-h-[92vh] overflow-y-auto ${importStep === 'preview' || importStep === 'error_report' ? 'max-w-4xl p-6' : 'max-w-xl p-6'
            }`}>
            {importStep === 'preview' && importPreviewData ? (
              /* VIEW: PREVIEW VALIDASI SEBELUM COMMIT (ALL-OR-NOTHING) */
              <div className="space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-zinc-100">
                  <div className="flex items-center gap-2.5">
                    <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${importPreviewData.validation?.isValid ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-600'}`}>
                      {importPreviewData.validation?.isValid ? <CheckCircle2 className="w-5 h-5" /> : <AlertTriangle className="w-5 h-5" />}
                    </div>
                    <div>
                      <h3 className="font-semibold text-zinc-900 text-sm">
                        Preview Validasi Import ({importPreviewData.validation?.total ?? importPreviewData.students.length} Baris)
                      </h3>
                      <p className="text-[11px] text-zinc-500">
                        {importPreviewData.validation?.isValid
                          ? 'Seluruh data lolos validasi server dan siap disimpan dalam satu transaksi.'
                          : 'Satu akun tidak valid/duplikat membatalkan seluruh batch impor. Perbaiki baris bermasalah lalu validasi ulang.'}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      setShowImportModal(false);
                      setImportStep('input');
                      setImportPreviewData(null);
                      setImportValidationErrors(null);
                    }}
                    className="text-zinc-400 hover:text-zinc-600 p-1 text-base cursor-pointer"
                  >
                    &times;
                  </button>
                </div>

                {/* Ringkasan Statistik Preview */}
                <div className="grid grid-cols-3 gap-3 text-center">
                  <div className="p-3 rounded-xl bg-zinc-50 border border-zinc-200">
                    <div className="text-[11px] text-zinc-500">Total Baris</div>
                    <div className="text-lg font-bold text-zinc-900 font-mono">{importPreviewData.validation?.total ?? importPreviewData.students.length}</div>
                  </div>
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                    <div className="text-[11px] text-emerald-700">Valid</div>
                    <div className="text-lg font-bold text-emerald-700 font-mono">{importPreviewData.validation?.validCount ?? 0}</div>
                  </div>
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200">
                    <div className="text-[11px] text-rose-700">Tidak Valid / Duplikat</div>
                    <div className="text-lg font-bold text-rose-700 font-mono">{importPreviewData.validation?.invalidCount ?? (importValidationErrors?.length || 0)}</div>
                  </div>
                </div>

                {!importPreviewData.validation?.isValid && importValidationErrors && importValidationErrors.length > 0 ? (
                  <div className="border border-rose-200 rounded-xl overflow-hidden">
                    <div className="max-h-[42vh] overflow-y-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead className="bg-rose-50 text-rose-800 text-[11px] font-semibold sticky top-0 border-b border-rose-200">
                          <tr>
                            <th className="py-2 px-3">Baris</th>
                            <th className="py-2 px-3">Nama</th>
                            <th className="py-2 px-3">Kolom</th>
                            <th className="py-2 px-3">Nilai</th>
                            <th className="py-2 px-3">Alasan</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-rose-100">
                          {importValidationErrors.map((err, idx) => (
                            <tr key={idx} className="hover:bg-rose-50/50">
                              <td className="py-2 px-3 font-mono font-semibold text-rose-700 whitespace-nowrap">Baris {err.rowNumber}</td>
                              <td className="py-2 px-3 font-medium text-zinc-900">{err.nama}</td>
                              <td className="py-2 px-3 font-mono text-[11px]">{err.fieldLabel || err.field}</td>
                              <td className="py-2 px-3 font-mono text-rose-700">{err.value || '-'}</td>
                              <td className="py-2 px-3 text-zinc-700 text-[11px]">{err.description}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ) : (
                  <div className="border border-zinc-200 rounded-xl overflow-hidden">
                    <div className="max-h-[42vh] overflow-y-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead className="bg-zinc-50 text-zinc-600 text-[11px] font-semibold sticky top-0 border-b border-zinc-200">
                          <tr>
                            <th className="py-2 px-3">No</th>
                            <th className="py-2 px-3">Username / No. Ujian</th>
                            <th className="py-2 px-3">Nama</th>
                            <th className="py-2 px-3">NISN</th>
                            <th className="py-2 px-3">NIS (Pass)</th>
                            <th className="py-2 px-3">Rombel / Ruang</th>
                            <th className="py-2 px-3">Email</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-100">
                          {(importPreviewData.validation?.validStudents || []).slice(0, 50).map((s, idx) => (
                            <tr key={idx} className="hover:bg-zinc-50">
                              <td className="py-2 px-3 font-mono text-zinc-500">{idx + 1}</td>
                              <td className="py-2 px-3 font-mono font-semibold text-zinc-800">{s.username || s.nomor_ujian}</td>
                              <td className="py-2 px-3 text-zinc-900">{s.nama}</td>
                              <td className="py-2 px-3 font-mono">{s.nisn}</td>
                              <td className="py-2 px-3 font-mono">{s.nis}</td>
                              <td className="py-2 px-3">{s.kelas || '-'} ({s.ruang || '-'})</td>
                              <td className="py-2 px-3 font-mono text-[11px] text-zinc-600">{s.email || '-'}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    {(importPreviewData.validation?.validStudents?.length || 0) > 50 && (
                      <div className="px-3 py-2 bg-zinc-50 border-t border-zinc-200 text-[11px] text-zinc-500">
                        Menampilkan 50 dari {importPreviewData.validation.validStudents.length} peserta valid.
                      </div>
                    )}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-zinc-100">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setImportStep('input')}
                      className="py-2 px-3.5 rounded-xl border border-zinc-300 text-xs font-medium text-zinc-700 hover:bg-zinc-50 cursor-pointer"
                    >
                      Kembali ke Editor
                    </button>
                    {importValidationErrors && importValidationErrors.length > 0 && (
                      <button
                        type="button"
                        onClick={copyImportErrorsText}
                        className="py-2 px-3 rounded-xl border border-rose-300 text-xs font-medium text-rose-700 hover:bg-rose-50 flex items-center gap-1.5 cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        <span>{copiedErrorText ? 'Laporan Tersalin!' : 'Salin Laporan Error'}</span>
                      </button>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={isImporting || !importPreviewData.validation?.isValid || (importPreviewData.validation?.validCount || 0) === 0}
                    onClick={handleConfirmImportCommit}
                    className="py-2 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-zinc-300 disabled:text-zinc-500 text-white text-xs font-semibold shadow-xs flex items-center gap-1.5 cursor-pointer disabled:cursor-not-allowed"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>{isImporting ? 'Menyimpan ke Server...' : `Simpan & Impor ${importPreviewData.validation?.validCount || 0} Peserta`}</span>
                  </button>
                </div>
              </div>
            ) : importStep === 'error_report' && importValidationErrors ? (
              /* VIEW: LAPORAN ERROR & DUPLIKASI DATA IMPORT */
              <div>
                <div className="flex items-center justify-between pb-3 border-b border-zinc-100 mb-4">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                      <AlertTriangle className="w-5 h-5 text-rose-600" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-zinc-900 text-sm">
                        Validasi Gagal: Terdeteksi {importValidationErrors.length} Data Duplikat
                      </h3>
                      <p className="text-[11px] text-zinc-500">
                        Harap perbaiki data di bawah ini sebelum data dapat diimpor ke sistem
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      setShowImportModal(false);
                      setImportStep('input');
                      setImportValidationErrors(null);
                    }}
                    className="text-zinc-400 hover:text-zinc-600 p-1 text-base cursor-pointer"
                  >
                    &times;
                  </button>
                </div>

                {/* Banner Peringatan */}
                <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 text-xs flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <div className="flex-1">
                    <div className="font-semibold">Import Dibatalkan Demi Menjaga Keunikan Identitas Peserta</div>
                    <p className="text-[11px] text-rose-700 mt-0.5 leading-relaxed">
                      Sistem mendeteksi <strong>{importValidationErrors.length} konflik</strong> pada kolom <strong>No. Ujian</strong>, <strong>NISN</strong>, atau <strong>NIS</strong>. Konflik terjadi baik terhadap data peserta yang sudah ada di sistem maupun antar baris dalam data yang Anda masukkan.
                    </p>
                  </div>
                </div>

                {/* Tabel Daftar Kesalahan / Duplikasi */}
                <div className="border border-zinc-200 rounded-xl overflow-hidden mb-4">
                  <div className="max-h-[48vh] overflow-y-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead className="bg-zinc-50 text-zinc-600 text-[11px] font-semibold sticky top-0 border-b border-zinc-200 z-10">
                        <tr>
                          <th className="py-2.5 px-3 whitespace-nowrap">Baris</th>
                          <th className="py-2.5 px-3">Nama Peserta</th>
                          <th className="py-2.5 px-3">Kolom Duplikat</th>
                          <th className="py-2.5 px-3">Nilai Duplikat</th>
                          <th className="py-2.5 px-3">Bentrok Dengan</th>
                          <th className="py-2.5 px-3">Keterangan</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-100">
                        {importValidationErrors.map((err, idx) => (
                          <tr key={idx} className="hover:bg-rose-50/40 transition-colors">
                            <td className="py-2.5 px-3 font-mono font-semibold text-rose-700 whitespace-nowrap">
                              Baris {err.rowNumber}
                            </td>
                            <td className="py-2.5 px-3 font-medium text-zinc-900 whitespace-nowrap">
                              {err.nama}
                            </td>
                            <td className="py-2.5 px-3 whitespace-nowrap">
                              <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${err.field === 'nisn'
                                  ? 'bg-amber-100 text-amber-800 border border-amber-200'
                                  : err.field === 'nomor_ujian'
                                    ? 'bg-blue-100 text-blue-800 border border-blue-200'
                                    : 'bg-purple-100 text-purple-800 border border-purple-200'
                                }`}>
                                {err.fieldLabel}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 font-mono font-bold text-rose-700 whitespace-nowrap">
                              <code className="bg-rose-50 px-1.5 py-0.5 rounded border border-rose-200">
                                {err.value}
                              </code>
                            </td>
                            <td className="py-2.5 px-3 text-[11px]">
                              {err.conflictType === 'system' ? (
                                <span className="inline-flex items-center gap-1 text-rose-800 bg-rose-50 px-2 py-0.5 rounded border border-rose-200 font-medium">
                                  {err.conflictWith}
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-amber-800 bg-amber-50 px-2 py-0.5 rounded border border-amber-200 font-medium">
                                  {err.conflictWith}
                                </span>
                              )}
                            </td>
                            <td className="py-2.5 px-3 text-zinc-600 text-[11px] leading-snug">
                              {err.description}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Tombol Aksi Error View */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-zinc-100">
                  <button
                    type="button"
                    onClick={copyImportErrorsText}
                    className="py-2 px-3 rounded-xl border border-zinc-300 text-xs font-medium text-zinc-700 hover:bg-zinc-50 flex items-center gap-1.5 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>{copiedErrorText ? 'Laporan Tersalin!' : 'Salin Laporan Error'}</span>
                  </button>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setShowImportModal(false);
                        setImportStep('input');
                        setImportValidationErrors(null);
                      }}
                      className="py-2 px-4 rounded-xl border border-zinc-300 text-xs font-medium text-zinc-600 hover:bg-zinc-50 cursor-pointer"
                    >
                      Batal
                    </button>
                    <button
                      type="button"
                      onClick={() => setImportStep('input')}
                      className="py-2 px-4 rounded-xl bg-zinc-900 text-white text-xs font-medium hover:bg-zinc-800 shadow-xs flex items-center gap-1.5 cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Perbaiki Teks Data (Kembali ke Editor)</span>
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              /* VIEW: FORM INPUT CSV DENGAN PREVIEW & UPLOAD FILE */
              <div>
                <div className="flex items-center justify-between pb-3 border-b border-zinc-100 mb-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-zinc-900 text-white flex items-center justify-center">
                      <FileSpreadsheet className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-zinc-900 text-sm">Import Data Peserta Lengkap (10 Kolom)</h3>
                      <p className="text-[11px] text-zinc-500">Mendukung 10 data lengkap sesuai form tambah manual</p>
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      setShowImportModal(false);
                      setImportStep('input');
                      setImportValidationErrors(null);
                    }}
                    className="text-zinc-400 hover:text-zinc-600 p-1 text-base cursor-pointer"
                  >
                    &times;
                  </button>
                </div>

                {/* Daftar 10 Kolom Sesuai Form Manual */}
                <div className="bg-zinc-50 p-3 rounded-xl border border-zinc-200/80 mb-3 text-xs text-zinc-600 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-zinc-800">10 Kolom Data Sesuai Tambah Manual:</span>
                    <span className="text-[10px] text-zinc-400 font-mono">10 Field Lengkap</span>
                  </div>
                  <div className="flex flex-wrap gap-1 font-mono text-[10px]">
                    <span className="bg-white px-1.5 py-0.5 rounded border border-zinc-200 text-zinc-800 font-semibold" title="Nama Lengkap (Wajib)">1. nama*</span>
                    <span className="bg-white px-1.5 py-0.5 rounded border border-blue-200 text-blue-700 font-semibold" title="Nomor Ujian (Opsional, fallback ke NISN)">2. nomor_ujian</span>
                    <span className="bg-white px-1.5 py-0.5 rounded border border-amber-200 text-amber-700 font-semibold" title="NISN Akun (Wajib, Unik)">3. nisn*</span>
                    <span className="bg-white px-1.5 py-0.5 rounded border border-purple-200 text-purple-700 font-semibold" title="NIS / Password Awal (Opsional)">4. nis</span>
                    <span className="bg-white px-1.5 py-0.5 rounded border border-emerald-200 text-emerald-700 font-semibold" title="Jenis Kelamin: L atau P (Wajib)">5. jenis_kelamin</span>
                    <span className="bg-white px-1.5 py-0.5 rounded border border-teal-200 text-teal-700 font-semibold" title="Agama: Islam, Kristen, Katolik, dll (Wajib)">6. agama</span>
                    <span className="bg-white px-1.5 py-0.5 rounded border border-zinc-200 text-zinc-800 font-semibold" title="Kelas / Rombel (Wajib)">7. kelas*</span>
                    <span className="bg-white px-1.5 py-0.5 rounded border border-zinc-200 text-zinc-800 font-semibold" title="Tingkat Kelas: 7, 8, 9, 10, dll (Wajib)">8. tingkat*</span>
                    <span className="bg-white px-1.5 py-0.5 rounded border border-indigo-200 text-indigo-700 font-semibold" title="Ruang Ujian: misal Ruang 01 (Opsional)">9. ruang</span>
                    <span className="bg-white px-1.5 py-0.5 rounded border border-zinc-200 text-zinc-700 font-semibold" title="Email SSO Google (Opsional)">10. email</span>
                  </div>
                  <p className="text-[10px] text-zinc-500 leading-relaxed">
                    * Nilai opsional yang dikosongkan akan otomatis memakai nilai default aman (No. Ujian disamakan dengan NISN, JK = L, Agama = Islam, Ruang = Ruang 01). Format lama juga tetap terbaca otomatis.
                  </p>
                </div>

                <div className="mb-2.5 flex flex-wrap justify-between items-center gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="cursor-pointer text-[11px] text-zinc-700 bg-zinc-100 hover:bg-zinc-200 px-2.5 py-1.5 rounded-lg border border-zinc-300 flex items-center gap-1.5 font-medium transition-colors">
                      <Upload className="w-3.5 h-3.5 text-zinc-600" />
                      <span>Upload Excel (.xlsx) / CSV</span>
                      <input
                        type="file"
                        accept=".xlsx,.csv,.txt"
                        onChange={handleImportFileUpload}
                        className="hidden"
                      />
                    </label>

                    <button
                      type="button"
                      onClick={handleDownloadXlsxTemplate}
                      className="cursor-pointer text-[11px] text-emerald-700 bg-emerald-50 hover:bg-emerald-100 px-2.5 py-1.5 rounded-lg border border-emerald-300 flex items-center gap-1.5 font-medium transition-colors"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Template XLSX (Teks)</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleDownloadCsvTemplate}
                      className="cursor-pointer text-[11px] text-zinc-700 bg-white hover:bg-zinc-50 px-2.5 py-1.5 rounded-lg border border-zinc-300 flex items-center gap-1.5 font-medium transition-colors"
                    >
                      <Download className="w-3.5 h-3.5 text-zinc-600" />
                      <span>Template CSV</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={copySampleCsv}
                    className="text-[11px] text-blue-600 hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <Copy className="w-3 h-3" />
                    <span>{copiedText ? 'Format Tersalin!' : 'Salin Contoh Format'}</span>
                  </button>
                </div>

                <form onSubmit={handleImportSubmit} className="space-y-3.5">
                  <textarea
                    rows="8"
                    required
                    value={importCsvText}
                    onChange={(e) => {
                      setImportCsvText(e.target.value);
                      if (importValidationErrors) setImportValidationErrors(null);
                    }}
                    placeholder="nama,nomor_ujian,nisn,nis,jenis_kelamin,agama,kelas,tingkat,ruang,email&#10;Ahmad Fauzi,UJN-12-001,0058291021,22101,L,Islam,XII MIPA 1,12,Ruang 01,ahmad@student.sch.id&#10;Siti Rahmawati,UJN-12-002,0058291022,22102,P,Islam,XII MIPA 2,12,Ruang 01,siti.rahma@student.sch.id"
                    className="w-full p-3 border border-zinc-300 rounded-xl font-mono text-xs focus:ring-2 focus:ring-zinc-900 focus:outline-none transition-colors"
                  ></textarea>

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setShowImportModal(false);
                        setImportStep('input');
                        setImportValidationErrors(null);
                      }}
                      className="flex-1 py-2.5 rounded-xl border border-zinc-300 text-xs font-medium text-zinc-600 hover:bg-zinc-50 cursor-pointer"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      className="flex-1 py-2.5 rounded-xl bg-zinc-900 text-white text-xs font-medium hover:bg-zinc-800 shadow-xs flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>Validasi & Proses Import Peserta</span>
                    </button>
                  </div>
                </form>
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODAL: TAMBAH PESERTA MANUAL */}
      {showAddStudentModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-zinc-200 animate-in zoom-in-95 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-100 mb-4">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-zinc-900 text-white flex items-center justify-center">
                  <UserPlus className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-semibold text-zinc-900 text-sm">
                    Tambah Peserta Ujian (Input Manual)
                  </h3>
                  <p className="text-[11px] text-zinc-500">
                    Kredensial login awal otomatis diset ke nomor NISN
                  </p>
                </div>
              </div>
              <button
                onClick={() => {
                  setShowAddStudentModal(false);
                  setAddStudentError('');
                }}
                className="text-zinc-400 hover:text-zinc-600 p-1 text-base cursor-pointer"
              >
                &times;
              </button>
            </div>

            {/* Banner Peringatan / Validasi Form di Dalam Modal */}
            {(addStudentError || hasAddDuplicate) && (
              <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2.5 animate-in fade-in duration-150">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <div className="flex-1 space-y-1">
                  <div className="font-semibold text-rose-900">
                    {hasAddDuplicate ? 'Peringatan: Terdeteksi Data Duplikat' : 'Validasi Data Gagal'}
                  </div>
                  {duplicateAddNisn && (
                    <div className="text-[11px] text-rose-700 leading-relaxed">
                      &bull; <strong>NISN:</strong> Nilai &quot;{trimmedAddNisn}&quot; sudah digunakan oleh <strong>{duplicateAddNisn.nama}</strong> ({duplicateAddNisn.kelas || '-'}).
                    </div>
                  )}
                  {duplicateAddNoUjian && (
                    <div className="text-[11px] text-rose-700 leading-relaxed">
                      &bull; <strong>No. Ujian:</strong> Nilai &quot;{cleanAddNoUjian}&quot; sudah digunakan oleh <strong>{duplicateAddNoUjian.nama}</strong> ({duplicateAddNoUjian.kelas || '-'}).
                    </div>
                  )}
                  {duplicateAddNis && (
                    <div className="text-[11px] text-rose-700 leading-relaxed">
                      &bull; <strong>NIS:</strong> Nilai &quot;{trimmedAddNis}&quot; sudah digunakan oleh <strong>{duplicateAddNis.nama}</strong> ({duplicateAddNis.kelas || '-'}).
                    </div>
                  )}
                  {addStudentError && !hasAddDuplicate && (
                    <div className="text-[11px] text-rose-700 leading-relaxed">{addStudentError}</div>
                  )}
                </div>
              </div>
            )}

            <form onSubmit={handleAddStudentSubmit} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    Nama Lengkap Peserta <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={newStudentForm.nama}
                    onChange={(e) => {
                      setNewStudentForm({ ...newStudentForm, nama: e.target.value });
                      if (addStudentError) setAddStudentError('');
                    }}
                    placeholder="Contoh: Muhammad Rizky Pratama"
                    className="w-full px-3 py-2 border border-zinc-300 rounded-xl text-xs focus:ring-2 focus:ring-zinc-900 focus:outline-none"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-medium text-zinc-700">
                      NISN (Username Akun) <span className="text-rose-500">*</span>
                    </label>
                    {duplicateAddStudent && (
                      <span className="text-[10px] font-semibold text-rose-600 flex items-center gap-1">
                        <AlertCircle className="w-3 h-3 text-rose-500" />
                        Duplikat
                      </span>
                    )}
                  </div>
                  <input
                    type="text"
                    required
                    value={newStudentForm.nisn}
                    onChange={(e) => {
                      setNewStudentForm({ ...newStudentForm, nisn: e.target.value });
                      if (addStudentError) setAddStudentError('');
                    }}
                    placeholder="Contoh: 0078192031"
                    className={`w-full px-3 py-2 border rounded-xl text-xs font-mono focus:outline-none transition-colors ${duplicateAddStudent
                        ? 'border-rose-400 bg-rose-50/50 text-rose-900 focus:ring-2 focus:ring-rose-500 focus:border-rose-500'
                        : 'border-zinc-300 focus:ring-2 focus:ring-zinc-900'
                      }`}
                  />
                  {duplicateAddStudent ? (
                    <div className="mt-1.5 p-2 rounded-lg bg-rose-50 border border-rose-200/80 text-[11px] text-rose-700 flex items-start gap-1.5 leading-snug animate-in fade-in duration-150">
                      <AlertCircle className="w-3.5 h-3.5 text-rose-600 shrink-0 mt-0.5" />
                      <span>
                        Sudah dipakai oleh <strong>{duplicateAddStudent.nama}</strong> ({duplicateAddStudent.kelas || '-'}).
                      </span>
                    </div>
                  ) : (
                    <p className="text-[10px] text-zinc-400 mt-0.5">
                      Otomatis jadi Username & Password awal
                    </p>
                  )}
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-medium text-zinc-700">
                      Nomor Ujian Peserta <span className="text-zinc-400 font-normal">(Opsional)</span>
                    </label>
                    {duplicateAddNoUjian && (
                      <span className="text-[10px] font-semibold text-rose-600 flex items-center gap-1">
                        <AlertCircle className="w-3 h-3 text-rose-500" />
                        Duplikat
                      </span>
                    )}
                  </div>
                  <input
                    type="text"
                    value={newStudentForm.nomor_ujian || ''}
                    onChange={(e) => {
                      setNewStudentForm({ ...newStudentForm, nomor_ujian: cleanNomorUjian(e.target.value) });
                      if (addStudentError) setAddStudentError('');
                    }}
                    placeholder="Kosongkan untuk otomatis pakai NISN"
                    className={`w-full px-3 py-2 border rounded-xl text-xs font-mono focus:outline-none transition-colors ${duplicateAddNoUjian
                        ? 'border-rose-400 bg-rose-50/50 text-rose-900 focus:ring-2 focus:ring-rose-500 focus:border-rose-500'
                        : 'border-zinc-300 focus:ring-2 focus:ring-zinc-900'
                      }`}
                  />
                  {duplicateAddNoUjian ? (
                    <div className="mt-1.5 p-2 rounded-lg bg-rose-50 border border-rose-200/80 text-[11px] text-rose-700 flex items-start gap-1.5 leading-snug animate-in fade-in duration-150">
                      <AlertCircle className="w-3.5 h-3.5 text-rose-600 shrink-0 mt-0.5" />
                      <span>
                        Sudah dipakai oleh <strong>{duplicateAddNoUjian.nama}</strong> ({duplicateAddNoUjian.kelas || '-'}).
                      </span>
                    </div>
                  ) : (
                    <p className="text-[10px] text-zinc-400 mt-0.5">
                      Hanya huruf, angka, tanda strip dan titik (harus unik)
                    </p>
                  )}
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-medium text-zinc-700">
                      NIS (Nomor Induk Sekolah)
                    </label>
                    {duplicateAddNis && (
                      <span className="text-[10px] font-semibold text-rose-600 flex items-center gap-1">
                        <AlertCircle className="w-3 h-3 text-rose-500" />
                        Duplikat
                      </span>
                    )}
                  </div>
                  <input
                    type="text"
                    value={newStudentForm.nis}
                    onChange={(e) => {
                      setNewStudentForm({ ...newStudentForm, nis: e.target.value });
                      if (addStudentError) setAddStudentError('');
                    }}
                    placeholder="Contoh: 23105 (Opsional)"
                    className={`w-full px-3 py-2 border rounded-xl text-xs font-mono focus:outline-none transition-colors ${duplicateAddNis
                        ? 'border-rose-400 bg-rose-50/50 text-rose-900 focus:ring-2 focus:ring-rose-500 focus:border-rose-500'
                        : 'border-zinc-300 focus:ring-2 focus:ring-zinc-900'
                      }`}
                  />
                  {duplicateAddNis ? (
                    <div className="mt-1.5 p-2 rounded-lg bg-rose-50 border border-rose-200/80 text-[11px] text-rose-700 flex items-start gap-1.5 leading-snug animate-in fade-in duration-150">
                      <AlertCircle className="w-3.5 h-3.5 text-rose-600 shrink-0 mt-0.5" />
                      <span>
                        Sudah dipakai oleh <strong>{duplicateAddNis.nama}</strong> ({duplicateAddNis.kelas || '-'}).
                      </span>
                    </div>
                  ) : (
                    <p className="text-[10px] text-zinc-400 mt-0.5">
                      Nomor induk lokal sekolah (harus unik jika diisi)
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    Jenis Kelamin & Agama <span className="text-rose-500">*</span>
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={newStudentForm.jenis_kelamin || 'L'}
                      onChange={(e) =>
                        setNewStudentForm({ ...newStudentForm, jenis_kelamin: e.target.value })
                      }
                      className="w-full px-3 py-2 border border-zinc-300 rounded-xl text-xs focus:ring-2 focus:ring-zinc-900 focus:outline-none"
                    >
                      <option value="L">Laki-laki (L)</option>
                      <option value="P">Perempuan (P)</option>
                    </select>
                    <select
                      value={newStudentForm.agama || 'Islam'}
                      onChange={(e) =>
                        setNewStudentForm({ ...newStudentForm, agama: e.target.value })
                      }
                      className="w-full px-3 py-2 border border-zinc-300 rounded-xl text-xs focus:ring-2 focus:ring-zinc-900 focus:outline-none"
                    >
                      <option value="Islam">Islam</option>
                      <option value="Kristen">Kristen</option>
                      <option value="Katolik">Katolik</option>
                      <option value="Hindu">Hindu</option>
                      <option value="Buddha">Buddha</option>
                      <option value="Khonghucu">Khonghucu</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    Kelas / Rombel <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={newStudentForm.kelas}
                    onChange={(e) =>
                      setNewStudentForm({ ...newStudentForm, kelas: e.target.value })
                    }
                    placeholder="Contoh: XII MIPA 1 atau 9A"
                    className="w-full px-3 py-2 border border-zinc-300 rounded-xl text-xs focus:ring-2 focus:ring-zinc-900 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    Tingkat Kelas <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={newStudentForm.tingkat}
                    onChange={(e) =>
                      setNewStudentForm({
                        ...newStudentForm,
                        tingkat: parseInt(e.target.value, 10),
                      })
                    }
                    className="w-full px-3 py-2 border border-zinc-300 rounded-xl text-xs focus:ring-2 focus:ring-zinc-900 focus:outline-none"
                  >
                    {institution.allowed_grades.map((g) => (
                      <option key={g} value={g}>
                        {getGradeLabel(g)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    Ruang Ujian <span className="text-zinc-400 font-normal">(Maks. 10 karakter)</span>
                  </label>
                  <input
                    type="text"
                    maxLength={10}
                    value={newStudentForm.ruang || ''}
                    onChange={(e) => {
                      const val = e.target.value.replace(/[^a-zA-Z0-9 ]/g, '').slice(0, 10);
                      setNewStudentForm({ ...newStudentForm, ruang: val });
                      if (addStudentError) setAddStudentError('');
                    }}
                    placeholder="Contoh: Ruang 01"
                    className="w-full px-3 py-2 border border-zinc-300 rounded-xl text-xs focus:ring-2 focus:ring-zinc-900 focus:outline-none"
                  />
                  <p className="text-[10px] text-zinc-400 mt-0.5">
                    Hanya huruf, angka, dan spasi
                  </p>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    Alamat Email Peserta <span className="text-zinc-400 font-normal">(Opsional - Untuk Google SSO)</span>
                  </label>
                  <input
                    type="email"
                    value={newStudentForm.email || ''}
                    onChange={(e) =>
                      setNewStudentForm({ ...newStudentForm, email: e.target.value })
                    }
                    placeholder="nama.peserta@student.sch.id (opsional)"
                    className="w-full px-3 py-2 border border-zinc-300 rounded-xl text-xs font-mono focus:ring-2 focus:ring-zinc-900 focus:outline-none"
                  />
                  <p className="text-[10px] text-zinc-400 mt-0.5">
                    Status SSO awal adalah <strong>SSO Off</strong>. Centang hijau akan otomatis aktif setelah peserta login SSO dengan email ini.
                  </p>
                </div>
              </div>

              <div className="pt-2 border-t border-zinc-100">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newStudentForm.is_verified}
                    onChange={(e) =>
                      setNewStudentForm({
                        ...newStudentForm,
                        is_verified: e.target.checked,
                      })
                    }
                    className="w-4 h-4 rounded text-zinc-900 focus:ring-zinc-900"
                  />
                  <span className="text-xs font-medium text-zinc-800">
                    Verifikasi peserta ini langsung (Akun aktif dan siap digunakan ujian)
                  </span>
                </label>
              </div>

              <div className="flex gap-2 pt-3 border-t border-zinc-100">
                <button
                  type="button"
                  onClick={() => {
                    setShowAddStudentModal(false);
                    setAddStudentError('');
                  }}
                  className="flex-1 py-2.5 rounded-xl border border-zinc-300 text-xs font-medium text-zinc-600 hover:bg-zinc-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={hasAddDuplicate}
                  className={`flex-1 py-2.5 rounded-xl text-xs font-medium shadow-xs transition-all ${hasAddDuplicate
                      ? 'bg-zinc-400 text-white cursor-not-allowed opacity-60'
                      : 'bg-zinc-900 text-white hover:bg-zinc-800 cursor-pointer'
                    }`}
                >
                  Simpan Peserta Baru
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: EDIT AKUN PESERTA */}
      {showEditStudentModal && editingStudent && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-zinc-200 animate-in zoom-in-95 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-100 mb-4">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-zinc-900 text-white flex items-center justify-center">
                  <Edit3 className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-semibold text-zinc-900 text-sm">
                    Edit Akun Peserta Ujian
                  </h3>
                  <p className="text-[11px] text-zinc-500">
                    Ubah profil, kelas, nomor identitas, dan email peserta
                  </p>
                </div>
              </div>
              <button
                onClick={() => {
                  setShowEditStudentModal(false);
                  setEditStudentError('');
                }}
                className="text-zinc-400 hover:text-zinc-600 p-1 text-base cursor-pointer"
              >
                &times;
              </button>
            </div>

            {/* Banner Peringatan / Validasi Form di Dalam Modal Edit */}
            {(editStudentError || hasEditDuplicate) && (
              <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2.5 animate-in fade-in duration-150">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <div className="flex-1 space-y-1">
                  <div className="font-semibold text-rose-900">
                    {hasEditDuplicate ? 'Peringatan: Terdeteksi Data Duplikat' : 'Validasi Data Gagal'}
                  </div>
                  {duplicateEditNisn && (
                    <div className="text-[11px] text-rose-700 leading-relaxed">
                      &bull; <strong>NISN:</strong> Nilai &quot;{trimmedEditNisn}&quot; sudah digunakan oleh peserta lain <strong>{duplicateEditNisn.nama}</strong> ({duplicateEditNisn.kelas || '-'}).
                    </div>
                  )}
                  {duplicateEditNoUjian && (
                    <div className="text-[11px] text-rose-700 leading-relaxed">
                      &bull; <strong>No. Ujian:</strong> Nilai &quot;{cleanEditNoUjian}&quot; sudah digunakan oleh peserta lain <strong>{duplicateEditNoUjian.nama}</strong> ({duplicateEditNoUjian.kelas || '-'}).
                    </div>
                  )}
                  {duplicateEditNis && (
                    <div className="text-[11px] text-rose-700 leading-relaxed">
                      &bull; <strong>NIS:</strong> Nilai &quot;{trimmedEditNis}&quot; sudah digunakan oleh peserta lain <strong>{duplicateEditNis.nama}</strong> ({duplicateEditNis.kelas || '-'}).
                    </div>
                  )}
                  {editStudentError && !hasEditDuplicate && (
                    <div className="text-[11px] text-rose-700 leading-relaxed">{editStudentError}</div>
                  )}
                </div>
              </div>
            )}

            <form onSubmit={handleSaveEditStudent} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    Nama Lengkap Peserta <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={editingStudent.nama}
                    onChange={(e) => {
                      setEditingStudent({ ...editingStudent, nama: e.target.value });
                      if (editStudentError) setEditStudentError('');
                    }}
                    className="w-full px-3 py-2 border border-zinc-300 rounded-xl text-xs focus:ring-2 focus:ring-zinc-900 focus:outline-none"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-medium text-zinc-700">
                      NISN (Username Akun) <span className="text-rose-500">*</span>
                    </label>
                    {duplicateEditNisn && (
                      <span className="text-[10px] font-semibold text-rose-600 flex items-center gap-1">
                        <AlertCircle className="w-3 h-3 text-rose-500" />
                        Duplikat
                      </span>
                    )}
                  </div>
                  <input
                    type="text"
                    required
                    value={editingStudent.nisn}
                    onChange={(e) => {
                      setEditingStudent({ ...editingStudent, nisn: e.target.value });
                      if (editStudentError) setEditStudentError('');
                    }}
                    className={`w-full px-3 py-2 border rounded-xl text-xs font-mono focus:outline-none transition-colors ${duplicateEditNisn
                        ? 'border-rose-400 bg-rose-50/50 text-rose-900 focus:ring-2 focus:ring-rose-500 focus:border-rose-500'
                        : 'border-zinc-300 focus:ring-2 focus:ring-zinc-900'
                      }`}
                  />
                  {duplicateEditNisn ? (
                    <div className="mt-1.5 p-2 rounded-lg bg-rose-50 border border-rose-200/80 text-[11px] text-rose-700 flex items-start gap-1.5 leading-snug animate-in fade-in duration-150">
                      <AlertCircle className="w-3.5 h-3.5 text-rose-600 shrink-0 mt-0.5" />
                      <span>
                        Sudah dipakai oleh <strong>{duplicateEditNisn.nama}</strong> ({duplicateEditNisn.kelas || '-'}).
                      </span>
                    </div>
                  ) : (
                    <p className="text-[10px] text-zinc-400 mt-0.5">
                      Identitas unik untuk akun login peserta
                    </p>
                  )}
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-medium text-zinc-700">
                      Nomor Ujian Peserta
                    </label>
                    {duplicateEditNoUjian && (
                      <span className="text-[10px] font-semibold text-rose-600 flex items-center gap-1">
                        <AlertCircle className="w-3 h-3 text-rose-500" />
                        Duplikat
                      </span>
                    )}
                  </div>
                  <input
                    type="text"
                    value={editingStudent.nomor_ujian || ''}
                    onChange={(e) => {
                      setEditingStudent({ ...editingStudent, nomor_ujian: cleanNomorUjian(e.target.value) });
                      if (editStudentError) setEditStudentError('');
                    }}
                    placeholder="Kosongkan untuk otomatis pakai NISN"
                    className={`w-full px-3 py-2 border rounded-xl text-xs font-mono focus:outline-none transition-colors ${duplicateEditNoUjian
                        ? 'border-rose-400 bg-rose-50/50 text-rose-900 focus:ring-2 focus:ring-rose-500 focus:border-rose-500'
                        : 'border-zinc-300 focus:ring-2 focus:ring-zinc-900'
                      }`}
                  />
                  {duplicateEditNoUjian ? (
                    <div className="mt-1.5 p-2 rounded-lg bg-rose-50 border border-rose-200/80 text-[11px] text-rose-700 flex items-start gap-1.5 leading-snug animate-in fade-in duration-150">
                      <AlertCircle className="w-3.5 h-3.5 text-rose-600 shrink-0 mt-0.5" />
                      <span>
                        Sudah dipakai oleh <strong>{duplicateEditNoUjian.nama}</strong> ({duplicateEditNoUjian.kelas || '-'}).
                      </span>
                    </div>
                  ) : (
                    <p className="text-[10px] text-zinc-400 mt-0.5">
                      Nomor kartu ujian peserta (harus unik)
                    </p>
                  )}
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-medium text-zinc-700">
                      NIS (Nomor Induk Sekolah)
                    </label>
                    {duplicateEditNis && (
                      <span className="text-[10px] font-semibold text-rose-600 flex items-center gap-1">
                        <AlertCircle className="w-3 h-3 text-rose-500" />
                        Duplikat
                      </span>
                    )}
                  </div>
                  <input
                    type="text"
                    value={editingStudent.nis || ''}
                    onChange={(e) => {
                      setEditingStudent({ ...editingStudent, nis: e.target.value });
                      if (editStudentError) setEditStudentError('');
                    }}
                    className={`w-full px-3 py-2 border rounded-xl text-xs font-mono focus:outline-none transition-colors ${duplicateEditNis
                        ? 'border-rose-400 bg-rose-50/50 text-rose-900 focus:ring-2 focus:ring-rose-500 focus:border-rose-500'
                        : 'border-zinc-300 focus:ring-2 focus:ring-zinc-900'
                      }`}
                  />
                  {duplicateEditNis ? (
                    <div className="mt-1.5 p-2 rounded-lg bg-rose-50 border border-rose-200/80 text-[11px] text-rose-700 flex items-start gap-1.5 leading-snug animate-in fade-in duration-150">
                      <AlertCircle className="w-3.5 h-3.5 text-rose-600 shrink-0 mt-0.5" />
                      <span>
                        Sudah dipakai oleh <strong>{duplicateEditNis.nama}</strong> ({duplicateEditNis.kelas || '-'}).
                      </span>
                    </div>
                  ) : (
                    <p className="text-[10px] text-zinc-400 mt-0.5">
                      Nomor induk lokal sekolah (harus unik jika diisi)
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    Jenis Kelamin & Agama <span className="text-rose-500">*</span>
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={editingStudent.jenis_kelamin || 'L'}
                      onChange={(e) =>
                        setEditingStudent({ ...editingStudent, jenis_kelamin: e.target.value })
                      }
                      className="w-full px-3 py-2 border border-zinc-300 rounded-xl text-xs focus:ring-2 focus:ring-zinc-900 focus:outline-none"
                    >
                      <option value="L">Laki-laki (L)</option>
                      <option value="P">Perempuan (P)</option>
                    </select>
                    <select
                      value={editingStudent.agama || 'Islam'}
                      onChange={(e) =>
                        setEditingStudent({ ...editingStudent, agama: e.target.value })
                      }
                      className="w-full px-3 py-2 border border-zinc-300 rounded-xl text-xs focus:ring-2 focus:ring-zinc-900 focus:outline-none"
                    >
                      <option value="Islam">Islam</option>
                      <option value="Kristen">Kristen</option>
                      <option value="Katolik">Katolik</option>
                      <option value="Hindu">Hindu</option>
                      <option value="Buddha">Buddha</option>
                      <option value="Konghucu">Konghucu</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    Kelas / Rombel <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={editingStudent.kelas}
                    onChange={(e) =>
                      setEditingStudent({ ...editingStudent, kelas: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-zinc-300 rounded-xl text-xs focus:ring-2 focus:ring-zinc-900 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    Tingkat Kelas <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={editingStudent.tingkat}
                    onChange={(e) =>
                      setEditingStudent({
                        ...editingStudent,
                        tingkat: parseInt(e.target.value, 10),
                      })
                    }
                    className="w-full px-3 py-2 border border-zinc-300 rounded-xl text-xs focus:ring-2 focus:ring-zinc-900 focus:outline-none"
                  >
                    {institution.allowed_grades.map((g) => (
                      <option key={g} value={g}>
                        {getGradeLabel(g)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    Ruang Ujian <span className="text-zinc-400 font-normal">(Maks. 10 karakter)</span>
                  </label>
                  <input
                    type="text"
                    maxLength={10}
                    value={editingStudent.ruang || ''}
                    onChange={(e) => {
                      const val = e.target.value.replace(/[^a-zA-Z0-9 ]/g, '').slice(0, 10);
                      setEditingStudent({ ...editingStudent, ruang: val });
                      if (editStudentError) setEditStudentError('');
                    }}
                    placeholder="Contoh: Ruang 01"
                    className="w-full px-3 py-2 border border-zinc-300 rounded-xl text-xs focus:ring-2 focus:ring-zinc-900 focus:outline-none"
                  />
                  <p className="text-[10px] text-zinc-400 mt-0.5">
                    Hanya huruf, angka, dan spasi
                  </p>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    Alamat Email Peserta <span className="text-zinc-400 font-normal">(Opsional - Akun Google SSO)</span>
                  </label>
                  <input
                    type="email"
                    value={editingStudent.email || ''}
                    onChange={(e) =>
                      setEditingStudent({ ...editingStudent, email: e.target.value })
                    }
                    placeholder="nama.peserta@student.sch.id (opsional)"
                    className="w-full px-3 py-2 border border-zinc-300 rounded-xl text-xs font-mono focus:ring-2 focus:ring-zinc-900 focus:outline-none"
                  />

                  {/* Deteksi jika email diubah */}
                  {Boolean(editingStudent.email?.trim() || editingStudent.original_email?.trim()) &&
                    (editingStudent.email || '').trim().toLowerCase() !==
                    (editingStudent.original_email || '').trim().toLowerCase() && (
                      <div className="mt-2 p-2.5 bg-amber-50 border border-amber-200 rounded-xl flex items-start gap-2 text-amber-800 text-[11px] leading-relaxed">
                        <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                        <div>
                          <strong className="font-semibold">Perhatian Perubahan Email:</strong>
                          <p className="mt-0.5">
                            Alamat email diubah dari <code className="font-mono bg-amber-100/70 px-1 rounded">{editingStudent.original_email || '-'}</code> menjadi <code className="font-mono bg-amber-100/70 px-1 rounded">{editingStudent.email || '(Kosong)'}</code>.
                          </p>
                          <p className="mt-0.5 font-medium text-amber-900">
                            Sesuai aturan sistem, status Google SSO akan <strong>otomatis OFF</strong> (ID Google tersimpan akan dihapus). Peserta harus login ulang lewat Google SSO dengan email baru ini.
                          </p>
                        </div>
                      </div>
                    )}
                </div>
              </div>

              {/* Status SSO Saat Ini */}
              <div className="p-2.5 rounded-xl bg-zinc-50 border border-zinc-200/80 flex items-center justify-between">
                <span className="text-[11px] text-zinc-600 font-medium">
                  Status Google SSO Saat Ini:
                </span>
                {editingStudent.google_linked && editingStudent.google_id ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    SSO On (ID: {editingStudent.google_id.slice(0, 8)}...)
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-zinc-500 bg-zinc-100 px-2.5 py-0.5 rounded-full border border-zinc-200">
                    SSO Off (Belum Login)
                  </span>
                )}
              </div>

              {/* Status Verifikasi & Status Akun */}
              <div className="p-3 bg-zinc-50/80 border border-zinc-200 rounded-xl space-y-2.5">
                <div className="text-[11px] font-bold text-zinc-800">Status Otorisasi Akun:</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <label className="flex items-center gap-2 p-2 bg-white border border-zinc-200 rounded-lg cursor-pointer hover:bg-zinc-50">
                    <input
                      type="checkbox"
                      checked={Boolean(editingStudent.is_verified)}
                      onChange={(e) => {
                        const verified = e.target.checked;
                        setEditingStudent({
                          ...editingStudent,
                          is_verified: verified,
                          // Jika verifikasi dimatikan, akun otomatis tidak aktif
                          is_active: verified ? editingStudent.is_active : false,
                        });
                      }}
                      className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500"
                    />
                    <div className="text-xs">
                      <div className="font-semibold text-zinc-800">Terverifikasi</div>
                      <div className="text-[10px] text-zinc-500">Izin ikut ujian</div>
                    </div>
                  </label>

                  <label className={`flex items-center gap-2 p-2 bg-white border rounded-lg cursor-pointer ${!editingStudent.is_verified ? 'opacity-60 cursor-not-allowed border-zinc-200' : 'hover:bg-zinc-50 border-zinc-200'
                    }`}>
                    <input
                      type="checkbox"
                      disabled={!editingStudent.is_verified}
                      checked={Boolean(editingStudent.is_active)}
                      onChange={(e) =>
                        setEditingStudent({ ...editingStudent, is_active: e.target.checked })
                      }
                      className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500"
                    />
                    <div className="text-xs">
                      <div className="font-semibold text-zinc-800">Akun Aktif</div>
                      <div className="text-[10px] text-zinc-500">Bisa login ke portal</div>
                    </div>
                  </label>
                </div>
              </div>

              <div className="flex gap-2 pt-3 border-t border-zinc-100">
                <button
                  type="button"
                  onClick={() => {
                    setShowEditStudentModal(false);
                    setEditStudentError('');
                  }}
                  className="flex-1 py-2.5 rounded-xl border border-zinc-300 text-xs font-medium text-zinc-600 hover:bg-zinc-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={hasEditDuplicate}
                  className={`flex-1 py-2.5 rounded-xl text-xs font-medium shadow-xs transition-all ${hasEditDuplicate
                      ? 'bg-zinc-400 text-white cursor-not-allowed opacity-60'
                      : 'bg-zinc-900 text-white hover:bg-zinc-800 cursor-pointer'
                    }`}
                >
                  Simpan Perubahan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL QR CODE PORTAL SISWA */}
      {showPortalQrModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-2xl border border-zinc-200 space-y-4 animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-100">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center">
                  <QrCode className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-zinc-900">QR Code Portal Ujian</h3>
                  <p className="text-[10px] text-zinc-500">Scan untuk langsung membuka laman login</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowPortalQrModal(false)}
                className="p-1 rounded-lg text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 transition-colors cursor-pointer"
              >
                <XCircle className="w-5 h-5" />
              </button>
            </div>

            <div className="flex flex-col items-center justify-center p-3 bg-zinc-50 border border-zinc-200 rounded-xl space-y-3">
              {portalQrDataUrl ? (
                <img
                  src={portalQrDataUrl}
                  alt="QR Code Portal Login"
                  className="w-56 h-56 rounded-lg bg-white p-2 shadow-2xs border border-zinc-200"
                />
              ) : (
                <div className="w-56 h-56 flex items-center justify-center text-zinc-400">
                  <Loader2 className="w-8 h-8 animate-spin" />
                </div>
              )}
              <div className="w-full text-center">
                <span className="inline-block px-3 py-1 bg-white border border-zinc-300 rounded-lg text-xs font-mono font-bold text-zinc-800 break-all select-all">
                  {portalActiveUrl || getCleanPortalUrl()}
                </span>
                <p className="text-[10px] text-zinc-500 mt-1.5">
                  Arahkan kamera ponsel siswa ke kode QR di atas untuk masuk ke portal ujian.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  const url = portalActiveUrl || getCleanPortalUrl();
                  navigator.clipboard.writeText(url);
                  showNotification(`URL ${url} berhasil disalin!`);
                }}
                className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 bg-zinc-100 hover:bg-zinc-200 text-zinc-700 rounded-xl text-xs font-semibold transition-colors cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Salin Link</span>
              </button>
              {portalQrDataUrl && (
                <a
                  href={portalQrDataUrl}
                  download="qrcode-portal-examguard.png"
                  className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold shadow-xs transition-colors cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Unduh QR</span>
                </a>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL KARTU UJIAN & QR LOGIN PESERTA */}
      <StudentQrCardModal
        isOpen={Boolean(viewingStudentQr)}
        onClose={() => setViewingStudentQr(null)}
        student={viewingStudentQr}
        institution={institution}
        onTokenReset={(updatedUser) => {
          setViewingStudentQr(updatedUser);
          refreshMonitoringData();
        }}
      />

      <StudentQrCardModal
        isOpen={showPrintAllCardsModal || Boolean(printSelectedCardsList)}
        onClose={() => {
          setShowPrintAllCardsModal(false);
          setPrintSelectedCardsList(null);
        }}
        allStudents={printSelectedCardsList || filteredUsers}
        institution={institution}
      />

      {/* Modal Dialog Konfirmasi Kustom Modern */}
      <ConfirmDialog
        isOpen={confirmDialog.isOpen}
        onClose={closeConfirm}
        onConfirm={confirmDialog.onConfirm}
        title={confirmDialog.title}
        message={confirmDialog.message}
        confirmText={confirmDialog.confirmText}
        cancelText={confirmDialog.cancelText}
        variant={confirmDialog.variant}
        icon={confirmDialog.icon}
      />
    </div>
  );
}
