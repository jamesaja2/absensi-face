'use client';

import { AttendanceLog } from '@/lib/api';
import { useState } from 'react';
import { Search } from 'lucide-react';

interface AttendanceTableProps {
  logs: AttendanceLog[];
}

function parseDbTimestamp(ts: string): Date {
  const normalized = ts.replace(' ', 'T');
  if (normalized.endsWith('Z') || normalized.includes('+')) return new Date(normalized);
  return new Date(normalized + 'Z');
}

const PAGE_SIZE = 15;

export default function AttendanceTable({ logs }: AttendanceTableProps) {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const filtered = logs.filter(
    (log) =>
      log.name.toLowerCase().includes(search.toLowerCase()) ||
      log.nomor_induk.toLowerCase().includes(search.toLowerCase()) ||
      (log.email && log.email.toLowerCase().includes(search.toLowerCase())) ||
      (log.kiosk_name && log.kiosk_name.toLowerCase().includes(search.toLowerCase()))
  );

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safeCurrentPage = Math.min(page, totalPages);
  const paginated = filtered.slice((safeCurrentPage - 1) * PAGE_SIZE, safeCurrentPage * PAGE_SIZE);

  const handleSearch = (val: string) => {
    setSearch(val);
    setPage(1);
  };

  const formatDateTime = (timestamp: string) => {
    const d = parseDbTimestamp(timestamp);
    return {
      date: d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Jakarta' }),
      time: d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: 'Asia/Jakarta' }),
    };
  };

  const formatConfidence = (conf?: number | null) => {
    if (conf === undefined || conf === null) return '—';
    const num = Number(conf);
    if (isNaN(num) || num <= 0) return '—';
    const pct = num > 1 ? num : num * 100;
    return `${Math.min(100, pct).toFixed(1)}%`;
  };

  return (
    <div className="space-y-3">
      {/* Search Bar */}
      <div className="relative">
        <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          id="search-logs"
          type="text"
          placeholder="Cari nama, nomor induk, email, atau kiosk..."
          value={search}
          onChange={(e) => handleSearch(e.target.value)}
          className="w-full h-10 pl-10 pr-4 bg-white border border-slate-200 rounded-lg text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0051C3] focus:ring-1 focus:ring-[#0051C3]"
        />
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500 font-semibold">
                <th className="py-3 px-4 w-12">#</th>
                <th className="py-3 px-4 w-12">Foto</th>
                <th className="py-3 px-4">Nama</th>
                <th className="py-3 px-4">Nomor Induk</th>
                <th className="py-3 px-4">Email</th>
                <th className="py-3 px-4">Waktu Presensi</th>
                <th className="py-3 px-4">Kiosk</th>
                <th className="py-3 px-4">Kepercayaan</th>
                <th className="py-3 px-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {paginated.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-400">
                    {search
                      ? `Tidak ada hasil untuk "${search}"`
                      : 'Belum ada data presensi untuk filter yang dipilih'}
                  </td>
                </tr>
              ) : (
                paginated.map((log, idx) => {
                  const { date, time } = formatDateTime(log.timestamp);
                  const globalIdx = (safeCurrentPage - 1) * PAGE_SIZE + idx + 1;
                  return (
                    <tr key={log.id} className="hover:bg-slate-50 transition-colors">
                      <td className="py-2.5 px-4 font-mono text-slate-400">{globalIdx}</td>
                      <td className="py-2.5 px-4">
                        <div className="w-8 h-8 rounded-full bg-slate-100 border border-slate-200 text-slate-700 font-semibold text-xs flex items-center justify-center overflow-hidden shrink-0">
                          {log.photo_url ? (
                            <img
                              src={log.photo_url}
                              alt={log.name}
                              className="w-full h-full object-cover"
                              onError={(e) => {
                                (e.target as HTMLImageElement).style.display = 'none';
                              }}
                            />
                          ) : (
                            log.name.charAt(0)
                          )}
                        </div>
                      </td>
                      <td className="py-2.5 px-4 font-semibold text-slate-900">{log.name}</td>
                      <td className="py-2.5 px-4 font-mono text-slate-600">{log.nomor_induk}</td>
                      <td className="py-2.5 px-4 text-slate-500">{log.email || '—'}</td>
                      <td className="py-2.5 px-4">
                        <div className="font-mono font-semibold text-slate-900 tabular-nums">{time}</div>
                        <div className="text-[11px] text-slate-400">{date}</div>
                      </td>
                      <td className="py-2.5 px-4 text-slate-700">
                        {log.kiosk_name || log.kiosk_id || 'Kiosk'}
                      </td>
                      <td className="py-2.5 px-4 font-mono font-semibold text-slate-800 tabular-nums">
                        {formatConfidence(log.confidence)}
                      </td>
                      <td className="py-2.5 px-4">
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                          {log.status}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {filtered.length > 0 && (
          <div className="px-4 py-3 border-t border-slate-200 bg-slate-50 flex items-center justify-between text-xs text-slate-600">
            <span>
              Menampilkan {(safeCurrentPage - 1) * PAGE_SIZE + 1}–
              {Math.min(safeCurrentPage * PAGE_SIZE, filtered.length)} dari {filtered.length} data
            </span>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setPage(Math.max(1, safeCurrentPage - 1))}
                disabled={safeCurrentPage <= 1}
                className="px-2.5 py-1 border border-slate-300 bg-white rounded hover:bg-slate-50 disabled:opacity-40"
              >
                Sebelumnya
              </button>
              <span className="font-medium text-slate-700 px-1">
                {safeCurrentPage} / {totalPages}
              </span>
              <button
                onClick={() => setPage(Math.min(totalPages, safeCurrentPage + 1))}
                disabled={safeCurrentPage >= totalPages}
                className="px-2.5 py-1 border border-slate-300 bg-white rounded hover:bg-slate-50 disabled:opacity-40"
              >
                Berikutnya
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
