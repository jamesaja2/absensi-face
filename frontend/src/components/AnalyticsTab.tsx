'use client';

import { AnalyticsData } from '@/lib/api';

interface AnalyticsTabProps {
  data: AnalyticsData | null;
  onRefresh: () => void;
}

export default function AnalyticsTab({ data }: AnalyticsTabProps) {
  if (!data) {
    return (
      <div className="py-16 text-center text-sm text-slate-400">
        Memuat data ringkasan...
      </div>
    );
  }

  const { today, kiosks, hourly, byKiosk, weeklyTrend } = data;
  const maxHourlyCount = Math.max(1, ...hourly.map((h) => Number(h.count)));

  return (
    <div className="space-y-5">
      {/* KPI Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="text-xs font-medium text-slate-500">Presensi Hari Ini</div>
          <div className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {today.totalAttendance}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {today.attendanceRate}% dari {today.totalRegisteredUsers} terdaftar
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="text-xs font-medium text-slate-500">Kehadiran Unik</div>
          <div className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {today.uniqueUsers}
          </div>
          <div className="mt-1 text-xs text-slate-500">Orang tercatat hari ini</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="text-xs font-medium text-slate-500">Rata-rata Kepercayaan</div>
          <div className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {today.avgConfidence}%
          </div>
          <div className="mt-1 text-xs text-slate-500">Pencocokan wajah hari ini</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="text-xs font-medium text-slate-500">Kiosk Aktif</div>
          <div className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {kiosks.approved}
            <span className="text-sm font-normal text-slate-400"> / {kiosks.total}</span>
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {kiosks.pending > 0 ? `${kiosks.pending} menunggu persetujuan` : 'Semua kiosk terverifikasi'}
          </div>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Hourly Distribution */}
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-lg p-5">
          <div className="mb-5">
            <h3 className="text-sm font-semibold text-slate-900">
              Distribusi Kehadiran Per Jam
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">Aktivitas presensi hari ini</p>
          </div>

          {hourly.length === 0 ? (
            <div className="h-44 flex items-center justify-center text-xs text-slate-400">
              Belum ada data presensi hari ini
            </div>
          ) : (
            <div className="h-44 flex items-end gap-3 pt-4 border-b border-slate-100 pb-2">
              {hourly.map((item) => {
                const count = Number(item.count);
                const heightPercent = Math.max(10, Math.round((count / maxHourlyCount) * 100));
                return (
                  <div
                    key={item.hour}
                    className="flex-1 flex flex-col items-center h-full justify-end"
                  >
                    <span className="text-[11px] font-semibold text-slate-700 mb-1 tabular-nums">
                      {count}
                    </span>
                    <div
                      className="w-full max-w-[32px] bg-[#0051C3] rounded-t transition-all duration-300"
                      style={{ height: `${heightPercent}%` }}
                      title={`${item.hour}: ${count} presensi`}
                    />
                    <span className="text-[11px] text-slate-500 mt-2 whitespace-nowrap font-mono">
                      {item.hour}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Kiosk Breakdown */}
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-slate-900">Kehadiran per Kiosk</h3>
            <p className="text-xs text-slate-500 mt-0.5">Rekap harian per lokasi</p>
          </div>

          {byKiosk.length === 0 ? (
            <div className="h-44 flex items-center justify-center text-xs text-slate-400">
              Belum ada aktivitas kiosk hari ini
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {byKiosk.map((k) => (
                <div key={k.kiosk_id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900 truncate">
                      {k.kiosk_name}
                    </div>
                    <div className="text-[11px] text-slate-400 font-mono">{k.kiosk_id}</div>
                  </div>
                  <div className="text-sm font-bold text-slate-900 tabular-nums shrink-0">
                    {k.count}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 7-Day Trend */}
      <div className="bg-white border border-slate-200 rounded-lg p-5">
        <div className="mb-4">
          <h3 className="text-sm font-semibold text-slate-900">Tren 7 Hari Terakhir</h3>
          <p className="text-xs text-slate-500 mt-0.5">Total catatan presensi harian</p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
          {weeklyTrend.map((w) => {
            const count = Number(w.count);
            return (
              <div
                key={w.date}
                className="p-3.5 bg-slate-50 border border-slate-200 rounded-md text-center"
              >
                <div className="text-[11px] font-semibold text-slate-500 uppercase">
                  {w.day_name}
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5 font-mono">
                  {w.date.slice(5)}
                </div>
                <div
                  className={`text-xl font-bold mt-2 tabular-nums ${
                    count > 0 ? 'text-slate-900' : 'text-slate-300'
                  }`}
                >
                  {count}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
