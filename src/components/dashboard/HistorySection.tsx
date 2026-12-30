import { useEffect, useRef, useState } from 'react';
import { Download } from 'lucide-react';
import { buildPresetWindow, TimeRangeSelector } from '../TimeRangeSelector';
import {
  csvCell,
  formatSensorValue,
  formatTimestampId,
  isValidNumericReading,
} from '../../lib/status';
import type {
  DeviceSnapshot,
  Esp32SensorPayload,
  TimeRangeWindow,
} from '../../types/myco';

interface HistorySectionProps {
  device: DeviceSnapshot;
  fetchHistoryRange: (startIso: string, endIso: string) => Promise<Esp32SensorPayload[]>;
}

export function HistorySection({ device, fetchHistoryRange }: HistorySectionProps) {
  const [range, setRange] = useState<TimeRangeWindow>(() => buildPresetWindow('24h'));
  const [records, setRecords] = useState<Esp32SensorPayload[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const loadedKey = useRef('');

  useEffect(() => {
    let cancelled = false;
    const key = range.preset === 'custom' ? `${range.startIso}|${range.endIso}` : range.preset;
    if (loadedKey.current !== key) setLoading(true);
    setError(null);
    const win = range.preset === 'custom' ? range : buildPresetWindow(range.preset);
    fetchHistoryRange(win.startIso, win.endIso)
      .then((list) => {
        if (!cancelled) setRecords(list);
      })
      .catch(() => {
        if (!cancelled) setError('Gagal memuat riwayat sensor dari Realtime Database.');
      })
      .finally(() => {
        if (!cancelled) {
          loadedKey.current = key;
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [range, fetchHistoryRange, device.sensors?.timestamp]);

  const rows = [...records].reverse();

  const handleDownloadCsv = () => {
    const header = [
      'device_id',
      'timestamp',
      'temperature_c',
      'humidity_pct',
      'substrate_temperature_c',
      'fan_status',
      'humidifier_status',
      'data_simulasi',
    ];
    const lines = [
      header.map(csvCell).join(','),
      ...records.map((item) =>
        [
          item.device_id,
          item.timestamp,
          item.temperature ?? '',
          item.humidity ?? '',
          item.substrate_temperature ?? '',
          item.fan_status === null ? '' : item.fan_status ? 'true' : 'false',
          item.humidifier_status === null
            ? ''
            : item.humidifier_status
              ? 'true'
              : 'false',
          item.is_simulation ? 'ya' : 'tidak',
        ]
          .map(csvCell)
          .join(','),
      ),
    ];

    const blob = new Blob([`\uFEFF${lines.join('\n')}`], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `riwayat-${device.deviceId.toLowerCase()}-${range.startIso.slice(0, 10)}-sd-${range.endIso.slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#1A231C]">
            Riwayat Data Sensor
          </h1>
          <p className="mt-1 text-sm text-[#5A635C]">
            Query rentang penuh pada jalur{' '}
            <span className="font-mono text-[#244F31]">devices/{device.deviceId}/history</span>. Unduhan CSV memuat seluruh data pada rentang terpilih.
          </p>
        </div>
        <button
          type="button"
          disabled={rows.length === 0 || loading}
          onClick={handleDownloadCsv}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium bg-[#244F31] text-white rounded-lg hover:bg-[#193A23] disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-4 h-4" />
          Unduh CSV ({records.length})
        </button>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <TimeRangeSelector value={range} onChange={setRange} />
        <p className="text-xs font-mono text-[#5A635C] tabular-nums">
          {records.length} pembacaan ditemukan
        </p>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-[#9B2C2C]/8 border border-[#9B2C2C]/25 text-xs sm:text-sm text-[#7F1D1D]">
          {error}
        </div>
      )}

      {loading ? (
        <div className="bg-white border border-[#E4E0D8] rounded-xl p-10 text-center text-sm text-[#5A635C]">
          Memuat data riwayat...
        </div>
      ) : rows.length === 0 ? (
        <div className="bg-white border border-dashed border-[#E4E0D8] rounded-xl p-10 text-center">
          <h2 className="font-display text-base font-semibold text-[#1A231C]">
            Menunggu data dari MYCOBOX
          </h2>
          <p className="mt-1.5 text-sm text-[#5A635C] max-w-md mx-auto">
            Belum ada riwayat pembacaan sensor pada rentang waktu ini.
          </p>
        </div>
      ) : (
        <div className="bg-white border border-[#E4E0D8] rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead className="bg-[#F3F1EC] text-[#1A231C]">
                <tr>
                  <th className="py-3 px-4 font-semibold">Waktu</th>
                  <th className="py-3 px-4 font-semibold text-right">Suhu Ruang</th>
                  <th className="py-3 px-4 font-semibold text-right">Kelembapan</th>
                  <th className="py-3 px-4 font-semibold text-right">Suhu Substrat</th>
                  <th className="py-3 px-4 font-semibold">Kipas</th>
                  <th className="py-3 px-4 font-semibold">Humidifier</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E0D8]">
                {rows.slice(0, 500).map((row, idx) => (
                  <tr key={`${row.timestamp}-${idx}`} className="hover:bg-[#FAFAF8]">
                    <td className="py-2.5 px-4 font-mono text-xs text-[#1A231C] whitespace-nowrap tabular-nums">
                      {formatTimestampId(row.timestamp)}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-xs text-right tabular-nums">
                      {isValidNumericReading(row.temperature) ? (
                        `${formatSensorValue(row.temperature)} °C`
                      ) : (
                        <span className="font-sans text-[#9B2C2C]">Tidak tersedia</span>
                      )}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-xs text-right tabular-nums">
                      {isValidNumericReading(row.humidity) ? (
                        `${formatSensorValue(row.humidity, 0)} %`
                      ) : (
                        <span className="font-sans text-[#9B2C2C]">Tidak tersedia</span>
                      )}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-xs text-right tabular-nums">
                      {isValidNumericReading(row.substrate_temperature) ? (
                        `${formatSensorValue(row.substrate_temperature)} °C`
                      ) : (
                        <span className="font-sans text-[#9B2C2C]">Tidak tersedia</span>
                      )}
                    </td>
                    <td className="py-2.5 px-4 text-xs">
                      {row.fan_status === null
                        ? 'Tidak tersedia'
                        : row.fan_status
                          ? 'Menyala'
                          : 'Mati'}
                    </td>
                    <td className="py-2.5 px-4 text-xs">
                      {row.humidifier_status === null
                        ? 'Tidak tersedia'
                        : row.humidifier_status
                          ? 'Menyala'
                          : 'Mati'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {rows.length > 500 && (
            <p className="px-4 py-3 text-xs text-[#5A635C] bg-[#FAFAF8] border-t border-[#E4E0D8]">
              Tabel menampilkan 500 baris terbaru. Klik Unduh CSV untuk mendapatkan seluruh {records.length} baris pada rentang terpilih.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
