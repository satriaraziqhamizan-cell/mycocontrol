import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ConditionLabel } from '../ConditionLabel';
import { buildPresetWindow, TimeRangeSelector } from '../TimeRangeSelector';
import {
  downsampleHistory,
  formatSensorValue,
  formatShortTime,
  formatTimestampId,
  getIncubationDays,
  isValidNumericReading,
} from '../../lib/status';
import type {
  ConditionEvaluation,
  DeviceSnapshot,
  EnvironmentalThreshold,
  Esp32SensorPayload,
  ProductionBatch,
  TimeRangeWindow,
} from '../../types/myco';

interface OverviewSectionProps {
  device: DeviceSnapshot;
  activeBatch: ProductionBatch | null;
  activeThreshold: EnvironmentalThreshold | null;
  condition: ConditionEvaluation;
  loading: boolean;
  fetchHistoryRange: (startIso: string, endIso: string) => Promise<Esp32SensorPayload[]>;
  onGoToSettings: () => void;
  onGoToBatches: () => void;
}

export function OverviewSection({
  device,
  activeBatch,
  activeThreshold,
  condition,
  loading,
  fetchHistoryRange,
  onGoToSettings,
  onGoToBatches,
}: OverviewSectionProps) {
  const sensors = device.sensors;
  const incubationDays = getIncubationDays(activeBatch?.start_date);

  const [range, setRange] = useState<TimeRangeWindow>(() => buildPresetWindow('24h'));
  const [rangeRecords, setRangeRecords] = useState<Esp32SensorPayload[]>([]);
  const [loadingChart, setLoadingChart] = useState(false);
  const loadedKey = useRef('');

  useEffect(() => {
    let cancelled = false;
    const key = range.preset === 'custom' ? `${range.startIso}|${range.endIso}` : range.preset;
    if (loadedKey.current !== key) setLoadingChart(true);
    const win = range.preset === 'custom' ? range : buildPresetWindow(range.preset);
    fetchHistoryRange(win.startIso, win.endIso)
      .then((list) => {
        if (!cancelled) setRangeRecords(list);
      })
      .catch(() => {
        if (!cancelled) setRangeRecords([]);
      })
      .finally(() => {
        if (!cancelled) {
          loadedKey.current = key;
          setLoadingChart(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [range, fetchHistoryRange, sensors?.timestamp]);

  const chartData = useMemo(() => {
    return downsampleHistory(rangeRecords, 120).map((item) => ({
      time: formatShortTime(item.timestamp),
      temperature: isValidNumericReading(item.temperature) ? item.temperature : null,
      humidity: isValidNumericReading(item.humidity) ? item.humidity : null,
      substrate_temperature: isValidNumericReading(item.substrate_temperature)
        ? item.substrate_temperature
        : null,
    }));
  }, [rangeRecords]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#1A231C]">
            Ringkasan
          </h1>
          <p className="mt-1 text-sm text-[#5A635C]">
            Status perangkat {device.deviceId} dan ringkasan pembacaan lingkungan inkubasi.
          </p>
        </div>
        <div className="text-left sm:text-right">
          <ConditionLabel code={condition.code} label={condition.label} />
          <p className="text-xs text-[#5A635C] mt-0.5 tabular-nums font-mono">
            Server: {formatTimestampId(device.status?.last_seen)}
          </p>
        </div>
      </div>

      <div className="bg-[#F3F1EC] border border-[#E4E0D8] rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs sm:text-sm text-[#1A231C]">
        <p className="text-[#5A635C] leading-relaxed">{condition.detail}</p>
        {condition.code === 'no_threshold' && (
          <button
            type="button"
            onClick={onGoToSettings}
            className="text-xs font-medium text-[#244F31] hover:underline whitespace-nowrap shrink-0 self-start sm:self-center cursor-pointer"
          >
            Atur batas di Pengaturan
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
        <div className="bg-white border border-[#E4E0D8] rounded-xl p-5">
          <p className="text-xs font-medium text-[#5A635C]">Status perangkat</p>
          <p className="mt-2 font-display text-lg font-semibold text-[#1A231C]">
            {loading
              ? 'Memuat...'
              : condition.code === 'waiting'
                ? 'Menunggu data'
                : condition.code === 'offline'
                  ? 'Offline'
                  : 'Terhubung'}
          </p>
          <p className="mt-1 text-xs font-mono text-[#5A635C]">{device.deviceId}</p>
        </div>

        <div className="bg-white border border-[#E4E0D8] rounded-xl p-5">
          <p className="text-xs font-medium text-[#5A635C]">Suhu ruang</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-[#1A231C] tabular-nums">
            {sensors ? (
              isValidNumericReading(sensors.temperature) ? (
                <>
                  {formatSensorValue(sensors.temperature)}
                  <span className="text-sm font-normal text-[#5A635C] ml-1">°C</span>
                </>
              ) : (
                <span className="text-base font-sans text-[#9B2C2C]">Data tidak tersedia</span>
              )
            ) : (
              <span className="text-base font-sans text-[#5A635C]">—</span>
            )}
          </p>
          <p className="mt-1 text-xs text-[#5A635C]">
            {condition.isOutOfRange.temperature
              ? 'Perlu Perhatian'
              : activeThreshold && (activeThreshold.temp_min !== null || activeThreshold.temp_max !== null)
                ? `Batas: ${activeThreshold.temp_min ?? '—'}–${activeThreshold.temp_max ?? '—'} °C`
                : 'Batas belum diatur'}
          </p>
        </div>

        <div className="bg-white border border-[#E4E0D8] rounded-xl p-5">
          <p className="text-xs font-medium text-[#5A635C]">Kelembapan udara</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-[#1A231C] tabular-nums">
            {sensors ? (
              isValidNumericReading(sensors.humidity) ? (
                <>
                  {formatSensorValue(sensors.humidity, 0)}
                  <span className="text-sm font-normal text-[#5A635C] ml-1">% RH</span>
                </>
              ) : (
                <span className="text-base font-sans text-[#9B2C2C]">Data tidak tersedia</span>
              )
            ) : (
              <span className="text-base font-sans text-[#5A635C]">—</span>
            )}
          </p>
          <p className="mt-1 text-xs text-[#5A635C]">
            {condition.isOutOfRange.humidity
              ? 'Perlu Perhatian'
              : activeThreshold && (activeThreshold.humidity_min !== null || activeThreshold.humidity_max !== null)
                ? `Batas: ${activeThreshold.humidity_min ?? '—'}–${activeThreshold.humidity_max ?? '—'} %`
                : 'Batas belum diatur'}
          </p>
        </div>

        <div className="bg-white border border-[#E4E0D8] rounded-xl p-5">
          <p className="text-xs font-medium text-[#5A635C]">Suhu substrat</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-[#1A231C] tabular-nums">
            {sensors ? (
              isValidNumericReading(sensors.substrate_temperature) ? (
                <>
                  {formatSensorValue(sensors.substrate_temperature)}
                  <span className="text-sm font-normal text-[#5A635C] ml-1">°C</span>
                </>
              ) : (
                <span className="text-base font-sans text-[#9B2C2C]">Data tidak tersedia</span>
              )
            ) : (
              <span className="text-base font-sans text-[#5A635C]">—</span>
            )}
          </p>
          <p className="mt-1 text-xs text-[#5A635C]">
            {condition.isOutOfRange.substrate_temperature
              ? 'Perlu Perhatian'
              : activeThreshold &&
                  (activeThreshold.substrate_temp_min !== null ||
                    activeThreshold.substrate_temp_max !== null)
                ? `Batas: ${activeThreshold.substrate_temp_min ?? '—'}–${activeThreshold.substrate_temp_max ?? '—'} °C`
                : 'Batas belum diatur'}
          </p>
        </div>

        <div className="bg-white border border-[#E4E0D8] rounded-xl p-5">
          <p className="text-xs font-medium text-[#5A635C]">Batch aktif</p>
          {activeBatch ? (
            <>
              <p className="mt-2 font-display text-lg font-semibold text-[#1A231C] truncate">
                {activeBatch.code}
              </p>
              <p className="mt-1 text-xs text-[#5A635C] truncate">
                {activeBatch.status}
                {incubationDays ? ` · Hari ke-${incubationDays}` : ''}
              </p>
            </>
          ) : (
            <>
              <p className="mt-2 text-sm font-medium text-[#5A635C]">
                Belum ada batch yang dikaitkan
              </p>
              <button
                type="button"
                onClick={onGoToBatches}
                className="mt-1 text-xs font-medium text-[#244F31] hover:underline cursor-pointer"
              >
                Kaitkan di Batch Produksi
              </button>
            </>
          )}
        </div>
      </div>

      {/* Grafik Tren Sensor dengan Rentang & Garis Batas */}
      <div className="bg-white border border-[#E4E0D8] rounded-xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#1A231C]">
              Grafik pembacaan sensor
            </h2>
            <p className="text-xs text-[#5A635C]">
              Menampilkan data ter-downsample ({rangeRecords.length} total pembacaan pada rentang terpilih).
              {activeThreshold ? ` Garis batas: ${activeThreshold.scope_label}.` : ''}
            </p>
          </div>
          <TimeRangeSelector value={range} onChange={setRange} />
        </div>

        {loadingChart ? (
          <div className="h-64 flex items-center justify-center text-sm text-[#5A635C]">
            Memuat data grafik...
          </div>
        ) : chartData.length === 0 ? (
          <div className="h-64 flex flex-col items-center justify-center text-center bg-[#FAFAF8] border border-dashed border-[#E4E0D8] rounded-lg px-6">
            <p className="font-display text-base font-semibold text-[#1A231C]">
              Menunggu data dari MYCOBOX
            </p>
            <p className="mt-1.5 text-xs sm:text-sm text-[#5A635C] max-w-md">
              Belum ada pembacaan sensor pada rentang waktu yang dipilih di jalur{' '}
              <span className="font-mono text-[#244F31]">devices/{device.deviceId}/history</span>.
            </p>
          </div>
        ) : (
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 8, right: 16, left: -12, bottom: 0 }}>
                <CartesianGrid stroke="#E4E0D8" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="time"
                  tick={{ fill: '#5A635C', fontSize: 11, fontFamily: 'IBM Plex Mono' }}
                  axisLine={{ stroke: '#E4E0D8' }}
                  tickLine={false}
                />
                <YAxis
                  yAxisId="temp"
                  tick={{ fill: '#5A635C', fontSize: 11, fontFamily: 'IBM Plex Mono' }}
                  axisLine={false}
                  tickLine={false}
                  unit="°C"
                />
                <YAxis
                  yAxisId="hum"
                  orientation="right"
                  domain={[0, 100]}
                  tick={{ fill: '#5A635C', fontSize: 11, fontFamily: 'IBM Plex Mono' }}
                  axisLine={false}
                  tickLine={false}
                  unit="%"
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    border: '1px solid #E4E0D8',
                    borderRadius: '8px',
                    fontSize: '12px',
                    color: '#1A231C',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />

                {activeThreshold?.temp_min !== null && activeThreshold?.temp_min !== undefined && (
                  <ReferenceLine
                    yAxisId="temp"
                    y={activeThreshold.temp_min}
                    stroke="#A15C16"
                    strokeDasharray="4 4"
                    label={{ value: `Suhu min ${activeThreshold.temp_min}°`, fill: '#A15C16', fontSize: 10, position: 'insideTopLeft' }}
                  />
                )}
                {activeThreshold?.temp_max !== null && activeThreshold?.temp_max !== undefined && (
                  <ReferenceLine
                    yAxisId="temp"
                    y={activeThreshold.temp_max}
                    stroke="#A15C16"
                    strokeDasharray="4 4"
                    label={{ value: `Suhu maks ${activeThreshold.temp_max}°`, fill: '#A15C16', fontSize: 10, position: 'insideBottomLeft' }}
                  />
                )}
                {activeThreshold?.humidity_min !== null && activeThreshold?.humidity_min !== undefined && (
                  <ReferenceLine
                    yAxisId="hum"
                    y={activeThreshold.humidity_min}
                    stroke="#4E7A44"
                    strokeDasharray="2 4"
                  />
                )}
                {activeThreshold?.humidity_max !== null && activeThreshold?.humidity_max !== undefined && (
                  <ReferenceLine
                    yAxisId="hum"
                    y={activeThreshold.humidity_max}
                    stroke="#4E7A44"
                    strokeDasharray="2 4"
                  />
                )}

                <Line
                  yAxisId="temp"
                  type="monotone"
                  dataKey="temperature"
                  name="Suhu ruang (°C)"
                  stroke="#244F31"
                  strokeWidth={2}
                  dot={false}
                  connectNulls
                />
                <Line
                  yAxisId="temp"
                  type="monotone"
                  dataKey="substrate_temperature"
                  name="Suhu substrat (°C)"
                  stroke="#8B6239"
                  strokeWidth={2}
                  dot={false}
                  connectNulls
                />
                <Line
                  yAxisId="hum"
                  type="monotone"
                  dataKey="humidity"
                  name="Kelembapan (% RH)"
                  stroke="#4E7A44"
                  strokeWidth={2}
                  strokeDasharray="5 4"
                  dot={false}
                  connectNulls
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
}
