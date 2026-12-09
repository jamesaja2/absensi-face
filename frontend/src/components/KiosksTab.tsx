'use client';

import { useState } from 'react';
import { Kiosk, kiosksApi } from '@/lib/api';
import toast from 'react-hot-toast';
import { Check, X, Edit2, Trash2 } from 'lucide-react';

interface KiosksTabProps {
  kiosks: Kiosk[];
  onRefresh: () => void;
}

export default function KiosksTab({ kiosks, onRefresh }: KiosksTabProps) {
  const [editingKiosk, setEditingKiosk] = useState<Kiosk | null>(null);
  const [editName, setEditName] = useState('');
  const [loadingId, setLoadingId] = useState<string | null>(null);

  const handleUpdateStatus = async (kioskId: string, status: 'APPROVED' | 'REJECTED' | 'PENDING') => {
    setLoadingId(kioskId);
    try {
      await kiosksApi.update(kioskId, { status });
      toast.success(`Kiosk ${status === 'APPROVED' ? 'disetujui' : 'dinonaktifkan'}`);
      onRefresh();
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Gagal mengubah status kiosk');
    } finally {
      setLoadingId(null);
    }
  };

  const handleSaveName = async () => {
    if (!editingKiosk || !editName.trim()) return;
    try {
      await kiosksApi.update(editingKiosk.kiosk_id, { name: editName.trim() });
      toast.success('Nama kiosk diperbarui');
      setEditingKiosk(null);
      onRefresh();
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Gagal menyimpan nama');
    }
  };

  const handleDelete = async (kiosk: Kiosk) => {
    if (!confirm(`Hapus kiosk "${kiosk.name || kiosk.kiosk_id}"?`)) return;
    try {
      await kiosksApi.delete(kiosk.kiosk_id);
      toast.success('Kiosk berhasil dihapus');
      onRefresh();
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Gagal menghapus kiosk');
    }
  };

  const formatLastSeen = (ts: string | null) => {
    if (!ts) return 'Belum pernah';
    return new Date(ts).toLocaleString('id-ID', {
      timeZone: 'Asia/Jakarta',
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900 tracking-tight">
            Manajemen Kiosk
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Hanya kiosk berstatus Disetujui yang dapat mencatat presensi. Kiosk lain hanya dapat memeriksa status kehadiran.
          </p>
        </div>

        <button
          onClick={onRefresh}
          className="px-3 py-1.5 bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-medium rounded-md transition-colors shrink-0"
        >
          Segarkan
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500 font-semibold">
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Nama Kiosk</th>
                <th className="py-3 px-4">Kiosk ID</th>
                <th className="py-3 px-4">IP Address</th>
                <th className="py-3 px-4">Terakhir Aktif</th>
                <th className="py-3 px-4">Hari Ini</th>
                <th className="py-3 px-4">Total</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {kiosks.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
                    Belum ada kiosk terdaftar. Buka halaman utama presensi untuk mendaftarkan perangkat baru.
                  </td>
                </tr>
              ) : (
                kiosks.map((k) => {
                  const isApproved = k.status === 'APPROVED';
                  const isPending = k.status === 'PENDING';
                  const isRejected = k.status === 'REJECTED';

                  return (
                    <tr key={k.id} className="hover:bg-slate-50 transition-colors">
                      <td className="py-2.5 px-4">
                        {isApproved && (
                          <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                            Disetujui
                          </span>
                        )}
                        {isPending && (
                          <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-amber-50 text-amber-700 border border-amber-200">
                            Pending
                          </span>
                        )}
                        {isRejected && (
                          <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-rose-50 text-rose-700 border border-rose-200">
                            Ditolak
                          </span>
                        )}
                      </td>

                      <td className="py-2.5 px-4 font-semibold text-slate-900">
                        <div className="flex items-center gap-2">
                          <span>{k.name}</span>
                          <button
                            onClick={() => {
                              setEditingKiosk(k);
                              setEditName(k.name);
                            }}
                            className="text-slate-400 hover:text-slate-700 p-0.5"
                            title="Ubah nama"
                          >
                            <Edit2 size={12} />
                          </button>
                        </div>
                      </td>

                      <td className="py-2.5 px-4">
                        <code className="text-[11px] bg-slate-100 px-1.5 py-0.5 rounded text-slate-700 font-mono">
                          {k.kiosk_id}
                        </code>
                      </td>

                      <td className="py-2.5 px-4 text-slate-500 font-mono">{k.ip_address || '—'}</td>
                      <td className="py-2.5 px-4 text-slate-600">{formatLastSeen(k.last_seen)}</td>
                      <td className="py-2.5 px-4 font-semibold text-slate-900 font-mono">{k.today_attendance || 0}</td>
                      <td className="py-2.5 px-4 text-slate-500 font-mono">{k.total_attendance || 0}</td>

                      <td className="py-2.5 px-4">
                        <div className="flex items-center justify-end gap-1.5">
                          {!isApproved && (
                            <button
                              onClick={() => handleUpdateStatus(k.kiosk_id, 'APPROVED')}
                              disabled={loadingId === k.kiosk_id}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#0051C3] hover:bg-[#0041A3] text-white text-xs font-medium disabled:opacity-50"
                            >
                              <Check size={12} /> Setujui
                            </button>
                          )}

                          {isApproved && (
                            <button
                              onClick={() => handleUpdateStatus(k.kiosk_id, 'REJECTED')}
                              disabled={loadingId === k.kiosk_id}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 bg-white hover:bg-slate-50 text-rose-600 text-xs font-medium disabled:opacity-50"
                            >
                              <X size={12} /> Cabut
                            </button>
                          )}

                          <button
                            onClick={() => handleDelete(k)}
                            className="p-1.5 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                            title="Hapus kiosk"
                          >
                            <Trash2 size={13} />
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

      {/* Edit Name Modal */}
      {editingKiosk && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white border border-slate-200 rounded-lg p-6 w-full max-w-sm shadow-lg space-y-4">
            <h3 className="text-sm font-semibold text-slate-900">Ubah Nama Kiosk</h3>
            <input
              type="text"
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-md focus:border-[#0051C3] focus:ring-1 focus:ring-[#0051C3] outline-none"
              placeholder="Contoh: Kiosk Lobby Depan"
            />
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setEditingKiosk(null)}
                className="px-3.5 py-2 border border-slate-300 rounded-md text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                onClick={handleSaveName}
                className="px-4 py-2 bg-[#0051C3] hover:bg-[#0041A3] text-white rounded-md text-xs font-medium"
              >
                Simpan
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
