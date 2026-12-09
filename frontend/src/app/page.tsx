'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { getSocket } from '@/lib/socket';
import { attendanceApi, AttendanceLog, kiosksApi } from '@/lib/api';
import { getKioskId, getKioskName, setKioskName, setKioskToken } from '@/lib/kiosk';
import CameraFeed from '@/components/CameraFeed';
import AttendancePopup, { PopupEvent } from '@/components/AttendancePopup';
import toast from 'react-hot-toast';
import {
  Monitor,
  CheckCircle2,
  AlertCircle,
  Settings,
  Clock,
} from 'lucide-react';

export default function KioskPage() {
  const [currentTime, setCurrentTime] = useState(new Date());
  const [recentLogs, setRecentLogs] = useState<AttendanceLog[]>([]);
  const [popupEvent, setPopupEvent] = useState<PopupEvent | null>(null);
  const [socketConnected, setSocketConnected] = useState(false);
  const [kioskId, setKioskIdState] = useState<string>('');
  const [kioskNameState, setKioskNameState] = useState<string>('');
  const [isApproved, setIsApproved] = useState<boolean | null>(null);
  const [showKioskModal, setShowKioskModal] = useState(false);
  const [tempKioskName, setTempKioskName] = useState('');

  // Setup Kiosk ID & Clock
  useEffect(() => {
    const id = getKioskId();
    const name = getKioskName();
    setKioskIdState(id);
    setKioskNameState(name);
    setTempKioskName(name);

    const interval = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(interval);
  }, []);

  // Fetch Kiosk status from backend
  const refreshKioskStatus = useCallback(async (id: string) => {
    if (!id) return;
    try {
      const res = await kiosksApi.getStatus(id);
      setIsApproved(res.data.is_approved);
      if (res.data.secret_token) {
        setKioskToken(res.data.secret_token);
      }
      if (res.data.kiosk?.name) {
        setKioskNameState(res.data.kiosk.name);
      }
    } catch (e) {
      console.warn('Failed to query kiosk status:', e);
    }
  }, []);

  // Popup Deduplication & Cooldown Manager (Prevents popup spam & stuck re-triggering)
  const lastPopupTimeRef = useRef<{ [key: string]: number }>({});

  const showPopup = useCallback((event: PopupEvent) => {
    const key = `${event.mode}_${event.status}_${event.nomor_induk || event.name}`;
    const now = Date.now();
    const lastTime = lastPopupTimeRef.current[key] || 0;

    // Cooldown: 12 seconds before the exact same event can re-trigger for this user
    if (now - lastTime < 12000) {
      return;
    }

    lastPopupTimeRef.current[key] = now;
    setPopupEvent(event);
  }, []);

  const handleDismissPopup = useCallback(() => {
    if (popupEvent) {
      const key = `${popupEvent.mode}_${popupEvent.status}_${popupEvent.nomor_induk || popupEvent.name}`;
      lastPopupTimeRef.current[key] = Date.now();
    }
    setPopupEvent(null);
  }, [popupEvent]);

  // Load recent logs and kiosk status
  useEffect(() => {
    if (!kioskId) return;
    refreshKioskStatus(kioskId);

    const loadData = async () => {
      try {
        const logsRes = await attendanceApi.getLogs({ limit: 12 });
        setRecentLogs(logsRes.data.logs || []);
      } catch (err) {
        console.error('Failed to load initial data:', err);
      }
    };
    loadData();
    const interval = setInterval(loadData, 20000);
    return () => clearInterval(interval);
  }, [kioskId, refreshKioskStatus]);

  // Socket.io room binding for this kiosk
  useEffect(() => {
    if (!kioskId) return;

    const socket = getSocket();

    const joinKioskRoom = () => {
      setSocketConnected(true);
      socket.emit('kiosk:join', kioskId);
    };

    if (socket.connected) {
      joinKioskRoom();
    }

    socket.on('connect', joinKioskRoom);
    socket.on('disconnect', () => setSocketConnected(false));

    // Attendance Recorded Event
    socket.on('attendance:kiosk_event', (data: any) => {
      if (data?.log) {
        setRecentLogs((prev) => [data.log, ...prev].slice(0, 12));
        showPopup({
          id: `log_${data.log.id || Date.now()}`,
          mode: 'ATTENDANCE',
          status: 'recorded',
          name: data.log.name,
          nomor_induk: data.log.nomor_induk,
          photo_url: data.log.photo_url,
          timestamp: data.log.timestamp,
          confidence: data.log.confidence,
          message: data.message || `Presensi berhasil: ${data.log.name}`,
          is_approved: true,
        });
      }
    });

    // Inquiry Event (Check Mode)
    socket.on('attendance:inquiry', (data: any) => {
      showPopup({
        id: `inquiry_${data.user?.nomor_induk || data.user?.name}_${Date.now()}`,
        mode: 'INQUIRY',
        status: data.already_attended ? 'already_attended' : 'not_attended',
        name: data.user?.name || 'Karyawan',
        nomor_induk: data.user?.nomor_induk,
        photo_url: data.user?.photo_url,
        confidence: data.confidence,
        formatted_time: data.formatted_time,
        message: data.message,
        is_approved: false,
      });
    });

    // Kiosk status updated by admin live
    socket.on('kiosk:status_changed', (kiosk: any) => {
      if (kiosk.kiosk_id === kioskId) {
        setIsApproved(kiosk.status === 'APPROVED');
        if (kiosk.name) setKioskNameState(kiosk.name);
        if (kiosk.secret_token) setKioskToken(kiosk.secret_token);
        toast.success(`Status Kiosk diperbarui: ${kiosk.status}`);
      }
    });

    return () => {
      socket.off('connect', joinKioskRoom);
      socket.off('disconnect');
      socket.off('attendance:kiosk_event');
      socket.off('attendance:inquiry');
      socket.off('kiosk:status_changed');
    };
  }, [kioskId, showPopup]);

  const handleFacesDetected = useCallback((faces: any[]) => {
    // Verification failure feedback
    const spoofFace = faces.find((f) => f.status === 'spoof' || !f.is_real);
    if (spoofFace) {
      showPopup({
        id: `spoof_${Date.now()}`,
        mode: 'ATTENDANCE',
        status: 'spoof',
        name: 'Verifikasi Gagal',
        message: 'Arahkan wajah asli secara langsung ke kamera',
      });
      return;
    }

    // Direct inquiry handling for unapproved kiosks
    const inquiryFace = faces.find((f) => f.mode === 'INQUIRY');
    if (inquiryFace && inquiryFace.user) {
      showPopup({
        id: `inquiry_${inquiryFace.user.nomor_induk || inquiryFace.user.name}_${Date.now()}`,
        mode: 'INQUIRY',
        status: inquiryFace.already_attended ? 'already_attended' : 'not_attended',
        name: inquiryFace.user.name,
        nomor_induk: inquiryFace.user.nomor_induk,
        photo_url: inquiryFace.user.photo_url,
        confidence: inquiryFace.confidence,
        message: inquiryFace.message,
        is_approved: false,
      });
    }
  }, [showPopup]);

  const formatDate = (date: Date) =>
    date.toLocaleDateString('id-ID', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });

  const formatTime = (date: Date) =>
    date.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });

  const formatLogTime = (timestamp: string) => {
    const normalized = timestamp.replace(' ', 'T');
    const d = new Date(normalized.endsWith('Z') || normalized.includes('+') ? normalized : normalized + 'Z');
    return d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: 'Asia/Jakarta' });
  };

  const formatConfidence = (conf?: number | null) => {
    if (conf === undefined || conf === null) return '';
    const num = Number(conf);
    if (isNaN(num) || num <= 0) return '';
    const percentage = num > 1 ? num : num * 100;
    return `${Math.min(100, percentage).toFixed(0)}%`;
  };

  const getInitial = (name: string) => (name || '?').charAt(0).toUpperCase();

  const handleSaveKioskName = () => {
    if (tempKioskName.trim()) {
      setKioskName(tempKioskName.trim());
      setKioskNameState(tempKioskName.trim());
      setShowKioskModal(false);
      toast.success('Nama Kiosk disimpan');
    }
  };

  return (
    <main className="min-h-screen bg-[#F7F8FA] text-slate-900 flex flex-col select-none font-sans">
      {/* Floating Event Notification */}
      <AttendancePopup
        event={popupEvent}
        onDismiss={handleDismissPopup}
        autoDismissMs={4000}
      />

      {/* Top Navbar */}
      <header className="h-14 bg-white border-b border-slate-200 px-6 flex items-center justify-between shrink-0 z-20">
        {/* Brand Logo & Title */}
        <div className="flex items-center gap-3">
          <img src="/logo.png" alt="PUSTEKOM" className="h-8 object-contain" />
          <div className="h-5 w-px bg-slate-200 hidden sm:block" />
          <h1 className="text-sm font-semibold text-slate-900 tracking-tight">
            Sistem Presensi Kapel <span className="font-normal text-slate-500">by PUSTEKOM</span>
          </h1>
        </div>

        {/* Center: Kiosk Status Pill */}
        <div className="hidden md:flex items-center">
          <button
            onClick={() => setShowKioskModal(true)}
            className="flex items-center gap-2 px-3 py-1.5 rounded-md text-xs font-medium border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 transition-colors"
            title="Pengaturan kiosk"
          >
            <Monitor size={14} className="text-slate-500" />
            <span>{kioskNameState || kioskId}</span>
            <span className="text-slate-300">|</span>
            {isApproved === true ? (
              <span className="flex items-center gap-1 font-medium text-emerald-700">
                <CheckCircle2 size={13} />
                <span>Aktif</span>
              </span>
            ) : isApproved === false ? (
              <span className="flex items-center gap-1 font-medium text-amber-700">
                <AlertCircle size={13} />
                <span>Mode Cek</span>
              </span>
            ) : (
              <span className="text-slate-400">Memeriksa...</span>
            )}
            <Settings size={13} className="text-slate-400 ml-0.5" />
          </button>
        </div>

        {/* Right: Connection Status */}
        <div className="flex items-center gap-2 text-xs text-slate-500">
          <span
            className={`w-2 h-2 rounded-full ${
              socketConnected ? 'bg-emerald-500' : 'bg-red-500'
            }`}
          />
          <span>{socketConnected ? 'Online' : 'Offline'}</span>
        </div>
      </header>

      {/* Unapproved Kiosk Banner */}
      {isApproved === false && (
        <div className="bg-amber-50 border-b border-amber-200 px-6 py-2 flex items-center justify-between text-xs text-amber-900">
          <div className="flex items-center gap-2">
            <AlertCircle size={14} className="text-amber-600 shrink-0" />
            <span>
              Kiosk <code className="bg-amber-100 px-1.5 py-0.5 rounded font-mono font-semibold">{kioskId}</code> belum disetujui admin. Saat ini berjalan dalam mode cek status kehadiran.
            </span>
          </div>
          <button
            onClick={() => setShowKioskModal(true)}
            className="underline underline-offset-2 font-medium text-amber-800 hover:text-amber-950 shrink-0 ml-4"
          >
            Detail
          </button>
        </div>
      )}

      {/* Main Workspace */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-5 p-5 min-h-0 overflow-hidden max-w-[1600px] w-full mx-auto">
        {/* Left Column: Clock & Camera */}
        <div className="flex flex-col gap-4 min-h-0">
          {/* Clock Card */}
          <div className="bg-white border border-slate-200 rounded-lg px-5 py-4 flex items-center justify-between">
            <div className="flex items-baseline gap-2">
              <span className="text-3xl lg:text-4xl font-bold tracking-tight text-slate-900 font-mono tabular-nums">
                {formatTime(currentTime)}
              </span>
              <span className="text-xs font-medium text-slate-500">WIB</span>
            </div>

            <div className="text-xs text-slate-600 flex items-center gap-1.5">
              <Clock size={14} className="text-slate-400" />
              <span className="capitalize">{formatDate(currentTime)}</span>
            </div>
          </div>

          {/* Camera Feed */}
          <div className="flex-1 min-h-[380px] relative">
            <CameraFeed className="w-full h-full" onFacesDetected={handleFacesDetected} />
          </div>
        </div>

        {/* Right Column: Recent Attendance */}
        <div className="flex flex-col min-h-0">
          <div className="flex-1 bg-white border border-slate-200 rounded-lg flex flex-col overflow-hidden">
            {/* Header */}
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-800">
                Kehadiran Terakhir
              </span>
              <span className="text-xs font-medium text-slate-500">
                {recentLogs.length} data
              </span>
            </div>

            {/* Attendance List */}
            <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
              {recentLogs.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center p-8 text-center text-slate-400 space-y-1.5">
                  <Clock size={22} className="text-slate-300" />
                  <div className="text-xs font-medium text-slate-500">Belum ada presensi hari ini</div>
                </div>
              ) : (
                recentLogs.map((log) => (
                  <div
                    key={log.id}
                    className="px-4 py-3 hover:bg-slate-50 transition-colors flex items-center gap-3"
                  >
                    <div className="w-9 h-9 rounded-full bg-slate-100 border border-slate-200 text-slate-700 flex items-center justify-center font-semibold text-xs shrink-0 overflow-hidden">
                      {log.photo_url ? (
                        <img src={log.photo_url} alt={log.name} className="w-full h-full object-cover" />
                      ) : (
                        getInitial(log.name)
                      )}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-semibold text-slate-900 truncate">
                        {log.name}
                      </div>
                      <div className="text-[11px] text-slate-500 truncate mt-0.5">
                        {log.nomor_induk || '—'}
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="text-xs font-semibold text-slate-800 font-mono tabular-nums">
                        {formatLogTime(log.timestamp)}
                      </div>
                      {formatConfidence(log.confidence) && (
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          {formatConfidence(log.confidence)}
                        </div>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Kiosk Settings Modal */}
      {showKioskModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white border border-slate-200 rounded-lg p-6 w-full max-w-md shadow-lg space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Monitor size={16} className="text-slate-600" />
                <h3 className="font-semibold text-sm text-slate-900">Pengaturan Kiosk</h3>
              </div>
              <button
                onClick={() => setShowKioskModal(false)}
                className="text-slate-400 hover:text-slate-600 text-sm"
              >
                ✕
              </button>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-md p-3.5 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Kiosk ID</span>
                <span className="font-mono font-semibold text-slate-800">{kioskId}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Status</span>
                <span className={isApproved ? 'font-semibold text-emerald-700' : 'font-semibold text-amber-700'}>
                  {isApproved ? 'Disetujui (Aktif)' : 'Menunggu Persetujuan Admin'}
                </span>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700">
                Nama Lokasi Kiosk
              </label>
              <input
                type="text"
                value={tempKioskName}
                onChange={(e) => setTempKioskName(e.target.value)}
                placeholder="Contoh: Kiosk Lobi Utama"
                className="w-full bg-white border border-slate-300 rounded-md px-3 py-2 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-[#0051C3] focus:ring-1 focus:ring-[#0051C3]"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setShowKioskModal(false)}
                className="px-3.5 py-2 rounded-md border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Tutup
              </button>
              <button
                onClick={handleSaveKioskName}
                className="px-4 py-2 rounded-md bg-[#0051C3] hover:bg-[#0041A3] text-xs font-medium text-white"
              >
                Simpan
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
